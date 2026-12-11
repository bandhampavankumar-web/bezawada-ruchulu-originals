const { verifyJWT } = require("./crypto");

const ALLOWED_IMAGE_MIMES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
const ALLOWED_IMAGE_EXTS = [".jpeg", ".jpg", ".png", ".webp"];
const MAX_IMAGES_PER_ENTITY = 4;
// Google Sheets has a 50,000-character limit per cell; keep a safe margin.
const MAX_BASE64_CELL_LENGTH = 48000;

/**
 * Safely parse a JSON string or return fallback if invalid/empty.
 */
function safeJsonParse(value, fallback = {}) {
  if (value === null || value === undefined || value === "") return fallback;
  if (typeof value === "object") return value;
  try {
    return JSON.parse(String(value));
  } catch (e) {
    return fallback;
  }
}

/**
 * Verify JWT Bearer token from request headers.
 * Returns decoded session { sub, tenant_id, role, email } or null.
 */
function requireAuth(req) {
  const authHeader = req.headers["authorization"] || "";
  if (!authHeader.startsWith("Bearer ")) {
    return null;
  }
  const token = authHeader.split(" ")[1];
  const session = verifyJWT(token);
  if (!session || !session.sub || !session.tenant_id) {
    return null;
  }
  return session;
}

/**
 * Normalize boolean values coming from Google Sheets or CSVs.
 */
function toBool(val, defaultVal = true) {
  if (val === undefined || val === null || val === "") return defaultVal;
  if (typeof val === "boolean") return val;
  const s = String(val).trim().toLowerCase();
  if (s === "true" || s === "1" || s === "yes") return true;
  if (s === "false" || s === "0" || s === "no") return false;
  return defaultVal;
}

/**
 * Generate a URL-friendly slug or ID segment.
 */
