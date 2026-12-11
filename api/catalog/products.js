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
    // GET: List products with parsed regional names, description JSON, and Media gallery
    if (req.method === "GET") {
      const tenantId = resolveTenantId(req);
      const includeInactive = req.query && req.query.includeInactive === "true";
      const categoryFilter = req.query && req.query.category_id;

      const [rawProds, rawMedia] = await Promise.all([
        sheets.findMany("Products", tenantId, {}, 500),
        sheets.findMany("Media", tenantId, { entity_type: "product" }, 1000)
      ]);

      const mediaByProd = new Map();
      for (const m of rawMedia) {
        if (!toBool(m.is_active, true)) continue;
        const list = mediaByProd.get(m.entity_id) || [];
        list.push({
          media_id: m.media_id,
          file_name: m.file_name,
          mime_type: m.mime_type,
          is_main: toBool(m.is_main, false),
          sort_order: Number(m.sort_order) || 1,
          url: m.storage_status === "migrated" && m.external_url ? m.external_url : m.data_url,
          storage_status: m.storage_status
        });
        mediaByProd.set(m.entity_id, list);
      }

      const products = rawProds
        .filter(p => includeInactive || toBool(p.is_active, true))
        .filter(p => !categoryFilter || p.category_id === categoryFilter)
        .map(p => {
          const mediaList = (mediaByProd.get(p.product_id) || []).sort((a, b) => {
            if (a.is_main !== b.is_main) return a.is_main ? -1 : 1;
            return a.sort_order - b.sort_order;
          });
          const mainPic = mediaList.find(m => m.is_main) || mediaList[0] || null;
          const descObj = safeJsonParse(p.description, {});
          const regLangObj = safeJsonParse(p.reginal_lang_name || p.regional_lang_name, {});

          return {
            product_id: p.product_id,
            category_id: p.category_id,
            name: p.name,
            reginal_lang_name: regLangObj,
            price: Number(p.price) || 0,
            selling_price: p.selling_price !== undefined && p.selling_price !== "" ? Number(p.selling_price) : (Number(p.price) || 0),
            tax_applicable: toBool(p.tax_applicable, false),
            tax_percentage: p.tax_percentage || "",
            unit_weight: p.unit_weight || "",
            discounts_offers: p.discounts_offers || "",
            in_stock: toBool(p.in_stock, true),
            badge: p.badge || "",
            image_url: mainPic ? mainPic.url : (p.image_url || ""),
            description: descObj,
            is_active: toBool(p.is_active, true),
            media: mediaList,
            created_at: p.created_at,
            updated_at: p.updated_at
          };
        });

      return res.status(200).json({ success: true, count: products.length, products });
    }

    // Protected routes below require JWT
    const session = requireAuth(req);
    if (!session) {
      return res.status(401).json({ success: false, error: "Authentication required." });
    }

    const tenantId = session.tenant_id;
    const actor = session.email || session.sub;
    const now = new Date().toISOString();

    // POST: Create or Update a product
    if (req.method === "POST") {
      const body = req.body || {};
      const name = String(body.name || "").trim();
      const categoryId = String(body.category_id || "").trim();
      const price = Number(body.price);

      if (!name || !categoryId) {
        return res.status(400).json({ success: false, error: "name and category_id are required." });
      }
      if (body.price === undefined || Number.isNaN(price) || price < 0) {
        return res.status(400).json({ success: false, error: "Valid non-negative price is required." });
      }

      // Verify category exists for tenant
      const catRow = await sheets.findOne("ProductCategories", tenantId, { category_id: categoryId });
      if (!catRow) {
        return res.status(400).json({
          success: false,
          error: `Category '${categoryId}' not found in ProductCategories.`
        });
      }

      const productId = String(body.product_id || `prod_${slugify(name)}`).trim();
      const unitWeight = String(body.unit_weight || "").trim();
      const inStock = toBool(body.in_stock, true);
      const isActive = toBool(body.is_active, true);
      const badge = String(body.badge || "").trim();

      const reginalLangObj =
        typeof body.reginal_lang_name === "object" && body.reginal_lang_name !== null
          ? body.reginal_lang_name
          : safeJsonParse(body.reginal_lang_name, {});

      const rawSellingPrice = body.selling_price !== undefined && body.selling_price !== ""
        ? Number(body.selling_price)
        : price;
      const sellingPrice = Number.isNaN(rawSellingPrice) ? price : rawSellingPrice;
      const taxApplicable = toBool(body.tax_applicable, false);
      const taxPercentage = taxApplicable ? String(body.tax_percentage || "").trim() : "";
      const discountsOffers = String(body.discounts_offers || "").trim();

      const existing = await sheets.findOne("Products", tenantId, { product_id: productId });
      const prevDesc = existing ? safeJsonParse(existing.description, {}) : {};

      const descInput = typeof body.description === "object" && body.description !== null
        ? body.description
        : {};

      const descPayload = {
        ...prevDesc,
        short_desc: descInput.short_desc !== undefined ? String(descInput.short_desc).trim() : (prevDesc.short_desc || ""),
        ingredients: Array.isArray(descInput.ingredients) ? descInput.ingredients : (prevDesc.ingredients || []),
        variants: Array.isArray(descInput.variants) ? descInput.variants : (prevDesc.variants || []),
        serving_tip: descInput.serving_tip !== undefined ? String(descInput.serving_tip).trim() : (prevDesc.serving_tip || ""),
        dietary: descInput.dietary !== undefined ? descInput.dietary : (prevDesc.dietary || { vegan: true, no_preservatives: true })
      };

      if (existing) {
        await sheets.update(
          "Products",
          tenantId,
          { product_id: productId },
          {
            category_id: categoryId,
            name,
            reginal_lang_name: JSON.stringify(reginalLangObj),
            price,
            selling_price: sellingPrice,
            tax_applicable: taxApplicable,
            tax_percentage: taxPercentage,
            unit_weight: unitWeight,
            discounts_offers: discountsOffers,
            in_stock: inStock,
            badge,
            image_url: body.image_url !== undefined ? String(body.image_url) : (existing.image_url || ""),
            description: JSON.stringify(descPayload),
            is_active: isActive,
            updated_at: now,
            updated_by: actor
          }
        );

        return res.status(200).json({
          success: true,
          operation: "UPDATE",
          product_id: productId,
          message: "Product updated successfully."
        });
      }

      const record = {
        tenant_id: tenantId,
        product_id: productId,
        category_id: categoryId,
        name,
        reginal_lang_name: JSON.stringify(reginalLangObj),
        price,
        selling_price: sellingPrice,
        tax_applicable: taxApplicable,
        tax_percentage: taxPercentage,
        unit_weight: unitWeight,
        discounts_offers: discountsOffers,
        in_stock: inStock,
        badge,
        image_url: body.image_url || "",
        description: JSON.stringify(descPayload),
        is_active: isActive,
        created_at: now,
        updated_at: now,
        created_by: actor,
        updated_by: actor
      };

      await sheets.insert("Products", record);
      return res.status(201).json({
        success: true,
        operation: "CREATE",
        product_id: productId,
        product: record
      });
    }

    // DELETE: Remove product and its media
    if (req.method === "DELETE") {
      const productId = (req.query && req.query.product_id) || (req.body && req.body.product_id);
      if (!productId) {
        return res.status(400).json({ success: false, error: "product_id is required." });
      }

      const deletedCount = await sheets.deleteRecords("Products", tenantId, { product_id: productId });
      await sheets.deleteRecords("Media", tenantId, { entity_type: "product", entity_id: productId });

      return res.status(200).json({ success: true, deletedCount });
    }

    return res.status(405).json({ success: false, error: "Method not allowed." });
  } catch (err) {
    console.error("Products API Error:", err);
    return res.status(500).json({ success: false, error: err.message || "Internal server error" });
  }
};

