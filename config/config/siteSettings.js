const fs = require("fs");
const path = require("path");

const FILE = path.join(__dirname, "site-settings.json");
const LEGACY_UI = path.join(__dirname, "site-ui.json");

const DEFAULTS = {
  tourUi: "old",
  whatsappNumber: "917065561119",
  razorpayKeyId: "",
  razorpayKeySecret: "",
  googlePlacesApiKey: "",
  googlePlaceId: ""
};

function safeRead(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (e) {
    return {};
  }
}

function readSettings() {
  const data = { ...DEFAULTS, ...safeRead(FILE) };

  // migrate legacy site-ui.json once
  const legacy = safeRead(LEGACY_UI);
  if (legacy.tourUi && !safeRead(FILE).tourUi) {
    data.tourUi = legacy.tourUi === "new" ? "new" : "old";
  }

  data.tourUi = data.tourUi === "new" ? "new" : "old";
  data.whatsappNumber = String(data.whatsappNumber || DEFAULTS.whatsappNumber).replace(/\D/g, "") || DEFAULTS.whatsappNumber;
  data.razorpayKeyId = String(data.razorpayKeyId || process.env.RAZORPAY_KEY_ID || "");
  data.razorpayKeySecret = String(data.razorpayKeySecret || process.env.RAZORPAY_KEY_SECRET || "");
  data.googlePlacesApiKey = String(data.googlePlacesApiKey || process.env.GOOGLE_PLACES_API_KEY || "");
  data.googlePlaceId = String(data.googlePlaceId || process.env.GOOGLE_PLACE_ID || "");
  return data;
}

function writeSettings(patch) {
  const current = readSettings();
  const next = {
    ...current,
    ...patch
  };
  next.tourUi = next.tourUi === "new" ? "new" : "old";
  if (next.whatsappNumber) {
    next.whatsappNumber = String(next.whatsappNumber).replace(/\D/g, "");
  }

  // never accidentally wipe secrets if form sends blank intentionally keep previous unless provided key exists
  const saved = {
    tourUi: next.tourUi,
    whatsappNumber: next.whatsappNumber || DEFAULTS.whatsappNumber,
    razorpayKeyId: next.razorpayKeyId || "",
    razorpayKeySecret: next.razorpayKeySecret || "",
    googlePlacesApiKey: next.googlePlacesApiKey || "",
    googlePlaceId: next.googlePlaceId || ""
  };

  fs.writeFileSync(FILE, JSON.stringify(saved, null, 2), "utf8");

  // keep legacy file in sync for older code paths
  try {
    fs.writeFileSync(LEGACY_UI, JSON.stringify({ tourUi: saved.tourUi }, null, 2), "utf8");
  } catch (e) {}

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
  getTourUiMode,
  applyRuntimeEnv,
  DEFAULTS
};
