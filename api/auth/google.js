const { encrypt, decrypt, blindIndex, generateJWT } = require("../../lib/crypto");
const { resolveTenantId } = require("../../lib/tenant");
const sheets = require("../../lib/sheetsClient");
const crypto = require("crypto");

module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, x-tenant-id");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ success: false, error: "Method not allowed. Use POST." });
  }

  try {
    const { credential } = req.body || {};
    const tenantId = resolveTenantId(req);

    if (!credential) {
      return res.status(400).json({ success: false, error: "Google credential token is required." });
    }

    // 1. Verify Google ID token using Google tokeninfo endpoint
    const googleVerifyRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
    if (!googleVerifyRes.ok) {
      return res.status(401).json({ success: false, error: "Invalid Google credential token." });
    }

    const googlePayload = await googleVerifyRes.json();
    const email = (googlePayload.email || "").trim().toLowerCase();
    const name = googlePayload.name || googlePayload.given_name || "Google User";

    if (!email) {
      return res.status(400).json({ success: false, error: "Google token did not contain a valid email." });
    }

    const emailHash = blindIndex(email);
    const now = new Date().toISOString();

    // 2. Check if user already exists
    let userRow = await sheets.findOne("Users", tenantId, { email_hash: emailHash });

    if (!userRow) {
      // Create new user under this tenant
      const userId = "usr_" + crypto.randomUUID().replace(/-/g, "").slice(0, 12);
      const emailEnc = encrypt(email);
      const nameEnc = encrypt(name);

      const newUser = {
        tenant_id: tenantId,
        user_id: userId,
        email_hash: emailHash,
        email_enc: emailEnc,
        name_enc: nameEnc,
        password_hash: "", // Not applicable for Google OAuth
        auth_provider: "google",
        role: "customer",
        status: "active",
        created_at: now
      };

      await sheets.insert("Users", newUser);
      userRow = newUser;
    }

    // 3. Decrypt profile
    const userName = decrypt(userRow.name_enc) || name;
    const userEmail = decrypt(userRow.email_enc) || email;

    // 4. Audit Log
    try {
      await sheets.insert("AuditLogs", {
        tenant_id: tenantId,
        log_id: "log_" + crypto.randomUUID().slice(0, 8),
        timestamp: now,
        user_id: userRow.user_id,
        action: "USER_LOGIN_GOOGLE",
        ip_address: req.headers["x-forwarded-for"] || req.socket.remoteAddress || "unknown"
      });
    } catch (e) {
      console.warn("Audit log insert failed:", e.message);
    }

    // 5. Issue JWT
    const token = generateJWT({
      sub: userRow.user_id,
      tenant_id: tenantId,
      role: userRow.role || "customer"
    });

    return res.status(200).json({
      success: true,
      token: token,
      user: {
        id: userRow.user_id,
        tenant_id: tenantId,
        name: userName,
        email: userEmail,
        role: userRow.role || "customer"
      }
    });
  } catch (err) {
    console.error("Google Auth Error:", err);
    return res.status(500).json({ success: false, error: err.message || "Internal server error" });
  }
};
