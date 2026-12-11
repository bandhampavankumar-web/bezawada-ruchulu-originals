// Bezawada Ruchulu Originals - Catalog Management Studio

const TOKEN_KEY = "bro-auth-token";
const TENANT_ID = "tenant_bro";
const ALLOWED_MIMES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
const MAX_IMAGES = 4;
const MAX_DATA_URL_LEN = 46000;

let state = {
  user: null,
  categories: [],
  products: [],
  taxSlabs: [],
  activeCatMedia: [],
  activeProdMedia: [],
  parsedCsvRows: [],
  lastVerification: null
};

// ---------------- UTILITIES ----------------

function getToken() {
  return localStorage.getItem(TOKEN_KEY) || "";
}

function showToast(msg, isError = false) {
  const el = document.getElementById("studioToast");
  if (!el) return;
  el.textContent = msg;
  el.className = "toast-banner" + (isError ? " error" : "");
  el.style.display = "block";
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    el.style.display = "none";
  }, 3800);
}

async function apiFetch(url, options = {}) {
  const token = getToken();
  const headers = {
    "x-tenant-id": TENANT_ID,
    ...(options.headers || {})
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  if (options.body && !(options.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch(url, { ...options, headers });
  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

function slugify(str) {
  return String(str || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Compress an uploaded image (jpeg/jpg/png/webp) in the browser to stay safely
 * under Google Sheets' 50,000-character cell limit.
 */
function compressImageToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const ext = file.name.split(".").pop().toLowerCase();
    if (!ALLOWED_MIMES.includes(file.type.toLowerCase()) && !["jpeg", "jpg", "png", "webp"].includes(ext)) {
      return reject(new Error("Only jpeg, jpg, png, and webp images are accepted."));
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image file."));
      img.onload = () => {
        const maxDim = 640;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);

        // Prefer WebP for best compression; fallback to JPEG
        const targetMime = file.type === "image/png" ? "image/webp" : (file.type === "image/webp" ? "image/webp" : "image/jpeg");
        let quality = 0.78;
        let dataUrl = canvas.toDataURL(targetMime, quality);

        while (dataUrl.length > MAX_DATA_URL_LEN && quality > 0.25) {
          quality -= 0.12;
          dataUrl = canvas.toDataURL("image/jpeg", quality);
        }

        if (dataUrl.length > MAX_DATA_URL_LEN) {
          return reject(new Error("Image is still too large after compression. Please use a smaller image."));
        }

        resolve({
          dataUrl,
          mimeType: dataUrl.startsWith("data:image/webp") ? "image/webp" : "image/jpeg",
          fileName: file.name
        });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

// ---------------- AUTHENTICATION & ACCESS CONTROL ----------------

async function initAuthSession() {
  const token = getToken();
  const gate = document.getElementById("authGateSection");
  const workspace = document.getElementById("studioWorkspace");

  if (!token) {
    gate.style.display = "block";
    workspace.style.display = "none";
    if (typeof window.reloadAppNavMenu === "function") window.reloadAppNavMenu();
    return;
  }

  try {
    const data = await apiFetch("/api/auth/me");
    const role = (data.user && data.user.role) || "customer";

    if (role !== "tenant_admin" && role !== "admin") {
      gate.style.display = "block";
      gate.innerHTML = `
        <h2 class="studio-card-title">Admin Access Required</h2>
        <p style="font-size: 14px; color: #4b554e; margin-bottom: 16px;">
          You are signed in as <strong>${data.user.name}</strong> (${role}). Only tenant administrators can access the Catalog Management Studio.
        </p>
        <a href="index.html" class="btn btn-primary" style="width: 100%; text-align:center; display:block; text-decoration:none;">
          ← Return to Storefront
        </a>
      `;
      workspace.style.display = "none";
      if (typeof window.reloadAppNavMenu === "function") window.reloadAppNavMenu();
      return;
    }

    state.user = data.user;
    gate.style.display = "none";
    workspace.style.display = "block";
    if (typeof window.reloadAppNavMenu === "function") window.reloadAppNavMenu();
    await loadAllCatalogData();
  } catch (err) {
    localStorage.removeItem(TOKEN_KEY);
    gate.style.display = "block";
    workspace.style.display = "none";
    if (typeof window.reloadAppNavMenu === "function") window.reloadAppNavMenu();
  }
}

document.getElementById("studioLoginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = document.getElementById("studioLoginBtn");
  btn.disabled = true;
  btn.textContent = "Signing in...";

  try {
    const email = document.getElementById("studioEmail").value.trim();
    const password = document.getElementById("studioPassword").value;
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-tenant-id": TENANT_ID },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();
    if (!res.ok || !data.success || !data.token) {
      throw new Error(data.error || "Invalid credentials.");
    }
    localStorage.setItem(TOKEN_KEY, data.token);
    if (data.user) {
      localStorage.setItem("bro-user-profile", JSON.stringify(data.user));
    }
    showToast("Signed in successfully!");
    if (typeof window.reloadAppNavMenu === "function") window.reloadAppNavMenu();
    await initAuthSession();
  } catch (err) {
    showToast(err.message, true);
  } finally {
    btn.disabled = false;
    btn.textContent = "Sign In to Studio";
  }
});

// ---------------- TABS ----------------

document.querySelectorAll(".studio-tab-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".studio-tab-btn").forEach(b => b.classList.remove("active"));
    document.querySelectorAll(".studio-tab-panel").forEach(p => (p.style.display = "none"));
    btn.classList.add("active");
    document.getElementById(btn.dataset.tab).style.display = "block";
  });
});

// ---------------- LOAD DATA ----------------

async function loadAllCatalogData() {
  await Promise.all([loadCategories(), loadProducts(), loadTaxPercentages()]);
}

async function loadCategories() {
  try {
    const data = await apiFetch("/api/catalog/categories?includeInactive=true");
    state.categories = data.categories || [];
    renderCategoriesTable();
    populateCategoryDropdowns();
  } catch (err) {
    showToast("Error loading categories: " + err.message, true);
  }
}

async function loadProducts() {
  try {
    const data = await apiFetch("/api/catalog/products?includeInactive=true");
    state.products = data.products || [];
    renderProductsTable();
  } catch (err) {
    showToast("Error loading products: " + err.message, true);
  }
}

async function loadTaxPercentages() {
  try {
    const data = await apiFetch("/api/utilities?key=tax_percentage");
    state.taxSlabs = data.utilities || [];
    populateTaxDropdown();
  } catch (err) {
    console.warn("Could not load tax percentages from utilities:", err.message);
  }
}

function populateTaxDropdown(selectedVal = "") {
  const select = document.getElementById("prodTaxPercentSelect");
  if (!select) return;
  select.innerHTML = '<option value="">-- Select Tax Percentage --</option>';
  state.taxSlabs.forEach(util => {
    const opt = document.createElement("option");
    opt.value = util.value2;
    opt.textContent = `${util.value} - ${util.value2}`;
    if (selectedVal && (String(util.value2) === String(selectedVal) || String(util.value) === String(selectedVal))) {
      opt.selected = true;
    }
    select.appendChild(opt);
  });
}

function populateCategoryDropdowns() {
  const parentSelect = document.getElementById("catParentSelect");
  const prodCatSelect = document.getElementById("prodCategorySelect");
  const currentCatId = document.getElementById("catIdInput").value;

  parentSelect.innerHTML = '<option value="">-- Top-Level Category --</option>';
  prodCatSelect.innerHTML = '<option value="">-- Select Category --</option>';

  const catMap = new Map(state.categories.map(c => [c.category_id, c]));

  state.categories.forEach(c => {
    // Only allow top-level categories as parents (and not self)
    if (!c.parent_category_id && c.category_id !== currentCatId) {
      const opt = document.createElement("option");
      opt.value = c.category_id;
      opt.textContent = c.category_name;
      parentSelect.appendChild(opt);
    }

    const prodOpt = document.createElement("option");
    prodOpt.value = c.category_id;
    const parent = c.parent_category_id ? catMap.get(c.parent_category_id) : null;
    prodOpt.textContent = parent ? `${parent.category_name} → ${c.category_name}` : c.category_name;
    prodCatSelect.appendChild(prodOpt);
  });
}

// ---------------- CATEGORIES CRUD & MEDIA ----------------

function renderCategoriesTable() {
  const tbody = document.getElementById("categoriesTableBody");
  if (state.categories.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" style="color:#666;">No categories yet. Create your first category on the left.</td></tr>';
    return;
  }

  // Sort parent categories, with subcategories nested right underneath
  const parents = state.categories.filter(c => !c.parent_category_id);
  const children = state.categories.filter(c => c.parent_category_id);
  const ordered = [];
  parents.forEach(p => {
    ordered.push({ ...p, isSub: false });
    children.filter(ch => ch.parent_category_id === p.category_id).forEach(ch => {
      ordered.push({ ...ch, isSub: true });
    });
  });
  // Any orphan subcategories
  children.filter(ch => !parents.some(p => p.category_id === ch.parent_category_id)).forEach(ch => {
    ordered.push({ ...ch, isSub: true });
  });

  tbody.innerHTML = ordered.map(c => `
    <tr>
      <td>
        ${c.main_image_url ? `<img src="${c.main_image_url}" class="thumb-sm" alt="">` : '<div class="thumb-sm"></div>'}
      </td>
      <td>
        <div style="font-weight:600; padding-left:${c.isSub ? "18px" : "0"};">
          ${c.isSub ? "↳ " : ""}${c.category_name}
        </div>
        <div style="font-size:11px; color:#5e6b61;">${c.category_id} • ${c.media.length}/4 pics</div>
      </td>
      <td>${c.display_order}</td>
      <td>
        <span class="badge-pill ${c.is_active ? "badge-ok" : "badge-warn"}">
          ${c.is_active ? "Active" : "Hidden"}
        </span>
      </td>
      <td>
        <button class="btn-mini" onclick="editCategory('${c.category_id}')">Edit</button>
        <button class="btn-mini danger" onclick="deleteCategory('${c.category_id}')">Del</button>
      </td>
    </tr>
  `).join("");
}

document.getElementById("catNameInput").addEventListener("input", (e) => {
  if (!document.getElementById("catIdInput").value) {
    document.getElementById("catSlugInput").value = slugify(e.target.value);
  }
});

document.getElementById("resetCatFormBtn").addEventListener("click", resetCategoryForm);
document.getElementById("refreshCatsBtn").addEventListener("click", loadCategories);

function resetCategoryForm() {
  document.getElementById("categoryForm").reset();
  document.getElementById("catIdInput").value = "";
  document.getElementById("catNameInput").value = "";
  document.getElementById("catSlugInput").value = "";
  document.getElementById("catParentSelect").value = "";
  document.getElementById("catOrderInput").value = 1;
  document.getElementById("catSubtitleInput").value = "";
  document.getElementById("catTagsInput").value = "";
  document.getElementById("catActiveInput").checked = true;
  document.getElementById("catFormTitle").textContent = "Create / Edit Category";
  document.getElementById("catMediaHint").style.display = "block";
  document.getElementById("catMediaControls").style.display = "none";
  state.activeCatMedia = [];
  renderMediaGallery("category", []);
}

window.editCategory = function (catId) {
  const c = state.categories.find(x => x.category_id === catId);
  if (!c) return;
  document.getElementById("catIdInput").value = c.category_id;
  document.getElementById("catNameInput").value = c.category_name;
  document.getElementById("catSlugInput").value = c.slug || "";
  document.getElementById("catOrderInput").value = c.display_order || 1;
  document.getElementById("catSubtitleInput").value = (c.description && c.description.subtitle) || "";
  document.getElementById("catTagsInput").value = (c.description && Array.isArray(c.description.tags)) ? c.description.tags.join(", ") : "";
  document.getElementById("catActiveInput").checked = c.is_active;
  populateCategoryDropdowns();
  document.getElementById("catParentSelect").value = c.parent_category_id || "";
  document.getElementById("catFormTitle").textContent = `Editing: ${c.category_name}`;

  document.getElementById("catMediaHint").style.display = "none";
  document.getElementById("catMediaControls").style.display = "block";
  state.activeCatMedia = c.media || [];
  renderMediaGallery("category", state.activeCatMedia);
};

window.deleteCategory = async function (catId) {
  if (!confirm(`Delete category '${catId}' and its images?`)) return;
  try {
    await apiFetch(`/api/catalog/categories?category_id=${encodeURIComponent(catId)}`, { method: "DELETE" });
    showToast("Category deleted.");
    if (document.getElementById("catIdInput").value === catId) resetCategoryForm();
    await loadCategories();
  } catch (err) {
    showToast(err.message, true);
  }
};

document.getElementById("categoryForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = document.getElementById("saveCatBtn");
  btn.disabled = true;
  btn.textContent = "Saving...";

  try {
    const payload = {
      category_id: document.getElementById("catIdInput").value || undefined,
      category_name: document.getElementById("catNameInput").value.trim(),
      slug: document.getElementById("catSlugInput").value.trim(),
      parent_category_id: document.getElementById("catParentSelect").value,
      display_order: Number(document.getElementById("catOrderInput").value) || 1,
      subtitle: document.getElementById("catSubtitleInput").value.trim(),
      tags: document.getElementById("catTagsInput").value,
      is_active: document.getElementById("catActiveInput").checked
    };
    const res = await apiFetch("/api/catalog/categories", {
      method: "POST",
      body: JSON.stringify(payload)
    });
    showToast(`Category ${res.operation === "UPDATE" ? "updated" : "created"}!`);
    await loadCategories();
    resetCategoryForm();
  } catch (err) {
    showToast(err.message, true);
  } finally {
    btn.disabled = false;
    btn.textContent = "Save Category";
  }
});

// ---------------- PRODUCTS CRUD & MEDIA ----------------

function addVariantRow(weight = "", price = "") {
  const container = document.getElementById("variantsContainer");
  const row = document.createElement("div");
  row.className = "variant-row";
  row.innerHTML = `
    <input type="text" class="f-input var-weight" placeholder="Weight (e.g. 250g)" value="${weight}">
    <input type="number" class="f-input var-price" placeholder="Price (₹)" min="0" value="${price}">
    <button type="button" class="btn-mini danger" onclick="this.parentElement.remove()">✕</button>
  `;
  container.appendChild(row);
}

document.getElementById("addVariantBtn").addEventListener("click", () => addVariantRow());
document.getElementById("resetProdFormBtn").addEventListener("click", resetProductForm);
document.getElementById("refreshProdsBtn").addEventListener("click", loadProducts);
document.getElementById("prodSearchInput").addEventListener("input", renderProductsTable);

const prodTaxCheckbox = document.getElementById("prodTaxApplicableInput");
const prodTaxDropdownGroup = document.getElementById("taxDropdownGroup");
if (prodTaxCheckbox && prodTaxDropdownGroup) {
  prodTaxCheckbox.addEventListener("change", () => {
    prodTaxDropdownGroup.style.display = prodTaxCheckbox.checked ? "block" : "none";
    if (!prodTaxCheckbox.checked) {
      const select = document.getElementById("prodTaxPercentSelect");
      if (select) select.value = "";
    }
  });
}

function resetProductForm() {
  document.getElementById("productForm").reset();
  document.getElementById("prodIdInput").value = "";
  document.getElementById("prodNameInput").value = "";
  document.getElementById("prodCategorySelect").value = "";
  document.getElementById("prodPriceInput").value = "";
  const sellingInput = document.getElementById("prodSellingPriceInput");
  if (sellingInput) sellingInput.value = "";
  if (prodTaxCheckbox) prodTaxCheckbox.checked = false;
  if (prodTaxDropdownGroup) prodTaxDropdownGroup.style.display = "none";
  const taxSelect = document.getElementById("prodTaxPercentSelect");
  if (taxSelect) taxSelect.value = "";
  document.getElementById("prodWeightInput").value = "";
  document.getElementById("prodBadgeInput").value = "";
  document.getElementById("prodStockInput").checked = true;
  document.getElementById("prodActiveInput").checked = true;

  const langTe = document.getElementById("langTeInput");
  if (langTe) langTe.value = "";
  const langHi = document.getElementById("langHiInput");
  if (langHi) langHi.value = "";
  const langTa = document.getElementById("langTaInput");
  if (langTa) langTa.value = "";
  const langKn = document.getElementById("langKnInput");
  if (langKn) langKn.value = "";

  const sDesc = document.getElementById("prodShortDescInput");
  if (sDesc) sDesc.value = "";
  const sIng = document.getElementById("prodIngredientsInput");
  if (sIng) sIng.value = "";
  const sTip = document.getElementById("prodTipInput");
  if (sTip) sTip.value = "";
  const vegan = document.getElementById("prodVeganInput");
  if (vegan) vegan.checked = true;
  const noPreserv = document.getElementById("prodNoPreservInput");
  if (noPreserv) noPreserv.checked = true;

  document.getElementById("variantsContainer").innerHTML = "";
  document.getElementById("prodFormTitle").textContent = "Create / Edit Product";
  document.getElementById("prodMediaHint").style.display = "block";
  document.getElementById("prodMediaControls").style.display = "none";
  state.activeProdMedia = [];
  renderMediaGallery("product", []);
}

function renderProductsTable() {
  const tbody = document.getElementById("productsTableBody");
  const term = (document.getElementById("prodSearchInput").value || "").toLowerCase().trim();
  const catMap = new Map(state.categories.map(c => [c.category_id, c.category_name]));

  const filtered = state.products.filter(
    p => !term || p.name.toLowerCase().includes(term) || p.product_id.toLowerCase().includes(term)
  );

  if (filtered.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" style="color:#666;">No products found.</td></tr>';
    return;
  }

  tbody.innerHTML = filtered.map(p => `
    <tr>
      <td>
        ${p.image_url ? `<img src="${p.image_url}" class="thumb-sm" alt="">` : '<div class="thumb-sm"></div>'}
      </td>
      <td>
        <div style="font-weight:600;">${p.name}</div>
        <div style="font-size:11px; color:#5e6b61;">
          ${p.product_id} • ${p.unit_weight || "—"} • ${p.media.length}/4 pics
        </div>
      </td>
      <td>${catMap.get(p.category_id) || p.category_id}</td>
      <td>
        <div>
          ${p.selling_price !== undefined && p.selling_price !== null && Number(p.selling_price) < Number(p.price) ? `
            <span style="font-weight:700; color:#0b2e17;">₹${p.selling_price}</span>
            <span style="font-size:11px; text-decoration:line-through; color:#888; margin-left:4px;">₹${p.price}</span>
          ` : `
            <span style="font-weight:700; color:#0b2e17;">₹${p.selling_price || p.price}</span>
          `}
        </div>
        <div style="margin-top:4px; display:flex; gap:4px; align-items:center; flex-wrap:wrap;">
          <span class="badge-pill ${p.in_stock ? "badge-ok" : "badge-err"}">${p.in_stock ? "In Stock" : "Out"}</span>
          ${p.tax_applicable ? `<span class="badge-pill" style="background:#e8f4fd; color:#0b5394; border:1px solid #c2e0f9;">GST ${p.tax_percentage || ""}</span>` : ""}
        </div>
      </td>
      <td>
        <button class="btn-mini" onclick="editProduct('${p.product_id}')">Edit</button>
        <button class="btn-mini danger" onclick="deleteProduct('${p.product_id}')">Del</button>
      </td>
    </tr>
  `).join("");
}

window.editProduct = function (prodId) {
  const p = state.products.find(x => x.product_id === prodId);
  if (!p) return;
  document.getElementById("prodIdInput").value = p.product_id;
  document.getElementById("prodNameInput").value = p.name;
  document.getElementById("prodCategorySelect").value = p.category_id;
  document.getElementById("prodPriceInput").value = p.price;

  const sellingInput = document.getElementById("prodSellingPriceInput");
  if (sellingInput) {
    const sellingPrice = (p.selling_price !== undefined && p.selling_price !== null && p.selling_price !== "") ? p.selling_price : p.price;
    sellingInput.value = sellingPrice;
  }

  const isTaxApplicable = Boolean(p.tax_applicable);
  const taxCheck = document.getElementById("prodTaxApplicableInput");
  const taxGroup = document.getElementById("taxDropdownGroup");
  if (taxCheck) taxCheck.checked = isTaxApplicable;
  if (taxGroup) taxGroup.style.display = isTaxApplicable ? "block" : "none";
  populateTaxDropdown(p.tax_percentage || "");

  document.getElementById("prodWeightInput").value = p.unit_weight || "";
  document.getElementById("prodBadgeInput").value = p.badge || "";
  document.getElementById("prodStockInput").checked = p.in_stock;
  document.getElementById("prodActiveInput").checked = p.is_active;

  const reg = p.reginal_lang_name || {};
  document.getElementById("langTeInput").value = reg.te || "";
  document.getElementById("langHiInput").value = reg.hi || "";
  document.getElementById("langTaInput").value = reg.ta || "";
  document.getElementById("langKnInput").value = reg.kn || "";

  const desc = p.description || {};
  document.getElementById("prodShortDescInput").value = desc.short_desc || "";
  document.getElementById("prodIngredientsInput").value = Array.isArray(desc.ingredients) ? desc.ingredients.join(", ") : "";
  document.getElementById("prodTipInput").value = desc.serving_tip || "";
  document.getElementById("prodVeganInput").checked = desc.dietary ? Boolean(desc.dietary.vegan) : true;
  document.getElementById("prodNoPreservInput").checked = desc.dietary ? Boolean(desc.dietary.no_preservatives) : true;

  const vc = document.getElementById("variantsContainer");
  vc.innerHTML = "";
  if (Array.isArray(desc.variants)) {
    desc.variants.forEach(v => addVariantRow(v.weight, v.price));
  }

  document.getElementById("prodFormTitle").textContent = `Editing: ${p.name}`;
  document.getElementById("prodMediaHint").style.display = "none";
  document.getElementById("prodMediaControls").style.display = "block";
  state.activeProdMedia = p.media || [];
  renderMediaGallery("product", state.activeProdMedia);
};

window.deleteProduct = async function (prodId) {
  if (!confirm(`Delete product '${prodId}' and its images?`)) return;
  try {
    await apiFetch(`/api/catalog/products?product_id=${encodeURIComponent(prodId)}`, { method: "DELETE" });
    showToast("Product deleted.");
    if (document.getElementById("prodIdInput").value === prodId) resetProductForm();
    await loadProducts();
  } catch (err) {
    showToast(err.message, true);
  }
};

document.getElementById("productForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = document.getElementById("saveProdBtn");
  btn.disabled = true;
  btn.textContent = "Saving...";

  try {
    const prodId = document.getElementById("prodIdInput").value || undefined;
    const reginalLang = {};
    const te = document.getElementById("langTeInput").value.trim();
    const hi = document.getElementById("langHiInput").value.trim();
    const ta = document.getElementById("langTaInput").value.trim();
    const kn = document.getElementById("langKnInput").value.trim();
    if (te) reginalLang.te = te;
    if (hi) reginalLang.hi = hi;
    if (ta) reginalLang.ta = ta;
    if (kn) reginalLang.kn = kn;

    const variants = [];
    document.querySelectorAll("#variantsContainer .variant-row").forEach(row => {
      const w = row.querySelector(".var-weight").value.trim();
      const pr = Number(row.querySelector(".var-price").value);
      if (w && !Number.isNaN(pr)) {
        variants.push({ weight: w, price: pr });
      }
    });

    const price = Number(document.getElementById("prodPriceInput").value);
    const sellingPriceVal = document.getElementById("prodSellingPriceInput") ? document.getElementById("prodSellingPriceInput").value : "";
    const sellingPrice = sellingPriceVal !== "" ? Number(sellingPriceVal) : price;
    const taxCheck = document.getElementById("prodTaxApplicableInput");
    const taxApplicable = taxCheck ? taxCheck.checked : false;
    const taxSelect = document.getElementById("prodTaxPercentSelect");
    const taxPercentage = (taxApplicable && taxSelect) ? taxSelect.value.trim() : "";

    const payload = {
      product_id: prodId,
      name: document.getElementById("prodNameInput").value.trim(),
      category_id: document.getElementById("prodCategorySelect").value,
      price: price,
      selling_price: sellingPrice,
      tax_applicable: taxApplicable,
      tax_percentage: taxPercentage,
      unit_weight: document.getElementById("prodWeightInput").value.trim(),
      badge: document.getElementById("prodBadgeInput").value.trim(),
      in_stock: document.getElementById("prodStockInput").checked,
      is_active: document.getElementById("prodActiveInput").checked,
      reginal_lang_name: reginalLang,
      description: {
        short_desc: document.getElementById("prodShortDescInput").value.trim(),
        ingredients: document.getElementById("prodIngredientsInput").value
          .split(",").map(s => s.trim()).filter(Boolean),
        variants,
        serving_tip: document.getElementById("prodTipInput").value.trim(),
        dietary: {
          vegan: document.getElementById("prodVeganInput").checked,
          no_preservatives: document.getElementById("prodNoPreservInput").checked
        }
      }
    };

    const res = await apiFetch("/api/catalog/products", {
      method: "POST",
      body: JSON.stringify(payload)
    });
    showToast(`Product ${res.operation === "UPDATE" ? "updated" : "created"}!`);
    await loadProducts();
    resetProductForm();
  } catch (err) {
    showToast(err.message, true);
  } finally {
    btn.disabled = false;
    btn.textContent = "Save Product";
  }
});

// ---------------- MEDIA GALLERY (MAX 4 + MAIN PIC) ----------------

function renderMediaGallery(entityType, mediaList) {
  const galleryId = entityType === "category" ? "catMediaGallery" : "prodMediaGallery";
  const countId = entityType === "category" ? "catImageCount" : "prodImageCount";
  const gallery = document.getElementById(galleryId);
  const countEl = document.getElementById(countId);

  countEl.textContent = `${mediaList.length} / ${MAX_IMAGES}`;
  gallery.innerHTML = mediaList.map(m => `
    <div class="media-slot ${m.is_main ? "is-main" : ""}">
      <img src="${m.url}" alt="${m.file_name}">
      <div class="media-slot-actions">
        <button type="button" class="btn-mini ${m.is_main ? "main-active" : ""}"
          onclick="setMainMedia('${entityType}', '${m.entity_id || ""}', '${m.media_id}')">
          ${m.is_main ? "★ Main" : "Set Main"}
        </button>
        <button type="button" class="btn-mini danger" onclick="deleteMedia('${entityType}', '${m.media_id}')">✕</button>
      </div>
    </div>
  `).join("");
}

async function handleImageUpload(entityType, file) {
  const entityId = entityType === "category"
    ? document.getElementById("catIdInput").value
    : document.getElementById("prodIdInput").value;

  if (!entityId) {
    showToast(`Please save the ${entityType} first.`, true);
    return;
  }

  const currentList = entityType === "category" ? state.activeCatMedia : state.activeProdMedia;
  if (currentList.length >= MAX_IMAGES) {
    showToast(`Maximum ${MAX_IMAGES} images allowed per ${entityType}.`, true);
    return;
  }

  try {
    showToast("Compressing & uploading image...");
    const { dataUrl, mimeType, fileName } = await compressImageToDataUrl(file);
    await apiFetch("/api/catalog/media", {
      method: "POST",
      body: JSON.stringify({
        action: "upload",
        entity_type: entityType,
        entity_id: entityId,
        file_name: fileName,
        mime_type: mimeType,
        data_url: dataUrl,
        is_main: currentList.length === 0
      })
    });
    showToast("Image uploaded!");
    if (entityType === "category") {
      await loadCategories();
      window.editCategory(entityId);
    } else {
      await loadProducts();
      window.editProduct(entityId);
    }
  } catch (err) {
    showToast(err.message, true);
  }
}

document.getElementById("catImageInput").addEventListener("change", (e) => {
  if (e.target.files[0]) handleImageUpload("category", e.target.files[0]);
  e.target.value = "";
});

document.getElementById("prodImageInput").addEventListener("change", (e) => {
  if (e.target.files[0]) handleImageUpload("product", e.target.files[0]);
  e.target.value = "";
});

window.setMainMedia = async function (entityType, _unused, mediaId) {
  const entityId = entityType === "category"
    ? document.getElementById("catIdInput").value
    : document.getElementById("prodIdInput").value;

  try {
    await apiFetch("/api/catalog/media", {
      method: "POST",
      body: JSON.stringify({
        action: "set_main",
        entity_type: entityType,
        entity_id: entityId,
        media_id: mediaId
      })
    });
    showToast("Main pic updated!");
    if (entityType === "category") {
      await loadCategories();
      window.editCategory(entityId);
    } else {
      await loadProducts();
      window.editProduct(entityId);
    }
  } catch (err) {
    showToast(err.message, true);
  }
};

window.deleteMedia = async function (entityType, mediaId) {
  if (!confirm("Remove this image?")) return;
  const entityId = entityType === "category"
    ? document.getElementById("catIdInput").value
    : document.getElementById("prodIdInput").value;

  try {
    await apiFetch(`/api/catalog/media?media_id=${encodeURIComponent(mediaId)}`, { method: "DELETE" });
    showToast("Image removed.");
    if (entityType === "category") {
      await loadCategories();
      window.editCategory(entityId);
    } else {
      await loadProducts();
      window.editProduct(entityId);
    }
  } catch (err) {
    showToast(err.message, true);
  }
};

// ---------------- ERP BULK UPLOAD & DATA VERIFIER ----------------

function parseCsvText(csvText) {
  const lines = [];
  let row = [];
  let cur = "";
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    const next = csvText[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        row.push(cur);
        cur = "";
      } else if (ch === "\r" && next === "\n") {
        row.push(cur);
        lines.push(row);
        row = [];
        cur = "";
        i++;
      } else if (ch === "\n") {
        row.push(cur);
        lines.push(row);
        row = [];
        cur = "";
      } else {
        cur += ch;
      }
    }
  }
  if (cur.length > 0 || row.length > 0) {
    row.push(cur);
    lines.push(row);
  }

  if (lines.length < 2) return [];
  const headers = lines[0].map(h => h.trim());
  return lines
    .slice(1)
    .filter(r => r.some(cell => cell.trim() !== ""))
    .map(r => {
      const obj = {};
      headers.forEach((h, idx) => {
        obj[h] = r[idx] !== undefined ? r[idx].trim() : "";
      });
      return obj;
    });
}

