const { decrypt, verifyJWT } = require("../../lib/crypto");
const sheets = require("../../lib/sheetsClient");

module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, x-tenant-id");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "GET") {
    return res.status(405).json({ success: false, error: "Method not allowed. Use GET." });
  }

  try {
    const authHeader = req.headers["authorization"] || "";
    if (!authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ success: false, error: "Authentication required. Missing Bearer token." });
    }

    const token = authHeader.split(" ")[1];
    const session = verifyJWT(token);

    if (!session || !session.sub || !session.tenant_id) {
      return res.status(401).json({ success: false, error: "Invalid or expired session token." });
    }

    // Query user by user_id within tenant
    const userRow = await sheets.findOne("Users", session.tenant_id, { user_id: session.sub });
    if (!userRow) {
      return res.status(404).json({ success: false, error: "User record not found." });
    }

    // Query tenant to get tenant_short_name
    let tenantShortName = "BRO";
    try {
      const tenantRow = await sheets.findOne("Tenants", session.tenant_id, { tenant_id: session.tenant_id });
      if (tenantRow) {
        tenantShortName = tenantRow.tenant_short_name || tenantRow.tenant_name || "BRO";
        if (tenantShortName.startsWith("tenant_")) tenantShortName = "BRO";
      }
    } catch (e) {
      console.warn("Tenant lookup warning:", e.message);
    }

    return res.status(200).json({
      success: true,
      user: {
        id: userRow.user_id,
        tenant_id: session.tenant_id,
        tenant_short_name: tenantShortName,
        name: decrypt(userRow.name_enc),
        email: decrypt(userRow.email_enc),
        role: userRow.role,
        auth_provider: userRow.auth_provider,
        created_at: userRow.created_at
      }
    });
  } catch (err) {
    console.error("Auth Me Error:", err);
    return res.status(500).json({ success: false, error: err.message || "Internal server error" });
  }
};
