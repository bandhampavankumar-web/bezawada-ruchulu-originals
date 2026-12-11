const fs = require("fs");
const path = require("path");
const sheets = require("./sheetsClient");

const MIME_TO_EXT = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp"
};

/**
 * Decode a Base64 data URL (e.g. "data:image/webp;base64,...") into a binary Buffer.
 */
function decodeDataUrl(dataUrl) {
  if (!dataUrl || typeof dataUrl !== "string") {
    throw new Error("Invalid data_url: empty or not a string.");
  }
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) {
    throw new Error("Invalid data_url format. Expected 'data:image/<type>;base64,...'");
  }
  const mimeType = match[1].toLowerCase();
  const base64Body = match[2];
  const ext = MIME_TO_EXT[mimeType] || "webp";
  const buffer = Buffer.from(base64Body, "base64");

  return { mimeType, ext, buffer };
}

/**
 * Default local filesystem storage adapter (writes to uploads/{hierarchy_path}/{file_name}).
 * Swap this function with an S3 / Cloudflare R2 / Cloudinary uploader in production.
 */
async function saveToLocalHierarchicalStorage({ hierarchyPath, fileName, buffer }) {
  const safeRelDir = String(hierarchyPath || "default").replace(/^\/+|\/+$/g, "");
  const targetDir = path.join(__dirname, "..", "uploads", safeRelDir);
  await fs.promises.mkdir(targetDir, { recursive: true });

  const targetFile = path.join(targetDir, fileName);
  await fs.promises.writeFile(targetFile, buffer);

  return `/uploads/${safeRelDir}/${fileName}`;
}

/**
 * Migrate all pending Base64 Media rows for a tenant to proper image files.
 *
 * @param {string} tenantId - Target tenant (e.g. "tenant_bro")
 * @param {object} options
 * @param {Function} [options.uploadFn] - Async function ({ hierarchyPath, fileName, mimeType, buffer }) => publicUrl
 * @param {boolean} [options.dryRun=false] - Preview migration without writing or updating Sheets
 * @param {boolean} [options.clearBase64AfterMigrate=false] - Clear data_url cell after successful migration
 */
async function migrateTenantMediaToStorage(tenantId, options = {}) {
  const uploadFn = options.uploadFn || saveToLocalHierarchicalStorage;
  const dryRun = Boolean(options.dryRun);
  const clearBase64 = Boolean(options.clearBase64AfterMigrate);

  const mediaRows = await sheets.findMany("Media", tenantId, { storage_status: "base64" }, 500);
  const summary = {
    tenantId,
    dryRun,
    totalPending: mediaRows.length,
    migratedCount: 0,
    failedCount: 0,
    results: []
  };

  for (const row of mediaRows) {
    try {
      if (!row.data_url || !String(row.data_url).startsWith("data:image/")) {
        throw new Error("Missing or invalid Base64 data_url.");
      }

      const { mimeType, ext, buffer } = decodeDataUrl(row.data_url);
      const hierarchyPath = row.hierarchy_path || `${tenantId}/${row.entity_type}s/${row.entity_id}`;
      const baseName = row.file_name
        ? path.parse(String(row.file_name)).name.replace(/[^a-zA-Z0-9_-]/g, "_")
        : row.media_id;
      const finalFileName = `${baseName}.${ext}`;

      if (dryRun) {
        summary.results.push({
          media_id: row.media_id,
          status: "would_migrate",
          targetPath: `${hierarchyPath}/${finalFileName}`,
          bytes: buffer.length
        });
        summary.migratedCount++;
        continue;
      }

      const externalUrl = await uploadFn({
        tenantId,
        mediaId: row.media_id,
        hierarchyPath,
        fileName: finalFileName,
        mimeType,
        buffer
      });

      const updates = {
        storage_status: "migrated",
        external_url: externalUrl,
        updated_at: new Date().toISOString(),
        updated_by: "media_migrator"
      };
      if (clearBase64) {
        updates.data_url = "";
      }

      await sheets.update("Media", tenantId, { media_id: row.media_id }, updates);

      summary.results.push({
        media_id: row.media_id,
        status: "migrated",
        external_url: externalUrl,
        bytes: buffer.length
      });
      summary.migratedCount++;
    } catch (err) {
      summary.results.push({
        media_id: row.media_id,
        status: "failed",
        error: err.message
      });
      summary.failedCount++;
    }
  }

  return summary;
}

// Allow running directly from CLI: node lib/mediaMigrator.js [tenant_bro] [--dry-run]
if (require.main === module) {
  require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
  const tenantId = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : "tenant_bro";
  const dryRun = process.argv.includes("--dry-run");
  migrateTenantMediaToStorage(tenantId, { dryRun })
    .then(res => {
      console.log("Media Migration Result:", JSON.stringify(res, null, 2));
    })
    .catch(err => {
      console.error("Media Migration Failed:", err);
      process.exit(1);
    });
}

module.exports = {
  decodeDataUrl,
  saveToLocalHierarchicalStorage,
  migrateTenantMediaToStorage
};

