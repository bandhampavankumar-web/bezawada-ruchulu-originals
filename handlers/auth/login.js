const { decrypt, blindIndex, comparePassword, generateJWT } = require("../../lib/crypto");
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

  // Friendly browser inspection for GET requests
  if (req.method === "GET") {
    return res.status(200).json({
      status: "online",
      endpoint: "/api/auth/login",
      method: "POST required",
      description: "Authenticates an existing tenant user and issues a signed JWT session token.",
      expectedPayload: {
        email: "user@example.com",
        password: "your-password"
      },
      websitePortal: "http://localhost:3000"
    });
  }

  if (req.method !== "POST") {
    return res.status(405).json({ success: false, error: "Method not allowed. Use POST." });
  }

  try {
    const { email, password } = req.body || {};
    const tenantId = resolveTenantId(req);

    if (!email || !password) {
      return res.status(400).json({ success: false, error: "Email and password are required." });
    }

    const emailNormalized = email.trim().toLowerCase();
    const emailHash = blindIndex(emailNormalized);

    // 1. Query user by tenant_id + email_hash (Blind index)
    const userRow = await sheets.findOne("Users", tenantId, { email_hash: emailHash });
    if (!userRow) {
      return res.status(401).json({ success: false, error: "Invalid email or password." });
    }

    if (userRow.status !== "active") {
      return res.status(403).json({ success: false, error: "Account is disabled. Contact your administrator." });
    }

    // 2. Verify password with bcrypt
    const isValid = await comparePassword(password, userRow.password_hash);
    if (!isValid) {
      return res.status(401).json({ success: false, error: "Invalid email or password." });
    }

    // 3. Decrypt sensitive fields
    const decryptedName = decrypt(userRow.name_enc);
    const decryptedEmail = decrypt(userRow.email_enc);

    // Look up tenant_short_name
    let tenantShortName = "BRO";
    try {
      const tenantRow = await sheets.findOne("Tenants", tenantId, { tenant_id: tenantId });
      if (tenantRow) {
        tenantShortName = tenantRow.tenant_short_name || tenantRow.tenant_name || "BRO";
        if (tenantShortName.startsWith("tenant_")) tenantShortName = "BRO";
      }
    } catch (e) {
      console.warn("Tenant lookup warning on login:", e.message);
    }

    // 4. Audit Log
    const now = new Date().toISOString();
    try {
      await sheets.insert("AuditLogs", {
        tenant_id: tenantId,
        log_id: "log_" + crypto.randomUUID().slice(0, 8),
        timestamp: now,
        user_id: userRow.user_id,
        action: "USER_LOGIN_LOCAL",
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
        tenant_short_name: tenantShortName,
        name: decryptedName || "Customer",
        email: decryptedEmail || emailNormalized,
        role: userRow.role || "customer"
      }
    });
  } catch (err) {
    console.error("Login Error:", err);
    return res.status(500).json({ success: false, error: "Unable to sign in. Please try again later." });
  }
};
