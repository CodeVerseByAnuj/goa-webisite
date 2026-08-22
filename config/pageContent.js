const fs = require("fs");
const path = require("path");

/**
 * Page Content store — MySQL first (Hostinger multi-worker safe).
 * Table: swayogi_page_content (one row per page key)
 * Also migrates legacy page_content_store JSON blob if present.
 */

function resolveContentFile() {
  const candidates = [];
  if (process.env.MEDIA_DIR) {
    candidates.push(path.join(process.env.MEDIA_DIR, "page-content.json"));
  }
  candidates.push(path.join(__dirname, "..", "data", "page-content.json"));
  candidates.push(path.join(__dirname, "page-content.json"));

  for (const file of candidates) {
    try {
      if (fs.existsSync(file)) return file;
    } catch (e) { /* ignore */ }
  }
  for (const file of candidates) {
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.accessSync(path.dirname(file), fs.constants.W_OK);
      return file;
    } catch (e) { /* try next */ }
  }
  return candidates[0];
}

let FILE = resolveContentFile();

const DEFAULTS = {
  home: {
    label: "Home",
    url: "/",
    seo: {
      title: "Swayogi Travels – Domestic & International Holiday Packages",
      description:
        "Book handpicked domestic and international holiday packages, honeymoon trips and custom itineraries with Swayogi Travels.",
      keywords: "travel agency, holiday packages, domestic tours, international tours, honeymoon packages",
      ogImage: ""
    },
    hero: {
      backgroundImage: "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=2000&q=85",
      eyebrow: "Explore the World with Us",
      title: "Your Journey",
      titleAccent: "Our Expertise",
      subtitle:
        "Discover handpicked domestic & international holiday packages crafted by travel experts you can trust.",
      primaryLabel: "Explore Packages",
      primaryLink: "/tour",
      secondaryLabel: "Talk to a Travel Expert",
      secondaryLink: "/contact"
    },
    usp: [
      { icon: "fa-tags", label: "Best Price Guarantee" },
      { icon: "fa-map-location-dot", label: "Handpicked Destinations" },
      { icon: "fa-headset", label: "24/7 Customer Support" },
      { icon: "fa-shield-halved", label: "Safe & Secure Bookings" },
      { icon: "fa-user-tie", label: "Expert Travel Guidance" },
      { icon: "fa-route", label: "Customised Itineraries" }
    ],
    cta: {
      backgroundImage: "",
      title: "Ready to Plan Your Next Adventure?",
      subtitle: "Get in touch with our travel experts for a free consultation."
    }
  },
  domestic: {
    label: "Domestic Tours",
    url: "/domestic",
    seo: {
      title: "Domestic Tour Packages in India | Swayogi Travels",
      description:
        "Explore Kashmir, Kerala, Goa, Rajasthan, Leh Ladakh and Andaman holiday packages with verified hotels and easy EMI options.",
      keywords: "domestic tour packages, india holidays, kashmir package, kerala package, goa package",
      ogImage: ""
    },
    hero: {
      backgroundImage: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=2000&q=85",
      eyebrow: "Discover Incredible India",
      title: "Explore the Beauty of India,",
      titleAccent: "One Journey at a Time",
      subtitle:
        "From the snow-capped Himalayas to serene backwaters — handpicked domestic holidays crafted by Swayogi Travels.",
      primaryLabel: "Explore Packages",
      primaryLink: "#mkPackages",
      secondaryLabel: "Talk to Expert",
      secondaryLink: "/contact"
    },
    usp: [
      { icon: "fa-tags", label: "Best Price Guarantee" },
      { icon: "fa-hotel", label: "Verified Hotels" },
      { icon: "fa-bus", label: "Comfortable Transport" },
      { icon: "fa-headset", label: "24/7 Support" },
      { icon: "fa-credit-card", label: "Easy EMI Options" },
      { icon: "fa-users", label: "Trusted by Thousands" }
    ],
    cta: {
      backgroundImage: "",
      title: "Ready to Explore Incredible India?",
      subtitle: "Let our travel experts plan the perfect holiday for you."
    }
  },
  international: {
    label: "International Tours",
    url: "/international",
    seo: {
      title: "International Tour Packages | Swayogi Travels",
      description:
        "Dubai, Thailand, Bali, Maldives, Singapore and Europe holiday packages with expert visa assistance and premium hotels.",
      keywords: "international tour packages, dubai package, bali package, maldives holiday, europe tour",
      ogImage: ""
    },
    hero: {
      backgroundImage: "https://images.unsplash.com/photo-1488085061387-422e58bd4a48?auto=format&fit=crop&w=2000&q=85",
      eyebrow: "Explore Beyond Borders",
      title: "Discover Extraordinary",
      titleAccent: "International Adventures",
      subtitle:
        "From iconic cities to tropical islands — handpicked international holidays with expert visa support and trusted planning.",
      primaryLabel: "Explore Packages",
      primaryLink: "#mkPackages",
      secondaryLabel: "Get Free Quote",
      secondaryLink: "/contact"
    },
    usp: [
      { icon: "fa-passport", label: "Expert Visa Assistance" },
      { icon: "fa-globe", label: "International Tour Experts" },
      { icon: "fa-hotel", label: "Premium Hotels" },
      { icon: "fa-headset", label: "Worldwide Support" },
      { icon: "fa-shield-halved", label: "Travel Insurance" },
      { icon: "fa-lock", label: "Secure Booking" }
    ],
    cta: {
      backgroundImage: "",
      title: "Let's Explore the World Together",
      subtitle: "Let our travel experts plan the perfect holiday for you."
    }
  },
  honeymoon: {
    label: "Honeymoon",
    url: "/honeymoon",
    seo: {
      title: "Honeymoon Packages | Romantic Getaways – Swayogi Travels",
      description:
        "Romantic honeymoon packages with luxury stays, candlelight dinners and private transfers across Goa, Kashmir, Bali and Maldives.",
      keywords: "honeymoon packages, romantic getaways, goa honeymoon, bali honeymoon, maldives honeymoon",
      ogImage: ""
    },
    hero: {
      backgroundImage: "https://images.unsplash.com/photo-1518568814500-bf0f8d125f46?auto=format&fit=crop&w=2000&q=85",
      eyebrow: "Celebrate Love",
      title: "Your Dream Honeymoon",
      titleAccent: "Begins Here",
      subtitle:
        "Handcrafted romantic getaways with luxury stays, private transfers, candlelight experiences and memories you'll treasure forever.",
      primaryLabel: "Explore Packages",
      primaryLink: "#hmPackages",
      secondaryLabel: "Talk to a Travel Expert",
      secondaryLink: "/contact"
    },
    usp: [
      { icon: "fa-heart", label: "Handpicked Romantic Destinations" },
      { icon: "fa-hotel", label: "Premium Hotels & Private Stays" },
      { icon: "fa-fire", label: "Candlelight Dinner Experiences" },
      { icon: "fa-car", label: "Private Transfers & Sightseeing" },
      { icon: "fa-headset", label: "24×7 Travel Assistance" },
      { icon: "fa-shield-halved", label: "Best Price Guarantee" }
    ],
    cta: {
      backgroundImage: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1600&q=85",
      title: "Let’s Plan the Most Romantic Trip of Your Life",
      subtitle: "Get a free quote from Swayogi Travels honeymoon experts."
    }
  },
  contact: {
    label: "Contact Us",
    url: "/contact",
    seo: {
      title: "Contact Swayogi Travels | Talk to a Travel Expert",
      description:
        "Call or WhatsApp Swayogi Travels for domestic, international, honeymoon packages and visa assistance. New Delhi based travel experts.",
      keywords: "contact travel agency, swayogi travels contact, travel expert delhi",
      ogImage: ""
    },
    hero: {
      backgroundImage: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=2000&q=85",
      eyebrow: "We're Here For You",
      title: "Let's Plan Your",
      titleAccent: "Perfect Journey",
      subtitle:
        "Talk to Swayogi Travels experts for domestic, international, honeymoon and visa assistance.",
      primaryLabel: "",
      primaryLink: "",
      secondaryLabel: "",
      secondaryLink: ""
    },
    usp: [
      { icon: "fa-headset", label: "24×7 Support" },
      { icon: "fa-tags", label: "Best Price" },
      { icon: "fa-shield-halved", label: "Trusted Experts" },
      { icon: "fa-plane", label: "Custom Holidays" }
    ],
    cta: {
      backgroundImage: "",
      title: "Need help right now?",
      subtitle: "Speak with a travel expert for free consultation."
    }
  },
  blog: {
    label: "Blog",
    url: "/blog",
    seo: {
      title: "Travel Blog | Guides & Tips – Swayogi Travels",
      description: "Destination guides, travel tips and honeymoon inspiration from Swayogi Travels experts.",
      keywords: "travel blog, destination guides, travel tips india",
      ogImage: ""
    },
    hero: {
      backgroundImage: "https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&w=2000&q=85",
      eyebrow: "Travel Stories",
      title: "Swayogi",
      titleAccent: "Travel Blog",
      subtitle: "Guides, destination tips and honeymoon inspiration from our travel experts.",
      primaryLabel: "",
      primaryLink: "",
      secondaryLabel: "",
      secondaryLink: ""
    },
    usp: [],
    cta: { backgroundImage: "", title: "", subtitle: "" }
  },
  tours: {
    label: "All Packages",
    url: "/tour",
    seo: {
      title: "All Holiday Packages | Swayogi Travels",
      description: "Browse all domestic and international holiday packages by budget, duration and destination.",
      keywords: "holiday packages, tour packages india, travel deals",
      ogImage: ""
    },
    hero: {
      backgroundImage: "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=2000&q=85",
      eyebrow: "",
      title: "All Packages",
      titleAccent: "",
      subtitle: "",
      primaryLabel: "",
      primaryLink: "",
      secondaryLabel: "",
      secondaryLink: ""
    },
    usp: [],
    cta: { backgroundImage: "", title: "", subtitle: "" }
  }
};