document.getElementById("downloadTemplateBtn").addEventListener("click", () => {
  const type = document.getElementById("bulkTypeSelect").value;
  window.location.href = `/api/catalog/bulk?action=template&type=${encodeURIComponent(type)}`;
});

document.getElementById("bulkCsvInput").addEventListener("change", (e) => {
  const file = e.target.files[0];
  document.getElementById("commitBulkBtn").disabled = true;
  document.getElementById("bulkReportBox").style.display = "none";

  if (!file) {
    document.getElementById("verifyBulkBtn").disabled = true;
    state.parsedCsvRows = [];
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    state.parsedCsvRows = parseCsvText(reader.result);
    document.getElementById("verifyBulkBtn").disabled = state.parsedCsvRows.length === 0;
    showToast(`Parsed ${state.parsedCsvRows.length} row(s) from CSV. Click 'Run Data Verifier'.`);
  };
  reader.readAsText(file);
});

document.getElementById("verifyBulkBtn").addEventListener("click", async () => {
  const btn = document.getElementById("verifyBulkBtn");
  const type = document.getElementById("bulkTypeSelect").value;
  btn.disabled = true;
  btn.textContent = "Verifying...";

  try {
    const res = await apiFetch("/api/catalog/bulk", {
      method: "POST",
      body: JSON.stringify({ type, mode: "verify", rows: state.parsedCsvRows })
    });
    state.lastVerification = res.verification;
    renderBulkReport(res.verification);
    document.getElementById("commitBulkBtn").disabled = !res.verification.canImport;
    showToast(
      res.verification.canImport
        ? `Verification passed! ${res.verification.validCount} row(s) ready to commit.`
        : `Found ${res.verification.errorCount} error(s). Please review below.`,
      !res.verification.canImport
    );
  } catch (err) {
    showToast(err.message, true);
  } finally {
    btn.disabled = false;
    btn.textContent = "Run Data Verifier";
  }
});

