const sheets = require("../../lib/sheetsClient");
const { resolveTenantId } = require("../../lib/tenant");
const { safeJsonParse, requireAuth, toBool, slugify } = require("../../lib/catalogHelpers");

module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, x-tenant-id");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  try {
    // GET: List categories (with parent_category_id & parsed description JSON)
    if (req.method === "GET") {
      const tenantId = resolveTenantId(req);
      const includeInactive = req.query && req.query.includeInactive === "true";

      const [rawCats, rawMedia] = await Promise.all([
        sheets.findMany("ProductCategories", tenantId, {}, 200),
        sheets.findMany("Media", tenantId, { entity_type: "category" }, 500)
      ]);

      const mediaByCat = new Map();
      for (const m of rawMedia) {
        if (!toBool(m.is_active, true)) continue;
        const list = mediaByCat.get(m.entity_id) || [];
        list.push({
          media_id: m.media_id,
          file_name: m.file_name,
          mime_type: m.mime_type,
          is_main: toBool(m.is_main, false),
          sort_order: Number(m.sort_order) || 1,
          url: m.storage_status === "migrated" && m.external_url ? m.external_url : m.data_url,
          storage_status: m.storage_status
        });
        mediaByCat.set(m.entity_id, list);
      }

      const categories = rawCats
        .filter(c => includeInactive || toBool(c.is_active, true))
        .map(c => {
          const mediaList = (mediaByCat.get(c.category_id) || []).sort((a, b) => {
            if (a.is_main !== b.is_main) return a.is_main ? -1 : 1;
            return a.sort_order - b.sort_order;
          });
          const mainPic = mediaList.find(m => m.is_main) || mediaList[0] || null;

          return {
            category_id: c.category_id,
            parent_category_id: c.parent_category_id || "",
            category_name: c.category_name,
            slug: c.slug,
            display_order: Number(c.display_order) || 0,
            description: safeJsonParse(c.description, { subtitle: "", tags: [] }),
            is_active: toBool(c.is_active, true),
            main_image_url: mainPic ? mainPic.url : "",
            media: mediaList,
            created_at: c.created_at,
            updated_at: c.updated_at
          };
        })
        .sort((a, b) => a.display_order - b.display_order);

      return res.status(200).json({ success: true, count: categories.length, categories });
    }

    // Protected routes below require JWT
    const session = requireAuth(req);
    if (!session) {
      return res.status(401).json({ success: false, error: "Authentication required." });
    }

    const tenantId = session.tenant_id;
    const actor = session.email || session.sub;
    const now = new Date().toISOString();

    // POST: Create or Update a category
    if (req.method === "POST") {
      const body = req.body || {};
      const categoryName = String(body.category_name || "").trim();
      if (!categoryName) {
        return res.status(400).json({ success: false, error: "category_name is required." });
      }

      const categoryId = String(body.category_id || `cat_${slugify(categoryName)}`).trim();
      const parentCategoryId = String(body.parent_category_id || "").trim();
      const slug = String(body.slug || slugify(categoryName)).trim();
      const displayOrder = Number(body.display_order) || 1;
      const isActive = toBool(body.is_active, true);

      if (parentCategoryId && parentCategoryId === categoryId) {
        return res.status(400).json({ success: false, error: "A category cannot be its own parent." });
      }

      const existing = await sheets.findOne("ProductCategories", tenantId, { category_id: categoryId });
      const prevDesc = existing ? safeJsonParse(existing.description, {}) : {};

      const descPayload = {
        ...prevDesc,
        subtitle: body.subtitle !== undefined ? String(body.subtitle).trim() : (prevDesc.subtitle || ""),
        tags: Array.isArray(body.tags)
          ? body.tags
          : (typeof body.tags === "string"
              ? body.tags.split(",").map(s => s.trim()).filter(Boolean)
              : (prevDesc.tags || []))
      };

      if (existing) {
        await sheets.update(
          "ProductCategories",
          tenantId,
          { category_id: categoryId },
          {
            parent_category_id: parentCategoryId,
            category_name: categoryName,
            slug,
            display_order: displayOrder,
            description: JSON.stringify(descPayload),
            is_active: isActive,
            updated_at: now,
            updated_by: actor
          }
        );

        return res.status(200).json({
          success: true,
          operation: "UPDATE",
          category_id: categoryId,
          message: "Category updated successfully."
        });
      }

      const record = {
        tenant_id: tenantId,
        category_id: categoryId,
        parent_category_id: parentCategoryId,
        category_name: categoryName,
        slug,
        display_order: displayOrder,
        description: JSON.stringify(descPayload),
        is_active: isActive,
        created_at: now,
        updated_at: now,
        created_by: actor,
        updated_by: actor
      };

      await sheets.insert("ProductCategories", record);
      return res.status(201).json({
        success: true,
        operation: "CREATE",
        category_id: categoryId,
        category: record
      });
    }

    // DELETE: Remove a category
    if (req.method === "DELETE") {
      const categoryId = (req.query && req.query.category_id) || (req.body && req.body.category_id);
      if (!categoryId) {
        return res.status(400).json({ success: false, error: "category_id is required." });
      }

      const deletedCount = await sheets.deleteRecords("ProductCategories", tenantId, { category_id: categoryId });
      // Also clean up associated media
      await sheets.deleteRecords("Media", tenantId, { entity_type: "category", entity_id: categoryId });

      return res.status(200).json({ success: true, deletedCount });
    }

    return res.status(405).json({ success: false, error: "Method not allowed." });
  } catch (err) {
    console.error("Categories API Error:", err);
    return res.status(500).json({ success: false, error: err.message || "Internal server error" });
  }
};

