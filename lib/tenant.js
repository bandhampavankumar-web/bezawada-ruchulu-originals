/**
 * Multi-Tenant Context Resolver for Bezawada Ruchulu Originals (BRO)
 */

const DEFAULT_TENANT_ID = process.env.DEFAULT_TENANT_ID || "tenant_bro";

/**
 * Resolves the tenant_id for the current incoming HTTP request
 * Priority:
 * 1. x-tenant-id HTTP Header
 * 2. ?tenant_id= query param
 * 3. Default fallback ('tenant_bro')
 */
function resolveTenantId(req) {
  if (!req) return DEFAULT_TENANT_ID;

  // 1. Header check
  const headerTenant = req.headers && (req.headers["x-tenant-id"] || req.headers["X-Tenant-Id"]);
  if (headerTenant && typeof headerTenant === "string" && headerTenant.trim()) {
    return headerTenant.trim();
  }

  // 2. Query param check
  if (req.query && req.query.tenant_id) {
    return String(req.query.tenant_id).trim();
  }

  // 3. Fallback to default
  return DEFAULT_TENANT_ID;
}

module.exports = {
  DEFAULT_TENANT_ID,
  resolveTenantId
};
