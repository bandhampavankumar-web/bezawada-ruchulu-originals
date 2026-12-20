const crypto = require("crypto");
const sheets = require("../../lib/sheetsClient");
const { resolveTenantId } = require("../../lib/tenant");
const { encrypt, decrypt, blindIndex } = require("../../lib/crypto");
const { requireAuth, validateMediaPayload } = require("../../lib/catalogHelpers");

const DATA_TYPE_GALLERY = "calendar_gallery";
const DATA_TYPE_CONTACT = "customer_contact";
const DATA_TYPE_EXPORT = "calendar_export";

function safeDecrypt(raw) {
  if (!raw) return null;
  try {
    return decrypt(raw);
  } catch (e) {
    return null;
  }
}

async function resolveUserIdentity(tenantId, userId) {
  try {
    const userRow = await sheets.findOne("Users", tenantId, { user_id: userId });
    if (!userRow) return { user_email: "", user_name: "" };
    return {
      user_email: safeDecrypt(userRow.email_enc) || "",
      user_name: safeDecrypt(userRow.name_enc) || ""
    };
  } catch (e) {
    return { user_email: "", user_name: "" };
  }
}

function formatIstTimestamp(isoStr) {
  try {
    return new Date(isoStr).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", hour12: true });
  } catch (e) {
    return isoStr;
  }
}