function slugify(str) {
  return String(str || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Build tenant-scoped hierarchical path for future cloud/file storage migration.
 */
function buildHierarchyPath({ tenantId, entityType, entityId, categoryId = "", parentCategoryId = "" }) {
  const parts = [tenantId || "tenant_bro"];
  if (entityType === "category") {
    parts.push("categories");
    if (parentCategoryId) parts.push(parentCategoryId);
    parts.push(entityId);
  } else {
    parts.push("products");
    if (parentCategoryId) parts.push(parentCategoryId);
    if (categoryId) parts.push(categoryId);
    parts.push(entityId);
  }
  return parts.join("/");
}

/**
 * Validate image payload for Option A (Base64 in Media sheet).
 */
function validateMediaPayload({ mimeType, dataUrl, fileName }) {
  const errors = [];
  const normMime = String(mimeType || "").toLowerCase().trim();
  const ext = String(fileName || "").toLowerCase().slice(String(fileName || "").lastIndexOf("."));

  if (!ALLOWED_IMAGE_MIMES.includes(normMime) && !ALLOWED_IMAGE_EXTS.includes(ext)) {
    errors.push("Unsupported image format. Allowed formats: jpeg, jpg, png, webp.");
  }

  if (!dataUrl || typeof dataUrl !== "string" || !dataUrl.startsWith("data:image/")) {
    errors.push("Invalid Base64 image data_url.");
  } else if (dataUrl.length > MAX_BASE64_CELL_LENGTH) {
    errors.push(
      `Compressed image is ${dataUrl.length} characters, exceeding Google Sheets' safe limit of ${MAX_BASE64_CELL_LENGTH} characters. Please use a smaller or more compressed image.`
    );
  }

  return errors;
}

/**
 * Pre-upload Data Verifier for ERP Bulk Import (Categories or Products).
 * Validates every row before committing to Google Sheets.
 */
function verifyCatalogRows(type, rows, existingCategories = [], existingProducts = []) {
  const existingCatMap = new Map(existingCategories.map(c => [String(c.category_id), c]));
  const existingProdMap = new Map(existingProducts.map(p => [String(p.product_id), p]));
  const seenIds = new Set();

  // Also collect category_ids inside the upload itself if importing categories
  const batchCatIds = new Set(
    type === "categories" ? rows.map(r => String(r.category_id || "").trim()).filter(Boolean) : []
  );

  const report = rows.map((rawRow, idx) => {
    const rowNumber = idx + 2; // Row 1 is CSV header
    const errors = [];
    const warnings = [];

    if (type === "categories") {
      const categoryId = String(rawRow.category_id || "").trim();
      const parentId = String(rawRow.parent_category_id || "").trim();
      const categoryName = String(rawRow.category_name || "").trim();
      const slug = String(rawRow.slug || slugify(categoryName)).trim();
      const displayOrder = rawRow.display_order !== undefined && rawRow.display_order !== ""
        ? Number(rawRow.display_order)
        : idx + 1;

      if (!categoryId) errors.push("Missing required field: category_id");
      if (!categoryName) errors.push("Missing required field: category_name");
      if (categoryId && seenIds.has(categoryId)) {
        errors.push(`Duplicate category_id '${categoryId}' in upload file.`);
      }
      if (categoryId) seenIds.add(categoryId);

      if (parentId) {
        if (parentId === categoryId) {
          errors.push("parent_category_id cannot reference itself.");
        } else if (!existingCatMap.has(parentId) && !batchCatIds.has(parentId)) {
          errors.push(`parent_category_id '${parentId}' does not exist.`);
        }
      }

      if (Number.isNaN(displayOrder) || displayOrder < 0) {
        errors.push("display_order must be a non-negative number.");
      }

      const operation = existingCatMap.has(categoryId) ? "UPDATE" : "CREATE";

      return {
        rowNumber,
        id: categoryId,
        name: categoryName,
        operation,
        valid: errors.length === 0,
        errors,
        warnings,
        normalized: {
          category_id: categoryId,
          parent_category_id: parentId,
          category_name: categoryName,
          slug,
          display_order: Number.isNaN(displayOrder) ? 1 : displayOrder,
          subtitle: String(rawRow.subtitle || "").trim(),
          tags: String(rawRow.tags || "").split(",").map(s => s.trim()).filter(Boolean),
          is_active: toBool(rawRow.is_active, true)
        }
      };
    }

    // Products verification
    const productId = String(rawRow.product_id || "").trim();
    const categoryId = String(rawRow.category_id || "").trim();
    const name = String(rawRow.name || "").trim();
    const price = Number(rawRow.price);
    const unitWeight = String(rawRow.unit_weight || "").trim();

    if (!productId) errors.push("Missing required field: product_id");
    if (!categoryId) errors.push("Missing required field: category_id");
    if (!name) errors.push("Missing required field: name");

    if (productId && seenIds.has(productId)) {
      errors.push(`Duplicate product_id '${productId}' in upload file.`);
    }
    if (productId) seenIds.add(productId);

    if (categoryId && !existingCatMap.has(categoryId)) {
      errors.push(`category_id '${categoryId}' does not exist in ProductCategories.`);
    }

    if (rawRow.price === undefined || rawRow.price === "" || Number.isNaN(price) || price < 0) {
      errors.push("price must be a valid non-negative number.");
    }

    if (!unitWeight) {
      warnings.push("unit_weight is empty (e.g., 100g, 250g).");
    }

    // Parse flat variant columns if provided (e.g., variant_weights="100g|250g", variant_prices="99|229")
    const vWeights = String(rawRow.variant_weights || "").split("|").map(s => s.trim()).filter(Boolean);
    const vPrices = String(rawRow.variant_prices || "").split("|").map(s => s.trim()).filter(Boolean);
    const variants = [];
    if (vWeights.length > 0) {
      if (vWeights.length !== vPrices.length) {
        errors.push("variant_weights and variant_prices must have the same number of '|' separated entries.");
      } else {
        for (let i = 0; i < vWeights.length; i++) {
          const vp = Number(vPrices[i]);
          if (Number.isNaN(vp) || vp < 0) {
            errors.push(`Invalid variant price '${vPrices[i]}' for weight '${vWeights[i]}'.`);
          } else {
            variants.push({
              id: `${productId}-${slugify(vWeights[i])}`,
              weight: vWeights[i],
              price: vp
            });
          }
        }
      }
    }

    const regionalLang = {};
    if (rawRow.te_name) regionalLang.te = String(rawRow.te_name).trim();
    if (rawRow.hi_name) regionalLang.hi = String(rawRow.hi_name).trim();
    if (rawRow.ta_name) regionalLang.ta = String(rawRow.ta_name).trim();
    if (rawRow.kn_name) regionalLang.kn = String(rawRow.kn_name).trim();

    const operation = existingProdMap.has(productId) ? "UPDATE" : "CREATE";

    return {
      rowNumber,
      id: productId,
      name,
      operation,
      valid: errors.length === 0,
      errors,
      warnings,
      normalized: {
        product_id: productId,
        category_id: categoryId,
        name,
        reginal_lang_name: regionalLang,
        price: Number.isNaN(price) ? 0 : price,
        selling_price: rawRow.selling_price !== undefined && rawRow.selling_price !== "" ? Number(rawRow.selling_price) : (Number.isNaN(price) ? 0 : price),
        tax_applicable: toBool(rawRow.tax_applicable, false),
        tax_percentage: String(rawRow.tax_percentage || "").trim(),
        unit_weight: unitWeight,
        discounts_offers: String(rawRow.discounts_offers || "").trim(),
        in_stock: toBool(rawRow.in_stock, true),
        badge: String(rawRow.badge || "").trim(),
        is_active: toBool(rawRow.is_active, true),
        description: {
          short_desc: String(rawRow.short_desc || "").trim(),
          ingredients: String(rawRow.ingredients || "").split(",").map(s => s.trim()).filter(Boolean),
          variants,
          serving_tip: String(rawRow.serving_tip || "").trim(),
          dietary: {
            vegan: toBool(rawRow.is_vegan, true),
            no_preservatives: toBool(rawRow.no_preservatives, true)
          }
        }
      }
    };
  });

  const validCount = report.filter(r => r.valid).length;
  const errorCount = report.length - validCount;

  return {
    totalRows: report.length,
    validCount,
    errorCount,
    canImport: errorCount === 0 && report.length > 0,
    rows: report
  };
}

module.exports = {
  ALLOWED_IMAGE_MIMES,
  ALLOWED_IMAGE_EXTS,
  MAX_IMAGES_PER_ENTITY,
  MAX_BASE64_CELL_LENGTH,
  safeJsonParse,
  requireAuth,
  toBool,
  slugify,
  buildHierarchyPath,
  validateMediaPayload,
  verifyCatalogRows
};

