/**
 * Bezawada Ruchulu Originals - Centralized Multi-Tenant Navigation & User Menu
 * Manages the identical header user avatar & role-based dropdown across all pages.
 * Features instant optimistic profile rendering and visible "Validating..." states.
 */

(function () {
  const TOKEN_KEY = "bro-auth-token";
  const PROFILE_CACHE_KEY = "bro-user-profile";
  const DEFAULT_TENANT = "tenant_bro";

  function getToken() {
    return localStorage.getItem(TOKEN_KEY) || "";
  }

  function sanitizeTenantShortName(name) {
    if (!name || name === "tenant_bro" || name.startsWith("tenant_")) {
      return "BRO";
    }
    return name;
  }

  function getCachedProfile() {
    const raw = localStorage.getItem(PROFILE_CACHE_KEY);
    if (!raw) return null;
    try {
      const prof = JSON.parse(raw);
      if (prof) {
        prof.tenant_short_name = sanitizeTenantShortName(prof.tenant_short_name);
      }
      return prof;
    } catch (e) {
      return null;
    }
  }

  function setCachedProfile(user, tenantShortName) {
    if (!user) {
      localStorage.removeItem(PROFILE_CACHE_KEY);
      return;
    }
    const cleanShortName = sanitizeTenantShortName(tenantShortName || user.tenant_short_name);
    const profile = {
      name: user.name || "Customer",
      role: user.role || "customer",
      tenant_short_name: cleanShortName,
      email: user.email || ""
    };
    localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(profile));
  }

  async function fetchMenuConfig() {
    const token = getToken();
    const headers = {
      "Content-Type": "application/json",
      "x-tenant-id": DEFAULT_TENANT
    };
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    try {
      const res = await fetch("/api/navigation/menu", { headers });
      if (!res.ok) throw new Error("Menu fetch failed");
      return await res.json();
    } catch (e) {
      console.warn("Central menu fetch fallback:", e.message);
      return {
        success: false,
        authenticated: false,
        tenant: { short_name: "BRO" },
        menu: [
          { id: "storefront", label: "Storefront (Home)", icon: "storefront", href: "index.html" },
          { id: "catalog", label: "Product Catalog", icon: "menu_book", href: "catalog.html" }
        ]
      };
    }
  }

  function buildUserPillHtml(user, tenantShortName, isValidating = false, menuItems = []) {
    const initial = (user.name || "U").charAt(0).toUpperCase();
    const firstName = (user.name || "User").split(" ")[0];
    const role = user.role || "customer";
    const cleanShortName = sanitizeTenantShortName(tenantShortName || user.tenant_short_name);

    const defaultMenuItems = [
      { id: "storefront", label: "Storefront (Home)", icon: "storefront", href: "index.html" },
      { id: "catalog", label: "Product Catalog", icon: "menu_book", href: "catalog.html" }
    ];
    if (role === "tenant_admin" || role === "admin") {
      defaultMenuItems.push({ id: "studio", label: "Catalog Studio", icon: "inventory_2", href: "admin-catalog.html" });
    }
    defaultMenuItems.push({ id: "activity", label: "Track Activity & Saved Carts", icon: "history", action: "open_activity" });

    const items = menuItems && menuItems.length > 0 ? menuItems : defaultMenuItems;

    return `
      <div class="app-menu-wrap" id="appMenuWrap">
        <button type="button" class="app-menu-pill" id="appMenuPillBtn" title="Signed in as ${user.name} (${role} • ${cleanShortName})">
          <span class="app-avatar-circle">${initial}</span>
          <span class="app-avatar-firstname">${firstName}</span>
          ${isValidating ? '<span class="app-validating-dot" id="appValidatingIndicator" title="Validating session in background..."></span>' : ""}
          <span class="material-symbols-outlined" style="font-size: 18px; line-height: 1;">expand_more</span>
        </button>
        <div class="app-menu-dropdown" id="appMenuDropdown">
          <div class="app-dd-header">
            <div class="app-dd-name">${user.name}</div>
            <div class="app-dd-meta">
              <span>${role} • ${cleanShortName}</span>
              ${isValidating ? '<span style="font-size:10px; color:#c79a38; margin-left:6px;">(Validating...)</span>' : ""}
            </div>
          </div>
          <div class="app-dd-items">
            ${items.map(item => `
              ${item.href ? `
                <a href="${item.href}" class="app-dd-link">
                  <span class="material-symbols-outlined">${item.icon}</span>
                  <span>${item.label}</span>
                </a>
              ` : `
                <button type="button" class="app-dd-link" data-menu-action="${item.action || ""}">
                  <span class="material-symbols-outlined">${item.icon}</span>
                  <span>${item.label}</span>
                </button>
              `}
            `).join("")}
            <button type="button" class="app-dd-link danger" id="appMenuSignOutBtn">
              <span class="material-symbols-outlined">logout</span>
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </div>
    `;
  }

  function buildValidatingPillHtml() {
    return `
      <div class="app-menu-wrap" id="appMenuWrap">
        <button type="button" class="app-menu-pill validating" id="appMenuValidatingBtn" title="Validating user profile...">
          <span class="app-avatar-circle" style="background:transparent; color:#0b2e17;">
            <span class="app-spinner-ring"></span>
          </span>
          <span style="font-size:12px; font-weight:600;">Validating...</span>
        </button>
      </div>
    `;
  }

  function buildGuestPillHtml() {
    return `
      <div class="app-menu-wrap" id="appMenuWrap">
        <button type="button" class="app-menu-pill guest" id="appMenuSignInBtn" title="Sign In / Register">
          <span class="app-avatar-circle" style="background:#e0e7e1; color:#0b2e17;">?</span>
          <span>Sign In</span>
        </button>
      </div>
    `;
  }

  function mountHtml(html) {
    let mount = document.getElementById("appNavMenuMount");
    if (!mount) {
      mount = document.getElementById("studioAvatarWrap") || document.getElementById("authToggleBtn");
    }
    if (!mount) return null;

    if (mount.id === "authToggleBtn" || mount.id === "studioAvatarWrap") {
      const container = document.createElement("div");
      container.id = "appNavMenuMount";
      container.className = "app-menu-mount";
      container.innerHTML = html;
      mount.replaceWith(container);
      return container;
    }
    mount.innerHTML = html;
    return mount;
  }

  function bindMenuEvents(user, tenantShortName) {
    const pillBtn = document.getElementById("appMenuPillBtn");
    const dropdown = document.getElementById("appMenuDropdown");
    const wrap = document.getElementById("appMenuWrap");
    const signInBtn = document.getElementById("appMenuSignInBtn");
    const signOutBtn = document.getElementById("appMenuSignOutBtn");

    if (pillBtn && dropdown) {
      pillBtn.onclick = (e) => {
        e.stopPropagation();
        dropdown.classList.toggle("open");
      };

      document.onclick = (e) => {
        if (wrap && !wrap.contains(e.target)) {
          dropdown.classList.remove("open");
        }
      };
    }

    if (signInBtn) {
      signInBtn.onclick = () => {
        if (typeof window.openAuthModal === "function") {
          window.openAuthModal();
        } else {
          const emailInput = document.getElementById("studioEmail");
          if (emailInput) {
            emailInput.focus();
            emailInput.scrollIntoView({ behavior: "smooth", block: "center" });
            return;
          }
          window.location.href = "index.html?auth=signin";
        }
      };
    }

    if (signOutBtn) {
      signOutBtn.onclick = () => {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(PROFILE_CACHE_KEY);
        window.dispatchEvent(new Event("bro-auth-changed"));
        window.location.reload();
      };
    }

    document.querySelectorAll("[data-menu-action]").forEach(btn => {
      btn.onclick = () => {
        const action = btn.getAttribute("data-menu-action");
        if (dropdown) dropdown.classList.remove("open");
        if (action === "open_activity") {
          openCentralActivityModal(user, tenantShortName);
        }
      };
    });
  }

  async function renderAppNavMenu() {
    const token = getToken();
    const cachedProfile = getCachedProfile();

    // 1. SYNCHRONOUS IMMEDIATE RENDER (< 1ms, zero blank delay)
    if (!token) {
      // Guest: render Sign In pill instantly
      mountHtml(buildGuestPillHtml());
      bindMenuEvents(null, "BRO");
      return;
    }

    if (cachedProfile && cachedProfile.name) {
      // Authenticated with cached data: render avatar immediately with subtle validating dot
      mountHtml(buildUserPillHtml(cachedProfile, cachedProfile.tenant_short_name || "BRO", true));
      bindMenuEvents(cachedProfile, cachedProfile.tenant_short_name || "BRO");
    } else {
      // Authenticated but cold cache: render visible "Validating..." pill immediately
      mountHtml(buildValidatingPillHtml());
    }

    // 2. BACKGROUND VALIDATION & REFRESH (Cached on server, responds in ms)
    try {
      const data = await fetchMenuConfig();
      const tenantShortName = (data.tenant && data.tenant.short_name) || "BRO";

      if (data.authenticated && data.user) {
        setCachedProfile(data.user, tenantShortName);
        mountHtml(buildUserPillHtml(data.user, tenantShortName, false, data.menu));
        bindMenuEvents(data.user, tenantShortName);
      } else {
        // Token expired or invalid
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(PROFILE_CACHE_KEY);
        mountHtml(buildGuestPillHtml());
        bindMenuEvents(null, "BRO");
      }
    } catch (err) {
      console.warn("Background auth validation error:", err.message);
      // If we already had cachedProfile rendered, keep it without crashing
      const dot = document.getElementById("appValidatingIndicator");
      if (dot) dot.remove();
    }
  }

  // Centrally managed Activity Tracker Modal (accessible on all pages)
  function openCentralActivityModal(user, tenantShortName) {
    let overlay = document.getElementById("appActivityOverlay");
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.id = "appActivityOverlay";
      overlay.className = "app-activity-overlay";
      overlay.innerHTML = `
        <div class="app-activity-card">
          <div class="app-activity-header">
            <div>
              <div style="font-weight:700; font-size:16px; color:#0b2e17;">Customer Activity Tracker</div>
              <div style="font-size:12px; color:#5e6b61;">${tenantShortName || "BRO"} • End-to-End Encrypted</div>
            </div>
            <button type="button" class="btn-mini" id="closeAppActivityBtn" style="font-size:16px; padding:4px 8px;">✕</button>
          </div>
          <div class="app-activity-body" id="appActivityBody">
            <div style="text-align:center; padding:20px; color:#5e6b61;">Loading your saved activity...</div>
          </div>
        </div>
      `;
      document.body.appendChild(overlay);

      overlay.addEventListener("click", (e) => {
        if (e.target === overlay) overlay.classList.remove("active");
      });
      document.getElementById("closeAppActivityBtn").addEventListener("click", () => {
        overlay.classList.remove("active");
      });
    }

    overlay.classList.add("active");
    loadActivityRecords();
  }

  async function loadActivityRecords() {
    const body = document.getElementById("appActivityBody");
    if (!body) return;
    const token = getToken();
    if (!token) {
      body.innerHTML = '<div style="color:#ba1a1a; padding:10px;">Please sign in to view activity.</div>';
      return;
    }

    try {
      const res = await fetch("/api/data?limit=15", {
        headers: {
          "Authorization": `Bearer ${token}`,
          "x-tenant-id": DEFAULT_TENANT
        }
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        body.innerHTML = `<div style="color:#ba1a1a; padding:10px;">${data.error || "Could not load activity."}</div>`;
        return;
      }

      if (!data.records || data.records.length === 0) {
        body.innerHTML = `
          <div style="text-align:center; padding:24px; color:#5e6b61;">
            <span class="material-symbols-outlined" style="font-size:36px; color:#9cb1a2;">receipt_long</span>
            <p style="margin:8px 0 0;">No saved orders or synchronized carts yet.</p>
          </div>
        `;
        return;
      }

      body.innerHTML = data.records
        .slice()
        .reverse()
        .map(rec => {
          const when = rec.created_at ? new Date(rec.created_at).toLocaleString() : "";
          const items = rec.payload && Array.isArray(rec.payload.cart) ? rec.payload.cart : [];
          const itemsList = items.length > 0
            ? items.map(i => `<span class="badge-pill badge-ok" style="margin:2px;">${i.name} × ${i.qty}</span>`).join(" ")
            : `<span style="color:#5e6b61;">${rec.data_type || "Record"}</span>`;

          return `
            <div style="padding:10px; border-bottom:1px solid #e5ede7;">
              <div style="display:flex; justify-content:space-between; font-size:12px; margin-bottom:4px;">
                <strong style="color:#0b2e17;">${rec.data_type || "activity"}</strong>
                <span style="color:#5e6b61;">${when}</span>
              </div>
              <div style="font-size:12.5px;">${itemsList}</div>
            </div>
          `;
        })
        .join("");
    } catch (e) {
      body.innerHTML = `<div style="color:#ba1a1a; padding:10px;">Error loading activity: ${e.message}</div>`;
    }
  }

  // Expose global reload hook so login/logout actions can update the header immediately
  window.reloadAppNavMenu = renderAppNavMenu;

  // Listen for auth change events
  window.addEventListener("bro-auth-changed", renderAppNavMenu);

  // Initialize on DOM ready
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", renderAppNavMenu);
  } else {
    renderAppNavMenu();
  }
})();