const PAGE_KEYS = Object.keys(DEFAULTS);
const TABLE = "swayogi_page_content";

let memorySaved = {};
let storageMode = "defaults";
let storagePath = "";
let dbReady = false;
let dbRef = null;
let lastDbSyncAt = 0;
let dbSyncPromise = null;
let lastSaveAt = null;
let lastSaveKey = null;

function setDb(db) {
  dbRef = db;
}

function safeParse(raw, fallback) {
  try {
    if (raw == null || raw === "") return fallback;
    if (typeof raw === "object") return raw;
    return JSON.parse(raw);
  } catch (e) {
    return fallback;
  }
}

function mergeTextGroup(defaults, saved, allowEmptyKeys) {
  const s = saved && typeof saved === "object" ? saved : {};
  const allow = allowEmptyKeys || [];
  const out = { ...defaults };
  Object.keys(defaults).forEach((key) => {
    if (!Object.prototype.hasOwnProperty.call(s, key)) return;
    const val = s[key];
    if (typeof val === "string" && val.trim() === "" && allow.indexOf(key) === -1) {
      return;
    }
    out[key] = val;
  });
  return out;
}

const SEO_FIELD_KEYS = [
  "title",
  "description",
  "keywords",
  "ogImage",
  "slug",
  "canonical",
  "ogTitle",
  "ogDescription",
  "robots"
];

