/**
 * Dynamic robots.txt / sitemap.xml helpers.
 * Queries use Node app table names only; failures degrade to static URLs.
 */
const siteSettings = require("./siteSettings");

function siteOrigin() {
  const fromEnv = String(process.env.SITE_URL || process.env.BASE_URL || "").trim();
  if (fromEnv) return fromEnv.replace(/\/+$/, "");
  try {
    const pub = siteSettings.getPublicSettings();
    if (pub && pub.siteUrl) return String(pub.siteUrl).replace(/\/+$/, "");
  } catch (e) {}
  return "https://swayogitravels.com";
}

function xmlEscape(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function toLocationSlug(name) {
  return String(name || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function isLocationEnabled(loc) {
  const s = loc && loc.status;
  return s === "Enable" || s === 1 || s === "1" || String(s || "").toLowerCase() === "enable" || s == null || s === "";
}

function isTourEnabled(t) {
  const s = t && t.status;
  return s == null || s === "" || String(s).toLowerCase() === "enable";
}

async function safeQuery(db, sql, params) {
  try {
    const [rows] = await db.query(sql, params || []);
    return rows || [];
  } catch (e) {
    console.log("seoXml query skip:", e.message);
    return null;
  }
}

/**
 * Build unique absolute public URLs for sitemap.
 * Only queries tables the Node app already uses; skips on error.
 */
async function collectSitemapUrls(db) {
  const origin = siteOrigin();
  const seen = new Set();
  const urls = [];

  function add(path, changefreq, priority) {
    const p = path.startsWith("/") ? path : "/" + path;
    if (seen.has(p)) return;
    seen.add(p);
    urls.push({
      loc: origin + p,
      changefreq: changefreq || "weekly",
      priority: priority || "0.6"
    });
  }

  add("/", "daily", "1.0");
  add("/tour", "daily", "0.9");
  add("/domestic", "weekly", "0.8");
  add("/international", "weekly", "0.8");
  add("/honeymoon", "weekly", "0.8");
  add("/gallery", "weekly", "0.7");
  add("/contact", "monthly", "0.5");
  add("/blog", "weekly", "0.6");

  const locations = await safeQuery(db, "SELECT id, name, status, type FROM locations ORDER BY name ASC");
  if (locations) {
    locations.forEach(function (loc) {
      if (!isLocationEnabled(loc)) return;
      const slug = toLocationSlug(loc.name);
      if (slug) add("/destination/" + slug, "weekly", "0.7");
    });
  }

  const tours = await safeQuery(
    db,
    "SELECT id, status FROM tours ORDER BY id DESC"
  );
  if (tours) {
    tours.forEach(function (t) {
      if (!isTourEnabled(t)) return;
      const id = Number(t.id);
      if (id > 0) add("/tour/" + id, "weekly", "0.7");
    });
  }

  const pages = await safeQuery(
    db,
    "SELECT page_slug, status FROM custom_pages WHERE status = 'Active'"
  );
  if (pages) {
    pages.forEach(function (p) {
      const slug = String(p.page_slug || "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
      if (!slug) return;
      add("/" + slug, "monthly", "0.5");
    });
  }

  return { origin, urls };
}

function renderRobotsTxt() {
  const origin = siteOrigin();
  return [
    "User-agent: *",
    "Allow: /",
    "Disallow: /admin",
    "Disallow: /login",
    "",
    "Sitemap: " + origin + "/sitemap.xml",
    ""
  ].join("\n");
}

function renderSitemapXml(urls) {
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
  ];
  (urls || []).forEach(function (u) {
    lines.push("  <url>");
    lines.push("    <loc>" + xmlEscape(u.loc) + "</loc>");
    if (u.changefreq) lines.push("    <changefreq>" + xmlEscape(u.changefreq) + "</changefreq>");
    if (u.priority) lines.push("    <priority>" + xmlEscape(u.priority) + "</priority>");
    lines.push("  </url>");
  });
  lines.push("</urlset>");
  return lines.join("\n");
}

/**
 * Parse excludes from an existing tour row OR from description headings.
 * Does not invent claims when nothing is saved.
 */
function parseListFromTextBlock(text, headingRe) {
  const raw = String(text == null ? "" : text);
  if (!raw.trim()) return [];
  const match = raw.match(headingRe);
  if (!match) return [];
  const start = match.index + match[0].length;
  const rest = raw.slice(start);
  const nextHead = rest.search(/\n\s*(include|exclud|not\s+included|package\s+include|what'?s\s+covered|itinerary|day\s*\d)/i);
  const block = (nextHead >= 0 ? rest.slice(0, nextHead) : rest).trim();
  if (!block) return [];
  return block
    .split(/\r?\n|•|\u2022|\|/)
    .map(function (x) {
      return String(x || "")
        .replace(/^[-*–—\d.\)\s]+/, "")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    })
    .filter(function (x) {
      return x && x.length > 1 && !/^(include|exclude|not included)/i.test(x);
    })
    .slice(0, 20);
}

function parseTourExcludes(tour) {
  if (!tour || typeof tour !== "object") return [];
  const candidates = [
    tour.excludes,
    tour.exclude,
    tour.excludes_json,
    tour.package_excludes,
    tour.not_included,
    tour.exclusions
  ];
  for (let i = 0; i < candidates.length; i++) {
    const raw = candidates[i];
    if (raw == null || raw === "") continue;
    if (Array.isArray(raw)) {
      return raw
        .map(function (x) { return String(x || "").trim(); })
        .filter(Boolean);
    }
    if (typeof raw === "string") {
      const s = raw.trim();
      if (!s) continue;
      try {
        const parsed = JSON.parse(s);
        if (Array.isArray(parsed)) {
          return parsed
            .map(function (x) { return String(x || "").trim(); })
            .filter(Boolean);
        }
      } catch (e) {}
      return s
        .split(/\r?\n|\|/)
        .map(function (x) { return x.replace(/^[-•*\s]+/, "").trim(); })
        .filter(Boolean);
    }
  }
  // Fallback: scrape description "Excludes / Not Included" section if editor wrote it there
  const fromDesc = parseListFromTextBlock(
    tour.description,
    /(?:^|\n)\s*(?:package\s+)?(?:excludes?|exclusions?|not\s+included)\s*[:\-–]?\s*/i
  );
  return fromDesc;
}

/**
 * Optional includes listed under an Includes heading in description.
 */
function parseTourIncludesFromDescription(tour) {
  if (!tour || typeof tour !== "object") return [];
  return parseListFromTextBlock(
    tour.description,
    /(?:^|\n)\s*(?:package\s+)?(?:includes?|inclusions?|what'?s\s+covered)\s*[:\-–]?\s*/i
  ).map(function (label) {
    return { icon: "fa-check", label: label };
  });
}

/**
 * Soft standard notes when no tour-specific excludes exist.
 * Labeled in UI as "confirm at booking" — not hardcoded fake package claims.
 */
function standardExclusionNotes() {
  return [
    "Airfare / train fare (unless mentioned in itinerary)",
    "Lunch & dinner (unless meal plan is specified)",
    "Personal expenses & shopping",
    "Optional activities / water sports / entry tickets",
    "Anything not listed in the itinerary"
  ];
}

module.exports = {
  siteOrigin,
  xmlEscape,
  toLocationSlug,
  collectSitemapUrls,
  renderRobotsTxt,
  renderSitemapXml,
  parseTourExcludes,
  parseTourIncludesFromDescription,
  standardExclusionNotes
};
