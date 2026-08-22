const fs = require("fs");
const path = require("path");

const FILE = path.join(__dirname, "site-settings.json");
const LEGACY_UI = path.join(__dirname, "site-ui.json");

/** Existing known business values preserved as migration defaults (not invented). */
const DEFAULTS = {
  tourUi: "old",
  whatsappNumber: "917065561119",
  phone: "917065561119",
  razorpayKeyId: "",
  razorpayKeySecret: "",
  googlePlacesApiKey: "",
  googlePlaceId: "",

  siteName: "Swayogi Travels",
  logo: "/images/logo.png",
  favicon: "/public/images/logo.png",

  email: "hello@swayogitravels.com",
  address: "Plot No. 119, Patel Garden, Kakrola, New Delhi – 110078",
  officeHours: "Mon – Sat: 10:00 AM – 7:00 PM\nSunday: Closed",

  instagramUrl: "https://www.instagram.com/swayogitravelz?igsh=YzFrODdsbTE5MWd2&utm_source=qr",
  facebookUrl: "",
  youtubeUrl: "",
  twitterUrl: "",
  linkedinUrl: "",

  footerText:
    "Crafting unforgettable journeys across India and the world — domestic, international and honeymoon escapes with trusted support.",
  copyrightText: "Swayogi Travels. All Rights Reserved."
};

const PUBLIC_KEYS = [
  "siteName",
  "logo",
  "favicon",
  "phone",
  "whatsappNumber",
  "email",
  "address",
  "officeHours",
  "instagramUrl",
  "facebookUrl",
  "youtubeUrl",
  "twitterUrl",
  "linkedinUrl",
  "footerText",
  "copyrightText"
];

const SECRET_KEYS = ["razorpayKeySecret", "googlePlacesApiKey"];

function safeRead(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (e) {
    return {};
  }
}

function digitsOnly(value) {
  return String(value == null ? "" : value).replace(/\D/g, "");
}

/** Canonical WhatsApp digits — strips formatting and wa.me URLs. */
function normalizeWhatsApp(value) {
  let raw = String(value == null ? "" : value).trim();
  if (!raw) return "";
  const waMatch = raw.match(/wa\.me\/(\+?\d+)/i);
  if (waMatch) raw = waMatch[1];
  return digitsOnly(raw);
}

function normalizePhone(value) {
  return digitsOnly(value);
}

function formatPhoneTel(digits) {
  const d = digitsOnly(digits);
  return d ? "+" + d : "";
}

function formatPhoneDisplay(digits) {
  const d = digitsOnly(digits);
  if (!d) return "";
  if (d.length === 12 && d.indexOf("91") === 0) {
    return "+91 " + d.slice(2, 7) + " " + d.slice(7);
  }
  if (d.length === 10) {
    return "+91 " + d.slice(0, 5) + " " + d.slice(5);
  }
  return "+" + d;
}

function whatsappHref(digits, text) {
  const d = normalizeWhatsApp(digits);
  if (!d) return "";
  const base = "https://wa.me/" + d;
  if (text) return base + "?text=" + encodeURIComponent(String(text));
  return base;
}

