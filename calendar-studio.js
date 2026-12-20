/**
 * Bezawada Ruchulu Originals - 2027 Custom Photo Calendar & Mobile Wallpaper Studio
 * 100% client-side rendering with optional 5-day device-local IndexedDB drafts.
 */
(function () {
  const YEAR = 2027;
  const TOKEN_KEY = "bro-auth-token";
  const PROFILE_KEY = "bro-user-profile";
  const TENANT_ID = "tenant_bro";
  const IDB_NAME = "bro-calendar-studio-2027";
  const IDB_STORE = "drafts";
  const DRAFT_KEY = "active_draft_v1";
  const DRAFT_TTL_MS = 5 * 24 * 60 * 60 * 1000;

  const MONTHS = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];
  const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const DAYS_HEADER = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

  // Merged India Central Gazetted & Karnataka State Official Holidays (2027)
  const OFFICIAL_HOLIDAYS_2027 = {
    "0-15": "Makara Sankranti",
    "0-26": "Republic Day",
    "2-6": "Maha Shivaratri",
    "2-10": "Id-ul-Fitr (Ramzan)*",
    "2-23": "Holi",
    "2-26": "Good Friday",
    "3-7": "Ugadi Festival",
    "3-14": "Dr. Ambedkar Jayanti",
    "3-15": "Sri Rama Navami",
    "3-19": "Mahavir Jayanti",
    "4-1": "May Day",
    "4-9": "Basava Jayanti",
    "4-17": "Bakrid (Id-ul-Zuha)*",
    "4-20": "Buddha Purnima",
    "5-16": "Muharram*",
    "7-15": "Independence Day & Eid-e-Milad*",
    "7-25": "Janmashtami",
    "8-4": "Ganesh Chaturthi",
    "8-29": "Mahalaya Amavasye",
    "9-2": "Gandhi Jayanti",
    "9-9": "Mahanavami / Ayudha Pooja",
    "9-10": "Vijayadashami",
    "9-15": "Valmiki Jayanti",
    "9-28": "Naraka Chaturdashi",
    "9-29": "Deepavali",
    "9-30": "Balipadyami",
    "10-1": "Kannada Rajyotsava",
    "10-14": "Guru Nanak Jayanti",
    "10-16": "Kanakadasa Jayanti",
    "11-25": "Christmas Day"
  };

  const TEMPLATES = [
    {
      id: "bengaluru_royal",
      name: "Bengaluru Royal Gold",
      swatch: "linear-gradient(135deg,#0e3924,#d4a843)",
      bg: "#0e3924",
      cardBg: "#f9f6ec",
      headerText: "#f6df98",
      accent: "#d4a843",
      ink: "#16241c",
      muted: "#546359",
      sunday: "#b42318",
      saturday: "#24573d",
      holidayBg: "#fdf2d3",
      darkWallpaper: true,
      borderStyle: "double"
    },
    {
      id: "namma_botanical",
      name: "Namma Bengaluru Botanical",
      swatch: "linear-gradient(135deg,#2c5e3b,#dcead9)",
      bg: "#f2f6ef",
      cardBg: "#ffffff",
      headerText: "#1c472b",
      accent: "#3d7a4f",
      ink: "#1b2820",
      muted: "#5a6b5f",
      sunday: "#b42318",
      saturday: "#2c5e3b",
      holidayBg: "#e6f2e8",
      darkWallpaper: false,
      borderStyle: "botanical"
    },
    {
      id: "andhra_heritage",
      name: "Andhra Spice Heritage",
      swatch: "linear-gradient(135deg,#8c3b1b,#d3a52e)",
      bg: "#fdf6ea",
      cardBg: "#ffffff",
      headerText: "#7d3014",
      accent: "#c96d27",
      ink: "#2b1b12",
      muted: "#6e5648",
      sunday: "#b42318",
      saturday: "#8c3b1b",
      holidayBg: "#fbead4",
      darkWallpaper: false,
      borderStyle: "classic"
    },
    {
      id: "minimal_ivory",
      name: "Minimal Ivory Classic",
      swatch: "linear-gradient(135deg,#ffffff,#222b25)",
      bg: "#f7f6f2",
      cardBg: "#ffffff",
      headerText: "#1b241f",
      accent: "#4b5a51",
      ink: "#18201b",
      muted: "#68736c",
      sunday: "#b42318",
      saturday: "#4b5a51",
      holidayBg: "#eef1ee",
      darkWallpaper: false,
      borderStyle: "minimal"
    },
    {
      id: "midnight_gold",
      name: "Midnight Gold (AMOLED)",
      swatch: "linear-gradient(135deg,#101412,#e5be5c)",
      bg: "#101412",
      cardBg: "#181f1b",
      headerText: "#f1cf77",
      accent: "#e5be5c",
      ink: "#f2f4f2",
      muted: "#9aa89e",
      sunday: "#ff7a70",
      saturday: "#c8d6cc",
      holidayBg: "#282315",
      darkWallpaper: true,
      borderStyle: "minimal"
    },
    {
      id: "polaroid_memories",
      name: "Polaroid Memories",
      swatch: "linear-gradient(135deg,#efe6d8,#5b321f)",
      bg: "#efe6d8",
      cardBg: "#fffdf9",
      headerText: "#4b2b1a",
      accent: "#b55d35",
      ink: "#281c14",
      muted: "#705d52",
      sunday: "#b42318",
      saturday: "#5b321f",
      holidayBg: "#faebd7",
      darkWallpaper: false,
      borderStyle: "polaroid"
    }
  ];

  const WISH_TYPES = {
    birthday: { label: "Birthday", badge: "🎂", color: "#c23b75" },
    wedding: { label: "Wedding Anniv.", badge: "💍", color: "#9c6b12" },
    memorial: { label: "In Memory", badge: "🕯️", color: "#4e5964" },
    important: { label: "Important", badge: "⭐", color: "#1d5b3a" }
  };

  // State
  const state = {
    saveMode: "quick", // "quick" | "draft"
    templateId: "bengaluru_royal",
    title: "Our 2027 Memories",
    includeHolidays: true,
    activeMonth: 0,
    viewMode: "wallpaper", // "wallpaper" | "printable"
    months: Array.from({ length: 12 }, () => ({
      layout: 1, // 1 | 4
      photos: [null, null, null, null],
      caption: ""
    })),
    customDates: [], // { id, month, day, name, type }
    createdAt: Date.now(),
    expiresAt: Date.now() + DRAFT_TTL_MS
  };

  const imageCache = new Map();
  let broLogoImg = null;
  let pendingExportAction = null;

  // ---------------- INDEXEDDB (5-DAY DEVICE DRAFT) ----------------

  function openIdb() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) return reject(new Error("IndexedDB unavailable"));
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function saveDraftToIdb() {
    if (state.saveMode !== "draft") return;
    try {
      const db = await openIdb();
      const tx = db.transaction(IDB_STORE, "readwrite");
      const now = Date.now();
      state.expiresAt = state.createdAt + DRAFT_TTL_MS;
      if (state.expiresAt <= now) {
        state.createdAt = now;
        state.expiresAt = now + DRAFT_TTL_MS;
      }
      tx.objectStore(IDB_STORE).put({
        templateId: state.templateId,
        title: state.title,
        includeHolidays: state.includeHolidays,
        months: state.months,
        customDates: state.customDates,
        createdAt: state.createdAt,
        expiresAt: state.expiresAt
      }, DRAFT_KEY);
      updateDraftBadge();
    } catch (e) {
      console.warn("Draft save skipped:", e.message);
    }
  }

  async function loadDraftFromIdb() {
    try {
      const db = await openIdb();
      const record = await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, "readonly");
        const req = tx.objectStore(IDB_STORE).get(DRAFT_KEY);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      if (!record) return;
      if (Date.now() > Number(record.expiresAt || 0)) {
        await clearDraftFromIdb();
        return;
      }
      state.saveMode = "draft";
      state.templateId = record.templateId || state.templateId;
      state.title = record.title || state.title;
      state.includeHolidays = record.includeHolidays !== false;
      if (Array.isArray(record.months) && record.months.length === 12) {
        state.months = record.months;
      }
      state.customDates = Array.isArray(record.customDates) ? record.customDates : [];
      state.createdAt = record.createdAt || Date.now();
      state.expiresAt = record.expiresAt || (Date.now() + DRAFT_TTL_MS);
    } catch (e) {
      console.warn("Draft load skipped:", e.message);
    }
  }

  async function clearDraftFromIdb() {
    try {
      const db = await openIdb();
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).delete(DRAFT_KEY);
    } catch (e) {}
  }

  function updateDraftBadge() {
    const bar = document.getElementById("draftStatusBar");
    const quickBtn = document.getElementById("modeQuickBtn");
    const draftBtn = document.getElementById("modeDraftBtn");
    quickBtn.classList.toggle("active", state.saveMode === "quick");
    draftBtn.classList.toggle("active", state.saveMode === "draft");

    if (state.saveMode === "draft") {
      const remainingMs = Math.max(0, state.expiresAt - Date.now());
      const days = Math.floor(remainingMs / (24 * 60 * 60 * 1000));
      const hours = Math.floor((remainingMs % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
      document.getElementById("draftExpiryText").textContent =
        `Saved on this device only · Auto-clears in ${days}d ${hours}h`;
      bar.style.display = "flex";
    } else {
      bar.style.display = "none";
    }
  }

  // ---------------- IMAGE LOADING & MOBILE-SAFE RESIZING ----------------

  function loadImage(src) {
    if (!src) return Promise.resolve(null);
    if (imageCache.has(src)) return Promise.resolve(imageCache.get(src));
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        imageCache.set(src, img);
        resolve(img);
      };
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  function downscalePhotoFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Could not read file."));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("Unsupported image format."));
        img.onload = () => {
          const maxDim = 1280;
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
          const c = document.createElement("canvas");
          c.width = width;
          c.height = height;
          const ctx = c.getContext("2d");
          ctx.drawImage(img, 0, 0, width, height);
          resolve(c.toDataURL("image/jpeg", 0.84));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function drawCoverImage(ctx, img, x, y, w, h, radius = 12) {
    ctx.save();
    roundRectPath(ctx, x, y, w, h, radius);
    ctx.clip();

    if (!img) {
      ctx.fillStyle = "rgba(125,135,128,0.14)";
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = "rgba(80,90,82,0.55)";
      ctx.font = "600 22px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("Upload Photo", x + w / 2, y + h / 2);
      ctx.restore();
      return;
    }

    const ir = img.width / img.height;
    const br = w / h;
    let dw, dh, dx, dy;
    if (ir > br) {
      dh = h;
      dw = h * ir;
      dx = x - (dw - w) / 2;
      dy = y;
    } else {
      dw = w;
      dh = w / ir;
      dx = x;
      dy = y - (dh - h) / 2;
    }
    ctx.drawImage(img, dx, dy, dw, dh);
    ctx.restore();
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  // ---------------- CALENDAR CANVAS RENDERER ----------------

  function getTemplate() {
    return TEMPLATES.find(t => t.id === state.templateId) || TEMPLATES[0];
  }

  function getEventsForMonth(monthIndex) {
    const map = {};
    const add = (day, item) => {
      if (!map[day]) map[day] = [];
      map[day].push(item);
    };
    if (state.includeHolidays) {
      Object.entries(OFFICIAL_HOLIDAYS_2027).forEach(([k, label]) => {
        const [m, d] = k.split("-").map(Number);
        if (m === monthIndex) {
          add(d, { kind: "holiday", label, badge: "★", color: "#b45309" });
        }
      });
    }
    state.customDates.forEach(cd => {
      if (Number(cd.month) === monthIndex) {
        const meta = WISH_TYPES[cd.type] || WISH_TYPES.important;
        const prefix = cd.type === "memorial" ? "In Memory: " : "";
        add(Number(cd.day), {
          kind: "custom",
          label: prefix + cd.name + (cd.type === "birthday" ? " B'day" : cd.type === "wedding" ? " Anniv." : ""),
          badge: meta.badge,
          color: meta.color
        });
      }
    });
    return map;
  }

  async function renderMonthToCanvas(canvas, monthIndex, mode) {
    const tpl = getTemplate();
    const mData = state.months[monthIndex];
    const isWallpaper = mode === "wallpaper";
    const W = isWallpaper ? 1080 : 1240;
    const H = isWallpaper ? 1920 : 1754;
    canvas.width = W;
    canvas.height = H;

    const ctx = canvas.getContext("2d");
    ctx.fillStyle = tpl.bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle decorative frame
    if (tpl.borderStyle === "double") {
      ctx.strokeStyle = tpl.accent;
      ctx.lineWidth = 6;
      ctx.strokeRect(24, 24, W - 48, H - 48);
      ctx.lineWidth = 2;
      ctx.strokeRect(38, 38, W - 76, H - 76);
    } else if (tpl.borderStyle === "botanical") {
      ctx.strokeStyle = tpl.accent;
      ctx.lineWidth = 4;
      ctx.strokeRect(28, 28, W - 56, H - 56);
    }

    // Load month photos + BRO logo
    const slotCount = mData.layout === 4 ? 4 : 1;
    const imgs = await Promise.all(
      Array.from({ length: slotCount }, (_, i) => loadImage(mData.photos[i]))
    );
    if (!broLogoImg) {
      broLogoImg = await loadImage("Assets/Brand_logo.png");
    }

    // Layout coordinates (Lock-screen keeps top ~24% calm for phone clock)
    const padX = isWallpaper ? 64 : 74;
    const contentW = W - padX * 2;
    const topStart = isWallpaper ? 410 : 74;

    if (isWallpaper) {
      // Subtle top brand/title above lock-screen clock zone
      ctx.fillStyle = tpl.headerText;
      ctx.font = "700 28px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText(state.title || "2027 Memories", W / 2, 100);
    } else {
      ctx.fillStyle = tpl.headerText;
      ctx.font = "700 34px Georgia, serif";
      ctx.textAlign = "left";
      ctx.fillText(state.title || "2027 Memories", padX, 112);

      ctx.font = "700 34px Georgia, serif";
      ctx.textAlign = "right";
      ctx.fillText(`${MONTHS[monthIndex]} ${YEAR}`, W - padX, 112);
    }

    // Photo Container
    const photoY = isWallpaper ? topStart : 148;
    const photoH = isWallpaper ? 610 : 620;

    if (tpl.borderStyle === "polaroid") {
      ctx.save();
      ctx.fillStyle = "#ffffff";
      ctx.shadowColor = "rgba(0,0,0,0.14)";
      ctx.shadowBlur = 18;
      ctx.fillRect(padX - 14, photoY - 14, contentW + 28, photoH + 54);
      ctx.restore();
    }

    if (slotCount === 1) {
      drawCoverImage(ctx, imgs[0], padX, photoY, contentW, photoH, tpl.borderStyle === "polaroid" ? 4 : 18);
    } else {
      const gap = 14;
      const cellW = (contentW - gap) / 2;
      const cellH = (photoH - gap) / 2;
      drawCoverImage(ctx, imgs[0], padX, photoY, cellW, cellH, 12);
      drawCoverImage(ctx, imgs[1], padX + cellW + gap, photoY, cellW, cellH, 12);
      drawCoverImage(ctx, imgs[2], padX, photoY + cellH + gap, cellW, cellH, 12);
      drawCoverImage(ctx, imgs[3], padX + cellW + gap, photoY + cellH + gap, cellW, cellH, 12);
    }

    // Month Banner & Caption
    const cardY = photoY + photoH + (tpl.borderStyle === "polaroid" ? 56 : 26);
    const cardH = H - cardY - (isWallpaper ? 120 : 100);

    ctx.save();
    ctx.fillStyle = tpl.cardBg;
    roundRectPath(ctx, padX, cardY, contentW, cardH, 20);
    ctx.fill();
    ctx.strokeStyle = tpl.accent;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    const innerX = padX + 28;
    const innerW = contentW - 56;
    let curY = cardY + 52;

    if (isWallpaper) {
      ctx.fillStyle = tpl.headerText === "#f6df98" && !tpl.darkWallpaper ? tpl.ink : (tpl.darkWallpaper ? tpl.headerText : tpl.headerText);
      ctx.font = "700 36px Georgia, serif";
      ctx.textAlign = "left";
      ctx.fillText(`${MONTHS[monthIndex]} ${YEAR}`, innerX, curY);
      if (mData.caption) {
        ctx.fillStyle = tpl.muted;
        ctx.font = "italic 22px Georgia, serif";
        ctx.textAlign = "right";
        ctx.fillText(mData.caption.slice(0, 36), innerX + innerW, curY);
      }
      curY += 38;
    } else if (mData.caption) {
      ctx.fillStyle = tpl.muted;
      ctx.font = "italic 24px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText(mData.caption, W / 2, curY - 4);
      curY += 34;
    } else {
      curY += 6;
    }

    // Weekday Header
    const colW = innerW / 7;
    ctx.font = "700 20px system-ui, sans-serif";
    ctx.textAlign = "center";
    DAYS_HEADER.forEach((dLabel, idx) => {
      ctx.fillStyle = idx === 0 ? tpl.sunday : idx === 6 ? tpl.saturday : tpl.muted;
      ctx.fillText(dLabel, innerX + colW * idx + colW / 2, curY);
    });
    curY += 16;

    // Calendar Grid
    const firstDay = new Date(YEAR, monthIndex, 1).getDay();
    const daysInMonth = new Date(YEAR, monthIndex + 1, 0).getDate();
    const rows = Math.ceil((firstDay + daysInMonth) / 7);
    const legendReserve = 165;
    const gridH = cardY + cardH - legendReserve - curY;
    const rowH = Math.max(58, Math.floor(gridH / rows));
    const eventsMap = getEventsForMonth(monthIndex);

    for (let day = 1; day <= daysInMonth; day++) {
      const slot = firstDay + (day - 1);
      const r = Math.floor(slot / 7);
      const c = slot % 7;
      const cx = innerX + c * colW;
      const cy = curY + r * rowH;
      const dayEvents = eventsMap[day] || [];
      const hasHoliday = dayEvents.some(e => e.kind === "holiday");
      const customEvent = dayEvents.find(e => e.kind === "custom");

      if (hasHoliday || customEvent) {
        ctx.save();
        ctx.fillStyle = tpl.holidayBg;
        roundRectPath(ctx, cx + 4, cy + 4, colW - 8, rowH - 8, 10);
        ctx.fill();
        ctx.restore();
      }

      ctx.fillStyle = c === 0 ? tpl.sunday : c === 6 ? tpl.saturday : tpl.ink;
      ctx.font = "700 28px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(String(day), cx + colW / 2, cy + rowH * 0.52);

      // Event marker dots / mini emoji under date number
      if (dayEvents.length) {
        ctx.font = "600 15px system-ui, sans-serif";
        const marker = dayEvents.map(e => e.badge).slice(0, 2).join(" ");
        ctx.fillStyle = customEvent ? customEvent.color : tpl.accent;
        ctx.fillText(marker, cx + colW / 2, cy + rowH * 0.82);
      }
    }

    // Legend: Dates to Remember & Official Holidays for this month
    const legendY = cardY + cardH - legendReserve + 22;
    ctx.strokeStyle = "rgba(125,135,128,0.22)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(innerX, legendY - 14);
    ctx.lineTo(innerX + innerW, legendY - 14);
    ctx.stroke();

    const legendEntries = [];
    Object.keys(eventsMap).map(Number).sort((a, b) => a - b).forEach(d => {
      eventsMap[d].forEach(ev => {
        legendEntries.push(`${SHORT_MONTHS[monthIndex]} ${d}: ${ev.badge} ${ev.label}`);
      });
    });

    ctx.textAlign = "left";
    ctx.font = "600 17px system-ui, sans-serif";
    ctx.fillStyle = tpl.ink;
    const maxItems = 6;
    const colWidth = innerW / 2;
    legendEntries.slice(0, maxItems).forEach((text, i) => {
      const col = i < 3 ? 0 : 1;
      const row = i % 3;
      ctx.fillText(text.slice(0, 34), innerX + col * colWidth, legendY + row * 28 + 14);
    });
    if (!legendEntries.length) {
      ctx.fillStyle = tpl.muted;
      ctx.font = "italic 17px system-ui, sans-serif";
      ctx.fillText("Add personal birthdays or anniversaries to highlight them here.", innerX, legendY + 20);
    }

    // Subtle moon-sighting note + Small BRO Logo in Bottom-Right Corner
    const footerY = H - (isWallpaper ? 52 : 44);
    ctx.fillStyle = tpl.darkWallpaper ? "rgba(255,255,255,0.62)" : "rgba(40,50,42,0.65)";
    ctx.font = "500 15px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("*Lunar holidays subject to moon sighting · bezawadaruchuluoriginals.in", padX, footerY);

    if (broLogoImg) {
      const logoSize = isWallpaper ? 72 : 66;
      const lx = W - padX - logoSize;
      const ly = H - (isWallpaper ? 98 : 84);
      ctx.save();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(lx + logoSize / 2, ly + logoSize / 2, logoSize / 2 + 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(broLogoImg, lx, ly, logoSize, logoSize);
      ctx.restore();
    }
  }

  async function renderPreview() {
    const canvas = document.getElementById("previewCanvas");
    await renderMonthToCanvas(canvas, state.activeMonth, state.viewMode);
  }

  // ---------------- UI RENDERING ----------------

  function renderTemplates() {
    const grid = document.getElementById("templateGrid");
    grid.innerHTML = TEMPLATES.map(t => `
      <button type="button" class="tpl-card ${t.id === state.templateId ? "active" : ""}" data-tpl="${t.id}">
        <div class="tpl-swatch" style="background:${t.swatch};"></div>
        <span>${t.name}</span>
      </button>
    `).join("");
  }

  function renderMonthPills() {
    const wrap = document.getElementById("monthPills");
    wrap.innerHTML = SHORT_MONTHS.map((m, idx) => {
      const hasPhoto = state.months[idx].photos.some(Boolean);
      return `<button type="button" class="m-pill ${idx === state.activeMonth ? "active" : ""} ${hasPhoto ? "has-photo" : ""}" data-m="${idx}">${m}</button>`;
    }).join("");
    document.getElementById("activeMonthLabel").textContent = `${MONTHS[state.activeMonth]} ${YEAR}`;
    document.getElementById("galleryMonthRef").textContent = `${MONTHS[state.activeMonth]} ${YEAR}`;
  }

  function renderPhotoSlots() {
    const m = state.months[state.activeMonth];
    const count = m.layout === 4 ? 4 : 1;
    document.getElementById("layout1Btn").classList.toggle("active", count === 1);
    document.getElementById("layout4Btn").classList.toggle("active", count === 4);
    document.getElementById("monthCaptionInput").value = m.caption || "";

    const container = document.getElementById("photoSlotsContainer");
    container.className = "photo-slots" + (count === 4 ? " grid-4" : "");
    container.innerHTML = Array.from({ length: count }, (_, idx) => {
      const src = m.photos[idx];
      return `
        <div class="photo-slot">
          ${src ? `<img src="${src}" alt="Slot ${idx + 1}">` : `<span style="font-size:12.5px;color:#556059;">Photo ${count === 4 ? idx + 1 : ""}</span>`}
          <div class="slot-actions">
            <label class="btn-soft" style="padding:5px 10px;min-height:30px;font-size:12px;display:inline-flex;align-items:center;">
              ${src ? "Change" : "Upload"}
              <input type="file" accept="image/*" data-slot="${idx}" style="display:none;">
            </label>
            ${src ? `<button type="button" class="btn-soft" data-clear-slot="${idx}" style="padding:5px 10px;min-height:30px;font-size:12px;color:#b42318;">Remove</button>` : ""}
          </div>
        </div>
      `;
    }).join("");
  }

  function renderCustomDates() {
    const list = document.getElementById("customDatesList");
    if (!state.customDates.length) {
      list.innerHTML = '<p style="font-size:12.5px;color:#666;margin:4px 0 0;">No personal dates added yet.</p>';
      return;
    }
    list.innerHTML = state.customDates.map(cd => {
      const meta = WISH_TYPES[cd.type] || WISH_TYPES.important;
      return `
        <div class="date-chip">
          <span>${meta.badge} <strong>${SHORT_MONTHS[cd.month]} ${cd.day}</strong> — ${escapeHtml(cd.name)} <em style="color:#666;">(${meta.label})</em></span>
          <button type="button" data-del-date="${cd.id}" style="border:0;background:none;color:#b42318;font-weight:700;cursor:pointer;">✕</button>
        </div>
      `;
    }).join("");
  }

  function escapeHtml(s) {
    return String(s || "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
  }

  // ---------------- AUTH GATE & EXPORTS ----------------

  function isLoggedIn() {
    return Boolean(localStorage.getItem(TOKEN_KEY));
  }

  function requireLoginThen(fn) {
    if (isLoggedIn()) {
      fn();
      return;
    }
    pendingExportAction = fn;
    document.getElementById("calAuthMsg").textContent = "";
    document.getElementById("calAuthModal").style.display = "flex";
  }

  async function logExportMetadata(exportType) {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) return;
    try {
      await fetch("/api/calendar/gallery", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + token,
          "x-tenant-id": TENANT_ID
        },
        body: JSON.stringify({
          action: "log_export",
          template_id: state.templateId,
          export_type: exportType,
          save_mode: state.saveMode,
          photo_months_count: state.months.filter(m => m.photos.some(Boolean)).length
        })
      });
    } catch (e) {}
  }

  function triggerBlobDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 800);
  }

  async function exportCurrentPng() {
    const status = document.getElementById("exportStatusMsg");
    status.textContent = "Preparing high-res image...";
    const offscreen = document.createElement("canvas");
    await renderMonthToCanvas(offscreen, state.activeMonth, state.viewMode);

    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    if (isIOS) {
      document.getElementById("iosSaveImg").src = offscreen.toDataURL("image/png");
      document.getElementById("iosSaveModal").style.display = "flex";
      status.textContent = "";
      logExportMetadata("single_png_ios");
      return;
    }

    offscreen.toBlob((blob) => {
      triggerBlobDownload(blob, `BRO_2027_${SHORT_MONTHS[state.activeMonth]}_${state.viewMode}.png`);
      status.textContent = "Downloaded!";
      logExportMetadata("single_png");
    }, "image/png");
  }

  async function exportAllWallpapersZip() {
    const status = document.getElementById("exportStatusMsg");
    const btn = document.getElementById("dlAllWallpapersBtn");
    btn.disabled = true;

    try {
      if (typeof window.JSZip !== "function") {
        throw new Error("ZIP library still loading—please try again in a moment.");
      }
      const zip = new window.JSZip();
      const offscreen = document.createElement("canvas");
      for (let m = 0; m < 12; m++) {
        status.textContent = `Rendering wallpaper ${m + 1} of 12 (${MONTHS[m]})...`;
        await renderMonthToCanvas(offscreen, m, "wallpaper");
        const blob = await new Promise(res => offscreen.toBlob(res, "image/jpeg", 0.92));
        const num = String(m + 1).padStart(2, "0");
        zip.file(`${num}_${MONTHS[m]}_2027_Wallpaper.jpg`, blob);
      }
      status.textContent = "Packaging ZIP file...";
      const zipBlob = await zip.generateAsync({ type: "blob" });
      triggerBlobDownload(zipBlob, "BRO_2027_Mobile_Wallpapers.zip");
      status.textContent = "All 12 mobile wallpapers downloaded!";
      logExportMetadata("wallpapers_zip");
    } catch (err) {
      status.textContent = err.message;
    } finally {
      btn.disabled = false;
    }
  }

  async function exportFullPdf() {
    const status = document.getElementById("exportStatusMsg");
    const btn = document.getElementById("dlPdfBtn");
    btn.disabled = true;

    try {
      if (!window.jspdf || !window.jspdf.jsPDF) {
        throw new Error("PDF library still loading—please try again in a moment.");
      }
      const { jsPDF } = window.jspdf;
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      const offscreen = document.createElement("canvas");

      for (let m = 0; m < 12; m++) {
        status.textContent = `Rendering printable page ${m + 1} of 12 (${MONTHS[m]})...`;
        await renderMonthToCanvas(offscreen, m, "printable");
        const imgData = offscreen.toDataURL("image/jpeg", 0.9);
        if (m > 0) pdf.addPage();
        pdf.addImage(imgData, "JPEG", 0, 0, 210, 297);
      }

      status.textContent = "Saving 2027 PDF...";
      pdf.save("BRO_2027_Custom_Calendar.pdf");
      status.textContent = "Full 2027 PDF downloaded!";
      logExportMetadata("full_pdf");
    } catch (err) {
      status.textContent = err.message;
    } finally {
      btn.disabled = false;
    }
  }

  async function submitGalleryCard() {
    const status = document.getElementById("exportStatusMsg");
    const consent = document.getElementById("galleryConsentCheck").checked;
    if (!consent) {
      status.textContent = "Please check the optional consent box first.";
      return;
    }
    status.textContent = "Preparing compressed preview for Inspiration Gallery...";
    try {
      const offscreen = document.createElement("canvas");
      await renderMonthToCanvas(offscreen, state.activeMonth, "wallpaper");

      // Compress under 45 KB WebP/JPEG for Google Sheets cell limit
      const thumb = document.createElement("canvas");
      thumb.width = 432;
      thumb.height = 768;
      thumb.getContext("2d").drawImage(offscreen, 0, 0, 432, 768);
      let quality = 0.72;
      let dataUrl = thumb.toDataURL("image/webp", quality);
      while (dataUrl.length > 44000 && quality > 0.25) {
        quality -= 0.12;
        dataUrl = thumb.toDataURL("image/jpeg", quality);
      }

      let creatorName = "BRO Customer";
      try {
        const prof = JSON.parse(localStorage.getItem(PROFILE_KEY) || "{}");
        if (prof.name) creatorName = String(prof.name).trim().split(/\s+/)[0];
      } catch (e) {}

      const tpl = getTemplate();
      const res = await fetch("/api/calendar/gallery", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + localStorage.getItem(TOKEN_KEY),
          "x-tenant-id": TENANT_ID
        },
        body: JSON.stringify({
          showcaseConsent: true,
          preview_url: dataUrl,
          creator_name: creatorName,
          template_id: tpl.id,
          template_name: tpl.name,
          month_label: `${MONTHS[state.activeMonth]} 2027`
        })
      });
      const data = await res.json();
      status.textContent = data.success ? data.message : (data.error || "Could not submit card.");
    } catch (err) {
      status.textContent = err.message;
    }
  }

  async function loadPublicGallery() {
    const grid = document.getElementById("publicGalleryGrid");
    try {
      const res = await fetch("/api/calendar/gallery", { headers: { "x-tenant-id": TENANT_ID } });
      const data = await res.json();
      const items = (data && data.items) || [];
      if (!items.length) {
        grid.innerHTML = '<p style="font-size:14px;color:#666;">Be the first to share your 2027 calendar design in our Inspiration Gallery!</p>';
        return;
      }
      grid.innerHTML = items.map(it => `
        <div class="insp-card">
          <img src="${escapeHtml(it.preview_url)}" alt="${escapeHtml(it.template_name)}">
          <div class="insp-meta">
            <strong>${escapeHtml(it.creator_name)}</strong>
            <div style="color:#556059;font-size:12px;">${escapeHtml(it.template_name)} · ${escapeHtml(it.month_label)}</div>
          </div>
        </div>
      `).join("");
    } catch (e) {
      grid.innerHTML = '<p style="font-size:14px;color:#666;">Inspiration Gallery will load shortly.</p>';
    }
  }

  // ---------------- EVENT BINDINGS ----------------

  function bindEvents() {
    document.getElementById("modeQuickBtn").addEventListener("click", async () => {
      state.saveMode = "quick";
      await clearDraftFromIdb();
      updateDraftBadge();
    });

    document.getElementById("modeDraftBtn").addEventListener("click", async () => {
      state.saveMode = "draft";
      state.createdAt = Date.now();
      state.expiresAt = state.createdAt + DRAFT_TTL_MS;
      await saveDraftToIdb();
      updateDraftBadge();
    });

    document.getElementById("discardDraftBtn").addEventListener("click", async () => {
      await clearDraftFromIdb();
      state.saveMode = "quick";
      state.months = Array.from({ length: 12 }, () => ({ layout: 1, photos: [null, null, null, null], caption: "" }));
      state.customDates = [];
      renderMonthPills();
      renderPhotoSlots();
      renderCustomDates();
      updateDraftBadge();
      renderPreview();
    });

    document.getElementById("calendarTitleInput").addEventListener("input", (e) => {
      state.title = e.target.value;
      saveDraftToIdb();
      renderPreview();
    });

    document.getElementById("includeHolidaysToggle").addEventListener("change", (e) => {
      state.includeHolidays = e.target.checked;
      saveDraftToIdb();
      renderPreview();
    });

    document.getElementById("templateGrid").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-tpl]");
      if (!btn) return;
      state.templateId = btn.getAttribute("data-tpl");
      renderTemplates();
      saveDraftToIdb();
      renderPreview();
    });

    document.getElementById("monthPills").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-m]");
      if (!btn) return;
      state.activeMonth = Number(btn.getAttribute("data-m"));
      renderMonthPills();
      renderPhotoSlots();
      renderPreview();
    });

    document.getElementById("layout1Btn").addEventListener("click", () => {
      state.months[state.activeMonth].layout = 1;
      renderPhotoSlots();
      saveDraftToIdb();
      renderPreview();
    });

    document.getElementById("layout4Btn").addEventListener("click", () => {
      state.months[state.activeMonth].layout = 4;
      renderPhotoSlots();
      saveDraftToIdb();
      renderPreview();
    });

    document.getElementById("monthCaptionInput").addEventListener("input", (e) => {
      state.months[state.activeMonth].caption = e.target.value;
      saveDraftToIdb();
      renderPreview();
    });

    document.getElementById("photoSlotsContainer").addEventListener("change", async (e) => {
      const slot = e.target.getAttribute("data-slot");
      if (slot === null || !e.target.files || !e.target.files[0]) return;
      try {
        const dataUrl = await downscalePhotoFile(e.target.files[0]);
        state.months[state.activeMonth].photos[Number(slot)] = dataUrl;
        renderMonthPills();
        renderPhotoSlots();
        await saveDraftToIdb();
        renderPreview();
      } catch (err) {
        alert(err.message);
      }
    });

    document.getElementById("photoSlotsContainer").addEventListener("click", async (e) => {
      const clearIdx = e.target.getAttribute("data-clear-slot");
      if (clearIdx === null) return;
      state.months[state.activeMonth].photos[Number(clearIdx)] = null;
      renderMonthPills();
      renderPhotoSlots();
      await saveDraftToIdb();
      renderPreview();
    });

    document.getElementById("addCustomDateBtn").addEventListener("click", async () => {
      const name = document.getElementById("customDateName").value.trim();
      const type = document.getElementById("customDateType").value;
      const month = Number(document.getElementById("customDateMonth").value);
      const day = Number(document.getElementById("customDateDay").value);
      const maxDay = new Date(YEAR, month + 1, 0).getDate();
      if (!name || !day || day < 1 || day > maxDay) {
        alert(`Please enter a name and valid day (1–${maxDay}) for ${MONTHS[month]}.`);
        return;
      }
      state.customDates.push({ id: "cd_" + Date.now(), month, day, name, type });
      document.getElementById("customDateName").value = "";
      renderCustomDates();
      await saveDraftToIdb();
      renderPreview();
    });

    document.getElementById("customDatesList").addEventListener("click", async (e) => {
      const id = e.target.getAttribute("data-del-date");
      if (!id) return;
      state.customDates = state.customDates.filter(d => d.id !== id);
      renderCustomDates();
      await saveDraftToIdb();
      renderPreview();
    });

    document.getElementById("viewWallpaperBtn").addEventListener("click", () => {
      state.viewMode = "wallpaper";
      document.getElementById("viewWallpaperBtn").classList.add("active");
      document.getElementById("viewPrintableBtn").classList.remove("active");
      document.getElementById("previewSizeHint").textContent = "Lock-screen safe framing";
      renderPreview();
    });

    document.getElementById("viewPrintableBtn").addEventListener("click", () => {
      state.viewMode = "printable";
      document.getElementById("viewPrintableBtn").classList.add("active");
      document.getElementById("viewWallpaperBtn").classList.remove("active");
      document.getElementById("previewSizeHint").textContent = "A4 Portrait printable page";
      renderPreview();
    });

    document.getElementById("dlCurrentPngBtn").addEventListener("click", () => requireLoginThen(exportCurrentPng));
    document.getElementById("dlAllWallpapersBtn").addEventListener("click", () => requireLoginThen(exportAllWallpapersZip));
    document.getElementById("dlPdfBtn").addEventListener("click", () => requireLoginThen(exportFullPdf));

    document.getElementById("galleryConsentCheck").addEventListener("change", (e) => {
      document.getElementById("submitGalleryBtn").style.display = e.target.checked ? "inline-flex" : "none";
    });
    document.getElementById("submitGalleryBtn").addEventListener("click", () => requireLoginThen(submitGalleryCard));

    // Auth Modal Controls
    document.getElementById("closeCalAuthBtn").addEventListener("click", () => {
      document.getElementById("calAuthModal").style.display = "none";
    });
    document.getElementById("closeIosModalBtn").addEventListener("click", () => {
      document.getElementById("iosSaveModal").style.display = "none";
    });

    document.getElementById("calTabRegBtn").addEventListener("click", () => {
      document.getElementById("calTabRegBtn").classList.add("active");
      document.getElementById("calTabLoginBtn").classList.remove("active");
      document.getElementById("calRegForm").style.display = "grid";
      document.getElementById("calLoginForm").style.display = "none";
    });
    document.getElementById("calTabLoginBtn").addEventListener("click", () => {
      document.getElementById("calTabLoginBtn").classList.add("active");
      document.getElementById("calTabRegBtn").classList.remove("active");
      document.getElementById("calLoginForm").style.display = "grid";
      document.getElementById("calRegForm").style.display = "none";
    });

    document.getElementById("calRegForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const msg = document.getElementById("calAuthMsg");
      msg.textContent = "";
      try {
        const res = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-tenant-id": TENANT_ID },
          body: JSON.stringify({
            name: document.getElementById("calRegName").value.trim(),
            phone: document.getElementById("calRegPhone").value.trim(),
            email: document.getElementById("calRegEmail").value.trim(),
            password: document.getElementById("calRegPass").value,
            consentAccepted: document.getElementById("calRegConsent").checked,
            marketingOptIn: document.getElementById("calRegMarketing").checked,
            source: "calendar_studio"
          })
        });
        const data = await res.json();
        if (!res.ok || !data.success || !data.token) {
          msg.textContent = data.error || "Registration failed.";
          return;
        }
        localStorage.setItem(TOKEN_KEY, data.token);
        if (data.user) localStorage.setItem(PROFILE_KEY, JSON.stringify(data.user));
        if (typeof window.reloadAppNavMenu === "function") window.reloadAppNavMenu();
        document.getElementById("calAuthModal").style.display = "none";
        if (typeof pendingExportAction === "function") {
          const fn = pendingExportAction;
          pendingExportAction = null;
          fn();
        }
      } catch (err) {
        msg.textContent = err.message;
      }
    });

    document.getElementById("calLoginForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const msg = document.getElementById("calAuthMsg");
      msg.textContent = "";
      try {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-tenant-id": TENANT_ID },
          body: JSON.stringify({
            email: document.getElementById("calLoginEmail").value.trim(),
            password: document.getElementById("calLoginPass").value
          })
        });
        const data = await res.json();
        if (!res.ok || !data.success || !data.token) {
          msg.textContent = data.error || "Invalid login credentials.";
          return;
        }
        localStorage.setItem(TOKEN_KEY, data.token);
        if (data.user) localStorage.setItem(PROFILE_KEY, JSON.stringify(data.user));
        if (typeof window.reloadAppNavMenu === "function") window.reloadAppNavMenu();
        document.getElementById("calAuthModal").style.display = "none";
        if (typeof pendingExportAction === "function") {
          const fn = pendingExportAction;
          pendingExportAction = null;
          fn();
        }
      } catch (err) {
        msg.textContent = err.message;
      }
    });

    window.addEventListener("beforeunload", (e) => {
      if (state.saveMode === "quick" && (state.months.some(m => m.photos.some(Boolean)) || state.customDates.length > 0)) {
        e.preventDefault();
        e.returnValue = "";
      }
    });
  }

  // ---------------- BOOT ----------------

  (async function boot() {
    document.getElementById("customDateMonth").innerHTML = MONTHS.map((m, i) => `<option value="${i}">${m}</option>`).join("");
    await loadDraftFromIdb();
    document.getElementById("calendarTitleInput").value = state.title;
    document.getElementById("includeHolidaysToggle").checked = state.includeHolidays;
    updateDraftBadge();
    renderTemplates();
    renderMonthPills();
    renderPhotoSlots();
    renderCustomDates();
    bindEvents();
    await renderPreview();
    loadPublicGallery();
  })();
})();
