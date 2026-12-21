/**
 * Bezawada Ruchulu Originals - 2027 Custom Photo Calendar & Mobile Wallpaper Studio
 * 100% client-side rendering with optional 5-day device-local IndexedDB drafts.
 */
(function () {
  const YEAR = 2027;
  const DEFAULT_TITLE = "Our 2027 Memories";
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
    "4-17": "Bakrid (Id-ul-Zuha)",
    "4-20": "Buddha Purnima",
    "5-16": "Muharram",
    "7-15": "Independence Day & Eid-e-Milad",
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
      cardTitleColor: "#0e3924",
      accent: "#d4a843",
      ink: "#16241c",
      muted: "#546359",
      sunday: "#b42318",
      saturday: "#24573d",
      holidayBg: "#fdf2d3",
      specialBg: "#fde6ee",
      specialBorder: "#d63b72",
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
      specialBg: "#fff0d6",
      specialBorder: "#c47d14",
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
      specialBg: "#fce4ec",
      specialBorder: "#c23b75",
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
      specialBg: "#e6f4ec",
      specialBorder: "#1b6b42",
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
      specialBg: "#3d2230",
      specialBorder: "#f085ad",
      darkWallpaper: true,
      darkCard: true,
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
      specialBg: "#fde5ec",
      specialBorder: "#c23b75",
      darkWallpaper: false,
      borderStyle: "polaroid"
    },
    {
      id: "christmas_festive",
      name: "Christmas Joy (Holly & Pine)",
      swatch: "linear-gradient(135deg,#8b1a23,#174a2e)",
      bg: "#7a1620",
      cardBg: "#fffdf9",
      headerText: "#fce9b2",
      cardTitleColor: "#174a2e",
      accent: "#d4a843",
      ink: "#1b2620",
      muted: "#5e6862",
      sunday: "#b42318",
      saturday: "#174a2e",
      holidayBg: "#e7f3ec",
      specialBg: "#fde6ea",
      specialBorder: "#b42318",
      darkWallpaper: true,
      borderStyle: "double"
    },
    {
      id: "sankranti_harvest",
      name: "Sankranti Harvest (Marigold)",
      swatch: "linear-gradient(135deg,#f6b93b,#1f6f43)",
      bg: "#fff4d9",
      cardBg: "#ffffff",
      headerText: "#1b5e38",
      cardTitleColor: "#b84b14",
      accent: "#e08b1b",
      ink: "#23211a",
      muted: "#6b5f4e",
      sunday: "#b42318",
      saturday: "#1b5e38",
      holidayBg: "#fff0cc",
      specialBg: "#e6f5ec",
      specialBorder: "#1b5e38",
      darkWallpaper: false,
      borderStyle: "double"
    }
  ];

  const WISH_TYPES = {
    birthday: { label: "Birthday", badge: "🎂", color: "#c23b75" },
    wedding: { label: "Wedding Anniv.", badge: "💍", color: "#9c6b12" },
    memorial: { label: "In Memory", badge: "🕯️", color: "#4e5964" },
    important: { label: "Important", badge: "⭐", color: "#1d5b3a" }
  };

  function makeEmptyMonths() {
    return Array.from({ length: 12 }, () => ({
      layout: 1,
      canvasStyle: "style1", // "style1" (default) | "style2" | "style3" | "style4"
      photos: [null, null, null, null],
      caption: ""
    }));
  }

  function normalizeSlot(val) {
    if (!val) return null;
    if (typeof val === "string") return { src: val, panX: 0.5, panY: 0.5, zoom: 1 };
    if (val && typeof val.src === "string") {
      return {
        src: val.src,
        panX: typeof val.panX === "number" ? val.panX : 0.5,
        panY: typeof val.panY === "number" ? val.panY : 0.5,
        zoom: typeof val.zoom === "number" ? val.zoom : 1
      };
    }
    return null;
  }

  const state = {
    saveMode: "quick",
    templateId: "bengaluru_royal",
    frameStyle: "rounded", // "rounded" | "arch" | "polaroid" | "editorial"
    title: DEFAULT_TITLE,
    includeHolidays: true,
    extraClockSpace: false,
    activeMonth: 0,
    activeSlot: 0,
    viewMode: "wallpaper",
    months: makeEmptyMonths(),
    customDates: [],
    hasPersistedDraft: false,
    createdAt: Date.now(),
    expiresAt: Date.now() + DRAFT_TTL_MS
  };

  const imageCache = new Map();
  let broLogoImg = null;
  let pendingExportAction = null;
  let lastSlotRects = []; // For pointer drag & tilted-card hit-testing on canvas

  function hasStartedWork() {
    const hasPhoto = state.months.some(m => m.photos.some(Boolean));
    const hasCaption = state.months.some(m => Boolean(m.caption && m.caption.trim()));
    const hasCustomTitle = state.title.trim() !== "" && state.title.trim() !== DEFAULT_TITLE;
    return state.hasPersistedDraft || hasPhoto || hasCaption || state.customDates.length > 0 || hasCustomTitle;
  }

  // ---------------- INDEXEDDB (5-DAY DEVICE DRAFT) ----------------

  function openIdb() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) return reject(new Error("IndexedDB unavailable"));
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE);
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
      state.hasPersistedDraft = true;
      tx.objectStore(IDB_STORE).put({
        templateId: state.templateId,
        frameStyle: state.frameStyle,
        title: state.title,
        includeHolidays: state.includeHolidays,
        extraClockSpace: state.extraClockSpace,
        months: state.months,
        customDates: state.customDates,
        createdAt: state.createdAt,
        expiresAt: state.expiresAt
      }, DRAFT_KEY);
      updateModeAndDraftUI();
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
      state.hasPersistedDraft = true;
      state.templateId = record.templateId || state.templateId;
      state.frameStyle = "rounded";
      state.title = record.title || state.title;
      state.includeHolidays = record.includeHolidays !== false;
      state.extraClockSpace = Boolean(record.extraClockSpace);
      if (Array.isArray(record.months) && record.months.length === 12) {
        state.months = record.months.map(m => ({
          layout: m.layout === 4 ? 4 : 1,
          canvasStyle: m.canvasStyle || "style1",
          photos: Array.from({ length: 4 }, (_, i) => normalizeSlot(m.photos && m.photos[i])),
          caption: m.caption || ""
        }));
      }
      state.customDates = Array.isArray(record.customDates) ? record.customDates : [];
      state.createdAt = record.createdAt || Date.now();
      state.expiresAt = record.expiresAt || (Date.now() + DRAFT_TTL_MS);
    } catch (e) {
      console.warn("Draft load skipped:", e.message);
    }
  }

  async function clearDraftFromIdb() {
    state.hasPersistedDraft = false;
    try {
      const db = await openIdb();
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).delete(DRAFT_KEY);
    } catch (e) {}
  }

  function updateModeAndDraftUI() {
    const bar = document.getElementById("draftStatusBar");
    const quickBtn = document.getElementById("modeQuickBtn");
    const draftBtn = document.getElementById("modeDraftBtn");
    const lockNote = document.getElementById("modeLockNote");
    const discardBtn = document.getElementById("discardDraftBtn");

    quickBtn.classList.toggle("active", state.saveMode === "quick");
    draftBtn.classList.toggle("active", state.saveMode === "draft");

    const locked = hasStartedWork();
    quickBtn.disabled = locked && state.saveMode !== "quick";
    draftBtn.disabled = locked && state.saveMode !== "draft";
    lockNote.style.display = locked ? "block" : "none";
    discardBtn.style.display = locked ? "inline-flex" : "none";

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
      img.onload = () => { imageCache.set(src, img); resolve(img); };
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
          c.getContext("2d").drawImage(img, 0, 0, width, height);
          resolve(c.toDataURL("image/jpeg", 0.85));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function applyFrameClip(ctx, x, y, w, h, frameStyle) {
    if (frameStyle === "arch") {
      const archR = Math.min(w / 2, h * 0.45);
      ctx.beginPath();
      ctx.moveTo(x, y + h);
      ctx.lineTo(x, y + archR);
      ctx.arc(x + w / 2, y + archR, w / 2, Math.PI, 0, false);
      ctx.lineTo(x + w, y + h);
      ctx.closePath();
      return;
    }
    if (frameStyle === "editorial") {
      const cut = Math.min(w, h) * 0.09;
      ctx.beginPath();
      ctx.moveTo(x + cut, y);
      ctx.lineTo(x + w - cut, y);
      ctx.lineTo(x + w, y + cut);
      ctx.lineTo(x + w, y + h - cut);
      ctx.lineTo(x + w - cut, y + h);
      ctx.lineTo(x + cut, y + h);
      ctx.lineTo(x, y + h - cut);
      ctx.lineTo(x, y + cut);
      ctx.closePath();
      return;
    }
    const rad = frameStyle === "polaroid" ? 4 : 18;
    roundRectPath(ctx, x, y, w, h, rad);
  }

  function drawFittedPhotoContent(ctx, img, slotObj, x, y, w, h, placeholderLabel) {
    if (!img) {
      ctx.fillStyle = "rgba(125,135,128,0.16)";
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = "rgba(70,82,74,0.68)";
      ctx.font = w < 280 ? "600 17px system-ui, sans-serif" : "600 22px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(placeholderLabel || "Upload Photo", x + w / 2, y + h / 2);
      return;
    }

    const panX = slotObj && typeof slotObj.panX === "number" ? slotObj.panX : 0.5;
    const panY = slotObj && typeof slotObj.panY === "number" ? slotObj.panY : 0.5;
    const zoom = slotObj && typeof slotObj.zoom === "number" ? Math.max(1, slotObj.zoom) : 1;

    const ir = img.width / img.height;
    const br = w / h;
    let baseW, baseH;
    if (ir > br) {
      baseH = h;
      baseW = h * ir;
    } else {
      baseW = w;
      baseH = w / ir;
    }
    const dw = baseW * zoom;
    const dh = baseH * zoom;
    const maxOverflowX = Math.max(0, dw - w);
    const maxOverflowY = Math.max(0, dh - h);
    const dx = x - maxOverflowX * panX;
    const dy = y - maxOverflowY * panY;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, dx, dy, dw, dh);
  }

  function drawCoverImage(ctx, img, slotObj, x, y, w, h, frameStyle, accentColor, placeholderLabel) {
    ctx.save();
    applyFrameClip(ctx, x, y, w, h, frameStyle);
    ctx.clip();
    drawFittedPhotoContent(ctx, img, slotObj, x, y, w, h, placeholderLabel);
    ctx.restore();

    if (frameStyle === "arch" || frameStyle === "editorial") {
      ctx.save();
      applyFrameClip(ctx, x, y, w, h, frameStyle);
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawTiltedCard(ctx, img, slotObj, x, y, w, h, angleDeg, placeholderLabel) {
    const cx = x + w / 2;
    const cy = y + h / 2;
    const pad = Math.max(7, Math.round(Math.min(w, h) * 0.055));

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((angleDeg * Math.PI) / 180);

    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.34)";
    ctx.shadowBlur = 18;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = "#ffffff";
    roundRectPath(ctx, -w / 2, -h / 2, w, h, 4);
    ctx.fill();
    ctx.restore();

    ctx.save();
    roundRectPath(ctx, -w / 2 + pad, -h / 2 + pad, w - pad * 2, h - pad * 2, 2);
    ctx.clip();
    ctx.fillStyle = "#f2f4f2";
    ctx.fillRect(-w / 2 + pad, -h / 2 + pad, w - pad * 2, h - pad * 2);
    drawFittedPhotoContent(ctx, img, slotObj, -w / 2 + pad, -h / 2 + pad, w - pad * 2, h - pad * 2, placeholderLabel);
    ctx.restore();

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

  async function renderMonthToCanvas(canvas, monthIndex, mode, opts) {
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

    // Decorative outer border
    if (tpl.borderStyle === "double") {
      ctx.strokeStyle = tpl.accent;
      ctx.lineWidth = 6;
      ctx.strokeRect(22, 22, W - 44, H - 44);
      ctx.lineWidth = 2;
      ctx.strokeRect(36, 36, W - 72, H - 72);
    } else if (tpl.borderStyle === "botanical") {
      ctx.strokeStyle = tpl.accent;
      ctx.lineWidth = 4;
      ctx.strokeRect(26, 26, W - 52, H - 52);
    }

    const slotCount = mData.layout === 4 ? 4 : 1;
    const normalizedSlots = Array.from({ length: slotCount }, (_, i) => normalizeSlot(mData.photos[i]));
    const imgs = await Promise.all(normalizedSlots.map(s => loadImage(s ? s.src : null)));
    if (!broLogoImg) broLogoImg = await loadImage("Assets/Brand_logo.png");

    const padX = isWallpaper ? 58 : 72;
    const contentW = W - padX * 2;
    const topClockOffset = (isWallpaper && state.extraClockSpace) ? 200 : 0;

    if (isWallpaper) {
      const titleY = 92 + topClockOffset;
      ctx.fillStyle = tpl.headerText;
      ctx.font = "700 34px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText(state.title || DEFAULT_TITLE, W / 2, titleY);
    } else {
      ctx.fillStyle = tpl.headerText;
      ctx.font = "700 36px Georgia, serif";
      ctx.textAlign = "left";
      ctx.fillText(state.title || DEFAULT_TITLE, padX, 108);

      ctx.font = "700 36px Georgia, serif";
      ctx.textAlign = "right";
      ctx.fillText(`${MONTHS[monthIndex]} ${YEAR}`, W - padX, 108);
    }

    // Photo Box (tighter top spacing—no huge empty gap!)
    const photoY = isWallpaper ? (132 + topClockOffset) : 144;
    const photoH = isWallpaper ? (state.extraClockSpace ? 610 : 715) : 610;
    const cStyle = mData.canvasStyle || "style1";
    const slotRects = [];

    if (state.frameStyle === "polaroid") {
      ctx.save();
      ctx.fillStyle = "#ffffff";
      ctx.shadowColor = "rgba(0,0,0,0.16)";
      ctx.shadowBlur = 20;
      ctx.fillRect(padX - 12, photoY - 12, contentW + 24, photoH + 40);
      ctx.restore();
    }

    if (slotCount === 1) {
      drawCoverImage(ctx, imgs[0], normalizedSlots[0], padX, photoY, contentW, photoH, state.frameStyle, tpl.accent, "Upload Photo");
      slotRects.push({ slotIndex: 0, x: padX, y: photoY, w: contentW, h: photoH, angle: 0 });
    } else if (cStyle === "style2") {
      // Style 2: Main Hero + 3 Floating Tilted Side Cards
      drawCoverImage(ctx, imgs[0], normalizedSlots[0], padX, photoY, contentW, photoH, state.frameStyle, tpl.accent, "Hero Photo 1");
      slotRects.push({ slotIndex: 0, x: padX, y: photoY, w: contentW, h: photoH, angle: 0 });

      const cardW = Math.round(contentW * 0.255);
      const gapY = 18;
      const cardH = Math.round(Math.min(cardW * 1.06, (photoH - 64 - gapY * 2) / 3));
      const totalStackH = cardH * 3 + gapY * 2;
      const startY = photoY + Math.round((photoH - totalStackH) / 2);
      const baseX = padX + contentW - cardW - 22;
      const xShifts = [4, -18, 2];
      const angles = [4, -3.5, 2.5];

      [1, 2, 3].forEach((slotIdx, k) => {
        const cx = baseX + xShifts[k];
        const cy = startY + k * (cardH + gapY);
        drawTiltedCard(ctx, imgs[slotIdx], normalizedSlots[slotIdx], cx, cy, cardW, cardH, angles[k], `Photo ${slotIdx + 1}`);
        slotRects.push({ slotIndex: slotIdx, x: cx, y: cy, w: cardW, h: cardH, angle: angles[k] });
      });
    } else if (cStyle === "style3") {
      // Style 3: Portrait Hero + 3 Staggered Bottom Strip Snapshots
      drawCoverImage(ctx, imgs[0], normalizedSlots[0], padX, photoY, contentW, photoH, state.frameStyle, tpl.accent, "Hero Photo 1");
      slotRects.push({ slotIndex: 0, x: padX, y: photoY, w: contentW, h: photoH, angle: 0 });

      const cardW = Math.round(contentW * 0.27);
      const cardH = Math.round(Math.min(cardW * 1.04, photoH * 0.34));
      const sidePad = 26;
      const stripGap = Math.round((contentW - sidePad * 2 - cardW * 3) / 2);
      const baseY = photoY + photoH - cardH - 18;
      const yOffsets = [6, -16, 4];
      const angles = [-2.5, 1.2, -2];

      [1, 2, 3].forEach((slotIdx, k) => {
        const cx = padX + sidePad + k * (cardW + stripGap);
        const cy = baseY + yOffsets[k];
        drawTiltedCard(ctx, imgs[slotIdx], normalizedSlots[slotIdx], cx, cy, cardW, cardH, angles[k], `Photo ${slotIdx + 1}`);
        slotRects.push({ slotIndex: slotIdx, x: cx, y: cy, w: cardW, h: cardH, angle: angles[k] });
      });
    } else if (cStyle === "style4") {
      // Style 4: Asymmetric Feature Split (Hero Left + 3 Stacked Right)
      const gap = 14;
      const heroW = Math.round(contentW * 0.64);
      const sideW = contentW - heroW - gap;
      const sideH = (photoH - gap * 2) / 3;

      drawCoverImage(ctx, imgs[0], normalizedSlots[0], padX, photoY, heroW, photoH, state.frameStyle, tpl.accent, "Hero Photo 1");
      slotRects.push({ slotIndex: 0, x: padX, y: photoY, w: heroW, h: photoH, angle: 0 });

      [1, 2, 3].forEach((slotIdx, k) => {
        const sx = padX + heroW + gap;
        const sy = photoY + k * (sideH + gap);
        drawCoverImage(ctx, imgs[slotIdx], normalizedSlots[slotIdx], sx, sy, sideW, sideH, state.frameStyle, tpl.accent, `Photo ${slotIdx + 1}`);
        slotRects.push({ slotIndex: slotIdx, x: sx, y: sy, w: sideW, h: sideH, angle: 0 });
      });
    } else {
      // Style 1 (Default): Classic 2x2 Grid
      const gap = 14;
      const cellW = (contentW - gap) / 2;
      const cellH = (photoH - gap) / 2;
      const coords = [
        [padX, photoY],
        [padX + cellW + gap, photoY],
        [padX, photoY + cellH + gap],
        [padX + cellW + gap, photoY + cellH + gap]
      ];
      coords.forEach(([cx, cy], idx) => {
        drawCoverImage(ctx, imgs[idx], normalizedSlots[idx], cx, cy, cellW, cellH, state.frameStyle, tpl.accent, `Photo ${idx + 1}`);
        slotRects.push({ slotIndex: idx, x: cx, y: cy, w: cellW, h: cellH, angle: 0 });
      });
    }

    if (canvas && canvas.id === "previewCanvas") {
      lastSlotRects = slotRects;
    }

    // Calendar Card (footerReserve keeps text safely inside inner borders >= 36px from canvas edge)
    const footerReserve = isWallpaper ? 124 : 112;
    const cardY = photoY + photoH + 24;
    const cardH = H - cardY - footerReserve;

    ctx.save();
    ctx.fillStyle = tpl.cardBg;
    roundRectPath(ctx, padX, cardY, contentW, cardH, 20);
    ctx.fill();
    ctx.strokeStyle = tpl.accent;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();

    const innerX = padX + 26;
    const innerW = contentW - 52;
    let curY = cardY + 50;

    if (isWallpaper) {
      ctx.fillStyle = tpl.cardTitleColor || tpl.headerText;
      ctx.font = "700 38px Georgia, serif";
      ctx.textAlign = "left";
      ctx.fillText(`${MONTHS[monthIndex]} ${YEAR}`, innerX, curY);
      if (mData.caption) {
        ctx.fillStyle = tpl.muted;
        ctx.font = "italic 23px Georgia, serif";
        ctx.textAlign = "right";
        ctx.fillText(mData.caption.slice(0, 34), innerX + innerW, curY);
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
    ctx.font = "700 22px system-ui, sans-serif";
    ctx.textAlign = "center";
    DAYS_HEADER.forEach((dLabel, idx) => {
      ctx.fillStyle = idx === 0 ? tpl.sunday : idx === 6 ? tpl.saturday : tpl.muted;
      ctx.fillText(dLabel, innerX + colW * idx + colW / 2, curY);
    });
    curY += 16;

    const firstDay = new Date(YEAR, monthIndex, 1).getDay();
    const daysInMonth = new Date(YEAR, monthIndex + 1, 0).getDate();
    const rows = Math.ceil((firstDay + daysInMonth) / 7);
    const legendReserve = 195;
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

      if (customEvent) {
        // Distinct prominent background + border for Personalized Dates to Remember
        ctx.save();
        ctx.fillStyle = tpl.specialBg;
        roundRectPath(ctx, cx + 4, cy + 4, colW - 8, rowH - 8, 12);
        ctx.fill();
        ctx.strokeStyle = tpl.specialBorder;
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.restore();
      } else if (hasHoliday) {
        ctx.save();
        ctx.fillStyle = tpl.holidayBg;
        roundRectPath(ctx, cx + 4, cy + 4, colW - 8, rowH - 8, 10);
        ctx.fill();
        ctx.restore();
      }

      ctx.fillStyle = c === 0 ? tpl.sunday : c === 6 ? tpl.saturday : tpl.ink;
      ctx.font = "700 30px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(String(day), cx + colW / 2, cy + rowH * 0.54);

      if (dayEvents.length) {
        ctx.font = "700 17px system-ui, sans-serif";
        const marker = dayEvents.map(e => e.badge).slice(0, 2).join(" ");
        ctx.fillStyle = customEvent ? customEvent.color : tpl.accent;
        ctx.fillText(marker, cx + colW / 2, cy + rowH * 0.85);
      }
    }

    // Legend: Larger, Clearly Legible Holidays & Personal Dates
    const legendY = cardY + cardH - legendReserve + 22;
    ctx.strokeStyle = "rgba(125,135,128,0.28)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(innerX, legendY - 14);
    ctx.lineTo(innerX + innerW, legendY - 14);
    ctx.stroke();

    const legendEntries = [];
    Object.keys(eventsMap).map(Number).sort((a, b) => a - b).forEach(d => {
      eventsMap[d].forEach(ev => {
        legendEntries.push({
          text: `${SHORT_MONTHS[monthIndex]} ${d}: ${ev.badge} ${ev.label}`,
          isCustom: ev.kind === "custom",
          color: ev.color
        });
      });
    });

    ctx.textAlign = "left";
    const logoSize = isWallpaper ? 90 : 82;
    const legendTextW = broLogoImg ? (innerW - logoSize - 20) : innerW;
    const maxItems = 8;
    const colWidth = legendTextW / 2;
    const shown = legendEntries.slice(0, maxItems);
    shown.forEach((entry, i) => {
      const col = i < 4 ? 0 : 1;
      const row = i % 4;
      const lx = innerX + col * colWidth;
      const ly = legendY + row * 36 + 18;

      if (entry.isCustom) {
        ctx.save();
        ctx.fillStyle = tpl.specialBg;
        roundRectPath(ctx, lx - 4, ly - 22, colWidth - 12, 30, 6);
        ctx.fill();
        ctx.restore();
      }
      ctx.font = entry.isCustom ? "700 21px system-ui, sans-serif" : "600 20px system-ui, sans-serif";
      ctx.fillStyle = entry.isCustom ? (tpl.darkCard ? "#ffd4e4" : entry.color) : tpl.ink;
      ctx.fillText(entry.text.slice(0, 29), lx + 2, ly);
    });

    if (!shown.length) {
      ctx.fillStyle = tpl.muted;
      ctx.font = "italic 21px system-ui, sans-serif";
      ctx.fillText("Add birthdays or anniversaries to highlight here.", innerX, legendY + 26);
    }

    // Clear Larger BRO Logo placed inside Calendar Card (bottom-right of holidays/legend area)
    if (broLogoImg) {
      const lx = innerX + innerW - logoSize;
      const ly = cardY + cardH - logoSize - 14;
      ctx.save();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(lx + logoSize / 2, ly + logoSize / 2, logoSize / 2 + 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = tpl.accent;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(broLogoImg, lx, ly, logoSize, logoSize);
      ctx.restore();
    }

    // Bottom Footer strictly inside decorative borders (y <= H - 52, clearing H - 36 inner border)
    const footerTextColor = tpl.darkWallpaper ? "rgba(255,255,255,0.78)" : "rgba(35,45,38,0.82)";
    const showLunar = state.includeHolidays && monthIndex === 2;
    const showStoryTag = Boolean(opts && opts.storyTag);

    if (showLunar && showStoryTag) {
      ctx.fillStyle = footerTextColor;
      ctx.font = "500 15px system-ui, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("*Lunar date subject to moon sighting", padX, H - 84);
      ctx.font = "600 15px system-ui, sans-serif";
      ctx.textAlign = "right";
      ctx.fillText("Created with @bezawadaruchulu.originals", W - padX, H - 84);
    } else if (showLunar) {
      ctx.fillStyle = footerTextColor;
      ctx.font = "500 15px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("*Lunar date subject to moon sighting", W / 2, H - 84);
    } else if (showStoryTag) {
      ctx.fillStyle = footerTextColor;
      ctx.font = "600 16px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Created free with @bezawadaruchulu.originals  \u00b7  bezawadaruchuluoriginals.in", W / 2, H - 84);
    }

    ctx.font = "700 19px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = tpl.darkWallpaper ? tpl.headerText : tpl.ink;
    ctx.fillText("Bezawada Ruchulu Originals  \u2022  Powered by mitrai.one", W / 2, H - 54);

    if (!isLoggedIn()) {
      drawPreviewWatermark(ctx, W, H);
    }
  }

  function drawPreviewWatermark(ctx, W, H) {
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.rotate((-30 * Math.PI) / 180);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    const stepX = 560;
    const stepY = 340;
    const span = Math.max(W, H) * 1.15;

    for (let y = -span; y <= span; y += stepY) {
      for (let x = -span; x <= span; x += stepX) {
        const offsetX = (Math.round(y / stepY) % 2 === 0) ? 0 : stepX / 2;
        const px = x + offsetX;

        ctx.font = "700 28px system-ui, sans-serif";
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = "rgba(15, 25, 18, 0.18)";
        ctx.fillStyle = "rgba(255, 255, 255, 0.34)";
        ctx.strokeText("PREVIEW · SIGN IN FREE", px, y - 13);
        ctx.fillText("PREVIEW · SIGN IN FREE", px, y - 13);

        ctx.font = "600 18px system-ui, sans-serif";
        ctx.lineWidth = 2;
        ctx.strokeText("bezawadaruchuluoriginals.in", px, y + 14);
        ctx.fillText("bezawadaruchuluoriginals.in", px, y + 14);
      }
    }
    ctx.restore();
  }

  function updateWatermarkBanner() {
    const banner = document.getElementById("previewWatermarkBanner");
    if (banner) banner.style.display = isLoggedIn() ? "none" : "flex";
  }

  async function renderPreview() {
    updateWatermarkBanner();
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

  function renderCanvasStyleButtons() {
    const m = state.months[state.activeMonth];
    const activeStyle = m.layout === 4 ? (m.canvasStyle || "style1") : "style1";
    document.querySelectorAll("#canvasStyleGrid .canvas-style-btn").forEach(btn => {
      btn.classList.toggle("active", btn.getAttribute("data-cstyle") === activeStyle);
    });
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

  function renderPhotoAdjuster() {
    const m = state.months[state.activeMonth];
    const slotCount = m.layout === 4 ? 4 : 1;
    if (state.activeSlot >= slotCount) state.activeSlot = 0;
    const slotObj = normalizeSlot(m.photos[state.activeSlot]);
    const box = document.getElementById("photoAdjustBox");

    if (!slotObj) {
      box.style.display = "none";
      return;
    }

    box.style.display = "grid";
    document.getElementById("adjustSlotLabel").textContent = String(state.activeSlot + 1);
    const px = Math.round(slotObj.panX * 100);
    const py = Math.round(slotObj.panY * 100);
    const zm = Math.round(slotObj.zoom * 100);
    document.getElementById("panXRange").value = px;
    document.getElementById("panYRange").value = py;
    document.getElementById("zoomRange").value = zm;
    document.getElementById("panXVal").textContent = px + "%";
    document.getElementById("panYVal").textContent = py + "%";
    document.getElementById("zoomVal").textContent = (zm / 100).toFixed(1) + "x";
  }

  function renderPhotoSlots() {
    const m = state.months[state.activeMonth];
    const count = m.layout === 4 ? 4 : 1;
    const cStyle = m.canvasStyle || "style1";
    if (state.activeSlot >= count) state.activeSlot = 0;
    document.getElementById("layout1Btn").classList.toggle("active", count === 1);
    document.getElementById("layout4Btn").classList.toggle("active", count === 4);
    document.getElementById("monthCaptionInput").value = m.caption || "";
    renderCanvasStyleButtons();

    const getSlotLabel = (idx) => {
      if (count === 1) return "Photo";
      if (cStyle === "style2") return idx === 0 ? "Hero Photo 1" : `Side Card ${idx + 1}`;
      if (cStyle === "style3") return idx === 0 ? "Hero Photo 1" : `Strip Card ${idx + 1}`;
      if (cStyle === "style4") return idx === 0 ? "Hero Photo 1" : `Side Slot ${idx + 1}`;
      return `Photo ${idx + 1}`;
    };

    const container = document.getElementById("photoSlotsContainer");
    container.className = "photo-slots" + (count === 4 ? " grid-4" : "");
    container.innerHTML = Array.from({ length: count }, (_, idx) => {
      const slotObj = normalizeSlot(m.photos[idx]);
      const src = slotObj ? slotObj.src : "";
      const isSelected = idx === state.activeSlot && Boolean(src);
      return `
        <div class="photo-slot ${isSelected ? "selected-slot" : ""}" data-select-slot="${idx}">
          ${src ? `<img src="${src}" alt="${getSlotLabel(idx)}">` : `<span style="font-size:12.5px;color:#556059;">${getSlotLabel(idx)}</span>`}
          ${src && count === 4 ? `<span style="font-size:11px;font-weight:700;color:#4a584e;">${getSlotLabel(idx)}</span>` : ""}
          <div class="slot-actions">
            <label class="btn-soft" style="padding:5px 10px;min-height:30px;font-size:12px;display:inline-flex;align-items:center;">
              ${src ? "Change" : "Upload"}
              <input type="file" accept="image/*" data-slot="${idx}" style="display:none;">
            </label>
            ${src ? `<button type="button" class="btn-soft" data-adjust-slot="${idx}" style="padding:5px 9px;min-height:30px;font-size:12px;">Move</button>` : ""}
            ${src ? `<button type="button" class="btn-soft" data-clear-slot="${idx}" style="padding:5px 9px;min-height:30px;font-size:12px;color:#b42318;">Remove</button>` : ""}
          </div>
        </div>
      `;
    }).join("");

    renderPhotoAdjuster();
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
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) return false;
    try {
      const parts = token.split(".");
      if (parts.length !== 3) return false;
      const b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
      const payload = JSON.parse(atob(b64));
      if (payload && payload.exp && payload.exp * 1000 < Date.now()) {
        localStorage.removeItem(TOKEN_KEY);
        return false;
      }
      return Boolean(payload && payload.sub);
    } catch (e) {
      return false;
    }
  }

  function checkExportGate(fn) {
    const respCheck = document.getElementById("contentResponsibilityCheck");
    const status = document.getElementById("exportStatusMsg");
    if (respCheck && !respCheck.checked) {
      status.style.color = "#b42318";
      status.textContent = "Please check the User Content Responsibility confirmation above before exporting.";
      return;
    }
    status.style.color = "var(--color-primary)";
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
    const respCheck = document.getElementById("contentResponsibilityCheck");
    const now = new Date();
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
          calendar_header: (state.title || DEFAULT_TITLE).trim(),
          export_type: exportType,
          save_mode: state.saveMode,
          photo_months_count: state.months.filter(m => m.photos.some(Boolean)).length,
          content_responsibility_consent: Boolean(respCheck && respCheck.checked),
          consent_timestamp: now.toISOString(),
          consent_date: now.toLocaleDateString("en-CA")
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

  async function copyTextSafe(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (e) {}
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch (e) {
      return false;
    }
  }

  async function shareToInstagramStory() {
    const status = document.getElementById("exportStatusMsg");
    const btn = document.getElementById("igShareBtn");
    btn.disabled = true;
    status.textContent = "Preparing 9:16 Instagram Story card...";

    const caption = "Made my custom 2027 Photo Calendar ✨ Create yours free at https://www.bezawadaruchuluoriginals.in/calendar.html · @bezawadaruchulu.originals #BezawadaRuchuluOriginals";
    try {
      const offscreen = document.createElement("canvas");
      await renderMonthToCanvas(offscreen, state.activeMonth, "wallpaper", { storyTag: true });
      const blob = await new Promise(res => offscreen.toBlob(res, "image/png"));
      if (!blob) throw new Error("Could not generate Story image.");

      const fileName = `BRO_2027_${SHORT_MONTHS[state.activeMonth]}_IG_Story.png`;
      const file = new File([blob], fileName, { type: "image/png" });

      let sharedNatively = false;
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({
            files: [file],
            title: `${MONTHS[state.activeMonth]} 2027 · Bezawada Ruchulu Originals`,
            text: caption
          });
          sharedNatively = true;
        } catch (shareErr) {
          if (shareErr && shareErr.name === "AbortError") {
            status.textContent = "Instagram share cancelled.";
            return;
          }
          // Fall back cleanly if platform/user-agent blocks Web Share or transient gesture expires
          sharedNatively = false;
        }
      }

      const copied = await copyTextSafe(caption);
      if (sharedNatively) {
        status.textContent = copied
          ? "Shared! Caption copied — tag @bezawadaruchulu.originals on your Story!"
          : "Shared! Remember to tag @bezawadaruchulu.originals on your Story!";
        logExportMetadata("instagram_story");
      } else {
        triggerBlobDownload(blob, fileName);
        status.textContent = copied
          ? "Story image downloaded & @bezawadaruchulu.originals caption copied! Upload it to your Instagram Story and paste."
          : "Story image downloaded! Upload it to your Instagram Story and tag @bezawadaruchulu.originals.";
        logExportMetadata("instagram_story_download");
        window.open("https://www.instagram.com/bezawadaruchulu.originals/", "_blank", "noopener");
      }
    } catch (err) {
      status.textContent = (err && err.message) || "Could not prepare Instagram Story share.";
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
          content_responsibility_consent: true,
          calendar_header: (state.title || DEFAULT_TITLE).trim(),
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

  // ---------------- DIRECT CANVAS PHOTO DRAG ----------------

  function bindCanvasDrag() {
    const canvas = document.getElementById("previewCanvas");
    let dragging = false;
    let startX = 0;
    let startY = 0;
    let startPanX = 0.5;
    let startPanY = 0.5;

    function getCanvasPoint(e) {
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      return {
        x: (e.clientX - rect.left) * scaleX,
        y: (e.clientY - rect.top) * scaleY
      };
    }

    function hitTestSlot(pt) {
      for (let i = lastSlotRects.length - 1; i >= 0; i--) {
        const r = lastSlotRects[i];
        let lx = pt.x;
        let ly = pt.y;
        if (r.angle) {
          const cx = r.x + r.w / 2;
          const cy = r.y + r.h / 2;
          const rad = (-r.angle * Math.PI) / 180;
          const dx = pt.x - cx;
          const dy = pt.y - cy;
          lx = cx + dx * Math.cos(rad) - dy * Math.sin(rad);
          ly = cy + dx * Math.sin(rad) + dy * Math.cos(rad);
        }
        if (lx >= r.x && lx <= r.x + r.w && ly >= r.y && ly <= r.y + r.h) {
          return r.slotIndex;
        }
      }
      return -1;
    }

    canvas.addEventListener("pointerdown", (e) => {
      if (!lastSlotRects.length) return;
      const pt = getCanvasPoint(e);
      const hitSlot = hitTestSlot(pt);
      if (hitSlot < 0) return;
      state.activeSlot = hitSlot;
      const slotObj = normalizeSlot(state.months[state.activeMonth].photos[state.activeSlot]);
      if (!slotObj) return;
      dragging = true;
      startX = pt.x;
      startY = pt.y;
      startPanX = slotObj.panX;
      startPanY = slotObj.panY;
      canvas.setPointerCapture(e.pointerId);
      renderPhotoSlots();
    });

    canvas.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const slotObj = normalizeSlot(state.months[state.activeMonth].photos[state.activeSlot]);
      if (!slotObj) return;
      const pt = getCanvasPoint(e);
      const dx = (pt.x - startX) / 260;
      const dy = (pt.y - startY) / 260;
      slotObj.panX = Math.max(0, Math.min(1, startPanX - dx));
      slotObj.panY = Math.max(0, Math.min(1, startPanY - dy));
      state.months[state.activeMonth].photos[state.activeSlot] = slotObj;
      renderPhotoAdjuster();
      renderPreview();
    });

    function endDrag() {
      if (!dragging) return;
      dragging = false;
      saveDraftToIdb();
    }

    canvas.addEventListener("pointerup", endDrag);
    canvas.addEventListener("pointercancel", endDrag);
  }

  // ---------------- EVENT BINDINGS ----------------

  function bindEvents() {
    document.getElementById("modeQuickBtn").addEventListener("click", async () => {
      if (hasStartedWork() && state.saveMode !== "quick") return;
      state.saveMode = "quick";
      await clearDraftFromIdb();
      updateModeAndDraftUI();
    });

    document.getElementById("modeDraftBtn").addEventListener("click", async () => {
      if (hasStartedWork() && state.saveMode !== "draft") return;
      state.saveMode = "draft";
      state.createdAt = Date.now();
      state.expiresAt = state.createdAt + DRAFT_TTL_MS;
      await saveDraftToIdb();
      updateModeAndDraftUI();
    });

    document.getElementById("discardDraftBtn").addEventListener("click", async () => {
      const ok = confirm("Delete your current calendar & start fresh? This will clear all uploaded photos and custom dates on this device.");
      if (!ok) return;
      await clearDraftFromIdb();
      state.saveMode = "quick";
      state.title = DEFAULT_TITLE;
      state.months = makeEmptyMonths();
      state.customDates = [];
      state.activeSlot = 0;
      document.getElementById("calendarTitleInput").value = DEFAULT_TITLE;
      renderMonthPills();
      renderPhotoSlots();
      renderCustomDates();
      updateModeAndDraftUI();
      renderPreview();
    });

    document.getElementById("calendarTitleInput").addEventListener("input", (e) => {
      state.title = e.target.value;
      updateModeAndDraftUI();
      saveDraftToIdb();
      renderPreview();
    });

    document.getElementById("includeHolidaysToggle").addEventListener("change", (e) => {
      state.includeHolidays = e.target.checked;
      saveDraftToIdb();
      renderPreview();
    });

    document.getElementById("extraClockSpaceToggle").addEventListener("change", (e) => {
      state.extraClockSpace = e.target.checked;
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
      state.activeSlot = 0;
      renderMonthPills();
      renderPhotoSlots();
      renderPreview();
    });

    document.getElementById("layout1Btn").addEventListener("click", () => {
      state.months[state.activeMonth].layout = 1;
      state.months[state.activeMonth].canvasStyle = "style1";
      state.activeSlot = 0;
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

    document.getElementById("canvasStyleGrid").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-cstyle]");
      if (!btn) return;
      const chosen = btn.getAttribute("data-cstyle");
      const m = state.months[state.activeMonth];
      m.canvasStyle = chosen;
      if (chosen !== "style1") {
        m.layout = 4;
      }
      renderPhotoSlots();
      saveDraftToIdb();
      renderPreview();
    });

    document.getElementById("monthCaptionInput").addEventListener("input", (e) => {
      state.months[state.activeMonth].caption = e.target.value;
      updateModeAndDraftUI();
      saveDraftToIdb();
      renderPreview();
    });

    document.getElementById("photoSlotsContainer").addEventListener("change", async (e) => {
      const slot = e.target.getAttribute("data-slot");
      if (slot === null || !e.target.files || !e.target.files[0]) return;
      try {
        const dataUrl = await downscalePhotoFile(e.target.files[0]);
        const idx = Number(slot);
        state.months[state.activeMonth].photos[idx] = { src: dataUrl, panX: 0.5, panY: 0.5, zoom: 1 };
        state.activeSlot = idx;
        renderMonthPills();
        renderPhotoSlots();
        updateModeAndDraftUI();
        await saveDraftToIdb();
        renderPreview();
      } catch (err) {
        alert(err.message);
      }
    });

    document.getElementById("photoSlotsContainer").addEventListener("click", async (e) => {
      const clearIdx = e.target.getAttribute("data-clear-slot");
      const adjustIdx = e.target.getAttribute("data-adjust-slot");
      if (clearIdx !== null) {
        state.months[state.activeMonth].photos[Number(clearIdx)] = null;
        renderMonthPills();
        renderPhotoSlots();
        updateModeAndDraftUI();
        await saveDraftToIdb();
        renderPreview();
      } else if (adjustIdx !== null) {
        state.activeSlot = Number(adjustIdx);
        renderPhotoSlots();
      }
    });

    function onAdjustSlider() {
      const slotObj = normalizeSlot(state.months[state.activeMonth].photos[state.activeSlot]);
      if (!slotObj) return;
      slotObj.panX = Number(document.getElementById("panXRange").value) / 100;
      slotObj.panY = Number(document.getElementById("panYRange").value) / 100;
      slotObj.zoom = Number(document.getElementById("zoomRange").value) / 100;
      state.months[state.activeMonth].photos[state.activeSlot] = slotObj;
      renderPhotoAdjuster();
      saveDraftToIdb();
      renderPreview();
    }

    document.getElementById("panXRange").addEventListener("input", onAdjustSlider);
    document.getElementById("panYRange").addEventListener("input", onAdjustSlider);
    document.getElementById("zoomRange").addEventListener("input", onAdjustSlider);

    document.getElementById("resetPhotoPosBtn").addEventListener("click", () => {
      const slotObj = normalizeSlot(state.months[state.activeMonth].photos[state.activeSlot]);
      if (!slotObj) return;
      slotObj.panX = 0.5;
      slotObj.panY = 0.5;
      slotObj.zoom = 1;
      state.months[state.activeMonth].photos[state.activeSlot] = slotObj;
      renderPhotoAdjuster();
      saveDraftToIdb();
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
      updateModeAndDraftUI();
      await saveDraftToIdb();
      renderPreview();
    });

    document.getElementById("customDatesList").addEventListener("click", async (e) => {
      const id = e.target.getAttribute("data-del-date");
      if (!id) return;
      state.customDates = state.customDates.filter(d => d.id !== id);
      renderCustomDates();
      updateModeAndDraftUI();
      await saveDraftToIdb();
      renderPreview();
    });

    document.getElementById("viewWallpaperBtn").addEventListener("click", () => {
      state.viewMode = "wallpaper";
      document.getElementById("viewWallpaperBtn").classList.add("active");
      document.getElementById("viewPrintableBtn").classList.remove("active");
      renderPreview();
    });

    document.getElementById("viewPrintableBtn").addEventListener("click", () => {
      state.viewMode = "printable";
      document.getElementById("viewPrintableBtn").classList.add("active");
      document.getElementById("viewWallpaperBtn").classList.remove("active");
      renderPreview();
    });

    document.getElementById("dlCurrentPngBtn").addEventListener("click", () => checkExportGate(exportCurrentPng));
    document.getElementById("dlAllWallpapersBtn").addEventListener("click", () => checkExportGate(exportAllWallpapersZip));
    document.getElementById("dlPdfBtn").addEventListener("click", () => checkExportGate(exportFullPdf));
    document.getElementById("igShareBtn").addEventListener("click", () => checkExportGate(shareToInstagramStory));

    document.getElementById("galleryConsentCheck").addEventListener("change", (e) => {
      document.getElementById("submitGalleryBtn").style.display = e.target.checked ? "inline-flex" : "none";
    });
    document.getElementById("submitGalleryBtn").addEventListener("click", () => checkExportGate(submitGalleryCard));

    document.getElementById("openUnlockModalBtn").addEventListener("click", () => {
      pendingExportAction = null;
      document.getElementById("calAuthMsg").textContent = "";
      document.getElementById("calAuthModal").style.display = "flex";
    });
    document.getElementById("closeCalAuthBtn").addEventListener("click", () => {
      document.getElementById("calAuthModal").style.display = "none";
    });
    document.getElementById("previewCanvas").addEventListener("contextmenu", (e) => {
      if (!isLoggedIn()) e.preventDefault();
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
        renderPreview();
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
        renderPreview();
        if (typeof pendingExportAction === "function") {
          const fn = pendingExportAction;
          pendingExportAction = null;
          fn();
        }
      } catch (err) {
        msg.textContent = err.message;
      }
    });

    bindCanvasDrag();

    window.addEventListener("storage", (e) => {
      if (e.key === TOKEN_KEY || e.key === null) renderPreview();
    });

    window.addEventListener("beforeunload", (e) => {
      if (state.saveMode === "quick" && hasStartedWork()) {
        e.preventDefault();
        e.returnValue = "";
      }
    });
  }

  function updateResponsiveStepNumbers() {
    const isMobile = window.matchMedia("(max-width: 960px)").matches;
    const nums = isMobile
      ? { mode: "1", dates: "2", template: "3", photos: "4" }
      : { mode: "1", template: "2", photos: "3", dates: "4" };
    Object.entries(nums).forEach(([key, val]) => {
      const el = document.querySelector(`[data-step="${key}"]`);
      if (el) el.textContent = val;
    });
  }

  // ---------------- INTERACTIVE GUIDED TOUR ----------------

  const TOUR_STORAGE_KEY = "bro-cal-tour-done-v1";
  let tourActive = false;
  let tourIndex = 0;

  function getTourSteps() {
    const isMobile = window.matchMedia("(max-width: 960px)").matches;
    const modeStep = {
      selector: ".sec-mode .mode-grid",
      title: "Choose How You Want to Save",
      text: "Pick 'Quick Create' to finish in one go, or '5-Day Device Draft' to save privately on this browser for 5 days. Your photos stay 100% on your device."
    };
    const datesStep = {
      selector: ".sec-dates",
      title: "Add Your Special Dates to Remember",
      text: "Add family birthdays, wedding anniversaries, or memorial dates. They appear prominently on the calendar grid and holiday list."
    };
    const templateStep = {
      selector: ".sec-template",
      title: "Customize Header, Theme & 2027 Holidays",
      text: "Edit your calendar title, try all 8 festive color themes (Bengaluru Royal Gold, Sankranti, Christmas & more), and toggle Central & Karnataka 2027 holidays."
    };
    const styleStep = {
      selector: ".sec-photos #canvasStyleGrid",
      title: "Pick Months & Photo Collage Styles",
      text: "Tap any month (Jan–Dec), choose 1 or 4 photos, and switch between Style 1 (Classic Grid), Style 2 (Side Polaroids), Style 3 (Bottom Strip), and Style 4 (Split)."
    };
    const uploadStep = {
      selector: "#photoSlotsContainer",
      title: "Upload & Frame Your Photos",
      text: "Tap Upload on any photo slot. Once added, drag directly on the calendar preview or use the sliders to pan and zoom faces cleanly."
    };
    const previewStep = {
      selector: ".preview-sticky .preview-tabs",
      title: "Switch Mobile Wallpaper & Printable A4",
      text: "Preview your 9:16 Phone Wallpaper or A4 Printable Sheet anytime. A light sample watermark appears until you sign in free to unlock HD files."
    };
    const consentStep = {
      selector: ".responsibility-box",
      title: "Confirm Rights & Optional Inspiration Gallery",
      text: "Tick User Content Responsibility before downloading. You can also optionally submit one sample month card to feature in our Inspiration Gallery."
    };
    const exportStep = {
      selector: ".export-bar",
      title: "Download HD & Share Your Story",
      text: "Sign in free once (20 sec) to remove the watermark and download PNG, all 12 Wallpapers (ZIP), Full 2027 PDF, or share your Story tagging @bezawadaruchulu.originals!"
    };

    return isMobile
      ? [modeStep, datesStep, templateStep, styleStep, uploadStep, previewStep, consentStep, exportStep]
      : [modeStep, templateStep, styleStep, uploadStep, datesStep, previewStep, consentStep, exportStep];
  }

  function positionTourStep() {
    if (!tourActive) return;
    const steps = getTourSteps();
    const step = steps[tourIndex];
    const target = step ? document.querySelector(step.selector) : null;
    const backdrop = document.getElementById("calTourBackdrop");
    const spotlight = document.getElementById("calTourSpotlight");
    const tooltip = document.getElementById("calTourTooltip");
    if (!target || !backdrop || !spotlight || !tooltip) return;

    const r = target.getBoundingClientRect();
    const pad = 6;
    const sTop = Math.max(8, r.top - pad);
    const sLeft = Math.max(8, r.left - pad);
    const sWidth = Math.min(window.innerWidth - 16, r.width + pad * 2);
    const sHeight = Math.min(window.innerHeight - 16, r.height + pad * 2);

    spotlight.style.top = sTop + "px";
    spotlight.style.left = sLeft + "px";
    spotlight.style.width = sWidth + "px";
    spotlight.style.height = sHeight + "px";

    tooltip.style.display = "block";
    const tRect = tooltip.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    if (vw < 720) {
      // Mobile: dock opposite the target so spotlight and tooltip never overlap
      tooltip.style.left = Math.round((vw - tRect.width) / 2) + "px";
      const targetCenterY = sTop + sHeight / 2;
      if (targetCenterY < vh * 0.48) {
        tooltip.style.top = Math.max(12, vh - tRect.height - 14) + "px";
      } else {
        tooltip.style.top = "14px";
      }
    } else {
      // Desktop: prefer below, or above, or to the left if target is in right column
      let top = sTop + sHeight + 14;
      let left = sLeft;

      if (sLeft > vw * 0.42 && sLeft - tRect.width - 20 > 12) {
        left = sLeft - tRect.width - 18;
        top = Math.max(16, Math.min(vh - tRect.height - 16, sTop));
      } else if (top + tRect.height > vh - 12) {
        top = Math.max(14, sTop - tRect.height - 14);
      }

      left = Math.max(14, Math.min(vw - tRect.width - 14, left));
      top = Math.max(14, Math.min(vh - tRect.height - 14, top));
      tooltip.style.top = Math.round(top) + "px";
      tooltip.style.left = Math.round(left) + "px";
    }
  }

  function showTourStep(idx) {
    const steps = getTourSteps();
    tourIndex = Math.max(0, Math.min(steps.length - 1, idx));
    const step = steps[tourIndex];
    const target = document.querySelector(step.selector);
    if (!target) return;

    document.getElementById("calTourStepBadge").textContent = `Step ${tourIndex + 1} of ${steps.length}`;
    document.getElementById("calTourTitle").textContent = step.title;
    document.getElementById("calTourText").textContent = step.text;
    document.getElementById("calTourPrevBtn").style.display = tourIndex === 0 ? "none" : "inline-flex";
    document.getElementById("calTourNextBtn").textContent = tourIndex === steps.length - 1 ? "Start Creating ✓" : "Next →";

    target.scrollIntoView({ behavior: "smooth", block: "center" });
    setTimeout(positionTourStep, 220);
  }

  function startGuidedTour() {
    tourActive = true;
    document.getElementById("calTourBackdrop").style.display = "block";
    document.getElementById("calTourSpotlight").style.display = "block";
    showTourStep(0);
  }

  function endGuidedTour() {
    tourActive = false;
    try { localStorage.setItem(TOUR_STORAGE_KEY, "1"); } catch (e) {}
    document.getElementById("calTourBackdrop").style.display = "none";
    document.getElementById("calTourSpotlight").style.display = "none";
    document.getElementById("calTourTooltip").style.display = "none";
  }

  function bindTourEvents() {
    const startBtn = document.getElementById("startGuidedTourBtn");
    if (startBtn) startBtn.addEventListener("click", startGuidedTour);
    document.getElementById("calTourCloseBtn").addEventListener("click", endGuidedTour);
    document.getElementById("calTourSkipBtn").addEventListener("click", endGuidedTour);
    document.getElementById("calTourPrevBtn").addEventListener("click", () => showTourStep(tourIndex - 1));
    document.getElementById("calTourNextBtn").addEventListener("click", () => {
      const steps = getTourSteps();
      if (tourIndex >= steps.length - 1) {
        endGuidedTour();
      } else {
        showTourStep(tourIndex + 1);
      }
    });
    window.addEventListener("scroll", () => { if (tourActive) positionTourStep(); }, { passive: true });
    window.addEventListener("resize", () => { if (tourActive) positionTourStep(); });
    window.addEventListener("keydown", (e) => { if (tourActive && e.key === "Escape") endGuidedTour(); });
  }

  // ---------------- BOOT ----------------

  (async function boot() {
    document.getElementById("customDateMonth").innerHTML = MONTHS.map((m, i) => `<option value="${i}">${m}</option>`).join("");
    await loadDraftFromIdb();
    document.getElementById("calendarTitleInput").value = state.title;
    document.getElementById("includeHolidaysToggle").checked = state.includeHolidays;
    document.getElementById("extraClockSpaceToggle").checked = state.extraClockSpace;
    updateModeAndDraftUI();
    updateResponsiveStepNumbers();
    window.addEventListener("resize", updateResponsiveStepNumbers);
    renderTemplates();
    renderMonthPills();
    renderPhotoSlots();
    renderCustomDates();
    bindEvents();
    bindTourEvents();
    await renderPreview();
    loadPublicGallery();

    let tourDone = false;
    try { tourDone = Boolean(localStorage.getItem(TOUR_STORAGE_KEY)); } catch (e) {}
    if (!tourDone && !hasStartedWork()) {
      setTimeout(() => { if (!tourActive) startGuidedTour(); }, 700);
    }
  })();
})();