function seoDefaults(defaultsSeo) {
  return {
    title: "",
    description: "",
    keywords: "",
    ogImage: "",
    slug: "",
    canonical: "",
    ogTitle: "",
    ogDescription: "",
    robots: "index, follow",
    ...(defaultsSeo || {})
  };
}

/** Build SEO object for DB — never invents columns; stores extra keys inside seo_json */
function decodeHtmlEntities(str) {
  let s = String(str == null ? "" : str);
  let prev = "";
  while (s !== prev) {
    prev = s;
    s = s
      .replace(/&amp;/gi, "&")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&quot;/gi, '"')
      .replace(/&#0*39;/g, "'")
      .replace(/&apos;/gi, "'");
  }
  return s;
}

function normalizeSeoObject(seoObj, existing) {
  const prev = existing && typeof existing === "object" ? existing : {};
  const incoming = seoObj && typeof seoObj === "object" ? seoObj : {};
  const out = seoDefaults(prev);
  SEO_FIELD_KEYS.forEach(function (key) {
    if (Object.prototype.hasOwnProperty.call(incoming, key)) {
      out[key] = decodeHtmlEntities(incoming[key] == null ? "" : incoming[key]);
    } else if (Object.prototype.hasOwnProperty.call(prev, key)) {
      out[key] = decodeHtmlEntities(prev[key] == null ? "" : prev[key]);
    }
  });
  if (!String(out.robots || "").trim()) out.robots = "index, follow";
  return out;
}

function mergePage(defaults, saved) {
  const s = saved && typeof saved === "object" ? saved : {};
  const heroSaved = s.hero || {};
  const heroHasText = ["eyebrow", "title", "titleAccent", "subtitle"].some(function (k) {
    return String(heroSaved[k] || "").trim().length > 0;
  });

  return {
    label: defaults.label,
    url: defaults.url,
    seo: mergeTextGroup(seoDefaults(defaults.seo), s.seo, SEO_FIELD_KEYS),
    hero: heroHasText
      ? mergeTextGroup(defaults.hero, heroSaved, [
          "primaryLabel",
          "primaryLink",
          "secondaryLabel",
          "secondaryLink"
        ])
      : { ...defaults.hero },
    usp: Array.isArray(s.usp) && s.usp.length ? normalizeUspList(s.usp) : defaults.usp,
    cta: mergeTextGroup(defaults.cta, s.cta, [])
  };
}

function normalizePage(key, raw) {
  const defaults = DEFAULTS[key];
  if (!defaults) return null;
  const merged = mergePage(defaults, raw || {});
  return {
    seo: merged.seo,
    hero: merged.hero,
    usp: merged.usp,
    cta: merged.cta
  };
}