module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, x-tenant-id");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  try {
    // GET: Public approved gallery OR Admin moderation + customer contacts view
    if (req.method === "GET") {
      const mode = req.query && req.query.mode;

      if (mode === "admin") {
        const session = requireAuth(req);
        if (!session) {
          return res.status(401).json({ success: false, error: "Authentication required." });
        }
        const isAdmin = session.role === "admin" || session.role === "tenant_admin";
        if (!isAdmin) {
          return res.status(403).json({ success: false, error: "Admin access required." });
        }

        const tenantId = session.tenant_id;
        const [rawGallery, rawContacts, rawExports] = await Promise.all([
          sheets.findMany("Data", tenantId, { data_type: DATA_TYPE_GALLERY }, 300),
          sheets.findMany("Data", tenantId, { data_type: DATA_TYPE_CONTACT }, 500),
          sheets.findMany("Data", tenantId, { data_type: DATA_TYPE_EXPORT }, 500)
        ]);

        const gallery = rawGallery
          .map(r => {
            const p = safeDecrypt(r.payload_enc);
            if (!p) return null;
            return { record_id: r.record_id, created_at: r.created_at, updated_at: r.updated_at, ...p };
          })
          .filter(Boolean)
          .sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")));

        const contacts = rawContacts
          .map(r => {
            const p = safeDecrypt(r.payload_enc);
            if (!p) return null;
            return { record_id: r.record_id, created_at: r.created_at, ...p };
          })
          .filter(Boolean)
          .sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")));

        const exportsAudit = rawExports
          .map(r => {
            const p = safeDecrypt(r.payload_enc);
            if (!p) return null;
            return {
              record_id: r.record_id,
              user_id: r.user_id || p.user_id || "",
              created_at: r.created_at,
              ...p
            };
          })
          .filter(Boolean)
          .sort((a, b) => String(b.consent_timestamp || b.exported_at || b.created_at || "").localeCompare(String(a.consent_timestamp || a.exported_at || a.created_at || "")));

        return res.status(200).json({
          success: true,
          gallery,
          contacts,
          exportsAudit,
          exportsCount: rawExports.length
        });
      }

      // Public view: return only approved Inspiration Gallery cards with zero PII
      const tenantId = resolveTenantId(req);
      const rawGallery = await sheets.findMany("Data", tenantId, { data_type: DATA_TYPE_GALLERY }, 200);
      const items = rawGallery
        .map(r => {
          const p = safeDecrypt(r.payload_enc);
          if (!p || p.status !== "approved" || !p.preview_url) return null;
          return {
            record_id: r.record_id,
            creator_name: p.creator_name || "BRO Customer",
            template_id: p.template_id || "",
            template_name: p.template_name || "Custom 2027",
            month_label: p.month_label || "2027",
            preview_url: p.preview_url,
            created_at: r.created_at
          };
        })
        .filter(Boolean)
        .sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")))
        .slice(0, 24);

      return res.status(200).json({ success: true, items });
    }

    // Protected POST routes
    if (req.method === "POST") {
      const session = requireAuth(req);
      if (!session) {
        return res.status(401).json({ success: false, error: "Please sign in to continue." });
      }

      const tenantId = session.tenant_id;
      const body = req.body || {};
      const now = new Date().toISOString();

      // A. Admin moderation (approve / reject)
      if (body.action === "moderate") {
        const isAdmin = session.role === "admin" || session.role === "tenant_admin";
        if (!isAdmin) {
          return res.status(403).json({ success: false, error: "Admin access required." });
        }
        if (!body.record_id || !["approved", "rejected", "pending_approval"].includes(body.status)) {
          return res.status(400).json({ success: false, error: "Valid record_id and status are required." });
        }

        const existing = await sheets.findOne("Data", tenantId, {
          record_id: body.record_id,
          data_type: DATA_TYPE_GALLERY
        });
        if (!existing) {
          return res.status(404).json({ success: false, error: "Gallery submission not found." });
        }

        const payload = safeDecrypt(existing.payload_enc) || {};
        payload.status = body.status;
        payload.moderated_at = now;
        payload.moderated_by = session.sub;

        await sheets.update("Data", tenantId, { record_id: body.record_id }, {
          payload_enc: encrypt(payload),
          updated_at: now
        });

        return res.status(200).json({ success: true, record_id: body.record_id, status: body.status });
      }

      // B. Consent & export audit log (login, calendar header, date, timestamp — zero photos stored)
      if (body.action === "log_export") {
        const recordId = "calx_" + crypto.randomUUID().replace(/-/g, "").slice(0, 12);
        const identity = await resolveUserIdentity(tenantId, session.sub);
        const consentAccepted = body.content_responsibility_consent === true;
        const calendarHeader = String(body.calendar_header || "Our 2027 Memories").trim().slice(0, 60);
        const consentDate = String(body.consent_date || now.slice(0, 10)).slice(0, 20);
        const consentTimestampIst = formatIstTimestamp(now);

        await sheets.insert("Data", {
          tenant_id: tenantId,
          record_id: recordId,
          user_id: session.sub,
          data_type: DATA_TYPE_EXPORT,
          payload_enc: encrypt({
            user_id: session.sub,
            user_email: identity.user_email,
            user_name: identity.user_name,
            calendar_header: calendarHeader,
            template_id: String(body.template_id || "").slice(0, 40),
            export_type: String(body.export_type || "pdf").slice(0, 32),
            save_mode: String(body.save_mode || "quick").slice(0, 20),
            photo_months_count: Number(body.photo_months_count) || 0,
            content_responsibility_consent: consentAccepted,
            consent_version: "ToS-Sec5-2026-12",
            consent_date: consentDate,
            consent_timestamp: now,
            consent_timestamp_ist: consentTimestampIst,
            exported_at: now
          }),
          hmac_tag: blindIndex("calx:" + session.sub),
          created_at: now,
          updated_at: now
        });

        try {
          await sheets.insert("AuditLogs", {
            tenant_id: tenantId,
            log_id: "log_" + crypto.randomUUID().slice(0, 8),
            timestamp: now,
            user_id: session.sub,
            action: "CALENDAR_CONSENT_EXPORT",
            ip_address: req.headers["x-forwarded-for"] || (req.socket && req.socket.remoteAddress) || "unknown"
          });
        } catch (auditErr) {
          console.warn("Calendar AuditLog warning:", auditErr.message);
        }

        return res.status(201).json({ success: true, record_id: recordId });
      }

      // C. Customer Inspiration Gallery submission (1 compressed preview card + explicit consent)
      if (body.showcaseConsent !== true) {
        return res.status(400).json({
          success: false,
          error: "Explicit consent is required to submit a sample card to the Inspiration Gallery."
        });
      }

      const dataUrl = String(body.preview_url || "");
      const validationErrors = validateMediaPayload({
        mimeType: "image/webp",
        dataUrl,
        fileName: "calendar_preview.webp"
      });
      if (validationErrors.length > 0) {
        return res.status(400).json({ success: false, error: validationErrors.join(" ") });
      }

      const creatorName = String(body.creator_name || "BRO Customer")
        .trim()
        .slice(0, 36);
      const recordId = "calg_" + crypto.randomUUID().replace(/-/g, "").slice(0, 12);
      const identity = await resolveUserIdentity(tenantId, session.sub);

      await sheets.insert("Data", {
        tenant_id: tenantId,
        record_id: recordId,
        user_id: session.sub,
        data_type: DATA_TYPE_GALLERY,
        payload_enc: encrypt({
          user_id: session.sub,
          user_email: identity.user_email,
          creator_name: creatorName || "BRO Customer",
          calendar_header: String(body.calendar_header || "Our 2027 Memories").trim().slice(0, 60),
          template_id: String(body.template_id || "").slice(0, 40),
          template_name: String(body.template_name || "Custom 2027").slice(0, 60),
          month_label: String(body.month_label || "2027").slice(0, 30),
          preview_url: dataUrl,
          showcase_consent: true,
          content_responsibility_consent: body.content_responsibility_consent === true,
          consent_timestamp: now,
          status: "pending_approval",
          created_at: now
        }),
        hmac_tag: blindIndex("calg:" + session.sub),
        created_at: now,
        updated_at: now
      });

      return res.status(201).json({
        success: true,
        record_id: recordId,
        status: "pending_approval",
        message: "Submitted! Your calendar preview will appear in the Inspiration Gallery once approved by our team."
      });
    }

    // DELETE: Remove a gallery submission (Admin or owner)
    if (req.method === "DELETE") {
      const session = requireAuth(req);
      if (!session) {
        return res.status(401).json({ success: false, error: "Authentication required." });
      }
      const recordId = req.query && req.query.record_id;
      if (!recordId) {
        return res.status(400).json({ success: false, error: "record_id is required." });
      }
      const isAdmin = session.role === "admin" || session.role === "tenant_admin";
      const query = { record_id: recordId, data_type: DATA_TYPE_GALLERY };
      if (!isAdmin) {
        query.user_id = session.sub;
      }
      const deletedCount = await sheets.deleteRecords("Data", session.tenant_id, query);
      return res.status(200).json({ success: true, deletedCount });
    }

    return res.status(405).json({ success: false, error: "Method not allowed." });
  } catch (err) {
    console.error("Calendar Gallery API Error:", err);
    return res.status(500).json({ success: false, error: err.message });
  }
};
