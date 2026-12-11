const crypto = require("crypto");
const sheets = require("../../lib/sheetsClient");
const { resolveTenantId } = require("../../lib/tenant");
const {
  MAX_IMAGES_PER_ENTITY,
  requireAuth,
  toBool,
  buildHierarchyPath,
  validateMediaPayload
} = require("../../lib/catalogHelpers");

/**
 * Sync the main image reference back to Products.image_url when a product's main pic changes.
 */
async function syncEntityMainImage(tenantId, entityType, entityId, mainMediaId) {
  if (entityType !== "product") return;
  try {
    await sheets.update(
      "Products",
      tenantId,
      { product_id: entityId },
      { image_url: mainMediaId || "", updated_at: new Date().toISOString() }
    );
  } catch (e) {
    console.warn("Non-fatal: could not sync Products.image_url:", e.message);
  }
}

module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, x-tenant-id");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  try {
    // GET: Fetch active images for an entity (or all for tenant)
    if (req.method === "GET") {
      const tenantId = resolveTenantId(req);
      const { entity_type, entity_id } = req.query || {};
      const query = {};
      if (entity_type) query.entity_type = entity_type;
      if (entity_id) query.entity_id = entity_id;

      const rows = await sheets.findMany("Media", tenantId, query, 500);
      const media = rows
        .filter(m => toBool(m.is_active, true))
        .map(m => ({
          media_id: m.media_id,
          entity_type: m.entity_type,
          entity_id: m.entity_id,
          hierarchy_path: m.hierarchy_path,
          file_name: m.file_name,
          mime_type: m.mime_type,
          is_main: toBool(m.is_main, false),
          sort_order: Number(m.sort_order) || 1,
          url: m.storage_status === "migrated" && m.external_url ? m.external_url : m.data_url,
          storage_status: m.storage_status
        }))
        .sort((a, b) => {
          if (a.is_main !== b.is_main) return a.is_main ? -1 : 1;
          return a.sort_order - b.sort_order;
        });

      return res.status(200).json({ success: true, count: media.length, media });
    }

    // Protected routes require JWT
    const session = requireAuth(req);
    if (!session) {
      return res.status(401).json({ success: false, error: "Authentication required." });
    }

    const tenantId = session.tenant_id;
    const actor = session.email || session.sub;
    const now = new Date().toISOString();

    if (req.method === "POST") {
      const body = req.body || {};
      const action = body.action || "upload";

      // 1. Set Main Pic
      if (action === "set_main") {
        const { entity_type, entity_id, media_id } = body;
        if (!entity_type || !entity_id || !media_id) {
          return res.status(400).json({ success: false, error: "entity_type, entity_id, and media_id are required." });
        }

        const existingList = await sheets.findMany("Media", tenantId, { entity_type, entity_id }, 20);
        const activeList = existingList.filter(m => toBool(m.is_active, true));

        let foundTarget = false;
        let orderCounter = 2;
        for (const item of activeList) {
          const isTarget = item.media_id === media_id;
          if (isTarget) foundTarget = true;
          await sheets.update(
            "Media",
            tenantId,
            { media_id: item.media_id },
            {
              is_main: isTarget,
              sort_order: isTarget ? 1 : orderCounter++,
              updated_at: now,
              updated_by: actor
            }
          );
        }

        if (!foundTarget) {
          return res.status(404).json({ success: false, error: "Target media_id not found for this entity." });
        }

        await syncEntityMainImage(tenantId, entity_type, entity_id, media_id);
        return res.status(200).json({ success: true, main_media_id: media_id });
      }

      // 2. Upload New Image (Option A: Compressed Base64 in Media tab)
      const { entity_type, entity_id, file_name, mime_type, data_url, is_main } = body;
      if (!entity_type || !entity_id) {
        return res.status(400).json({ success: false, error: "entity_type and entity_id are required." });
      }
      if (entity_type !== "product" && entity_type !== "category") {
        return res.status(400).json({ success: false, error: "entity_type must be 'product' or 'category'." });
      }

      const validationErrors = validateMediaPayload({
        mimeType: mime_type,
        dataUrl: data_url,
        fileName: file_name
      });
      if (validationErrors.length > 0) {
        return res.status(400).json({ success: false, error: validationErrors.join(" ") });
      }

      const existingList = await sheets.findMany("Media", tenantId, { entity_type, entity_id }, 20);
      const activeList = existingList.filter(m => toBool(m.is_active, true));

      if (activeList.length >= MAX_IMAGES_PER_ENTITY) {
        return res.status(400).json({
          success: false,
          error: `Maximum ${MAX_IMAGES_PER_ENTITY} images allowed per ${entity_type}. Delete an existing image first.`
        });
      }

      // Compute tenant-scoped hierarchy path for future cloud migration
      let categoryId = "";
      let parentCategoryId = "";
      if (entity_type === "category") {
        const cat = await sheets.findOne("ProductCategories", tenantId, { category_id: entity_id });
        if (cat) parentCategoryId = cat.parent_category_id || "";
      } else {
        const prod = await sheets.findOne("Products", tenantId, { product_id: entity_id });
        if (prod) {
          categoryId = prod.category_id || "";
          if (categoryId) {
            const cat = await sheets.findOne("ProductCategories", tenantId, { category_id: categoryId });
            if (cat) parentCategoryId = cat.parent_category_id || "";
          }
        }
      }

      const hierarchyPath = buildHierarchyPath({
        tenantId,
        entityType: entity_type,
        entityId: entity_id,
        categoryId,
        parentCategoryId
      });

      const makeMain = activeList.length === 0 || toBool(is_main, false);
      if (makeMain && activeList.length > 0) {
        let orderCounter = 2;
        for (const item of activeList) {
          await sheets.update(
            "Media",
            tenantId,
            { media_id: item.media_id },
            { is_main: false, sort_order: orderCounter++, updated_at: now, updated_by: actor }
          );
        }
      }

      const mediaId = "med_" + crypto.randomUUID().replace(/-/g, "").slice(0, 12);
      const record = {
        tenant_id: tenantId,
        media_id: mediaId,
        entity_type,
        entity_id,
        hierarchy_path: hierarchyPath,
        file_name: file_name || `${mediaId}.webp`,
        mime_type: mime_type || "image/webp",
        is_main: makeMain,
        sort_order: makeMain ? 1 : activeList.length + 1,
        data_url,
        storage_status: "base64",
        external_url: "",
        is_active: true,
        created_at: now,
        updated_at: now,
        created_by: actor,
        updated_by: actor
      };

      await sheets.insert("Media", record);
      if (makeMain) {
        await syncEntityMainImage(tenantId, entity_type, entity_id, mediaId);
      }

      return res.status(201).json({
        success: true,
        media: {
          media_id: mediaId,
          entity_type,
          entity_id,
          hierarchy_path: hierarchyPath,
          file_name: record.file_name,
          mime_type: record.mime_type,
          is_main: makeMain,
          sort_order: record.sort_order,
          url: data_url,
          storage_status: "base64"
        }
      });
    }

    // DELETE: Remove a media item and promote next image if main was deleted
    if (req.method === "DELETE") {
      const mediaId = (req.query && req.query.media_id) || (req.body && req.body.media_id);
      if (!mediaId) {
        return res.status(400).json({ success: false, error: "media_id is required." });
      }

      const target = await sheets.findOne("Media", tenantId, { media_id: mediaId });
      if (!target) {
        return res.status(404).json({ success: false, error: "Media item not found." });
      }

      await sheets.deleteRecords("Media", tenantId, { media_id: mediaId });

      if (toBool(target.is_main, false)) {
        const remaining = (
          await sheets.findMany("Media", tenantId, {
            entity_type: target.entity_type,
            entity_id: target.entity_id
          }, 10)
        )
          .filter(m => toBool(m.is_active, true))
          .sort((a, b) => (Number(a.sort_order) || 99) - (Number(b.sort_order) || 99));

        if (remaining.length > 0) {
          await sheets.update(
            "Media",
            tenantId,
            { media_id: remaining[0].media_id },
            { is_main: true, sort_order: 1, updated_at: now, updated_by: actor }
          );
          await syncEntityMainImage(tenantId, target.entity_type, target.entity_id, remaining[0].media_id);
        } else {
          await syncEntityMainImage(tenantId, target.entity_type, target.entity_id, "");
        }
      }

      return res.status(200).json({ success: true, deleted_media_id: mediaId });
    }

    return res.status(405).json({ success: false, error: "Method not allowed." });
  } catch (err) {
    console.error("Media API Error:", err);
    return res.status(500).json({ success: false, error: err.message || "Internal server error" });
  }
};

