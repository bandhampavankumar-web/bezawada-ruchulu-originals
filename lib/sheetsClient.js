/**
 * Google Sheets Database Client (Communicates with deployed Apps Script Web App)
 * Includes in-memory TTL caching and in-flight request coalescing to eliminate
 * Google Apps Script cold starts and concurrency bottlenecks.
 */

const APPS_SCRIPT_URL = process.env.APPS_SCRIPT_WEBHOOK_URL || "";
const API_KEY = process.env.APPS_SCRIPT_API_KEY || "";

// Cache TTL configuration per table in milliseconds
const CACHE_TTL_MS = {
  Tenants: 15 * 60 * 1000,          // 15 minutes
  Users: 3 * 60 * 1000,             // 3 minutes
  Utilities: 5 * 60 * 1000,         // 5 minutes
  ProductCategories: 3 * 60 * 1000, // 3 minutes
  Products: 60 * 1000               // 1 minute
};

// In-memory cache stores: key => { timestamp, data }
const memoryCache = new Map();

// In-flight promises to deduplicate concurrent identical requests
const inFlightRequests = new Map();

function buildCacheKey(action, table, tenantId, payloadData) {
  return `${action}:${table}:${tenantId || "all"}:${JSON.stringify(payloadData || {})}`;
}

function getFromCache(key, table) {
  const ttl = CACHE_TTL_MS[table];
  if (!ttl) return null;
  const entry = memoryCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.timestamp > ttl) {
    memoryCache.delete(key);
    return null;
  }
  return entry.data;
}

function setToCache(key, table, data) {
  const ttl = CACHE_TTL_MS[table];
  if (!ttl) return;
  memoryCache.set(key, { timestamp: Date.now(), data });
}

function invalidateTableCache(table, tenantId) {
  for (const [key] of memoryCache.entries()) {
    if (key.includes(`:${table}:`)) {
      if (!tenantId || key.includes(`:${tenantId}:`)) {
        memoryCache.delete(key);
      }
    }
  }
}

/**
 * Execute an operation on the Google Sheet database with deduplication & caching
 */
async function executeSheetAction(action, table, tenantId, payloadData = {}) {
  if (!APPS_SCRIPT_URL) {
    throw new Error("APPS_SCRIPT_WEBHOOK_URL environment variable is not configured.");
  }

  const isReadAction = action === "FIND_ONE" || action === "FIND_MANY";
  const cacheKey = buildCacheKey(action, table, tenantId, payloadData);

  // Check cache for read operations
  if (isReadAction) {
    const cached = getFromCache(cacheKey, table);
    if (cached !== null) {
      return cached;
    }

    // Coalesce in-flight requests for the exact same query
    if (inFlightRequests.has(cacheKey)) {
      return inFlightRequests.get(cacheKey);
    }
  }

  const payload = {
    apiKey: API_KEY,
    action: action,
    table: table,
    tenantId: tenantId,
    ...payloadData
  };

  const executePromise = (async () => {
    try {
      const response = await fetch(APPS_SCRIPT_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Google Sheets adapter error (${response.status}): ${errorText}`);
      }

      const result = await response.json();
      if (!result.success) {
        const msg = result.error || result.message || JSON.stringify(result);
        throw new Error(`Google Sheets adapter rejected request: ${msg}`);
      }

      if (isReadAction) {
        setToCache(cacheKey, table, result);
      } else {
        // Write actions invalidate the table's cache
        invalidateTableCache(table, tenantId);
      }

      return result;
    } finally {
      inFlightRequests.delete(cacheKey);
    }
  })();

  if (isReadAction) {
    inFlightRequests.set(cacheKey, executePromise);
  }

  return executePromise;
}

/**
 * Insert a new record into a table
 */
async function insert(table, record) {
  const res = await executeSheetAction("INSERT", table, record.tenant_id, { record });
  return res.inserted;
}

/**
 * Find a single record matching query within a tenant
 */
async function findOne(table, tenantId, query) {
  const res = await executeSheetAction("FIND_ONE", table, tenantId, { query });
  return res.found;
}

/**
 * Find multiple records matching query within a tenant
 */
async function findMany(table, tenantId, query = {}, limit = 100) {
  const res = await executeSheetAction("FIND_MANY", table, tenantId, { query, limit });
  return res.results || [];
}

/**
 * Update matching records within a tenant
 */
async function update(table, tenantId, query, updates) {
  const res = await executeSheetAction("UPDATE", table, tenantId, { query, updates });
  return res.updatedCount;
}

/**
 * Delete matching records within a tenant
 */
async function deleteRecords(table, tenantId, query) {
  const res = await executeSheetAction("DELETE", table, tenantId, { query });
  return res.deletedCount;
}

/**
 * Health check ping
 */
async function ping() {
  return executeSheetAction("PING", "Tenants", "tenant_bro");
}

module.exports = {
  insert,
  findOne,
  findMany,
  update,
  deleteRecords,
  ping,
  invalidateTableCache
};
