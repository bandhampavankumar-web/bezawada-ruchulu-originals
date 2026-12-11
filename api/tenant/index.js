const { decrypt } = require("../../lib/crypto");
const { resolveTenantId } = require("../../lib/tenant");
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
    const tenantId = resolveTenantId(req);
    const tenantRow = await sheets.findOne("Tenants", tenantId, { tenant_id: tenantId });

    if (!tenantRow) {
      return res.status(404).json({ success: false, error: `Tenant '${tenantId}' not found.` });
    }

    const decryptedConfig = decrypt(tenantRow.config_enc);

    return res.status(200).json({
      success: true,
      tenant: {
        id: tenantRow.tenant_id,
        name: tenantRow.tenant_name,
        status: tenantRow.status,
        config: decryptedConfig || {},
        created_at: tenantRow.created_at
      }
    });
  } catch (err) {
    console.error("Tenant API Error:", err);
    return res.status(500).json({ success: false, error: err.message || "Internal server error" });
  }
};
