/**
 * Bezawada Ruchulu Originals - Live Catalog Dynamic Renderer
 * Fetches real-time Categories and Products from Google Sheets and renders
 * the digital brochure menu hierarchically with instant local caching.
 */

(function () {
  const TENANT_ID = "tenant_bro";
  const CACHE_KEY = "bro-live-catalog-cache";

  function filterVisibleCatalog(categories, products) {
    const activeCatList = categories || [];
    const activeCatIds = new Set(activeCatList.map(c => c.category_id));
    // Exclude child subcategories whose parent category was deactivated in Catalog Studio
    const reachableCats = activeCatList.filter(
      c => !c.parent_category_id || activeCatIds.has(c.parent_category_id)
    );
    const reachableCatIds = new Set(reachableCats.map(c => c.category_id));
    const visibleProducts = (products || []).filter(p => reachableCatIds.has(p.category_id));
    const catIdsWithProducts = new Set(visibleProducts.map(p => p.category_id));
    // Hide empty category pills when all products in a category (and its children) are inactive
    const childHasProds = new Set();
    reachableCats.forEach(c => {
      if (c.parent_category_id && catIdsWithProducts.has(c.category_id)) {
        childHasProds.add(c.parent_category_id);
      }
    });
    const visibleCategories = reachableCats.filter(
      c => catIdsWithProducts.has(c.category_id) || childHasProds.has(c.category_id)
    );
    return { categories: visibleCategories, products: visibleProducts };
  }

  function getCachedCatalog() {
    try {
      const raw = sessionStorage.getItem(CACHE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function setCachedCatalog(data) {
    try {
      sessionStorage.setItem(CACHE_KEY, JSON.stringify({ ...data, timestamp: Date.now() }));
    } catch (e) {}
  }

  async function fetchCatalog() {
    const headers = { "x-tenant-id": TENANT_ID };
    const [catRes, prodRes] = await Promise.all([
      fetch("/api/catalog/categories", { headers }),
      fetch("/api/catalog/products", { headers })
    ]);

    if (!catRes.ok || !prodRes.ok) {
      throw new Error("Unable to fetch live catalog from server.");
    }

    const catData = await catRes.json();
    const prodData = await prodRes.json();

    return {
      categories: catData.categories || [],
      products: prodData.products || []
    };
  }

  function renderCategoryPills(categories, onSelectCategory) {
    const navWrap = document.getElementById("catalogCategoryPillsNav");
    if (!navWrap) return;

    // Filter categories that have products or are top-level
    navWrap.innerHTML = `
      <div class="category-pills-bar" style="display: flex; gap: 8px; overflow-x: auto; padding: 12px 0 16px; scrollbar-width: thin;">
        <button type="button" class="cat-pill active" data-cat-id="all" style="
          padding: 8px 16px; border-radius: 999px; border: 1px solid var(--color-primary, #0b2e17);
          background: var(--color-primary, #0b2e17); color: #fff; font-size: 13px; font-weight: 600;
          cursor: pointer; white-space: nowrap; transition: all 0.2s;">
          All Items
        </button>
        ${categories.map(c => `
          <button type="button" class="cat-pill" data-cat-id="${c.category_id}" style="
            padding: 8px 16px; border-radius: 999px; border: 1px solid rgba(114, 121, 113, 0.3);
            background: var(--color-surface-container-lowest, #fff); color: var(--color-primary, #0b2e17);
            font-size: 13px; font-weight: 600; cursor: pointer; white-space: nowrap; transition: all 0.2s;">
            ${c.category_name}
          </button>
        `).join("")}
      </div>
    `;

    navWrap.querySelectorAll(".cat-pill").forEach(btn => {
      btn.addEventListener("click", () => {
        navWrap.querySelectorAll(".cat-pill").forEach(b => {
          b.classList.remove("active");
          b.style.background = "var(--color-surface-container-lowest, #fff)";
          b.style.color = "var(--color-primary, #0b2e17)";
          b.style.borderColor = "rgba(114, 121, 113, 0.3)";
        });
        btn.classList.add("active");
        btn.style.background = "var(--color-primary, #0b2e17)";
        btn.style.color = "#fff";
        btn.style.borderColor = "var(--color-primary, #0b2e17)";

        const catId = btn.getAttribute("data-cat-id");
        if (catId === "all") {
          document.querySelectorAll(".catalog-category-block").forEach(b => b.style.display = "block");
        } else {
          document.querySelectorAll(".catalog-category-block").forEach(b => {
            b.style.display = b.getAttribute("data-cat-id") === catId ? "block" : "none";
          });
        }
      });
    });
  }

  function renderPriceSection(p) {
    const desc = p.description || {};
    const variants = Array.isArray(desc.variants) ? desc.variants : [];
    const defaultImg = p.image_url || "Assets/Brand_logo.png";

    if (variants.length > 0) {
      return variants.map(v => {
        const varId = v.id || `${p.product_id}-${v.weight.toLowerCase().replace(/[^a-z0-9]/g, "")}`;
        const varName = `${p.name} (${v.weight})`;
        const varPrice = Number(v.price) || 0;
        return `
          <div class="catalog-price-row" style="display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 0; border-bottom: 1px dashed rgba(114, 121, 113, 0.15);">
            <span class="font-label-sm" style="font-weight: 600; color: #4b554e;">${v.weight} Pack</span>
            <div style="display: flex; align-items: center; gap: 10px;">
              <span class="catalog-price-tag" style="font-weight: 700; color: var(--color-primary, #0b2e17); font-size: 16px;">
                ₹${varPrice}
              </span>
              <button class="delicacy-add-btn add-to-cart-quick"
                data-id="${varId}"
                data-name="${varName}"
                data-price="${varPrice}"
                data-img="${defaultImg}"
                data-weight="${v.weight}"
                style="margin: 0; padding: 6px 14px; font-size: 12px; font-weight: 600; border-radius: 999px;">
                Add +
              </button>
            </div>
          </div>
        `;
      }).join("");
    }

    // Single item without variants
    const sellingPrice = p.selling_price != null && p.selling_price !== "" ? Number(p.selling_price) : Number(p.price);
    const basePrice = Number(p.price);
    const hasDiscount = sellingPrice < basePrice;
    const itemWeight = p.unit_weight || "Serving";

    return `
      <div class="catalog-price-row" style="display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 0;">
        <span class="font-label-sm" style="font-weight: 600; color: #4b554e;">${itemWeight}</span>
        <div style="display: flex; align-items: center; gap: 10px;">
          <span class="catalog-price-tag" style="font-weight: 700; color: var(--color-primary, #0b2e17); font-size: 17px;">
            ₹${sellingPrice}
            ${hasDiscount ? `<span style="font-size: 12px; color: #888; text-decoration: line-through; margin-left: 4px; font-weight: normal;">₹${basePrice}</span>` : ""}
          </span>
          <button class="delicacy-add-btn add-to-cart-quick"
            data-id="${p.product_id}"
            data-name="${p.name}"
            data-price="${sellingPrice}"
            data-img="${defaultImg}"
            data-weight="${itemWeight}"
            style="margin: 0; padding: 6px 14px; font-size: 12px; font-weight: 600; border-radius: 999px;">
            Add +
          </button>
        </div>
      </div>
    `;
  }

  function renderCatalogHtml(categories, products) {
    const mount = document.getElementById("dynamicCatalogMount");
    if (!mount) return;

    if (categories.length === 0 || products.length === 0) {
      mount.innerHTML = `
        <div style="text-align: center; padding: 48px 16px; color: #666;">
          <p style="font-size: 16px; font-weight: 600;">No items in the catalog yet.</p>
          <p style="font-size: 13px;">Add categories and products from the Catalog Studio to see them here.</p>
        </div>
      `;
      return;
    }

    // Map categories by parent_category_id to render hierarchically
    const topCategories = categories.filter(c => !c.parent_category_id);
    const subCategories = categories.filter(c => Boolean(c.parent_category_id));
    const subMapByParent = new Map();
    subCategories.forEach(sub => {
      const list = subMapByParent.get(sub.parent_category_id) || [];
      list.push(sub);
      subMapByParent.set(sub.parent_category_id, list);
    });

    const prodsByCat = new Map();
    products.forEach(p => {
      const list = prodsByCat.get(p.category_id) || [];
      list.push(p);
      prodsByCat.set(p.category_id, list);
    });

    let html = "";

    function renderCategoryBlock(cat, isSub = false, parentName = "") {
      const catProds = prodsByCat.get(cat.category_id) || [];
      if (catProds.length === 0 && !subMapByParent.has(cat.category_id)) return "";

      let blockHtml = `
        <div class="catalog-category-block" data-cat-id="${cat.category_id}" style="margin-bottom: var(--spacing-xl, 36px);">
          <div class="catalog-category-header-wrap" style="
            border-bottom: 2px solid ${isSub ? "rgba(199, 154, 56, 0.4)" : "var(--color-secondary, #c79a38)"};
            padding-bottom: 8px; margin-top: ${isSub ? "24px" : "36px"}; margin-bottom: 16px;">
            <h3 class="font-headline-lg catalog-category-header" id="${cat.slug || cat.category_id}" style="
              margin: 0; color: var(--color-primary, #0b2e17); font-size: ${isSub ? "22px" : "26px"};
              display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px;">
              <span>
                ${cat.category_name}
                ${parentName ? `<span style="font-size: 13px; font-weight: normal; color: #5e6b61; margin-left: 6px;">(${parentName})</span>` : ""}
              </span>
              <span style="font-size: 12px; font-weight: 500; color: #5e6b61; text-transform: none; letter-spacing: normal;">
                ${catProds.length} ${catProds.length === 1 ? "item" : "items"}
              </span>
            </h3>
            ${cat.subtitle ? `<p style="font-size: 14px; color: var(--color-on-surface-variant, #5e6b61); margin: 4px 0 0;">${cat.subtitle}</p>` : ""}
          </div>

          <div class="catalog-list" style="display: flex; flex-direction: column; gap: var(--spacing-md, 16px);">
            ${catProds.map(p => {
              const regLang = p.reginal_lang_name || {};
              const teName = regLang.te || "";
              const desc = p.description || {};
              const searchTerms = `${p.name} ${teName} ${cat.category_name} ${desc.short_desc || ""}`.toLowerCase();
              const defaultImg = p.image_url || "Assets/Brand_logo.png";

              return `
                <div class="catalog-row-item product-card" data-name="${searchTerms}" data-id="${p.product_id}">
                  <img class="catalog-item-img" alt="${p.name}" src="${defaultImg}" onerror="this.onerror=null; this.src='Assets/Brand_logo.png';">
                  
                  <div class="catalog-item-details">
                    <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                      <h4 class="catalog-item-name" style="margin: 0;">${p.name}</h4>
                      ${teName ? `<span style="font-size: 15px; color: #5a331b; font-weight: 600;">(${teName})</span>` : ""}
                      ${p.badge ? `<span class="badge-pill badge-ok" style="font-size: 11px; padding: 2px 8px; border-radius: 999px;">${p.badge}</span>` : ""}
                      ${p.tax_applicable ? `<span class="badge-pill" style="font-size: 11px; padding: 2px 8px; border-radius: 999px; background: #e8f4fd; color: #0b5394; border: 1px solid #c2e0f9;">GST ${p.tax_percentage || ""}</span>` : ""}
                      ${!p.in_stock ? `<span class="badge-pill badge-err" style="font-size: 11px; padding: 2px 8px; border-radius: 999px;">Sold Out</span>` : ""}
                    </div>

                    ${desc.short_desc ? `<p class="catalog-item-desc" style="margin-top: 4px; margin-bottom: 0;">${desc.short_desc}</p>` : ""}

                    ${Array.isArray(desc.ingredients) && desc.ingredients.length > 0 ? `
                      <div style="font-size: 12px; color: #5e6b61; margin-top: 4px;">
                        <strong style="color: #4b554e;">Key Ingredients:</strong> ${desc.ingredients.join(", ")}
                      </div>
                    ` : ""}

                    ${desc.serving_tip ? `
                      <div style="font-size: 12px; color: #8c6b2d; font-style: italic; margin-top: 2px;">
                        💡 ${desc.serving_tip}
                      </div>
                    ` : ""}
                  </div>

                  <div class="catalog-item-prices">
                    ${renderPriceSection(p)}
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        </div>
      `;

      // Render children subcategories
      const subs = subMapByParent.get(cat.category_id) || [];
      subs.forEach(sub => {
        blockHtml += renderCategoryBlock(sub, true, cat.category_name);
      });

      return blockHtml;
    }

    topCategories.forEach(topCat => {
      html += renderCategoryBlock(topCat, false, "");
    });

    // Render any orphan subcategories whose parent wasn't in topCategories
    subCategories.forEach(sub => {
      if (!topCategories.some(t => t.category_id === sub.parent_category_id)) {
        html += renderCategoryBlock(sub, false, "");
      }
    });

    mount.innerHTML = html;
  }

  function renderHomeCounterMenu(products) {
    const mount = document.getElementById("homeCounterMenuMount");
    if (!mount) return;

    // Filter products from counter menu or millet breakfast
    const counterItems = products.filter(
      p => p.category_id === "cat_counter-menu" || p.category_id === "cat_millet-breakfast"
    );

    if (counterItems.length === 0) return;

    mount.innerHTML = counterItems.map(p => {
      const reg = p.reginal_lang_name || {};
      const teName = reg.te || "";
      const defaultImg = p.image_url || "Assets/Brand_logo.png";
      const sellingPrice = p.selling_price != null && p.selling_price !== "" ? Number(p.selling_price) : Number(p.price);
      const basePrice = Number(p.price);
      const hasDiscount = sellingPrice < basePrice;
      const weight = p.unit_weight || "Serving";

      return `
        <div class="product-card" data-name="${p.name.toLowerCase()} ${teName.toLowerCase()}" data-id="${p.product_id}" style="
          display: flex; flex-direction: column; background: var(--color-surface-container-lowest, #fff);
          border: 1px solid var(--color-outline-variant, #e0e5e0); border-radius: var(--border-radius-lg, 12px);
          padding: 16px; transition: transform 0.2s, box-shadow 0.2s;">
          <div class="product-img-container" style="
            height: 160px; display: flex; align-items: center; justify-content: center;
            background: var(--color-surface-container-low, #f7f9f7); border-radius: 8px; position: relative; overflow: hidden;">
            <img class="product-card-img" alt="${p.name}" src="${defaultImg}" onerror="this.onerror=null; this.src='Assets/Brand_logo.png';" style="
              max-height: 120px; max-width: 90%; object-fit: contain;">
            ${p.badge ? `<span class="font-label-sm ribbon ribbon-popular" style="background: var(--color-secondary, #c79a38);">${p.badge}</span>` : ""}
          </div>
          
          <h3 class="font-title-md product-name" style="margin: 12px 0 2px; font-size: 17px; color: var(--color-primary, #0b2e17);">${p.name}</h3>
          ${teName ? `<div style="font-size: 13px; color: #5a331b; font-weight: 600; margin-bottom: 6px;">${teName}</div>` : ""}
          
          <div style="font-size: 12px; color: #5e6b61; margin-bottom: 12px;">${weight}</div>

          <div style="display: flex; align-items: center; justify-content: space-between; margin-top: auto; padding-top: 10px; border-top: 1px solid rgba(114, 121, 113, 0.1);">
            <div>
              <span style="font-size: 18px; font-weight: 700; color: var(--color-primary, #0b2e17);">₹${sellingPrice}</span>
              ${hasDiscount ? `<span style="font-size: 12px; color: #888; text-decoration: line-through; margin-left: 4px;">₹${basePrice}</span>` : ""}
            </div>
            <button class="delicacy-add-btn add-to-cart-quick"
              data-id="${p.product_id}"
              data-name="${p.name}"
              data-price="${sellingPrice}"
              data-img="${defaultImg}"
              data-weight="${weight}"
              style="margin: 0; padding: 6px 16px; font-size: 12px; font-weight: 600; border-radius: 999px;">
              Add +
            </button>
          </div>
        </div>
      `;
    }).join("");
  }

  async function initLiveCatalog() {
    const isCatalogPage = Boolean(document.getElementById("dynamicCatalogMount"));
    const isHomePage = Boolean(document.getElementById("homeCounterMenuMount"));

    if (!isCatalogPage && !isHomePage) return;

    const loading = document.getElementById("catalogLoadingIndicator");

    // 1. Optimistic Render from cache if available (< 1ms)
    const cached = getCachedCatalog();
    if (cached && cached.categories && cached.products) {
      const visibleCached = filterVisibleCatalog(cached.categories, cached.products);
      if (loading) loading.style.display = "none";
      if (isCatalogPage) {
        renderCategoryPills(visibleCached.categories);
        renderCatalogHtml(visibleCached.categories, visibleCached.products);
      }
      if (isHomePage) {
        renderHomeCounterMenu(visibleCached.products);
      }
    }

    // 2. Fresh background fetch from live Sheets
    try {
      const liveData = await fetchCatalog();
      setCachedCatalog(liveData);
      const visibleLive = filterVisibleCatalog(liveData.categories, liveData.products);
      if (loading) loading.style.display = "none";
      if (isCatalogPage) {
        renderCategoryPills(visibleLive.categories);
        renderCatalogHtml(visibleLive.categories, visibleLive.products);
      }
      if (isHomePage) {
        renderHomeCounterMenu(visibleLive.products);
      }
    } catch (err) {
      console.warn("Live catalog fetch notice:", err.message);
      if (!cached && loading) {
        loading.innerHTML = `
          <div style="padding: 24px; color: #c0392b;">
            <p style="font-weight: 600;">Unable to load live menu right now.</p>
            <p style="font-size: 13px;">Please check your connection or try again in a few moments.</p>
          </div>
        `;
      }
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initLiveCatalog);
  } else {
    initLiveCatalog();
  }

  // Expose global reload function
  window.reloadLiveCatalog = initLiveCatalog;
})();
