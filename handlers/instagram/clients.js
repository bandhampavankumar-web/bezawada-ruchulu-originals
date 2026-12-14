const sheets = require("../../lib/sheetsClient");
const { requireAuth } = require("../../lib/catalogHelpers");
const {
  normalizeIgUsername,
  normalizePhone,
  fetchInstagramUserProfile,
  upsertClientMapping,
  listMappingsAndEvents
} = require("../../lib/instagramHelpers");

module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, x-tenant-id");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  const session = requireAuth(req);
  if (!session) {
    return res.status(401).json({ success: false, error: "Authentication required." });
  }

  const isAdmin = session.role === "admin" || session.role === "tenant_admin";
  if (!isAdmin) {
    return res.status(403).json({ success: false, error: "Admin access required." });
  }

  const tenantId = session.tenant_id;

  try {
    // GET: List all client mappings + recent Instagram engagement events
    if (req.method === "GET") {
      const limit = parseInt(req.query && req.query.limit, 10) || 100;
      const data = await listMappingsAndEvents(tenantId, limit);
      return res.status(200).json({
        success: true,
        clients: data.clients,
        events: data.events
      });
    }

    // POST: Create/Update mapping or refresh follow status via IGSID
    if (req.method === "POST") {
      const body = req.body || {};

      if (body.action === "refresh_follow" && body.igsid) {
        const profile = await fetchInstagramUserProfile(body.igsid, tenantId);
        if (!profile) {
          return res.status(400).json({
            success: false,
            error: "Could not fetch Instagram profile. Ensure IG_ACCESS_TOKEN is configured and the user has messaged your page."
          });
        }
        const updated = await upsertClientMapping(tenantId, {
          igsid: body.igsid,
          ig_username: profile.username,
          is_following: typeof profile.is_user_follow_business === "boolean" ? profile.is_user_follow_business : null,
          follow_checked_at: new Date().toISOString()
        });
        return res.status(200).json({ success: true, client: updated, profile });
      }

      const phone = normalizePhone(body.phone);
      const igUsername = normalizeIgUsername(body.ig_username);

      if (!phone || !igUsername) {
        return res.status(400).json({
          success: false,
          error: "Both phone number and Instagram @username are required."
        });
      }

      const saved = await upsertClientMapping(tenantId, {
        phone: body.phone,
        ig_username: igUsername,
        name: body.name || "",
        notes: body.notes || ""
      });

      return res.status(201).json({ success: true, client: saved });
    }

    // DELETE: Remove a client mapping by record_id
    if (req.method === "DELETE") {
      const recordId = req.query && req.query.record_id;
      if (!recordId) {
        return res.status(400).json({ success: false, error: "record_id is required." });
      }
      const deletedCount = await sheets.deleteRecords("Data", tenantId, { record_id: recordId });
      return res.status(200).json({ success: true, deletedCount });
    }

    return res.status(405).json({ success: false, error: "Method not allowed." });
  } catch (err) {
    console.error("Instagram Clients API Error:", err);
    return res.status(500).json({ success: false, error: err.message });
  }
};
