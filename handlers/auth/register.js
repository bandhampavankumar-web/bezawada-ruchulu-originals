const { encrypt, blindIndex, hashPassword, generateJWT } = require("../../lib/crypto");
const { resolveTenantId } = require("../../lib/tenant");
const sheets = require("../../lib/sheetsClient");
const crypto = require("crypto");

module.exports = async function handler(req, res) {
  // CORS Headers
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
      endpoint: "/api/auth/register",
      method: "POST required",
      description: "Registers a new tenant user with bcrypt password hashing and AES-256-GCM encryption.",
      expectedPayload: {
        name: "Full Name",
        email: "user@example.com",
        password: "minimum 6 characters"
      },
      websitePortal: "http://localhost:3000"
    });
  }

  if (req.method !== "POST") {
    return res.status(405).json({ success: false, error: "Method not allowed. Use POST." });
  }

  try {
    const { name, email, password, role, phone, marketingOptIn, consentAccepted, source } = req.body || {};
    const tenantId = resolveTenantId(req);

    if (!email || !password) {
      return res.status(400).json({ success: false, error: "Email and password are required." });
    }

    if (password.length < 6) {
      return res.status(400).json({ success: false, error: "Password must be at least 6 characters." });
    }

    let phoneNormalized = "";
    let phoneDisplay = "";
    if (phone !== undefined && phone !== null && String(phone).trim() !== "") {
      const digits = String(phone).replace(/\D/g, "");
      if (digits.length === 10) {
        phoneNormalized = "91" + digits;
      } else if (digits.length >= 11 && digits.length <= 13) {
        phoneNormalized = digits;
      } else {
        return res.status(400).json({ success: false, error: "Please enter a valid 10-digit mobile number." });
      }
      phoneDisplay = String(phone).trim();
    }

    const emailNormalized = email.trim().toLowerCase();
    const emailHash = blindIndex(emailNormalized);

    // 1. Check if user already exists for this tenant
    const existingUser = await sheets.findOne("Users", tenantId, { email_hash: emailHash });
    if (existingUser) {
      return res.status(409).json({ success: false, error: "A user with this email already exists in this organization." });
    }

    // 2. Hash password & encrypt PII
    const passwordHash = await hashPassword(password);
    const emailEnc = encrypt(emailNormalized);
    const nameEnc = encrypt(name ? name.trim() : "Customer");
    const userId = "usr_" + crypto.randomUUID().replace(/-/g, "").slice(0, 12);
    const userRole = role === "admin" || role === "staff" ? role : "customer";
    const now = new Date().toISOString();

    const newUserRecord = {
      tenant_id: tenantId,
      user_id: userId,
      email_hash: emailHash,
      email_enc: emailEnc,
      name_enc: nameEnc,
      password_hash: passwordHash,
      auth_provider: "local",
      role: userRole,
      status: "active",
      created_at: now
    };

    // 3. Insert into Google Sheet
    await sheets.insert("Users", newUserRecord);

    // 3b. Store encrypted contact profile (phone + marketing opt-in) in Data
    if (phoneNormalized || marketingOptIn) {
      try {
        await sheets.insert("Data", {
          tenant_id: tenantId,
          record_id: "ctc_" + crypto.randomUUID().replace(/-/g, "").slice(0, 12),
          user_id: userId,
          data_type: "customer_contact",
          payload_enc: encrypt({
            user_id: userId,
            name: name ? name.trim() : "Customer",
            email: emailNormalized,
            phone: phoneNormalized,
            phone_display: phoneDisplay,
            marketing_opt_in: Boolean(marketingOptIn),
            consent_dpdp: Boolean(consentAccepted),
            source: source ? String(source).slice(0, 40) : "storefront",
            created_at: now
          }),
          hmac_tag: phoneNormalized ? blindIndex("phone:" + phoneNormalized) : emailHash,
          created_at: now,
          updated_at: now
        });
      } catch (e) {
        console.warn("Contact record insert warning:", e.message);
      }
    }

    // 4. Audit Log
    try {
      await sheets.insert("AuditLogs", {
        tenant_id: tenantId,
        log_id: "log_" + crypto.randomUUID().slice(0, 8),
        timestamp: now,
        user_id: userId,
        action: consentAccepted ? "USER_REGISTER_LOCAL_DPDP_CONSENT" : "USER_REGISTER_LOCAL",
        ip_address: req.headers["x-forwarded-for"] || req.socket.remoteAddress || "unknown"
      });
    } catch (e) {
      console.warn("Audit log insert failed:", e.message);
    }

    // 5. Generate JWT Session Token
    const token = generateJWT({
      sub: userId,
      tenant_id: tenantId,
      role: userRole
    });

    return res.status(201).json({
      success: true,
      token: token,
      user: {
        id: userId,
        tenant_id: tenantId,
        name: name ? name.trim() : "Customer",
        email: emailNormalized,
        role: userRole
      }
    });
  } catch (err) {
    console.error("Register Error:", err);
    return res.status(500).json({ success: false, error: "Unable to process registration. Please try again later." });
  }
};