function sanitizePayload(raw) {
  const data = raw && typeof raw === "object" ? raw : {};
  const out = {};
  PAGE_KEYS.forEach((key) => {
    if (!data[key]) return;
    out[key] = normalizePage(key, data[key]);
  });
  return out;
}

function readAll() {
  const out = {};
  PAGE_KEYS.forEach((key) => {
    out[key] = mergePage(DEFAULTS[key], memorySaved[key]);
  });
  return out;
}

function readPage(key) {
  const pageKey = PAGE_KEYS.includes(key) ? key : "home";
  return readAll()[pageKey];
}

function normalizeUspList(list) {
  return (Array.isArray(list) ? list : [])
    .map(function (item) {
      if (!item || typeof item !== "object") return null;
      const icon = String(item.icon || "fa-circle-check")
        .trim()
        .replace(/^fa-solid\s+/, "") || "fa-circle-check";
      const label = decodeHtmlEntities(item.label == null ? "" : item.label).trim();
      if (!label) return null;
      return { icon: icon, label: label };
    })
    .filter(Boolean);
}

function parseUspLines(text) {
  return String(text || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.split("|");
      if (parts.length >= 2) {
        return {
          icon: parts[0].trim().replace(/^fa-solid\s+/, "") || "fa-circle-check",
          label: decodeHtmlEntities(parts.slice(1).join("|").trim())
        };
      }
      return { icon: "fa-circle-check", label: decodeHtmlEntities(line) };
    })
    .filter((item) => item.label);
}

function uspToLines(usp) {
  return normalizeUspList(usp)
    .map((u) => `${u.icon}|${u.label}`)
    .join("\n");
}

function writeAtomic(file, data) {
  const dir = path.dirname(file);
  fs.mkdirSync(dir, { recursive: true });
  const tmp = file + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), "utf8");
  fs.renameSync(tmp, file);
}

function tryWriteFile(data) {
  const targets = [];
  if (process.env.MEDIA_DIR) {
    targets.push(path.join(process.env.MEDIA_DIR, "page-content.json"));
  }
  targets.push(path.join(__dirname, "..", "data", "page-content.json"));
  targets.push(path.join(__dirname, "page-content.json"));

  let lastErr = null;
  for (const file of targets) {
    try {
      writeAtomic(file, data);
      FILE = file;
      return file;
    } catch (e) {
      lastErr = e;
    }
  }
  if (lastErr) throw lastErr;
  return null;
}

function safeReadFile() {
  try {
    const file = resolveContentFile();
    if (!fs.existsSync(file)) return {};
    const parsed = JSON.parse(fs.readFileSync(file, "utf8")) || {};
    FILE = file;
    return parsed;
  } catch (e) {
    return {};
  }
}

