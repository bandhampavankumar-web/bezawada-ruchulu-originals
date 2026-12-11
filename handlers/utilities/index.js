const sheets = require("../../lib/sheetsClient");
const { resolveTenantId } = require("../../lib/tenant");
const { toBool } = require("../../lib/catalogHelpers");

// Standard GST fallback slabs if no custom entries are populated in Utilities yet
const DEFAULT_TAX_SLABS = [
  { key: "tax_percentage", value: "GST 0% (Exempted)", value2: "0%", description: "Nil / Exempted food items" },
  { key: "tax_percentage", value: "GST 5%", value2: "5%", description: "Standard spices, podis, basic food" },
  { key: "tax_percentage", value: "GST 12%", value2: "12%", description: "Prepared food & processed sweets" },
  { key: "tax_percentage", value: "GST 18%", value2: "18%", description: "Standard goods & confectionery" },
  { key: "tax_percentage", value: "GST 28%", value2: "28%", description: "High-bracket goods" }
];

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
    const keyFilter = (req.query && req.query.key) ? String(req.query.key).trim().toLowerCase() : "";

    const rawUtils = await sheets.findMany("Utilities", tenantId, {}, 200);

    let utilities = rawUtils.filter(u => {
      const active = u.status ? u.status.toLowerCase() !== "inactive" : true;
      const isPublic = u.is_public !== undefined && u.is_public !== "" ? toBool(u.is_public, true) : true;
      return active && isPublic;
    });

    if (keyFilter) {
      utilities = utilities.filter(u => String(u.key || "").trim().toLowerCase() === keyFilter);

      // If querying tax percentage and no custom sheet entries exist yet, provide standard GST slabs
      if (utilities.length === 0 && (keyFilter === "tax_percentage" || keyFilter === "tax percentage")) {
        utilities = DEFAULT_TAX_SLABS.map(d => ({
          tenant_id: tenantId,
          ...d,
          is_public: true,
          status: "active",
          is_fallback: true
        }));
      }
    }

    return res.status(200).json({
      success: true,
      count: utilities.length,
      utilities
    });
  } catch (err) {
    console.error("Utilities API Error:", err);
    return res.status(500).json({ success: false, error: err.message || "Internal server error" });
  }
};

