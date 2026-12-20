const { decrypt, verifyJWT } = require("../../lib/crypto");
const { resolveTenantId } = require("../../lib/tenant");
const sheets = require("../../lib/sheetsClient");

// Central Registry of Menu Items with Role & Tenant Permissions
const MENU_REGISTRY = [
  {
    id: "storefront",
    label: "Storefront (Home)",
    icon: "storefront",
    href: "index.html",
    roles: ["*"], // Available to all (guests, customers, admins)
    tenants: ["*"]
  },
  {
    id: "catalog",
    label: "Product Catalog",
    icon: "menu_book",
    href: "catalog.html",
    roles: ["*"],
    tenants: ["*"]
  },
  {
    id: "calendar_studio",
    label: "2027 Calendar Studio",
    icon: "calendar_month",
    href: "calendar.html",
    roles: ["*"],
    tenants: ["*"]
  },
  {
    id: "studio",
    label: "Catalog Studio",
    icon: "inventory_2",
    href: "admin-catalog.html",
    roles: ["tenant_admin", "admin"],
    tenants: ["*"]
  },
  {
    id: "calendar_admin",
    label: "Calendar Gallery & Leads",
    icon: "collections",
    href: "admin-calendar.html",
    roles: ["tenant_admin", "admin"],
    tenants: ["*"]
  },
  {
    id: "instagram_tracker",
    label: "Instagram Tracker",
    icon: "campaign",
    href: "admin-instagram.html",
    roles: ["tenant_admin", "admin"],
    tenants: ["*"]
  },
  {
    id: "activity",
    label: "Track Activity & Saved Carts",
    icon: "history",
    action: "open_activity",
    roles: ["customer", "tenant_admin", "admin"],
    tenants: ["*"]
  }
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

    // Look up tenant details (including tenant_short_name)
    let tenantShortName = "BRO";
    try {
      const tenantRow = await sheets.findOne("Tenants", tenantId, { tenant_id: tenantId });
      if (tenantRow) {
        tenantShortName = tenantRow.tenant_short_name || tenantRow.tenant_name || "BRO";
        if (tenantShortName.startsWith("tenant_")) tenantShortName = "BRO";
      }
    } catch (e) {
      console.warn("Tenant lookup warning in menu handler:", e.message);
    }

    // Inspect session if token is provided
    let currentUser = null;
    let userRole = "guest";

    const authHeader = req.headers["authorization"] || "";
    if (authHeader.startsWith("Bearer ")) {
      const token = authHeader.split(" ")[1];
      const session = verifyJWT(token);
      if (session && session.sub && session.tenant_id === tenantId) {
        userRole = session.role || "customer";
        try {
          const userRow = await sheets.findOne("Users", tenantId, { user_id: session.sub });
          if (userRow) {
            currentUser = {
              id: userRow.user_id,
              tenant_id: tenantId,
              tenant_short_name: tenantShortName,
              name: decrypt(userRow.name_enc) || "Customer",
              email: decrypt(userRow.email_enc) || "",
              role: userRole
            };
          }
        } catch (err) {
          console.warn("User lookup in menu handler failed:", err.message);
        }
      }
    }

    // Filter menu items based on user role and tenant
    const visibleMenuItems = MENU_REGISTRY.filter(item => {
      const roleAllowed =
        item.roles.includes("*") ||
        item.roles.includes(userRole);
      const tenantAllowed =
        item.tenants.includes("*") ||
        item.tenants.includes(tenantId);
      return roleAllowed && tenantAllowed;
    });

    return res.status(200).json({
      success: true,
      authenticated: Boolean(currentUser),
      tenant: {
        id: tenantId,
        short_name: tenantShortName
      },
      user: currentUser,
      menu: visibleMenuItems
    });
  } catch (err) {
    console.error("Navigation Menu API Error:", err);
    return res.status(500).json({ success: false, error: err.message || "Internal server error" });
  }
};