async function ensureDbTable() {
  if (!dbRef) return false;

  await dbRef.query(`
    CREATE TABLE IF NOT EXISTS ${TABLE} (
      page_key VARCHAR(64) NOT NULL,
      hero_json LONGTEXT NULL,
      seo_json LONGTEXT NULL,
      usp_json LONGTEXT NULL,
      cta_json LONGTEXT NULL,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (page_key)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  // Keep legacy blob table for migration only
  await dbRef.query(`
    CREATE TABLE IF NOT EXISTS page_content_store (
      id INT NOT NULL PRIMARY KEY,
      payload LONGTEXT NOT NULL,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  return true;
}

async function loadLegacyBlob() {
  try {
    const [rows] = await dbRef.query(
      "SELECT payload FROM page_content_store WHERE id = 1 LIMIT 1"
    );
    if (!rows.length) return {};
    return sanitizePayload(safeParse(rows[0].payload, {}));
  } catch (e) {
    return {};
  }
}

async function loadFromDb() {
  if (!dbRef) return null;
  await ensureDbTable();

  const [rows] = await dbRef.query(
    `SELECT page_key, hero_json, seo_json, usp_json, cta_json
     FROM ${TABLE}`
  );

  const out = {};
  (rows || []).forEach((row) => {
    if (!PAGE_KEYS.includes(row.page_key)) return;
    out[row.page_key] = normalizePage(row.page_key, {
      hero: safeParse(row.hero_json, {}),
      seo: safeParse(row.seo_json, {}),
      usp: safeParse(row.usp_json, []),
      cta: safeParse(row.cta_json, {})
    });
  });

  // migrate legacy one-blob store → per-page rows (once)
  if (!Object.keys(out).length) {
    const legacy = await loadLegacyBlob();
    const keys = Object.keys(legacy);
    if (keys.length) {
      for (const key of keys) {
        await upsertPageRow(key, legacy[key]);
        out[key] = legacy[key];
      }
      console.log("page-content: migrated legacy blob →", TABLE, keys.length, "pages");
    }
  }

  return out;
}

async function upsertPageRow(key, page) {
  const p = normalizePage(key, page) || page;
  await dbRef.query(
    `INSERT INTO ${TABLE} (page_key, hero_json, seo_json, usp_json, cta_json)
     VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       hero_json = VALUES(hero_json),
       seo_json = VALUES(seo_json),
       usp_json = VALUES(usp_json),
       cta_json = VALUES(cta_json)`,
    [
      key,
      JSON.stringify(p.hero || {}),
      JSON.stringify(p.seo || {}),
      JSON.stringify(p.usp || []),
      JSON.stringify(p.cta || {})
    ]
  );
}

async function fetchPageRow(key) {
  if (!dbRef) throw new Error("Database is not available");
  const [rows] = await dbRef.query(
    `SELECT page_key, hero_json, seo_json, usp_json, cta_json, updated_at
     FROM ${TABLE} WHERE page_key = ? LIMIT 1`,
    [key]
  );
  if (!rows.length) return null;
  return {
    page_key: rows[0].page_key,
    hero: safeParse(rows[0].hero_json, {}),
    seo: safeParse(rows[0].seo_json, {}),
    usp: safeParse(rows[0].usp_json, []),
    cta: safeParse(rows[0].cta_json, {}),
    updated_at: rows[0].updated_at
  };
}

function assertJsonValue(value, label) {
  try {
    return JSON.stringify(value);
  } catch (e) {
    const err = new Error("Invalid JSON for " + label);
    err.code = "INVALID_JSON";
    err.status = 400;
    throw err;
  }
}

/** Update ONLY seo_json — never touch hero/usp/cta (SEO Manager must not wipe Page Content) */
async function updateSeoOnly(key, seoObj) {
  if (!key || !String(key).trim()) {
    const err = new Error("Missing page_key");
    err.code = "MISSING_PAGE_KEY";
    err.status = 400;
    throw err;
  }
  if (!PAGE_KEYS.includes(key)) {
    const err = new Error("Unknown page_key: " + key);
    err.code = "INVALID_PAGE_KEY";
    err.status = 400;
    throw err;
  }
  if (!dbRef) {
    const err = new Error("Database is not available for SEO save");
    err.code = "DB_UNAVAILABLE";
    err.status = 503;
    throw err;
  }

  const existing = await fetchPageRow(key);
  const seo = normalizeSeoObject(seoObj, existing ? existing.seo : {});
  const payload = assertJsonValue(seo, "seo_json");

  try {
    // Ensure row exists without wiping hero/usp/cta when the row is already present
    await dbRef.query(
      `INSERT INTO ${TABLE} (page_key, hero_json, seo_json, usp_json, cta_json)
       VALUES (?, '{}', ?, '[]', '{}')
       ON DUPLICATE KEY UPDATE seo_json = VALUES(seo_json)`,
      [key, payload]
    );
  } catch (e) {
    const err = new Error("SEO MySQL update failed: " + (e.message || "SQL error"));
    err.code = "SQL_ERROR";
    err.status = 500;
    throw err;
  }

  const row = await fetchPageRow(key);
  if (!row) throw new Error("SEO row missing after save: " + key);
  const got = row.seo || {};
  if (String(got.title || "") !== String(seo.title || "")) {
    throw new Error(
      "SEO not saved for " + key + '. DB="' + (got.title || "") + '" expected="' + (seo.title || "") + '"'
    );
  }
  return got;
}

/**
 * Update ONLY hero/usp/cta for one page_key.
 * Never overwrites seo_json (SEO Manager / existing SEO stays intact).
 */
async function updatePageContentOnly(key, page) {
  if (!key || !String(key).trim()) {
    const err = new Error("Missing page_key");
    err.code = "MISSING_PAGE_KEY";
    err.status = 400;
    throw err;
  }
  if (!PAGE_KEYS.includes(key)) {
    const err = new Error("Unknown page_key: " + key);
    err.code = "INVALID_PAGE_KEY";
    err.status = 400;
    throw err;
  }
  if (!dbRef) {
    const err = new Error("Database is not available. Check DB env vars / MySQL.");
    err.code = "DB_UNAVAILABLE";
    err.status = 503;
    throw err;
  }

  const existing = await fetchPageRow(key);
  const hero =
    page && page.hero && typeof page.hero === "object" ? page.hero : (existing && existing.hero) || {};
  const usp =
    page && Array.isArray(page.usp) ? page.usp : (existing && existing.usp) || [];
  const cta =
    page && page.cta && typeof page.cta === "object" ? page.cta : (existing && existing.cta) || {};
  const preservedSeo = (existing && existing.seo) || {};

  const heroStr = assertJsonValue(hero || {}, "hero_json");
  const uspStr = assertJsonValue(usp || [], "usp_json");
  const ctaStr = assertJsonValue(cta || {}, "cta_json");
  const seoStr = assertJsonValue(preservedSeo || {}, "seo_json");

  try {
    if (existing) {
      await dbRef.query(
        `UPDATE ${TABLE}
         SET hero_json = ?, usp_json = ?, cta_json = ?
         WHERE page_key = ?`,
        [heroStr, uspStr, ctaStr, key]
      );
    } else {
      await dbRef.query(
        `INSERT INTO ${TABLE} (page_key, hero_json, seo_json, usp_json, cta_json)
         VALUES (?, ?, ?, ?, ?)`,
        [key, heroStr, seoStr, uspStr, ctaStr]
      );
    }
  } catch (e) {
    if (e.code === "INVALID_JSON" || e.status === 400) throw e;
    const err = new Error("Page Content MySQL update failed: " + (e.message || "SQL error"));
    err.code = "SQL_ERROR";
    err.status = 500;
    throw err;
  }

  const row = await fetchPageRow(key);
  if (!row) {
    const err = new Error("Page row missing after save: " + key);
    err.code = "SAVE_FAILED";
    err.status = 500;
    throw err;
  }

  const wantTitle = String((hero && hero.title) || "").trim();
  const gotTitle = String((row.hero && row.hero.title) || "").trim();
  if (wantTitle && gotTitle !== wantTitle) {
    throw new Error(
      'Page Content not saved. DB title="' + gotTitle + '" expected="' + wantTitle + '"'
    );
  }

  // Confirm SEO was not wiped by this content save
  if (existing && JSON.stringify(existing.seo || {}) !== JSON.stringify(row.seo || {})) {
    throw new Error("Data integrity error: seo_json changed during Page Content save");
  }

  return {
    hero: row.hero || {},
    seo: row.seo || {},
    usp: Array.isArray(row.usp) ? row.usp : [],
    cta: row.cta || {}
  };
}

async function verifyPageRow(key, expected) {
  const [rows] = await dbRef.query(
    `SELECT hero_json FROM ${TABLE} WHERE page_key = ? LIMIT 1`,
    [key]
  );
  if (!rows.length) {
    throw new Error("Save verify failed: row missing for " + key);
  }
  const hero = safeParse(rows[0].hero_json, {});
  const want = String((expected && expected.hero && expected.hero.title) || "").trim();
  const got = String(hero.title || "").trim();
  if (want && got !== want) {
    throw new Error(
      "Save verify failed: DB title is \"" + got + "\" but expected \"" + want + "\""
    );
  }
  return true;
}

async function saveToDb(allPages) {
  if (!dbRef) throw new Error("Database is not available");
  await ensureDbTable();

  const data = allPages || {};
  const keys = Object.keys(data).filter((k) => PAGE_KEYS.includes(k));
  if (!keys.length) {
    // still ensure table exists; empty save is valid for reset-all
    return true;
  }

  for (const key of keys) {
    await upsertPageRow(key, data[key]);
  }

  // also refresh legacy blob so old tools/debugging still see data
  try {
    await dbRef.query(
      `INSERT INTO page_content_store (id, payload)
       VALUES (1, ?)
       ON DUPLICATE KEY UPDATE payload = VALUES(payload)`,
      [JSON.stringify(data)]
    );
  } catch (e) {
    console.log("page-content legacy blob sync:", e.message);
  }

  dbReady = true;
  return true;
}

async function ensureFresh(maxAgeMs) {
  const age = typeof maxAgeMs === "number" ? maxAgeMs : 0;

  if (!dbRef) {
    const fromFile = safeReadFile();
    if (fromFile && Object.keys(fromFile).length) {
      memorySaved = sanitizePayload(fromFile);
      storageMode = "file";
      storagePath = FILE;
    }
    return getStatus();
  }

  if (dbSyncPromise) return dbSyncPromise;
  if (Date.now() - lastDbSyncAt < age && dbReady && Object.keys(memorySaved).length) {
    return getStatus();
  }

  dbSyncPromise = (async function () {
    try {
      const fromDb = await loadFromDb();
      dbReady = true;
      if (fromDb && Object.keys(fromDb).length) {
        memorySaved = fromDb;
        storageMode = "database";
        storagePath = "mysql:" + TABLE;
      } else if (Object.keys(memorySaved).length) {
        storageMode = "database";
        storagePath = "mysql:" + TABLE;
      } else {
        storageMode = "defaults";
        storagePath = "mysql:" + TABLE + " (empty — save once)";
      }
      lastDbSyncAt = Date.now();
    } catch (e) {
      console.log("page-content ensureFresh:", e.message);
      const fromFile = safeReadFile();
      if (fromFile && Object.keys(fromFile).length) {
        memorySaved = sanitizePayload(fromFile);
        storageMode = "file";
        storagePath = FILE;
      }
    } finally {
      dbSyncPromise = null;
    }
    return getStatus();
  })();

  return dbSyncPromise;
}

async function initStore(db) {
  if (db) setDb(db);

  try {
    const fromDb = await loadFromDb();
    dbReady = true;
    if (fromDb && Object.keys(fromDb).length) {
      memorySaved = fromDb;
      storageMode = "database";
      storagePath = "mysql:" + TABLE;
      lastDbSyncAt = Date.now();
      console.log("page-content: loaded from database (" + Object.keys(fromDb).length + " pages)");
      return getStatus();
    }
    storagePath = "mysql:" + TABLE + " (empty — save once)";

    // Seed empty rows so SEO/Page Content updates never fight missing PK rows
    try {
      await ensureDbTable();
      for (const key of PAGE_KEYS) {
        await dbRef.query(
          `INSERT IGNORE INTO ${TABLE} (page_key, hero_json, seo_json, usp_json, cta_json)
           VALUES (?, '{}', '{}', '[]', '{}')`,
          [key]
        );
      }
      console.log("page-content: seeded empty rows for", PAGE_KEYS.length, "pages");
    } catch (e) {
      console.log("page-content seed:", e.message);
    }
  } catch (e) {
    console.log("page-content db load:", e.message);
    dbReady = false;
  }

  const fromFile = safeReadFile();
  if (fromFile && Object.keys(fromFile).length) {
    memorySaved = sanitizePayload(fromFile);
    storageMode = "file";
    storagePath = FILE;
    console.log("page-content: loaded from file", storagePath);
    try {
      await saveToDb(memorySaved);
      storageMode = "database";
      storagePath = "mysql:" + TABLE;
      dbReady = true;
      lastDbSyncAt = Date.now();
      console.log("page-content: migrated file → database");
    } catch (e) {
      console.log("page-content file→db migrate failed:", e.message);
    }
    return getStatus();
  }

  memorySaved = {};
  storageMode = "defaults";
  if (dbReady && !storagePath) storagePath = "mysql:" + TABLE + " (empty — save once)";
  console.log("page-content: using built-in defaults (save once to activate database)");
  return getStatus();
}

function buildNextPage(key, patch) {
  const current = readAll()[key];
  const p = patch || {};
  return {
    seo: { ...current.seo, ...(p.seo || {}) },
    hero: { ...current.hero, ...(p.hero || {}) },
    usp: Array.isArray(p.usp) ? p.usp : current.usp,
    cta: { ...current.cta, ...(p.cta || {}) }
  };
}

async function writePage(key, patch) {
  if (!key || !String(key).trim()) {
    const err = new Error("Missing page_key");
    err.code = "MISSING_PAGE_KEY";
    err.status = 400;
    throw err;
  }
  if (!PAGE_KEYS.includes(key)) {
    const err = new Error("Unknown page_key: " + key);
    err.code = "INVALID_PAGE_KEY";
    err.status = 400;
    throw err;
  }

  try {
    await ensureFresh(0);
  } catch (e) { /* continue */ }

  if (!dbRef) {
    const err = new Error("Database is not available. Check DB env vars / MySQL.");
    err.code = "DB_UNAVAILABLE";
    err.status = 503;
    throw err;
  }

  const p = patch || {};
  // Exact admin form values for content fields (do not re-default before write)
  const cleaned = {
    hero: p.hero && typeof p.hero === "object" ? { ...p.hero } : {},
    usp: Array.isArray(p.usp) ? normalizeUspList(p.usp) : [],
    cta: p.cta && typeof p.cta === "object" ? { ...p.cta } : {}
  };

  try {
    await ensureDbTable();

    // 1) Content columns only — seo_json preserved in MySQL
    const storedContent = await updatePageContentOnly(key, cleaned);

    // 2) Optional SEO from Page Content form — column-specific, never wipes hero/usp/cta
    let storedSeo = storedContent.seo || {};
    if (p.seo && typeof p.seo === "object") {
      storedSeo = await updateSeoOnly(key, p.seo);
    }

    memorySaved = {
      ...memorySaved,
      [key]: {
        hero: storedContent.hero || {},
        usp: Array.isArray(storedContent.usp) ? storedContent.usp : [],
        cta: storedContent.cta || {},
        seo: storedSeo
      }
    };
    lastDbSyncAt = Date.now();
    lastSaveAt = new Date().toISOString();
    lastSaveKey = key;
    storageMode = "database";
    storagePath = "mysql:" + TABLE;
    dbReady = true;

    try {
      tryWriteFile({ ...memorySaved });
    } catch (e) {
      console.log("page-content file backup:", e.message);
    }

    console.log(
      "page-content SAVED:",
      key,
      "title=",
      memorySaved[key].hero && memorySaved[key].hero.title,
      "seo preserved/updated; at",
      lastSaveAt
    );
    return readAll()[key];
  } catch (e) {
    const err = new Error(
      e.message ||
        "Could not save Page Content"
    );
    err.code = e.code || "SAVE_FAILED";
    err.status = e.status || 500;
    throw err;
  }
}

async function writeSeoBulk(map) {
  try {
    await ensureFresh(0);
  } catch (e) { /* continue */ }

  if (!dbRef) {
    const err = new Error("Database is not available for SEO save");
    err.code = "DB_UNAVAILABLE";
    err.status = 503;
    throw err;
  }

  await ensureDbTable();

  const keys = Object.keys(map || {}).filter((k) => PAGE_KEYS.includes(k));
  if (!keys.length) {
    const err = new Error("No SEO pages to save");
    err.code = "VALIDATION_ERROR";
    err.status = 400;
    throw err;
  }

  for (const key of keys) {
    const incoming = map[key] || {};
    const seo = {
      title: String(incoming.title || ""),
      description: String(incoming.description || ""),
      keywords: String(incoming.keywords || ""),
      ogImage: String(incoming.ogImage || ""),
      slug: String(incoming.slug || ""),
      canonical: String(incoming.canonical || ""),
      ogTitle: String(incoming.ogTitle || ""),
      ogDescription: String(incoming.ogDescription || ""),
      robots: String(incoming.robots || "")
    };

    // ONLY seo_json — hero/usp/cta untouched in MySQL
    const savedSeo = await updateSeoOnly(key, seo);

    // Reload full row so memory never holds empty hero after SEO-only save
    const row = await fetchPageRow(key);
    const prev = memorySaved[key] || {};
    memorySaved[key] = {
      hero: (row && row.hero) || prev.hero || {},
      usp: (row && row.usp) || prev.usp || [],
      cta: (row && row.cta) || prev.cta || {},
      seo: savedSeo
    };
  }

  lastDbSyncAt = Date.now();
  lastSaveAt = new Date().toISOString();
  lastSaveKey = "seo-bulk";
  storageMode = "database";
  storagePath = "mysql:" + TABLE;
  dbReady = true;

  try {
    tryWriteFile({ ...memorySaved });
  } catch (e) {
    console.log("seo file backup:", e.message);
  }

  console.log("SEO SAVED for", keys.length, "pages at", lastSaveAt, "(hero/usp/cta untouched)");
  return readAll();
}

async function resetPage(key) {
  if (!PAGE_KEYS.includes(key)) return null;
  try {
    await ensureFresh(0);
  } catch (e) { /* continue */ }

  const saved = { ...memorySaved };
  delete saved[key];

  if (dbRef) {
    await ensureDbTable();
    await dbRef.query(`DELETE FROM ${TABLE} WHERE page_key = ?`, [key]);
    try {
      await saveToDb(saved);
    } catch (e) { /* ignore */ }
  }

  try {
    tryWriteFile(saved);
  } catch (e) { /* ignore */ }

  memorySaved = saved;
  lastDbSyncAt = Date.now();
  storageMode = dbRef ? "database" : storageMode;
  storagePath = dbRef ? "mysql:" + TABLE : storagePath;
  return readPage(key);
}

function getStatus() {
  return {
    mode: storageMode,
    path: storagePath || "",
    dbReady: dbReady,
    pages: PAGE_KEYS.length,
    table: TABLE,
    lastSaveAt: lastSaveAt,
    lastSaveKey: lastSaveKey,
    label:
      storageMode === "database"
        ? "Database (safe) · " + TABLE
        : storageMode === "file"
          ? "File"
          : "Defaults (click Save once to activate database)"
  };
}

function getStoragePath() {
  return storagePath || FILE || storageMode;
}

module.exports = {
  DEFAULTS,
  PAGE_KEYS,
  setDb,
  initStore,
  ensureFresh,
  readAll,
  readPage,
  writePage,
  writeSeoBulk,
  resetPage,
  parseUspLines,
  uspToLines,
  getStoragePath,
  getStatus,
  updateSeoOnly,
  updatePageContentOnly,
  fetchPageRow,
  normalizeSeoObject
};