function sanitizeHttpUrl(value) {
  const s = String(value == null ? "" : value).trim();
  if (!s) return "";
  const lower = s.toLowerCase();
  if (
    lower.indexOf("javascript:") === 0 ||
    lower.indexOf("data:") === 0 ||
    lower.indexOf("vbscript:") === 0
  ) {
    return "";
  }
  if (/^https?:\/\//i.test(s)) return s;
  if (/^[a-z0-9.-]+\.[a-z]{2,}([\/?#].*)?$/i.test(s)) return "https://" + s;
  return "";
}

function isValidEmail(value) {
  const s = String(value == null ? "" : value).trim();
  if (!s) return true; // empty allowed
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
}

function normalizeLogoPath(value) {
  const s = String(value == null ? "" : value).trim();
  if (!s) return DEFAULTS.logo;
  if (/^https?:\/\//i.test(s)) return sanitizeHttpUrl(s) || DEFAULTS.logo;
  if (s.indexOf("javascript:") === 0 || s.indexOf("data:") === 0) return DEFAULTS.logo;
  if (s.charAt(0) !== "/") return "/" + s.replace(/^\/+/, "");
  return s;
}

function readSettings() {
  const data = { ...DEFAULTS, ...safeRead(FILE) };

  const legacy = safeRead(LEGACY_UI);
  if (legacy.tourUi && !safeRead(FILE).tourUi) {
    data.tourUi = legacy.tourUi === "new" ? "new" : "old";
  }

  data.tourUi = data.tourUi === "new" ? "new" : "old";
  data.whatsappNumber =
    normalizeWhatsApp(data.whatsappNumber || DEFAULTS.whatsappNumber) ||
    DEFAULTS.whatsappNumber;
  data.phone =
    normalizePhone(data.phone || data.whatsappNumber || DEFAULTS.phone) ||
    DEFAULTS.phone;
  data.siteName = String(data.siteName || DEFAULTS.siteName).trim() || DEFAULTS.siteName;
  data.logo = normalizeLogoPath(data.logo || DEFAULTS.logo);
  data.favicon = normalizeLogoPath(data.favicon || DEFAULTS.favicon);
  data.email = String(data.email || DEFAULTS.email).trim();
  data.address = String(data.address || DEFAULTS.address).trim();
  data.officeHours = String(data.officeHours || DEFAULTS.officeHours);
  data.footerText = String(data.footerText || DEFAULTS.footerText);
  data.copyrightText = String(data.copyrightText || DEFAULTS.copyrightText);
  data.instagramUrl = sanitizeHttpUrl(data.instagramUrl || DEFAULTS.instagramUrl);
  data.facebookUrl = sanitizeHttpUrl(data.facebookUrl || "");
  data.youtubeUrl = sanitizeHttpUrl(data.youtubeUrl || "");
  data.twitterUrl = sanitizeHttpUrl(data.twitterUrl || "");
  data.linkedinUrl = sanitizeHttpUrl(data.linkedinUrl || "");

  data.razorpayKeyId = String(data.razorpayKeyId || process.env.RAZORPAY_KEY_ID || "");
  data.razorpayKeySecret = String(data.razorpayKeySecret || process.env.RAZORPAY_KEY_SECRET || "");
  data.googlePlacesApiKey = String(data.googlePlacesApiKey || process.env.GOOGLE_PLACES_API_KEY || "");
  data.googlePlaceId = String(data.googlePlaceId || process.env.GOOGLE_PLACE_ID || "");
  return data;
}

/** Safe object for public EJS / browser — never includes secrets. */
function getPublicSettings(raw) {
  const s = raw || readSettings();
  const phoneDigits = normalizePhone(s.phone || s.whatsappNumber);
  const waDigits = normalizeWhatsApp(s.whatsappNumber || s.phone);
  const siteName = String(s.siteName || DEFAULTS.siteName).trim() || DEFAULTS.siteName;
  const logo = normalizeLogoPath(s.logo);
  const favicon = normalizeLogoPath(s.favicon || logo);
  const email = String(s.email || "").trim();
  const address = String(s.address || "").trim();
  const officeHours = String(s.officeHours || "").trim();
  const footerText = String(s.footerText || "").trim();
  const copyrightText = String(s.copyrightText || DEFAULTS.copyrightText).trim();

  return {
    siteName: siteName,
    logo: logo,
    favicon: favicon,
    phone: phoneDigits,
    phoneDisplay: formatPhoneDisplay(phoneDigits),
    phoneTel: formatPhoneTel(phoneDigits),
    whatsappNumber: waDigits,
    whatsappUrl: whatsappHref(waDigits),
    email: email,
    mailto: email ? "mailto:" + email : "",
    address: address,
    officeHours: officeHours,
    instagramUrl: sanitizeHttpUrl(s.instagramUrl),
    facebookUrl: sanitizeHttpUrl(s.facebookUrl),
    youtubeUrl: sanitizeHttpUrl(s.youtubeUrl),
    twitterUrl: sanitizeHttpUrl(s.twitterUrl),
    linkedinUrl: sanitizeHttpUrl(s.linkedinUrl),
    footerText: footerText,
    copyrightText: copyrightText
  };
}

function validatePublicPatch(patch) {
  const p = patch || {};
  if (Object.prototype.hasOwnProperty.call(p, "siteName")) {
    const name = String(p.siteName || "").trim();
    if (!name) return "Site name is required.";
  }
  if (Object.prototype.hasOwnProperty.call(p, "email")) {
    if (!isValidEmail(p.email)) return "Please enter a valid email address.";
  }
  const urlFields = [
    "instagramUrl",
    "facebookUrl",
    "youtubeUrl",
    "twitterUrl",
    "linkedinUrl"
  ];
  for (let i = 0; i < urlFields.length; i++) {
    const key = urlFields[i];
    if (!Object.prototype.hasOwnProperty.call(p, key)) continue;
    const raw = String(p[key] == null ? "" : p[key]).trim();
    if (!raw) continue;
    if (!sanitizeHttpUrl(raw)) {
      return "Invalid URL for " + key.replace("Url", "") + ". Use http:// or https:// only.";
    }
  }
  if (Object.prototype.hasOwnProperty.call(p, "logo")) {
    const logo = String(p.logo || "").trim();
    if (logo && !normalizeLogoPath(logo)) return "Invalid logo path.";
  }
  return null;
}

function atomicWriteJson(filePath, obj) {
  const payload = JSON.stringify(obj, null, 2);
  const tmp = filePath + ".tmp";
  fs.writeFileSync(tmp, payload, "utf8");
  try {
    fs.renameSync(tmp, filePath);
  } catch (e) {
    // Windows may block rename over existing file
    fs.writeFileSync(filePath, payload, "utf8");
    try {
      fs.unlinkSync(tmp);
    } catch (e2) { /* ignore */ }
  }
}

function writeSettings(patch) {
  const current = readSettings();
  const incoming = patch && typeof patch === "object" ? patch : {};
  const next = { ...current };

  Object.keys(incoming).forEach(function (key) {
    if (SECRET_KEYS.indexOf(key) >= 0) {
      const val = String(incoming[key] == null ? "" : incoming[key]).trim();
      // blank secret field = keep existing
      if (val) next[key] = val;
      return;
    }
    if (Object.prototype.hasOwnProperty.call(incoming, key)) {
      next[key] = incoming[key];
    }
  });

  next.tourUi = next.tourUi === "new" ? "new" : "old";
  next.whatsappNumber =
    normalizeWhatsApp(next.whatsappNumber) || DEFAULTS.whatsappNumber;
  next.phone = normalizePhone(next.phone || next.whatsappNumber) || DEFAULTS.phone;
  next.siteName = String(next.siteName || "").trim() || DEFAULTS.siteName;
  next.logo = normalizeLogoPath(next.logo);
  next.favicon = normalizeLogoPath(next.favicon || next.logo);
  next.email = String(next.email || "").trim();
  next.address = String(next.address || "").trim();
  next.officeHours = String(next.officeHours || "").trim();
  next.footerText = String(next.footerText || "").trim();
  next.copyrightText = String(next.copyrightText || "").trim() || DEFAULTS.copyrightText;
  next.instagramUrl = sanitizeHttpUrl(next.instagramUrl);
  next.facebookUrl = sanitizeHttpUrl(next.facebookUrl);
  next.youtubeUrl = sanitizeHttpUrl(next.youtubeUrl);
  next.twitterUrl = sanitizeHttpUrl(next.twitterUrl);
  next.linkedinUrl = sanitizeHttpUrl(next.linkedinUrl);
  next.razorpayKeyId = String(next.razorpayKeyId || "").trim();
  next.razorpayKeySecret = String(next.razorpayKeySecret || "").trim();
  next.googlePlacesApiKey = String(next.googlePlacesApiKey || "").trim();
  next.googlePlaceId = String(next.googlePlaceId || "").trim();

  const saved = {
    tourUi: next.tourUi,
    whatsappNumber: next.whatsappNumber,
    phone: next.phone,
    razorpayKeyId: next.razorpayKeyId,
    razorpayKeySecret: next.razorpayKeySecret,
    googlePlacesApiKey: next.googlePlacesApiKey,
    googlePlaceId: next.googlePlaceId,
    siteName: next.siteName,
    logo: next.logo,
    favicon: next.favicon,
    email: next.email,
    address: next.address,
    officeHours: next.officeHours,
    instagramUrl: next.instagramUrl,
    facebookUrl: next.facebookUrl,
    youtubeUrl: next.youtubeUrl,
    twitterUrl: next.twitterUrl,
    linkedinUrl: next.linkedinUrl,
    footerText: next.footerText,
    copyrightText: next.copyrightText
  };

  atomicWriteJson(FILE, saved);

  try {
    atomicWriteJson(LEGACY_UI, { tourUi: saved.tourUi });
  } catch (e) { /* ignore */ }

  return saved;
}

function getTourUiMode() {
  return readSettings().tourUi;
}

function applyRuntimeEnv() {
  const s = readSettings();
  if (s.razorpayKeyId) process.env.RAZORPAY_KEY_ID = s.razorpayKeyId;
  if (s.razorpayKeySecret) process.env.RAZORPAY_KEY_SECRET = s.razorpayKeySecret;
  if (s.googlePlacesApiKey) process.env.GOOGLE_PLACES_API_KEY = s.googlePlacesApiKey;
  if (s.googlePlaceId) process.env.GOOGLE_PLACE_ID = s.googlePlaceId;
  return s;
}

module.exports = {
  readSettings,
  writeSettings,
  getPublicSettings,
  getTourUiMode,
  applyRuntimeEnv,
  validatePublicPatch,
  normalizeWhatsApp,
  normalizePhone,
  formatPhoneTel,
  formatPhoneDisplay,
  whatsappHref,
  sanitizeHttpUrl,
  DEFAULTS,
  PUBLIC_KEYS,
  SECRET_KEYS
};
