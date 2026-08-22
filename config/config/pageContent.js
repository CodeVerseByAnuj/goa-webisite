const fs = require("fs");
const path = require("path");

// Prefer MEDIA_DIR (outside deploy folder) so edits survive Redeploy.
// Fallbacks keep local/dev working when MEDIA_DIR is not set.
function resolveContentFile() {
  const candidates = [];
  if (process.env.MEDIA_DIR) {
    candidates.push(path.join(process.env.MEDIA_DIR, "page-content.json"));
  }
  candidates.push(path.join(__dirname, "page-content.json"));
  candidates.push(path.join(__dirname, "..", "data", "page-content.json"));

  for (const file of candidates) {
    try {
      if (fs.existsSync(file)) return file;
    } catch (e) { /* ignore */ }
  }

  // Prefer writable location for first create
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
      title: "Need help right now?",
      subtitle: "Speak with a travel expert for free consultation."
    }
  },

  blog: {
    label: "Blog",
    url: "/blog",
    seo: {
      title: "Travel Blog | Guides & Tips – Swayogi Travels",
      description:
        "Destination guides, travel tips and honeymoon inspiration from Swayogi Travels experts.",
      keywords: "travel blog, destination guides, travel tips india",
      ogImage: ""
    },
    hero: {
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
    cta: { title: "", subtitle: "" }
  },

  tours: {
    label: "All Packages",
    url: "/tour",
    seo: {
      title: "All Holiday Packages | Swayogi Travels",
      description:
        "Browse all domestic and international holiday packages by budget, duration and destination.",
      keywords: "holiday packages, tour packages india, travel deals",
      ogImage: ""
    },
    hero: {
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
    cta: { title: "", subtitle: "" }
  }
};

const PAGE_KEYS = Object.keys(DEFAULTS);

// In-memory copy — sync reads for website pages, updated after every save.
let memorySaved = {};
let storageMode = "defaults"; // defaults | file | database
let storagePath = "";
let dbReady = false;
let dbRef = null;

function setDb(db) {
  dbRef = db;
}

function safeReadFile() {
  try {
    FILE = resolveContentFile();
    storagePath = FILE;
    return JSON.parse(fs.readFileSync(FILE, "utf8")) || {};
  } catch (e) {
    return {};
  }
}

function mergePage(defaults, saved) {
  const s = saved && typeof saved === "object" ? saved : {};
  return {
    label: defaults.label,
    url: defaults.url,
    seo: { ...defaults.seo, ...(s.seo || {}) },
    hero: { ...defaults.hero, ...(s.hero || {}) },
    usp: Array.isArray(s.usp) && s.usp.length ? s.usp : defaults.usp,
    cta: { ...defaults.cta, ...(s.cta || {}) }
  };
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

/** Accepts textarea lines like "fa-tags|Best Price Guarantee" */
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
          label: parts.slice(1).join("|").trim()
        };
      }
      return { icon: "fa-circle-check", label: line };
    })
    .filter((item) => item.label);
}

function uspToLines(usp) {
  return (usp || []).map((u) => `${u.icon}|${u.label}`).join("\n");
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
      storagePath = file;
      return true;
    } catch (e) {
      lastErr = e;
    }
  }
  if (lastErr) throw lastErr;
  return false;
}

async function ensureDbTable() {
  if (!dbRef) return false;
  await dbRef.query(`
    CREATE TABLE IF NOT EXISTS page_content_store (
      id INT NOT NULL PRIMARY KEY,
      payload LONGTEXT NOT NULL,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);
  return true;
}

async function loadFromDb() {
  if (!dbRef) return null;
  await ensureDbTable();
  const [rows] = await dbRef.query(
    "SELECT payload FROM page_content_store WHERE id = 1 LIMIT 1"
  );
  if (!rows.length) return null;
  try {
    return JSON.parse(rows[0].payload) || {};
  } catch (e) {
    return null;
  }
}

async function saveToDb(data) {
  if (!dbRef) throw new Error("Database is not available");
  await ensureDbTable();
  const payload = JSON.stringify(data);
  await dbRef.query(
    `INSERT INTO page_content_store (id, payload)
     VALUES (1, ?)
     ON DUPLICATE KEY UPDATE payload = VALUES(payload)`,
    [payload]
  );
  storageMode = "database";
  storagePath = "mysql:page_content_store";
  dbReady = true;
}

async function initStore(db) {
  if (db) setDb(db);

  // 1) database first (survives redeploy)
  try {
    const fromDb = await loadFromDb();
    if (fromDb && Object.keys(fromDb).length) {
      memorySaved = fromDb;
      storageMode = "database";
      storagePath = "mysql:page_content_store";
      dbReady = true;
      console.log("page-content: loaded from database");
      return getStatus();
    }
  } catch (e) {
    console.log("page-content db load:", e.message);
  }

  // 2) file fallback
  const fromFile = safeReadFile();
  if (fromFile && Object.keys(fromFile).length) {
    memorySaved = fromFile;
    storageMode = "file";
    console.log("page-content: loaded from file", storagePath);
    // migrate file → db when possible
    try {
      await saveToDb(memorySaved);
      console.log("page-content: migrated file → database");
    } catch (e) { /* optional */ }
    return getStatus();
  }

  memorySaved = {};
  storageMode = "defaults";
  console.log("page-content: using built-in defaults");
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
  if (!PAGE_KEYS.includes(key)) return null;

  const next = buildNextPage(key, patch);
  const saved = { ...memorySaved, [key]: next };

  let dbErr = null;
  let fileErr = null;

  try {
    await saveToDb(saved);
  } catch (e) {
    dbErr = e;
  }

  try {
    tryWriteFile(saved);
    if (!dbErr) {
      /* db already set mode */
    } else {
      storageMode = "file";
    }
  } catch (e) {
    fileErr = e;
  }

  if (dbErr && fileErr) {
    const err = new Error(
      "Could not save page content. Database error: " +
        dbErr.message +
        " | File error: " +
        fileErr.message
    );
    err.code = "SAVE_FAILED";
    throw err;
  }

  memorySaved = saved;
  return readAll()[key];
}

async function writeSeoBulk(map) {
  const all = readAll();
  const saved = { ...memorySaved };

  Object.keys(map || {}).forEach((key) => {
    if (!PAGE_KEYS.includes(key)) return;
    saved[key] = {
      ...(saved[key] || {}),
      seo: { ...all[key].seo, ...(map[key] || {}) },
      hero: (saved[key] && saved[key].hero) || all[key].hero,
      usp: (saved[key] && saved[key].usp) || all[key].usp,
      cta: (saved[key] && saved[key].cta) || all[key].cta
    };
  });

  let dbErr = null;
  let fileErr = null;
  try {
    await saveToDb(saved);
  } catch (e) {
    dbErr = e;
  }
  try {
    tryWriteFile(saved);
  } catch (e) {
    fileErr = e;
  }
  if (dbErr && fileErr) throw dbErr || fileErr;

  memorySaved = saved;
  return readAll();
}

function getStatus() {
  return {
    mode: storageMode,
    path: storagePath || FILE || "",
    dbReady: dbReady,
    pages: PAGE_KEYS.length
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
  readAll,
  readPage,
  writePage,
  writeSeoBulk,
  parseUspLines,
  uspToLines,
  getStoragePath,
  getStatus
};
