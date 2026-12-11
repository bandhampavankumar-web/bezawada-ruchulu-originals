const sheets = require("../../lib/sheetsClient");
const { requireAuth, safeJsonParse, verifyCatalogRows } = require("../../lib/catalogHelpers");

const CATEGORY_TEMPLATE_CSV = [
  "category_id,parent_category_id,category_name,slug,display_order,subtitle,tags,is_active",
  'cat_podis,,Spice Powders (Podis),spices,1,"Stone-ground Andhra spice powders","vegetarian,no-preservatives",TRUE',
  'cat_sweets,,Traditional Sweets,sweets,2,"Handmade festive delicacies","traditional,ghee",TRUE',
  'cat_ghee_sweets,cat_sweets,Ghee Sweets,ghee-sweets,3,"Rich pure ghee sweets","ghee,festive",TRUE'
].join("\n");

const PRODUCT_TEMPLATE_CSV = [
  "product_id,category_id,name,te_name,hi_name,price,selling_price,tax_applicable,tax_percentage,unit_weight,discounts_offers,variant_weights,variant_prices,short_desc,ingredients,serving_tip,in_stock,badge,is_vegan,no_preservatives,is_active",
  'podi-kandi,cat_podis,Kandi Podi,కంది పొడి,कंदी पोडी,99,89,TRUE,5%,100g,,"100g|250g","99|229","Classic roasted toor dal & red chilli powder.","Toor Dal,Chana Dal,Red Chilli,Cumin,Salt","Mix with hot steamed rice and pure ghee.",TRUE,Best Seller,TRUE,TRUE,TRUE',
  'sweet-ravva,cat_sweets,Ravva Laddu,రవ్వ లడ్డు,रवा लड्डू,149,139,FALSE,,250g,,"250g|500g","149|279","Soft semolina laddus roasted in pure cow ghee.","Bombay Rava,Sugar,Cow Ghee,Cashews,Cardamom","Store in an airtight container.",TRUE,,TRUE,TRUE,TRUE'
].join("\n");

module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, x-tenant-id");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  try {
    // GET: Download ERP CSV Template
    if (req.method === "GET") {
      const type = (req.query && req.query.type) === "categories" ? "categories" : "products";
      const csv = type === "categories" ? CATEGORY_TEMPLATE_CSV : PRODUCT_TEMPLATE_CSV;
      const filename = type === "categories" ? "BRO_Categories_Template.csv" : "BRO_Products_Template.csv";

      res.statusCode = 200;
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      return res.end(csv);
    }

    // Protected POST: Verify or Import bulk rows
    if (req.method === "POST") {
      const session = requireAuth(req);
      if (!session) {
        return res.status(401).json({ success: false, error: "Authentication required." });
      }

      const tenantId = session.tenant_id;
      const actor = session.email || session.sub;
      const body = req.body || {};
      const type = body.type === "categories" ? "categories" : "products";
      const mode = body.mode === "import" ? "import" : "verify";
      const rows = Array.isArray(body.rows) ? body.rows : [];

      if (rows.length === 0) {
        return res.status(400).json({ success: false, error: "No rows provided for verification." });
      }

      const [existingCategories, existingProducts] = await Promise.all([
        sheets.findMany("ProductCategories", tenantId, {}, 500),
        sheets.findMany("Products", tenantId, {}, 1000)
      ]);

      const verification = verifyCatalogRows(type, rows, existingCategories, existingProducts);

      if (mode === "verify") {
        return res.status(200).json({ success: true, mode: "verify", verification });
      }

      // Import mode: commit valid rows
      const skipInvalid = Boolean(body.skipInvalid);
      if (!verification.canImport && !skipInvalid) {
        return res.status(400).json({
          success: false,
          error: `Data verification failed with ${verification.errorCount} error(s). Fix errors before importing.`,
          verification
        });
      }

      const now = new Date().toISOString();
      const validRows = verification.rows.filter(r => r.valid);
      let createdCount = 0;
      let updatedCount = 0;

      if (type === "categories") {
        const existingMap = new Map(existingCategories.map(c => [String(c.category_id), c]));

        for (const item of validRows) {
          const n = item.normalized;
          const prev = existingMap.get(n.category_id);
          const prevDesc = prev ? safeJsonParse(prev.description, {}) : {};
          const descJson = JSON.stringify({
            ...prevDesc,
            subtitle: n.subtitle,
            tags: n.tags
          });

          if (item.operation === "UPDATE") {
            await sheets.update(
              "ProductCategories",
              tenantId,
              { category_id: n.category_id },
              {
                parent_category_id: n.parent_category_id,
                category_name: n.category_name,
                slug: n.slug,
                display_order: n.display_order,
                description: descJson,
                is_active: n.is_active,
                updated_at: now,
                updated_by: actor
              }
            );
            updatedCount++;
          } else {
            await sheets.insert("ProductCategories", {
              tenant_id: tenantId,
              category_id: n.category_id,
              parent_category_id: n.parent_category_id,
              category_name: n.category_name,
              slug: n.slug,
              display_order: n.display_order,
              description: descJson,
              is_active: n.is_active,
              created_at: now,
              updated_at: now,
              created_by: actor,
              updated_by: actor
            });
            createdCount++;
          }
        }
      } else {
        const existingMap = new Map(existingProducts.map(p => [String(p.product_id), p]));

        for (const item of validRows) {
          const n = item.normalized;
          const prev = existingMap.get(n.product_id);
          const prevDesc = prev ? safeJsonParse(prev.description, {}) : {};
          const descJson = JSON.stringify({
            ...prevDesc,
            ...n.description
          });
          const regJson = JSON.stringify(n.reginal_lang_name);

          if (item.operation === "UPDATE") {
            await sheets.update(
              "Products",
              tenantId,
              { product_id: n.product_id },
              {
                category_id: n.category_id,
                name: n.name,
                reginal_lang_name: regJson,
                price: n.price,
                selling_price: n.selling_price,
                tax_applicable: n.tax_applicable,
                tax_percentage: n.tax_percentage,
                unit_weight: n.unit_weight,
                discounts_offers: n.discounts_offers,
                in_stock: n.in_stock,
                badge: n.badge,
                description: descJson,
                is_active: n.is_active,
                updated_at: now,
                updated_by: actor
              }
            );
            updatedCount++;
          } else {
            await sheets.insert("Products", {
              tenant_id: tenantId,
              product_id: n.product_id,
              category_id: n.category_id,
              name: n.name,
              reginal_lang_name: regJson,
              price: n.price,
              selling_price: n.selling_price,
              tax_applicable: n.tax_applicable,
              tax_percentage: n.tax_percentage,
              unit_weight: n.unit_weight,
              discounts_offers: n.discounts_offers,
              in_stock: n.in_stock,
              badge: n.badge,
              image_url: "",
              description: descJson,
              is_active: n.is_active,
              created_at: now,
              updated_at: now,
              created_by: actor,
              updated_by: actor
            });
            createdCount++;
          }
        }
      }

      return res.status(200).json({
        success: true,
        mode: "import",
        type,
        createdCount,
        updatedCount,
        skippedCount: verification.errorCount
      });
    }

    return res.status(405).json({ success: false, error: "Method not allowed." });
  } catch (err) {
    console.error("Bulk Catalog API Error:", err);
    return res.status(500).json({ success: false, error: err.message || "Internal server error" });
  }
};