function renderBulkReport(v) {
  document.getElementById("bulkReportBox").style.display = "block";
  document.getElementById("bulkSummaryBadges").innerHTML = `
    <span class="badge-pill badge-ok">Total: ${v.totalRows}</span>
    <span class="badge-pill badge-ok">Valid: ${v.validCount}</span>
    <span class="badge-pill ${v.errorCount > 0 ? "badge-err" : "badge-ok"}">Errors: ${v.errorCount}</span>
  `;

  document.getElementById("bulkReportBody").innerHTML = v.rows.map(r => `
    <tr>
      <td>${r.rowNumber}</td>
      <td><code>${r.id || "—"}</code></td>
      <td>${r.name || "—"}</td>
      <td><span class="badge-pill badge-warn">${r.operation}</span></td>
      <td>
        <span class="badge-pill ${r.valid ? "badge-ok" : "badge-err"}">
          ${r.valid ? "PASS" : "ERROR"}
        </span>
      </td>
      <td style="font-size:12px;">
        ${r.errors.length > 0 ? `<div style="color:#991b1b;">${r.errors.join("; ")}</div>` : ""}
        ${r.warnings.length > 0 ? `<div style="color:#92400e;">⚠ ${r.warnings.join("; ")}</div>` : ""}
        ${r.errors.length === 0 && r.warnings.length === 0 ? "Ready" : ""}
      </td>
    </tr>
  `).join("");
}

document.getElementById("commitBulkBtn").addEventListener("click", async () => {
  const btn = document.getElementById("commitBulkBtn");
  const type = document.getElementById("bulkTypeSelect").value;
  btn.disabled = true;
  btn.textContent = "Importing...";

  try {
    const res = await apiFetch("/api/catalog/bulk", {
      method: "POST",
      body: JSON.stringify({ type, mode: "import", rows: state.parsedCsvRows })
    });
    showToast(`Imported! Created: ${res.createdCount}, Updated: ${res.updatedCount}`);
    await loadAllCatalogData();
  } catch (err) {
    showToast(err.message, true);
  } finally {
    btn.disabled = false;
    btn.textContent = "Commit Valid Rows";
  }
});

// Boot
document.addEventListener("DOMContentLoaded", initAuthSession);

