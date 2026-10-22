require('dotenv').config();
require('dotenv').config({ path: require('path').join(__dirname, '.env') });
require('dotenv').config({ path: require('path').join(__dirname, '..', '..', 'config', '.env') });
const express = require("express");
const app = express();
const PORT = process.env.PORT || 8000;

const path = require("path");
const fs = require("fs");
const ejsMate = require("ejs-mate");
const db = require("./config/db");
const siteUi = require("./config/siteUi");
const siteSettings = require("./config/siteSettings");
const advertisements = require("./config/advertisements");
const gallery = require("./config/gallery");
const pageContent = require("./config/pageContent");
const { ensurePhase3Schema } = require("./config/ensureSchema");
const razorpay = require("./config/razorpay");
const { getHomeReviews } = require("./config/googleReviews");
const seoXml = require("./config/seoXml");
const session = require("express-session");
const MysqlSessionStore = require("./config/mysqlSessionStore");

async function ensurePageContentSchema() {
  try {
    await db.query(`
      CREATE TABLE IF NOT EXISTS swayogi_page_content (
        page_key VARCHAR(64) NOT NULL,
        hero_json LONGTEXT NULL,
        seo_json LONGTEXT NULL,
        usp_json LONGTEXT NULL,
        cta_json LONGTEXT NULL,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (page_key)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
  } catch (e) {
    console.log("swayogi_page_content schema:", e.message);
  }
}

siteSettings.applyRuntimeEnv();

const multer = require("multer");

function toSlug(text) {
  return String(text || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Custom Pages — reserved public path segments (existing app routes). */
const RESERVED_CUSTOM_PAGE_SLUGS = new Set([
  "admin", "api", "tour", "tours", "domestic", "international", "honeymoon",
  "contact", "blog", "booking", "destination", "packages", "uploads", "public",
  "login", "css", "js", "images", "favicon.ico", "build.txt", "robots.txt",
  "sitemap.xml", "health", "status", "about-us", "gallery", "goa"
]);

function normalizeCustomPageSlug(value) {
  return toSlug(value);
}

function normalizeCustomPageStatus(value) {
  const raw = String(value == null ? "" : value).trim().toLowerCase();
  if (raw === "active" || raw === "enable" || raw === "enabled" || raw === "1") {
    return "Active";
  }
  return "Inactive";
}

function isReservedCustomPageSlug(slug) {
  return RESERVED_CUSTOM_PAGE_SLUGS.has(String(slug || "").toLowerCase());
}

/** Light HTML hygiene for CKEditor content — no new dependency. */
function sanitizeCustomPageHtml(html) {
  let s = String(html == null ? "" : html);
  s = s.replace(/<\/?(script|style|iframe|object|embed|link|meta|form|input|button|textarea|select)[^>]*>/gi, "");
  s = s.replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  s = s.replace(/\s(href|src|xlink:href)\s*=\s*(['"])\s*javascript:[^'"]*\2/gi, ' $1="#"');
  s = s.replace(/\s(href|src|xlink:href)\s*=\s*javascript:[^\s>]*/gi, ' $1="#"');
  s = s.replace(/\s(href|src)\s*=\s*(['"])\s*data:text\/html[^'"]*\2/gi, ' $1="#"');
  return s;
}

function plainTextFromHtml(html) {
  return String(html == null ? "" : html)
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function customPageFlashMessage(query) {
  const q = query || {};
  if (q.saved === "created") return { ok: true, text: "Page created successfully." };
  if (q.saved === "updated") return { ok: true, text: "Page updated successfully." };
  if (q.saved === "deleted") return { ok: true, text: "Page deleted successfully." };
  if (q.saved === "status") return { ok: true, text: "Page status updated successfully." };
  if (q.err === "notfound") return { ok: false, text: "Page not found." };
  if (q.msg) {
    try {
      return { ok: false, text: decodeURIComponent(String(q.msg)).slice(0, 240) };
    } catch (e) {
      return { ok: false, text: String(q.msg).slice(0, 240) };
    }
  }
  if (q.err) return { ok: false, text: "Something went wrong. Please try again." };
  return null;
}

function siteOriginFromEnv() {
  return String(process.env.SITE_URL || process.env.BASE_URL || "https://swayogitravels.com")
    .replace(/\/+$/, "");
}


app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
// Hostinger / LiteSpeed terminates SSL in front of Node
app.set('trust proxy', 1);

// Uploaded media can live outside the deployment folder (set MEDIA_DIR), so a new
// deploy never wipes tour images. Without MEDIA_DIR it stays inside public/ as before.
const mediaRoot = process.env.MEDIA_DIR || path.join(__dirname, 'public');
const uploadsDir = path.join(mediaRoot, 'uploads');
const brochuresDir = path.join(mediaRoot, 'brochures');

[uploadsDir, brochuresDir].forEach(function (dir) {
    try {
        fs.mkdirSync(dir, { recursive: true });
    } catch (e) {
        console.log("media dir error:", dir, e.message);
    }
});

// persistent copy first, then the in-app folder so old files keep working
app.use('/uploads', express.static(uploadsDir));
app.use('/brochures', express.static(brochuresDir));
app.use('/public/uploads', express.static(uploadsDir));
app.use('/public/brochures', express.static(brochuresDir));
// also serve from deploy public/uploads (older files) if MEDIA_DIR is set separately
app.use('/uploads', express.static(path.join(__dirname, 'public', 'uploads')));
app.use('/public/uploads', express.static(path.join(__dirname, 'public', 'uploads')));
app.use('/brochures', express.static(path.join(__dirname, 'public', 'brochures')));
app.use('/public/brochures', express.static(path.join(__dirname, 'public', 'brochures')));

app.use(express.static(path.join(__dirname, 'public')));
app.use('/public', express.static(path.join(__dirname, 'public')));
app.use('/css', express.static(path.join(__dirname, 'public/css')));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.engine('ejs', ejsMate);

// admin-editable page content (hero/banner text, USP bar, CTA, SEO meta)
// Hostinger uses multiple workers — ALWAYS re-read MySQL so Saves stick
// (a 1.2s memory cache caused titles to flash new then revert to old).
app.use(async (req, res, next) => {
    try {
        await pageContent.ensureFresh(0);
    } catch (e) { /* ignore */ }
    try {
        res.locals.pageContent = pageContent.readAll();
    } catch (e) {
        res.locals.pageContent = {};
    }
    // Safe public site settings only — never secrets
    try {
        res.locals.site = siteSettings.getPublicSettings();
    } catch (e) {
        res.locals.site = siteSettings.getPublicSettings(siteSettings.DEFAULTS);
    }

    // Active advertisements for public pages (one query, grouped by position)
    const reqPath = String(req.path || "");
    const skipAds =
        reqPath.indexOf("/admin") === 0 ||
        reqPath.indexOf("/api") === 0 ||
        /\.(css|js|png|jpg|jpeg|webp|gif|svg|ico|woff2?|map)$/i.test(reqPath);
    if (skipAds) {
        res.locals.adsByPosition = {};
    } else {
        try {
            res.locals.adsByPosition = await advertisements.getActiveGrouped();
        } catch (e) {
            res.locals.adsByPosition = {};
        }
    }
    // Prevent CDN/browser from serving a stale HTML after admin Save
    if (!String(req.path || "").match(/\.(css|js|png|jpg|jpeg|webp|gif|svg|ico|woff2?)$/i)) {
        res.set("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
        res.set("Pragma", "no-cache");
        res.set("Expires", "0");
    }
    next();
});


const storage = multer.diskStorage({

    destination: (req, file, cb) => {

        if (file.fieldname === "brochure") {
            cb(null, brochuresDir);
        } else {
            cb(null, uploadsDir);
        }

    },

    filename: (req, file, cb) => {

        cb(
            null,
            Date.now() + "-" + Math.round(Math.random() * 1E9) +
            path.extname(file.originalname)
        );

    }

});

const upload = multer({
    storage: storage
});


// Do NOT process.exit here — Hostinger returns 503 if the Node process exits on boot.
// Prefer SESSION_SECRET in hPanel; fallback keeps the public site online.
const sessionSecret = String(process.env.SESSION_SECRET || "").trim();
if (!sessionSecret) {
    console.warn(
        "WARNING: SESSION_SECRET unset — using built-in fallback. Set SESSION_SECRET in Hostinger Node.js env for stronger admin sessions."
    );
}

app.use(session({
    secret: sessionSecret || "swayogi-admin-dev-only-secret",
    resave: false,
    // no session cookie for anonymous website visitors
    saveUninitialized: false,
    store: new MysqlSessionStore(db),
    cookie: {
        httpOnly: true,
        sameSite: "lax",
        // "auto" reads req.secure (trust proxy is set above), so this stays
        // secure behind the production HTTPS proxy but works on local http
        secure: "auto",
        maxAge: 8 * 60 * 60 * 1000
    }
}));

// EJS templates are re-read on every request, otherwise an uploaded view
// keeps serving the old markup until the app is restarted.
app.set("view cache", false);

function isLoggedIn(req) {
    return Boolean(req.session && req.session.user);
}

// public pages should never show a raw stack trace or bare text
function renderNotFound(res, options) {
    const opts = options || {};
    const code = opts.code || 404;

    return res.status(code).render("pages/not-found.ejs", {
        currentPage: "home",
        code: code,
        heading: opts.heading || "",
        message: opts.message || ""
    });
}

// gate everything under /admin except the login screen itself
app.use("/admin", function (req, res, next) {
    if (req.path === "/" || req.path === "/login") return next();
    if (isLoggedIn(req)) return next();

    const back = encodeURIComponent(req.originalUrl || "/admin/dashboard");
    return res.redirect("/admin?next=" + back);
});

function renderLogin(res, status, data) {
    return res.status(status).render("admin/login.ejs", Object.assign(
        { error: null, username: "", next: "" },
        data || {}
    ));
}

function safeNext(value) {
    const target = String(value || "");
    // only allow internal admin paths so this can't be used as an open redirect
    return /^\/admin(\/|$)/.test(target) ? target : "/admin/dashboard";
}

app.post("/login", async (req, res) => {

    const username = String((req.body && req.body.username) || "").trim();
    const password = String((req.body && req.body.password) || "");
    const nextUrl = safeNext(req.body && req.body.next);

    if (!username || !password) {
        return renderLogin(res, 400, {
            error: "Please enter both username and password.",
            username: username,
            next: nextUrl
        });
    }

    try {

        const [result] = await db.query(
            "SELECT * FROM admin WHERE username=? AND password=? LIMIT 1",
            [username, password]
        );

        if (result.length > 0) {
            req.session.user = username;
            return req.session.save(function () {
                res.redirect(nextUrl);
            });
        }

        return renderLogin(res, 401, {
            error: "Invalid username or password. Please try again.",
            username: username,
            next: nextUrl
        });

    } catch (err) {

        console.log("login error:", err.message);

        return renderLogin(res, 500, {
            error: "Could not connect to the server. Please try again in a moment.",
            username: username,
            next: nextUrl
        });

    }

});



app.get("/", async (req, res) => {
    try {

        // All Locations
        const [locations] = await db.query(`
            SELECT *
            FROM locations
            WHERE (status IS NULL OR status='' OR LOWER(status)='enable')
            ORDER BY sort_order ASC, name ASC
        `);

        // Trending Destinations (All Tours)
        const [tours] = await db.query(`
            SELECT
                t.*,
                l.name AS location_name,
                l.type,
                l.image AS location_image,
                l.sort_order AS location_sort_order
            FROM tours t
            JOIN locations l
                ON t.location_id = l.id
            WHERE (t.status IS NULL OR t.status='' OR LOWER(t.status)='enable')
            ORDER BY l.sort_order ASC, t.id DESC
        `);

        // Top Selling Tours
        const [topTours] = await db.query(`
            SELECT
                t.*,
                l.name AS location_name,
                l.type
            FROM tours t
            JOIN locations l
                ON t.location_id = l.id
            WHERE (t.show_home = 1 OR t.is_top_selling = 1)
              AND (t.status IS NULL OR t.status='' OR LOWER(t.status)='enable')
            ORDER BY t.show_home DESC, t.feature_order_home ASC, t.id DESC
            LIMIT 4
        `);

        const [dbReviews] = await db.query(
            "SELECT * FROM reviews WHERE status='Enable' ORDER BY id DESC LIMIT 6"
        );

        const reviews = await getHomeReviews(dbReviews);

        let blogs = [];
        try {
            const [blogRows] = await db.query(
                "SELECT * FROM blogs WHERE status='published' OR status='Enable' OR status=1 ORDER BY id DESC LIMIT 5"
            );
            blogs = blogRows || [];
        } catch (blogErr) {
            try {
                const [blogRows2] = await db.query(
                    "SELECT * FROM blogs ORDER BY id DESC LIMIT 5"
                );
                blogs = blogRows2 || [];
            } catch (e2) {
                blogs = [];
            }
        }

        res.render("pages/home.ejs", {
            currentPage: "home",
            tours,
            topTours,
            locations,
            reviews,
            blogs
        });

    } catch (err) {
        console.log(err);
        res.send("Database Error");
    }
});


app.get("/api/tours-json", async (req, res) => {
    try {

        const type = req.query.type;

        let sql = `
            SELECT
                t.*,
                l.name AS location_name,
                l.type
            FROM tours t
            JOIN locations l
                ON t.location_id = l.id
            WHERE (t.status IS NULL OR t.status='' OR LOWER(t.status)='enable')
        `;

        let params = [];

        if (type) {
            sql += " AND l.type = ?";
            params.push(type);
        }

        sql += " ORDER BY t.id DESC";

        const [tours] = await db.query(sql, params);
        console.log(req.query);
        console.log("Type =", req.query.type);

        res.json(tours);

    } catch (err) {
        console.error(err);   // <-- iska output dekhna
        res.status(500).json({
            error: err.message
        });
    }
});



app.get("/tour", async (req, res) => {

    try {

        const { search, maxPrice, days, type, location } = req.query;

        let sql = `
            SELECT
                tours.*,
                locations.name AS location_name,
                locations.type AS location_type
            FROM tours
            LEFT JOIN locations
                ON tours.location_id = locations.id
            WHERE 1=1
              AND (tours.status IS NULL OR tours.status='' OR LOWER(tours.status)='enable')
        `;

        let values = [];

        // Search by Tour Title
        if (search) {
            sql += " AND tours.title LIKE ?";
            values.push(`%${search}%`);
        }

        // Max Price
        if (maxPrice && Number(maxPrice) < 25000) {
            sql += " AND tours.price <= ?";
            values.push(Number(maxPrice));
        }

        // Days
        if (days) {
            sql += " AND tours.days = ?";
            values.push(days);
        }

        // Domestic / International
        if (type) {
            sql += " AND locations.type = ?";
            values.push(type);
        }

        // Destination (Location)
        if (location) {

            const locations = Array.isArray(location) ? location : [location];

            sql += ` AND tours.location_id IN (${locations.map(() => "?").join(",")})`;

            values.push(...locations);

        }

        sql += " ORDER BY tours.id DESC";

        const [tours] = await db.query(sql, values);

        // Categories
        const [categories] = await db.query(
            "SELECT * FROM categories ORDER BY sort_order ASC, name ASC"
        );

        // Locations (Dropdown)
        const [locations] = await db.query(
            "SELECT * FROM locations ORDER BY sort_order ASC, name ASC"
        );

        res.render("pages/tours.ejs", {
            currentPage: "tour",
            tours,
            categories,
            locations,
            search,
            maxPrice,
            days,
            type,
            location
        });

    } catch (err) {

        console.log(err);
        res.send("Database Error");

    }

});


async function renderMarketPage(req, res, marketType) {
    try {
        const { search, maxPrice, days, location } = req.query;

        let sql = `
            SELECT tours.*, locations.name AS location_name, locations.type AS location_type
            FROM tours
            LEFT JOIN locations ON tours.location_id = locations.id
            WHERE locations.type = ?
        `;
        const values = [marketType];

        if (search) {
            sql += " AND tours.title LIKE ?";
            values.push(`%${search}%`);
        }
        if (maxPrice && Number(maxPrice) < 250000) {
            sql += " AND tours.price <= ?";
            values.push(Number(maxPrice));
        }
        if (days) {
            sql += " AND tours.days = ?";
            values.push(days);
        }
        if (location) {
            const locs = Array.isArray(location) ? location : [location];
            sql += ` AND tours.location_id IN (${locs.map(() => "?").join(",")})`;
            values.push(...locs);
        }
        const featureColumn = marketType === "Domestic"
            ? "show_domestic"
            : "show_international";
        const featureOrderColumn = marketType === "Domestic"
            ? "feature_order_domestic"
            : "feature_order_international";
        sql += " ORDER BY tours." + featureColumn + " DESC, tours." + featureOrderColumn + " ASC, tours.id DESC";

        const [tours] = await db.query(sql, values);
        let locations;
        try {
            const [rows] = await db.query(
                "SELECT * FROM locations WHERE type = ? AND (status IS NULL OR status='' OR LOWER(status)='enable') ORDER BY sort_order_market ASC, name ASC",
                [marketType]
            );
            locations = rows;
        } catch (eOrder) {
            const [rows] = await db.query(
                "SELECT * FROM locations WHERE type = ? AND (status IS NULL OR status='' OR LOWER(status)='enable') ORDER BY sort_order ASC, name ASC",
                [marketType]
            );
            locations = rows;
        }

        // Popular destinations with sample tour price/image
        const destinations = [];
        for (const loc of locations) {
            const [sample] = await db.query(
                `SELECT image1, price, days FROM tours WHERE location_id = ? ORDER BY id DESC LIMIT 1`,
                [loc.id]
            );
            destinations.push({
                id: loc.id,
                name: loc.name,
                sample_image: loc.image || (sample[0] ? sample[0].image1 : null),
                sample_price: loc.display_price != null ? loc.display_price : (sample[0] ? sample[0].price : 9999),
                sample_days: sample[0] ? sample[0].days : null
            });
        }

        const [dbReviews] = await db.query(
            "SELECT * FROM reviews WHERE status='Enable' ORDER BY id DESC LIMIT 5"
        );
        let reviews = [];
        try {
            reviews = await getHomeReviews(dbReviews);
        } catch (e) {
            reviews = dbReviews || [];
        }

        let galleryImages = [];
        try {
            galleryImages = await gallery.getActiveByCategory(marketType, 6);
        } catch (e) {
            console.log("market gallery:", e.message);
            galleryImages = [];
        }

        res.render("pages/market.ejs", {
            currentPage: marketType === "Domestic" ? "domestic" : "international",
            marketType,
            tours,
            locations,
            destinations,
            reviews,
            galleryImages
        });
    } catch (err) {
        console.log(err);
        res.send("Database Error");
    }
}

app.get("/domestic", (req, res) => renderMarketPage(req, res, "Domestic"));
app.get("/international", (req, res) => renderMarketPage(req, res, "International"));

app.get("/api/market", async (req, res) => {
    try {
        const { search, maxPrice, days, location, type } = req.query;
        let sql = `
            SELECT tours.*, locations.name AS location_name
            FROM tours
            LEFT JOIN locations ON tours.location_id = locations.id
            WHERE 1=1
              AND (tours.status IS NULL OR tours.status='' OR LOWER(tours.status)='enable')
        `;
        const values = [];
        if (type) {
            sql += " AND locations.type = ?";
            values.push(type);
        }
        if (search && String(search).trim()) {
            sql += " AND tours.title LIKE ?";
            values.push(`%${search}%`);
        }
        if (maxPrice && Number(maxPrice) < 250000) {
            sql += " AND tours.price <= ?";
            values.push(Number(maxPrice));
        }
        if (days) {
            sql += " AND tours.days = ?";
            values.push(Number(days));
        }
        if (location) {
            if (Array.isArray(location)) {
                sql += ` AND tours.location_id IN (${location.map(() => "?").join(",")})`;
                values.push(...location);
            } else {
                sql += " AND tours.location_id = ?";
                values.push(location);
            }
        }
        sql += " ORDER BY tours.show_honeymoon DESC, tours.feature_order_honeymoon ASC, tours.id DESC";
        const [tours] = await db.query(sql, values);
        res.render("partials/marketCards", { tours });
    } catch (err) {
        console.log(err);
        res.status(500).send("Server Error");
    }
});


// HONEYMOON PACKAGES PAGE
app.get("/honeymoon", async (req, res) => {
    try {
        const { search, maxPrice, days, location } = req.query;

        let sql = `
            SELECT
                tours.*,
                locations.name AS location_name,
                locations.type AS location_type
            FROM tours
            LEFT JOIN locations ON tours.location_id = locations.id
            WHERE 1=1
              AND (tours.status IS NULL OR tours.status='' OR LOWER(tours.status)='enable')
        `;
        const values = [];

        if (search) {
            sql += " AND tours.title LIKE ?";
            values.push(`%${search}%`);
        }
        if (maxPrice && Number(maxPrice) < 250000) {
            sql += " AND tours.price <= ?";
            values.push(Number(maxPrice));
        }
        if (days) {
            sql += " AND tours.days = ?";
            values.push(days);
        }
        if (location) {
            const locs = Array.isArray(location) ? location : [location];
            sql += ` AND tours.location_id IN (${locs.map(() => "?").join(",")})`;
            values.push(...locs);
        }

        sql += " ORDER BY tours.id DESC";

        const [tours] = await db.query(sql, values);
        let locations;
        try {
            const [rows] = await db.query(
                "SELECT * FROM locations WHERE (status IS NULL OR status='' OR LOWER(status)='enable') ORDER BY sort_order_honeymoon ASC, name ASC"
            );
            locations = rows;
        } catch (eOrder) {
            const [rows] = await db.query(
                "SELECT * FROM locations WHERE (status IS NULL OR status='' OR LOWER(status)='enable') ORDER BY sort_order ASC, name ASC"
            );
            locations = rows;
        }

        // Admin controls honeymoon destination order via sort_order_honeymoon.
        const popularDestinations = [];
        for (const loc of locations.slice(0, 6)) {
            const [sample] = await db.query(
                "SELECT image1, price FROM tours WHERE location_id=? AND (status IS NULL OR status='' OR LOWER(status)='enable') ORDER BY id DESC LIMIT 1",
                [loc.id]
            );
            popularDestinations.push({
                ...loc,
                sample_image: loc.image || (sample[0] && sample[0].image1) || null,
                sample_price: (sample[0] && sample[0].price) || 9999
            });
        }

        const [dbReviews] = await db.query(
            "SELECT * FROM reviews WHERE status='Enable' ORDER BY id DESC LIMIT 6"
        );
        let reviews = [];
        try {
            reviews = await getHomeReviews(dbReviews);
        } catch (e) {
            reviews = dbReviews || [];
        }

        let galleryImages = [];
        try {
            galleryImages = await gallery.getActiveByCategory("Honeymoon", 6);
        } catch (e) {
            console.log("honeymoon gallery:", e.message);
            galleryImages = [];
        }

        res.render("pages/honeymoon.ejs", {
            currentPage: "honeymoon",
            tours,
            locations,
            popularDestinations,
            reviews,
            galleryImages,
            search: search || "",
            maxPrice: maxPrice || 250000,
            days: days || "",
            location
        });
    } catch (err) {
        console.log(err);
        res.send("Database Error");
    }
});

// GOA LANDING PAGE
app.get("/goa", async (req, res) => {
    try {
        let heroImage = "https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=2000&q=85";
        try {
            const [goaLoc] = await db.query(
                "SELECT * FROM locations WHERE LOWER(name) LIKE '%goa%' ORDER BY sort_order ASC LIMIT 1"
            );
            if (goaLoc[0] && goaLoc[0].image) {
                heroImage = "/uploads/" + goaLoc[0].image;
            }
        } catch (eLoc) {
            console.log("goa location:", eLoc.message);
        }

        let reviews = [];
        try {
            const [dbReviews] = await db.query(
                "SELECT * FROM reviews WHERE status='Enable' AND destination LIKE '%Goa%' ORDER BY id DESC LIMIT 6"
            );
            reviews = await getHomeReviews(dbReviews);
        } catch (eRev) {
            console.log("goa reviews:", eRev.message);
            reviews = [];
        }

        // Live Goa packages from the tours table (same as the Honeymoon page)
        let tours = [];
        try {
            const [rows] = await db.query(
                `SELECT tours.*, locations.name AS location_name
                 FROM tours
                 LEFT JOIN locations ON tours.location_id = locations.id
                 WHERE LOWER(locations.name) LIKE '%goa%'
                   AND (tours.status IS NULL OR tours.status='' OR LOWER(tours.status)='enable')
                 ORDER BY tours.show_home DESC, tours.feature_order_home ASC, tours.id DESC`
            );
            tours = rows;

            // No Goa-tagged tours yet — show the latest published packages instead
            if (!tours.length) {
                const [fallback] = await db.query(
                    `SELECT tours.*, locations.name AS location_name
                     FROM tours
                     LEFT JOIN locations ON tours.location_id = locations.id
                     WHERE (tours.status IS NULL OR tours.status='' OR LOWER(tours.status)='enable')
                     ORDER BY tours.show_home DESC, tours.feature_order_home ASC, tours.id DESC
                     LIMIT 9`
                );
                tours = fallback;
            }
        } catch (eTours) {
            console.log("goa tours:", eTours.message);
            tours = [];
        }

        const pub = siteSettings.getPublicSettings();
        const brand = pub.siteName || "Swayogi Travels";
        const siteOrigin = seoXml.siteOrigin();
        const canonical = siteOrigin + "/goa";
        const seoDescription = "Explore " + brand + "'s handpicked Goa tour packages — beaches, heritage, honeymoon and family getaways with transparent pricing and 24x7 support.";
        const ogImageAbs = heroImage.indexOf("http") === 0
            ? heroImage
            : (siteOrigin + (heroImage.startsWith("/") ? heroImage : "/" + heroImage));

        res.render("pages/goa.ejs", {
            currentPage: "goa",
            heroImage,
            reviews,
            tours,
            seoOverride: {
                title: "Goa Tour Packages | " + brand,
                description: seoDescription,
                canonical: canonical,
                ogTitle: "Goa Tour Packages | " + brand,
                ogDescription: seoDescription,
                ogImage: ogImageAbs,
                robots: "index, follow"
            }
        });
    } catch (err) {
        console.log(err);
        res.status(500).send("Server Error");
    }
});

// GOA PACKAGES API — JSON list of live Goa tours with price + image
app.get("/api/goa", async (req, res) => {
    try {
        const { search, maxPrice, days } = req.query;
        let sql = `
            SELECT tours.id, tours.title, tours.price, tours.days, tours.image1,
                   tours.description, tours.rating, locations.name AS location_name
            FROM tours
            LEFT JOIN locations ON tours.location_id = locations.id
            WHERE LOWER(locations.name) LIKE '%goa%'
              AND (tours.status IS NULL OR tours.status='' OR LOWER(tours.status)='enable')
        `;
        const values = [];
        if (search && String(search).trim()) {
            sql += " AND tours.title LIKE ?";
            values.push(`%${String(search).trim()}%`);
        }
        if (maxPrice && Number(maxPrice) > 0) {
            sql += " AND tours.price <= ?";
            values.push(Number(maxPrice));
        }
        if (days) {
            sql += " AND tours.days = ?";
            values.push(days);
        }
        sql += " ORDER BY tours.show_home DESC, tours.feature_order_home ASC, tours.id DESC";

        const [rows] = await db.query(sql, values);
        const packages = rows.map((t) => {
            const priceNum = Number(t.price);
            return {
                id: t.id,
                title: t.title,
                price: t.price,
                priceLabel: Number.isFinite(priceNum) && priceNum > 0
                    ? "₹" + priceNum.toLocaleString("en-IN")
                    : "On Request",
                days: t.days,
                image: t.image1 ? "/uploads/" + t.image1 : null,
                location: t.location_name || "Goa",
                description: t.description || "",
                rating: t.rating,
                url: "/tour/" + t.id
            };
        });
        res.json({ success: true, count: packages.length, packages });
    } catch (err) {
        console.log("api/goa:", err.message);
        res.status(500).json({ success: false, message: "Server Error" });
    }
});

app.get("/api/honeymoon", async (req, res) => {
    try {
        const { search, maxPrice, days, location } = req.query;

        let sql = `
            SELECT tours.*, locations.name AS location_name
            FROM tours
            LEFT JOIN locations ON tours.location_id = locations.id
            WHERE 1=1
              AND (tours.status IS NULL OR tours.status='' OR LOWER(tours.status)='enable')
        `;
        const values = [];

        if (search && String(search).trim() !== "") {
            sql += " AND title LIKE ?";
            values.push(`%${search}%`);
        }
        if (maxPrice && Number(maxPrice) < 250000) {
            sql += " AND price <= ?";
            values.push(Number(maxPrice));
        }
        if (days) {
            sql += " AND days = ?";
            values.push(Number(days));
        }
        if (location) {
            if (Array.isArray(location)) {
                sql += ` AND location_id IN (${location.map(() => "?").join(",")})`;
                values.push(...location);
            } else {
                sql += " AND location_id = ?";
                values.push(location);
            }
        }

        sql += " ORDER BY id DESC";
        const [tours] = await db.query(sql, values);
        res.render("partials/honeymoonCards", { tours });
    } catch (err) {
        console.log(err);
        res.status(500).send("Server Error");
    }
});


// DETAILS PAGE ROUTE
// tour-package.ejs needs a `tour` object, so this legacy link goes to the listing
app.get("/tour-details", (req, res) => {
    res.redirect(301, "/domestic");
});

app.get("/admin", (req, res) => {
    if (isLoggedIn(req)) return res.redirect("/admin/dashboard");

    return renderLogin(res, 200, {
        next: req.query.next ? safeNext(decodeURIComponent(req.query.next)) : ""
    });
})

// counts one table at a time so a missing table never breaks the dashboard
async function safeCount(sql, values) {
    try {
        const [rows] = await db.query(sql, values || []);
        return Number(rows && rows[0] ? rows[0].c : 0) || 0;
    } catch (e) {
        return 0;
    }
}

async function safeRows(sql, values) {
    try {
        const [rows] = await db.query(sql, values || []);
        return rows || [];
    } catch (e) {
        return [];
    }
}

// last 6 calendar months, oldest first
function buildMonthSkeleton() {
    const out = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        out.push({
            key: d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"),
            label: d.toLocaleDateString("en-IN", { month: "short" }),
            bookings: 0,
            revenue: 0,
            leads: 0
        });
    }
    return out;
}

app.get("/admin/dashboard", async (req, res) => {
    const ui = siteUi.readUiConfig();

    const PAID = "('paid','captured','success','completed')";

    const stats = {
        tours: await safeCount("SELECT COUNT(*) AS c FROM tours"),
        toursActive: await safeCount("SELECT COUNT(*) AS c FROM tours WHERE status IS NULL OR status='' OR LOWER(status)='enable'"),
        locations: await safeCount("SELECT COUNT(*) AS c FROM locations"),
        categories: await safeCount("SELECT COUNT(*) AS c FROM categories"),
        bookings: await safeCount("SELECT COUNT(*) AS c FROM bookings"),
        bookingsPending: await safeCount("SELECT COUNT(*) AS c FROM bookings WHERE payment_status='pending'"),
        bookingsPaid: await safeCount("SELECT COUNT(*) AS c FROM bookings WHERE payment_status IN " + PAID),
        bookingsToday: await safeCount("SELECT COUNT(*) AS c FROM bookings WHERE DATE(created_at)=CURDATE()"),
        bookings30: await safeCount("SELECT COUNT(*) AS c FROM bookings WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)"),
        revenuePaid: await safeCount("SELECT COALESCE(SUM(total_price),0) AS c FROM bookings WHERE payment_status IN " + PAID),
        revenue30: await safeCount("SELECT COALESCE(SUM(total_price),0) AS c FROM bookings WHERE payment_status IN " + PAID + " AND created_at >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)"),
        revenuePending: await safeCount("SELECT COALESCE(SUM(total_price),0) AS c FROM bookings WHERE payment_status NOT IN " + PAID),
        travellers: await safeCount("SELECT COALESCE(SUM(total_travellers),0) AS c FROM bookings"),
        leads: await safeCount("SELECT COUNT(*) AS c FROM callback_leads"),
        leadsNew: await safeCount("SELECT COUNT(*) AS c FROM callback_leads WHERE status='new' OR status IS NULL OR status=''"),
        leadsToday: await safeCount("SELECT COUNT(*) AS c FROM callback_leads WHERE DATE(created_at)=CURDATE()"),
        leads7: await safeCount("SELECT COUNT(*) AS c FROM callback_leads WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)"),
        blogs: await safeCount("SELECT COUNT(*) AS c FROM blogs"),
        blogsDraft: await safeCount("SELECT COUNT(*) AS c FROM blogs WHERE status='draft'"),
        reviews: await safeCount("SELECT COUNT(*) AS c FROM reviews"),
        subscribers: await safeCount("SELECT COUNT(*) AS c FROM subscribers"),
        domestic: await safeCount("SELECT COUNT(*) AS c FROM locations WHERE type='Domestic'"),
        international: await safeCount("SELECT COUNT(*) AS c FROM locations WHERE type='International'"),
        joiningPoints: await safeCount("SELECT COUNT(*) AS c FROM tour_joining_points")
    };

    // average rating comes back as a decimal, so read it separately
    const ratingRow = await safeRows("SELECT ROUND(AVG(rating), 1) AS avg_rating FROM reviews");
    stats.avgRating = ratingRow.length && ratingRow[0].avg_rating ? Number(ratingRow[0].avg_rating) : 0;

    // lead -> booking conversion
    stats.conversion = stats.leads > 0 ? Math.round((stats.bookings / stats.leads) * 100) : 0;
    stats.avgOrder = stats.bookingsPaid > 0 ? Math.round(stats.revenuePaid / stats.bookingsPaid) : 0;

    // ---------- 6 month trend ----------
    const months = buildMonthSkeleton();
    const monthIndex = {};
    months.forEach(function (m, i) { monthIndex[m.key] = i; });

    const bookingTrend = await safeRows(
        `SELECT DATE_FORMAT(created_at, '%Y-%m') AS ym,
                COUNT(*) AS total,
                COALESCE(SUM(total_price), 0) AS revenue
         FROM bookings
         WHERE created_at >= DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 5 MONTH), '%Y-%m-01')
         GROUP BY ym`
    );
    bookingTrend.forEach(function (r) {
        const i = monthIndex[r.ym];
        if (i !== undefined) {
            months[i].bookings = Number(r.total) || 0;
            months[i].revenue = Number(r.revenue) || 0;
        }
    });

    const leadTrend = await safeRows(
        `SELECT DATE_FORMAT(created_at, '%Y-%m') AS ym, COUNT(*) AS total
         FROM callback_leads
         WHERE created_at >= DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 5 MONTH), '%Y-%m-01')
         GROUP BY ym`
    );
    leadTrend.forEach(function (r) {
        const i = monthIndex[r.ym];
        if (i !== undefined) months[i].leads = Number(r.total) || 0;
    });

    // ---------- best sellers ----------
    const topTours = await safeRows(
        `SELECT tour_name,
                COUNT(*) AS bookings,
                COALESCE(SUM(total_price), 0) AS revenue
         FROM bookings
         GROUP BY tour_name
         ORDER BY bookings DESC, revenue DESC
         LIMIT 5`
    );

    // ---------- lead status split ----------
    const leadStatus = await safeRows(
        `SELECT COALESCE(NULLIF(status, ''), 'new') AS label, COUNT(*) AS total
         FROM callback_leads
         GROUP BY label
         ORDER BY total DESC`
    );

    const recentLeads = await safeRows(
        "SELECT name, mobile, tour_name, status, created_at FROM callback_leads ORDER BY id DESC LIMIT 6"
    );

    const recentBookings = await safeRows(
        `SELECT booking_id, tour_name, mobile, total_price, total_travellers,
                payment_status, travel_date, created_at
         FROM bookings
         ORDER BY id DESC
         LIMIT 6`
    );

    // ---------- SEO / content health from the file based CMS ----------
    const allContent = pageContent.readAll();
    const seoHealth = Object.keys(allContent).map(function (key) {
        const p = allContent[key] || {};
        const seo = p.seo || {};
        const title = String(seo.title || "");
        const desc = String(seo.description || "");
        return {
            key: key,
            label: p.label || key,
            hasTitle: title.length > 0,
            hasDesc: desc.length > 0,
            titleLen: title.length,
            descLen: desc.length,
            ok: title.length >= 20 && title.length <= 65 && desc.length >= 70 && desc.length <= 165
        };
    });
    const seoReady = seoHealth.filter(function (p) { return p.ok; }).length;

    res.render("admin/dashboard.ejs", {
        adminPage: "dashboard",
        tourUi: ui.tourUi,
        stats,
        months,
        topTours,
        leadStatus,
        recentLeads,
        recentBookings,
        seoHealth,
        seoReady
    });
});

app.get("/admin/settings", (req, res) => {
    siteSettings.applyRuntimeEnv();
    const settings = siteSettings.readSettings();
    res.render("admin/settings.ejs", {
        settings: settings,
        adminPage: "settings",
        saved: req.query.saved === "1",
        saveError: req.query.err === "1"
            ? (req.query.msg
                ? (function () {
                    try { return decodeURIComponent(String(req.query.msg)).slice(0, 240); }
                    catch (e) { return "Failed to save settings."; }
                })()
                : "Failed to save settings.")
            : null,
        // never pass secret values into template value attributes
        hasRazorpaySecret: Boolean(settings.razorpayKeySecret),
        hasGoogleApiKey: Boolean(settings.googlePlacesApiKey)
    });
});

app.post("/admin/settings", (req, res) => {
    try {
        const body = req.body || {};
        const patch = {
            tourUi: body.tourUi === "new" ? "new" : "old",
            siteName: body.siteName,
            logo: body.logo,
            favicon: body.favicon,
            phone: body.phone,
            whatsappNumber: body.whatsappNumber,
            email: body.email,
            address: body.address,
            officeHours: body.officeHours,
            instagramUrl: body.instagramUrl,
            facebookUrl: body.facebookUrl,
            youtubeUrl: body.youtubeUrl,
            twitterUrl: body.twitterUrl,
            linkedinUrl: body.linkedinUrl,
            footerText: body.footerText,
            copyrightText: body.copyrightText,
            razorpayKeyId: body.razorpayKeyId,
            googlePlaceId: body.googlePlaceId
        };

        // secrets: only update when a non-empty value is submitted
        if (String(body.razorpayKeySecret || "").trim()) {
            patch.razorpayKeySecret = body.razorpayKeySecret;
        }
        if (String(body.googlePlacesApiKey || "").trim()) {
            patch.googlePlacesApiKey = body.googlePlacesApiKey;
        }

        const validationError = siteSettings.validatePublicPatch(patch);
        if (validationError) {
            return res.redirect(
                "/admin/settings?err=1&msg=" + encodeURIComponent(validationError)
            );
        }

        siteSettings.writeSettings(patch);
        siteSettings.applyRuntimeEnv();
        return res.redirect("/admin/settings?saved=1");
    } catch (err) {
        console.log("settings save:", err.message);
        return res.redirect(
            "/admin/settings?err=1&msg=" + encodeURIComponent("Failed to save settings.")
        );
    }
});

/* ============ PAGE CONTENT (banners / USP / CTA) ============ */

app.get("/admin/page-content", async (req, res) => {
    try { await pageContent.ensureFresh(0); } catch (e) { /* ignore */ }
    res.render("admin/page-content.ejs", {
        adminPage: "pageContent",
        pages: pageContent.readAll(),
        pageKeys: pageContent.PAGE_KEYS,
        storage: pageContent.getStatus()
    });
});

app.get("/admin/page-content/:key", async (req, res) => {
    const key = req.params.key;
    if (!pageContent.PAGE_KEYS.includes(key)) return res.redirect("/admin/page-content");

    try { await pageContent.ensureFresh(0); } catch (e) { /* ignore */ }

    const status = pageContent.getStatus();
    let saveError = null;
    if (req.query.err === "1") {
        saveError = req.query.msg
            ? decodeURIComponent(String(req.query.msg))
            : "Save failed. Please try again. If it keeps failing, contact support.";
    }

    res.render("admin/page-content-edit.ejs", {
        adminPage: "pageContent",
        pageKey: key,
        page: pageContent.readPage(key),
        uspLines: pageContent.uspToLines(pageContent.readPage(key).usp),
        saved: req.query.saved === "1",
        saveError: saveError,
        storage: status,
        storagePath: status.path
    });
});

app.post("/admin/page-content/:key", upload.fields([
    { name: "heroImage", maxCount: 1 },
    { name: "ctaImage", maxCount: 1 }
]), async (req, res) => {
    const key = req.params.key;
    const wantsJson =
        req.query.ajax === "1" ||
        (req.get("accept") || "").includes("application/json") ||
        req.get("x-requested-with") === "XMLHttpRequest";

    if (!key || !String(key).trim()) {
        if (wantsJson) {
            return res.status(400).json({ success: false, message: "Missing page_key." });
        }
        return res.redirect("/admin/page-content");
    }

    if (!pageContent.PAGE_KEYS.includes(key)) {
        if (wantsJson) {
            return res.status(400).json({ success: false, message: "Unknown page key." });
        }
        return res.redirect("/admin/page-content");
    }

    try {
        // Force a fresh DB read before save (multi-worker Hostinger safety)
        try { await pageContent.ensureFresh(0); } catch (e) { /* ignore */ }

        const b = req.body || {};
        const previous = pageContent.readPage(key);
        const uploadedHero = req.files && req.files.heroImage && req.files.heroImage[0];
        const uploadedCta = req.files && req.files.ctaImage && req.files.ctaImage[0];
        const hero = {
            backgroundImage: uploadedHero
                ? "/uploads/" + uploadedHero.filename
                : String(b.backgroundImage || (previous.hero && previous.hero.backgroundImage) || "").trim(),
            eyebrow: String(b.eyebrow || "").trim(),
            title: String(b.title || "").trim(),
            titleAccent: String(b.titleAccent || "").trim(),
            subtitle: String(b.subtitle || "").trim(),
            primaryLabel: String(b.primaryLabel || "").trim(),
            primaryLink: String(b.primaryLink || "").trim(),
            secondaryLabel: String(b.secondaryLabel || "").trim(),
            secondaryLink: String(b.secondaryLink || "").trim()
        };
        const cta = {
            backgroundImage: uploadedCta
                ? "/uploads/" + uploadedCta.filename
                : String(b.ctaBackgroundImage || (previous.cta && previous.cta.backgroundImage) || "").trim(),
            title: String(b.ctaTitle || "").trim(),
            subtitle: String(b.ctaSubtitle || "").trim()
        };
        const seo = {
            title: String(b.metaTitle || "").trim(),
            description: String(b.metaDescription || "").trim(),
            keywords: String(b.metaKeywords || "").trim(),
            ogImage: String(b.ogImage || "").trim()
        };
        const usp = pageContent.parseUspLines(b.uspLines);
        const bodyKeys = Object.keys(b);
        console.log(
            "page-content POST",
            key,
            "keys=",
            bodyKeys.length,
            "title=",
            hero.title,
            "files=",
            Boolean(uploadedHero || uploadedCta)
        );

        const hasContentSignal =
            bodyKeys.length > 0 &&
            (hero.title ||
                hero.subtitle ||
                hero.eyebrow ||
                hero.titleAccent ||
                hero.primaryLabel ||
                cta.title ||
                (Array.isArray(usp) && usp.length) ||
                seo.title ||
                seo.description);

        if (!hasContentSignal) {
            const emptyMsg =
                "No form fields received by server (empty body). Refresh and save again without closing the tab.";
            if (wantsJson) {
                return res.status(400).json({
                    success: false,
                    message: emptyMsg,
                    code: "EMPTY_BODY"
                });
            }
            return res.redirect(
                "/admin/page-content/" + key + "?err=1&msg=" + encodeURIComponent(emptyMsg)
            );
        }

        if (!hero.title && !hero.subtitle && !hero.eyebrow) {
            const needTitle =
                "Please enter at least Banner Title or Sub-text before saving.";
            if (wantsJson) {
                return res.status(400).json({
                    success: false,
                    message: needTitle,
                    code: "MISSING_HERO"
                });
            }
            return res.redirect(
                "/admin/page-content/" + key + "?err=1&msg=" + encodeURIComponent(needTitle)
            );
        }

        const payload = {
            hero: hero,
            usp: usp,
            cta: cta
        };
        if (
            Object.prototype.hasOwnProperty.call(b, "metaTitle") ||
            Object.prototype.hasOwnProperty.call(b, "metaDescription")
        ) {
            payload.seo = seo;
        }

        await pageContent.writePage(key, payload);

        // Hard verify: read back directly from MySQL row (not memory defaults)
        let verified = { title: "", backgroundImage: "", page_key: key, table: "swayogi_page_content" };
        try {
            const row = await pageContent.fetchPageRow(key);
            verified.title = String((row && row.hero && row.hero.title) || "").trim();
            verified.backgroundImage = String((row && row.hero && row.hero.backgroundImage) || "").trim();
            if (hero.title && verified.title !== hero.title) {
                throw new Error(
                    'MySQL verify failed. Expected title "' + hero.title + '" but DB has "' + verified.title + '"'
                );
            }
        } catch (verifyErr) {
            console.log("page-content verify:", verifyErr.message);
            if (wantsJson) {
                return res.status(500).json({
                    success: false,
                    message: verifyErr.message || "Saved but could not verify MySQL write.",
                    code: "SQL_VERIFY_FAILED"
                });
            }
            return res.redirect(
                "/admin/page-content/" + key + "?err=1&msg=" + encodeURIComponent(verifyErr.message)
            );
        }

        if (wantsJson) {
            return res.json({
                success: true,
                message: "Page content saved to MySQL (swayogi_page_content).",
                storage: pageContent.getStatus(),
                page: pageContent.readPage(key),
                verified: verified
            });
        }
        res.redirect("/admin/page-content/" + key + "?saved=1");
    } catch (err) {
        console.log("page-content save:", err.message);
        const status = err.status || (err.code === "DB_UNAVAILABLE" ? 503 : 500);
        const message = (err && err.message)
            ? String(err.message).slice(0, 220)
            : "Save failed. Could not write to database.";

        if (wantsJson) {
            return res.status(status).json({
                success: false,
                message: message,
                code: err.code || "SAVE_FAILED",
                storage: pageContent.getStatus()
            });
        }
        res.redirect(
            "/admin/page-content/" + key + "?err=1&msg=" + encodeURIComponent(message)
        );
    }
});

app.post("/admin/page-content/:key/reset", async (req, res) => {
    const key = req.params.key;
    const wantsJson =
        req.query.ajax === "1" ||
        (req.get("accept") || "").includes("application/json") ||
        req.get("x-requested-with") === "XMLHttpRequest";

    if (!pageContent.PAGE_KEYS.includes(key)) {
        if (wantsJson) return res.status(400).json({ success: false, message: "Unknown page key." });
        return res.redirect("/admin/page-content");
    }

    try {
        await pageContent.resetPage(key);
        if (wantsJson) {
            return res.json({
                success: true,
                message: "Page reset to default content.",
                storage: pageContent.getStatus(),
                page: pageContent.readPage(key)
            });
        }
        res.redirect("/admin/page-content/" + key + "?saved=1");
    } catch (err) {
        const message = (err && err.message) ? String(err.message).slice(0, 220) : "Reset failed.";
        if (wantsJson) return res.status(500).json({ success: false, message: message });
        res.redirect("/admin/page-content/" + key + "?err=1&msg=" + encodeURIComponent(message));
    }
});

/* ============ SEO MANAGER ============ */

app.get("/admin/seo", async (req, res) => {
    try { await pageContent.ensureFresh(0); } catch (e) { /* ignore */ }
    res.render("admin/seo.ejs", {
        adminPage: "seo",
        pages: pageContent.readAll(),
        pageKeys: pageContent.PAGE_KEYS,
        storage: pageContent.getStatus(),
        saved: req.query.saved === "1",
        saveError: req.query.err === "1"
            ? (req.query.msg ? decodeURIComponent(String(req.query.msg)) : "SEO save failed. Check database table swayogi_page_content.")
            : null
    });
});

app.post("/admin/seo", async (req, res) => {
    const wantsJson =
        req.query.ajax === "1" ||
        (req.get("accept") || "").includes("application/json") ||
        req.get("x-requested-with") === "XMLHttpRequest";

    try {
        const b = req.body || {};
        const map = {};
        pageContent.PAGE_KEYS.forEach((key) => {
            map[key] = {
                title: (b["title_" + key] || "").trim(),
                description: (b["description_" + key] || "").trim(),
                keywords: (b["keywords_" + key] || "").trim(),
                ogImage: (b["ogImage_" + key] || "").trim(),
                slug: (b["slug_" + key] || "").trim(),
                canonical: (b["canonical_" + key] || "").trim(),
                ogTitle: (b["ogTitle_" + key] || "").trim(),
                ogDescription: (b["ogDescription_" + key] || "").trim(),
                robots: (b["robots_" + key] || "").trim()
            };
        });
        await pageContent.writeSeoBulk(map);

        if (wantsJson) {
            return res.json({
                success: true,
                message: "SEO updated successfully.",
                storage: pageContent.getStatus(),
                pages: pageContent.readAll()
            });
        }
        res.redirect("/admin/seo?saved=1");
    } catch (err) {
        console.log("seo save:", err.message);
        const status = err.status || (err.code === "DB_UNAVAILABLE" ? 503 : 500);
        const message = (err && err.message) ? String(err.message).slice(0, 240) : "Failed to update SEO.";
        if (wantsJson) {
            return res.status(status).json({
                success: false,
                message: message,
                code: err.code || "SAVE_FAILED",
                storage: pageContent.getStatus()
            });
        }
        res.redirect("/admin/seo?err=1&msg=" + encodeURIComponent(message));
    }
});

app.post("/admin/toggle-tour-ui", (req, res) => {
    try {
        const mode = req.body && req.body.mode;
        if (mode === "new" || mode === "old") {
            siteSettings.writeSettings({ tourUi: mode });
        } else {
            siteUi.toggleTourUiMode();
        }
        siteSettings.applyRuntimeEnv();
        res.redirect("/admin/settings?saved=1");
    } catch (err) {
        console.log(err);
        res.redirect("/admin/settings");
    }
});



app.get("/admin/category", async (req, res) => {

    try {

        let result;
        try {
            const [rows] = await db.query("SELECT * FROM categories ORDER BY sort_order ASC, name ASC");
            result = rows;
        } catch (e1) {
            const [rows] = await db.query("SELECT * FROM categories ORDER BY name ASC");
            result = rows;
        }

        res.render("admin/category", {
            categories: result
        });

    } catch (err) {

        console.log(err);

        res.send("Database Error");

    }

});

app.post("/admin/category/add", upload.single("image"), async (req, res) => {

    try {

        const { name } = req.body;
        const sortOrder = Number.parseInt(req.body.sort_order, 10) || 100;
        const image = req.file ? req.file.filename : null;
        if (!name || !String(name).trim()) {
            return res.status(400).send("Category name is required.");
        }

        // Prefer Node schema (status text). Fall back if older schema differs.
        try {
            await db.query(
                "INSERT INTO categories (name, status, image, sort_order) VALUES (?, 'Enable', ?, ?)",
                [String(name).trim(), image, sortOrder]
            );
        } catch (e1) {
            try {
                await db.query(
                    "INSERT INTO categories (name, status) VALUES (?, 'Enable')",
                    [String(name).trim()]
                );
            } catch (e2) {
                await db.query(
                    "INSERT INTO categories (name) VALUES (?)",
                    [String(name).trim()]
                );
            }
        }

        res.redirect("/admin/category");

    } catch (err) {

        console.log("CATEGORY ADD:", err);
        res.status(500).send("Category add failed: " + ((err && err.message) || "Database Error"));

    }

});

app.post("/admin/category/update", upload.single("image"), async (req, res) => {

    try {

        const { id, name } = req.body;
        const sortOrder = Number.parseInt(req.body.sort_order, 10) || 100;
        if (!id || !name || !String(name).trim()) {
            return res.status(400).send("Category id and name are required.");
        }

        try {
            const fields = ["name=?", "sort_order=?"];
            const values = [String(name).trim(), sortOrder];
            if (req.file) {
                fields.push("image=?");
                values.push(req.file.filename);
            }
            values.push(id);
            await db.query("UPDATE categories SET " + fields.join(", ") + " WHERE id=?", values);
        } catch (e1) {
            await db.query(
                "UPDATE categories SET name=? WHERE id=?",
                [String(name).trim(), id]
            );
        }

        res.redirect("/admin/category");

    } catch (err) {

        console.log("CATEGORY UPDATE:", err);
        res.status(500).send("Category update failed: " + ((err && err.message) || "Database Error"));

    }

});



// GET Location Page
app.get("/admin/location", async (req, res) => {

    try {

        let result;
        try {
            const [rows] = await db.query(
                "SELECT * FROM locations ORDER BY sort_order ASC, name ASC"
            );
            result = rows;
        } catch (e1) {
            const [rows] = await db.query("SELECT * FROM locations ORDER BY name ASC");
            result = rows;
        }

        res.render("admin/location", {
            locations: result
        });

    } catch (err) {

        console.log(err);

        res.send("Database Error");

    }

});

// ADD Location
app.post("/admin/location/add", upload.single("image"), async (req, res) => {

    try {

        const name = String((req.body && req.body.name) || "").trim();
        const type = String((req.body && req.body.type) || "Domestic").trim() || "Domestic";
        const sortOrder = Number.parseInt(req.body && req.body.sort_order, 10) || 100;
        const sortOrderMarket = Number.parseInt(req.body && req.body.sort_order_market, 10) || 100;
        const sortOrderHoneymoon = Number.parseInt(req.body && req.body.sort_order_honeymoon, 10) || 100;
        const displayPrice = String((req.body && req.body.display_price) || "").trim() || null;
        const image = req.file ? req.file.filename : null;
        if (!name) return res.status(400).send("Location name is required.");

        try {
            await db.query(
                "INSERT INTO locations (name, type, image, sort_order, sort_order_market, sort_order_honeymoon, display_price) VALUES (?, ?, ?, ?, ?, ?, ?)",
                [name, type, image, sortOrder, sortOrderMarket, sortOrderHoneymoon, displayPrice]
            );
        } catch (e1) {
            try {
                await db.query(
                    "INSERT INTO locations (name, type, image, sort_order) VALUES (?, ?, ?, ?)",
                    [name, type, image, sortOrder]
                );
            } catch (e2) {
                await db.query(
                    "INSERT INTO locations (name, type) VALUES (?, ?)",
                    [name, type]
                );
            }
        }

        res.redirect("/admin/location");

    } catch (err) {

        console.log("LOCATION ADD:", err);
        res.status(500).send("Location add failed: " + ((err && err.message) || "Database Error"));

    }

});
// UPDATE Location
app.post("/admin/location/update", upload.single("image"), async (req, res) => {

    try {

        const id = req.body && req.body.id;
        const name = String((req.body && req.body.name) || "").trim();
        const type = String((req.body && req.body.type) || "Domestic").trim() || "Domestic";
        const sortOrder = Number.parseInt(req.body && req.body.sort_order, 10) || 100;
        const sortOrderMarket = Number.parseInt(req.body && req.body.sort_order_market, 10) || 100;
        const sortOrderHoneymoon = Number.parseInt(req.body && req.body.sort_order_honeymoon, 10) || 100;
        const displayPrice = String((req.body && req.body.display_price) || "").trim() || null;
        if (!id || !name) return res.status(400).send("Location id and name are required.");

        try {
            const fields = ["name=?", "type=?", "sort_order=?", "sort_order_market=?", "sort_order_honeymoon=?", "display_price=?"];
            const values = [name, type, sortOrder, sortOrderMarket, sortOrderHoneymoon, displayPrice];
            if (req.file) {
                fields.push("image=?");
                values.push(req.file.filename);
            }
            values.push(id);
            await db.query("UPDATE locations SET " + fields.join(", ") + " WHERE id=?", values);
        } catch (e1) {
            try {
                const fields = ["name=?", "type=?", "sort_order=?"];
                const values = [name, type, sortOrder];
                if (req.file) {
                    fields.push("image=?");
                    values.push(req.file.filename);
                }
                values.push(id);
                await db.query("UPDATE locations SET " + fields.join(", ") + " WHERE id=?", values);
            } catch (e2) {
                try {
                    await db.query(
                        "UPDATE locations SET name=?, type=? WHERE id=?",
                        [name, type, id]
                    );
                } catch (e3) {
                    await db.query(
                        "UPDATE locations SET name=? WHERE id=?",
                        [name, id]
                    );
                }
            }
        }

        res.redirect("/admin/location");

    } catch (err) {

        console.log("LOCATION UPDATE:", err);
        res.status(500).send("Location update failed: " + ((err && err.message) || "Database Error"));

    }

});

// TOGGLE STATUS
app.post("/admin/location/toggle-status/:id", async (req, res) => {

    try {

        const id = req.params.id;

        // GET CURRENT STATUS
        const [result] = await db.query(
            "SELECT status FROM locations WHERE id=?",
            [id]
        );

        if (!result || result.length === 0) {

            console.log("NO DATA FOUND");

            return res.status(404).json({
                success: false
            });

        }

        let currentStatus = result[0].status;
        const enabled =
            currentStatus === "Enable" ||
            currentStatus === 1 ||
            currentStatus === "1" ||
            String(currentStatus).toLowerCase() === "enable";

        let newStatus = enabled ? "Disable" : "Enable";

        console.log("OLD:", currentStatus);

        console.log("NEW:", newStatus);

        // UPDATE STATUS
        const [updateResult] = await db.query(
            "UPDATE locations SET status=? WHERE id=?",
            [newStatus, id]
        );

        console.log("UPDATE RESULT:", updateResult);

        res.json({
            success: true,
            status: newStatus
        });

    } catch (err) {

        console.log(err);

        res.status(500).json({
            success: false
        });

    }

});

app.post("/admin/category/toggle-status/:id", async (req, res) => {

    try {

        const id = req.params.id;

        const [rows] = await db.query(
            "SELECT status FROM categories WHERE id=? LIMIT 1",
            [id]
        );
        if (!rows.length) {
            return res.status(404).json({ success: false });
        }

        const cur = rows[0].status;
        const enabled =
            cur === "Enable" ||
            cur === 1 ||
            cur === "1" ||
            String(cur).toLowerCase() === "enable";
        const newStatus = enabled ? "Disable" : "Enable";

        await db.query(
            "UPDATE categories SET status=? WHERE id=?",
            [newStatus, id]
        );

        res.json({ success: true, status: newStatus });

    } catch (err) {

        console.log("CATEGORY TOGGLE:", err);
        res.status(500).json({ success: false });

    }

});

// ---- ADVERTISEMENTS (admin) ----
// Legacy misspelling kept for bookmarks/sidebar compatibility
app.get("/admin/advertisment", (req, res) => {
    res.redirect("/admin/advertisements");
});

app.get("/admin/advertisements", async (req, res) => {
    try {
        await advertisements.ensureAdvertisementsSchema();
        const ads = await advertisements.listAll();
        res.render("admin/advertisement", {
            ads: ads,
            adminPage: "ads",
            flash: advertisements.flashMessage(req.query),
            positions: advertisements.POSITIONS
        });
    } catch (err) {
        console.log("ads list:", err.message);
        res.render("admin/advertisement", {
            ads: [],
            adminPage: "ads",
            flash: { ok: false, text: "Unable to load advertisements. Please try again." },
            positions: advertisements.POSITIONS
        });
    }
});

app.get("/admin/advertisements/add", (req, res) => {
    res.render("admin/advertisement-form", {
        ad: null,
        adminPage: "ads",
        formError: null,
        formValues: null,
        positions: advertisements.POSITIONS,
        notFound: false
    });
});

app.post("/admin/advertisements/add", upload.single("adImage"), async (req, res) => {
    function renderCreateError(message, values) {
        return res.status(400).render("admin/advertisement-form", {
            ad: null,
            adminPage: "ads",
            formError: message,
            formValues: values || null,
            positions: advertisements.POSITIONS,
            notFound: false
        });
    }

    try {
        await advertisements.ensureAdvertisementsSchema();

        const title = String((req.body && req.body.title) || "").trim();
        const position = String((req.body && req.body.position) || "").trim();
        const status = advertisements.normalizeStatus((req.body && req.body.status) || "Active");
        const sort_order = advertisements.parseSortOrder(req.body && req.body.sort_order);
        const start_date = advertisements.parseOptionalDate(req.body && req.body.start_date);
        const end_date = advertisements.parseOptionalDate(req.body && req.body.end_date);
        const linkRaw = String((req.body && req.body.link_url) || "").trim();
        const link_url = advertisements.sanitizeLinkUrl(linkRaw);

        const formValues = {
            title: title,
            position: position,
            status: status,
            sort_order: sort_order,
            start_date: (req.body && req.body.start_date) || "",
            end_date: (req.body && req.body.end_date) || "",
            link_url: linkRaw
        };

        if (!title) return renderCreateError("Title is required.", formValues);
        if (!advertisements.isAllowedPosition(position)) {
            return renderCreateError("Please select a valid advertisement position.", formValues);
        }
        if (linkRaw && link_url === null) {
            return renderCreateError("Invalid link URL. Use http://, https://, or a site path.", formValues);
        }
        if (start_date === undefined) {
            return renderCreateError("Invalid start date.", formValues);
        }
        if (end_date === undefined) {
            return renderCreateError("Invalid end date.", formValues);
        }
        if (start_date && end_date && start_date > end_date) {
            return renderCreateError("End date must be on or after start date.", formValues);
        }
        if (!req.file) {
            return renderCreateError("Advertisement image is required.", formValues);
        }
        if (!advertisements.isAllowedImageMime(req.file.mimetype)) {
            return renderCreateError("Failed to upload advertisement image. Use JPG, PNG, WEBP or GIF.", formValues);
        }

        await advertisements.create({
            title: title,
            image: req.file.filename,
            link_url: link_url || "",
            position: position,
            status: status,
            sort_order: sort_order,
            start_date: start_date,
            end_date: end_date
        });

        return res.redirect("/admin/advertisements?saved=created");
    } catch (err) {
        console.log("ads create:", err.message);
        return renderCreateError("Failed to create advertisement.", {
            title: String((req.body && req.body.title) || ""),
            position: String((req.body && req.body.position) || ""),
            status: advertisements.normalizeStatus((req.body && req.body.status) || "Active"),
            sort_order: advertisements.parseSortOrder(req.body && req.body.sort_order),
            start_date: (req.body && req.body.start_date) || "",
            end_date: (req.body && req.body.end_date) || "",
            link_url: String((req.body && req.body.link_url) || "")
        });
    }
});

app.get("/admin/advertisements/:id/edit", async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
        return res.status(404).render("admin/advertisement-form", {
            ad: null,
            adminPage: "ads",
            formError: "Advertisement not found.",
            formValues: null,
            positions: advertisements.POSITIONS,
            notFound: true
        });
    }

    try {
        const ad = await advertisements.findById(id);
        if (!ad) {
            return res.status(404).render("admin/advertisement-form", {
                ad: null,
                adminPage: "ads",
                formError: "Advertisement not found.",
                formValues: null,
                positions: advertisements.POSITIONS,
                notFound: true
            });
        }
        res.render("admin/advertisement-form", {
            ad: ad,
            adminPage: "ads",
            formError: null,
            formValues: null,
            positions: advertisements.POSITIONS,
            notFound: false
        });
    } catch (err) {
        console.log("ads edit:", err.message);
        res.status(500).render("admin/advertisement-form", {
            ad: null,
            adminPage: "ads",
            formError: "Unable to load advertisement. Please try again.",
            formValues: null,
            positions: advertisements.POSITIONS,
            notFound: true
        });
    }
});

app.post("/admin/advertisements/:id/update", upload.single("adImage"), async (req, res) => {
    const id = parsePositiveInt(req.params.id);

    async function renderUpdateError(message, existing) {
        let ad = existing || null;
        if (!ad && id) {
            try { ad = await advertisements.findById(id); } catch (e) { /* ignore */ }
        }
        return res.status(400).render("admin/advertisement-form", {
            ad: ad,
            adminPage: "ads",
            formError: message,
            formValues: {
                title: String((req.body && req.body.title) || ""),
                position: String((req.body && req.body.position) || ""),
                status: advertisements.normalizeStatus((req.body && req.body.status) || "Active"),
                sort_order: advertisements.parseSortOrder(req.body && req.body.sort_order),
                start_date: (req.body && req.body.start_date) || "",
                end_date: (req.body && req.body.end_date) || "",
                link_url: String((req.body && req.body.link_url) || "")
            },
            positions: advertisements.POSITIONS,
            notFound: !ad
        });
    }

    if (!id) return renderUpdateError("Advertisement not found.");

    try {
        const existing = await advertisements.findById(id);
        if (!existing) {
            return res.status(404).render("admin/advertisement-form", {
                ad: null,
                adminPage: "ads",
                formError: "Advertisement not found.",
                formValues: null,
                positions: advertisements.POSITIONS,
                notFound: true
            });
        }

        const title = String((req.body && req.body.title) || "").trim();
        const position = String((req.body && req.body.position) || "").trim();
        const status = advertisements.normalizeStatus((req.body && req.body.status) || "Active");
        const sort_order = advertisements.parseSortOrder(req.body && req.body.sort_order);
        const start_date = advertisements.parseOptionalDate(req.body && req.body.start_date);
        const end_date = advertisements.parseOptionalDate(req.body && req.body.end_date);
        const linkRaw = String((req.body && req.body.link_url) || "").trim();
        const link_url = advertisements.sanitizeLinkUrl(linkRaw);

        if (!title) return renderUpdateError("Title is required.", existing);
        if (!advertisements.isAllowedPosition(position)) {
            return renderUpdateError("Please select a valid advertisement position.", existing);
        }
        if (linkRaw && link_url === null) {
            return renderUpdateError("Invalid link URL. Use http://, https://, or a site path.", existing);
        }
        if (start_date === undefined) return renderUpdateError("Invalid start date.", existing);
        if (end_date === undefined) return renderUpdateError("Invalid end date.", existing);
        if (start_date && end_date && start_date > end_date) {
            return renderUpdateError("End date must be on or after start date.", existing);
        }

        let image = null;
        if (req.file) {
            if (!advertisements.isAllowedImageMime(req.file.mimetype)) {
                return renderUpdateError(
                    "Failed to upload advertisement image. Use JPG, PNG, WEBP or GIF.",
                    existing
                );
            }
            image = req.file.filename;
        }

        const result = await advertisements.updateById(id, {
            title: title,
            image: image,
            link_url: link_url || "",
            position: position,
            status: status,
            sort_order: sort_order,
            start_date: start_date,
            end_date: end_date
        });

        if (!result || Number(result.affectedRows) < 1) {
            return renderUpdateError("Failed to update advertisement.", existing);
        }

        return res.redirect("/admin/advertisements?saved=updated");
    } catch (err) {
        console.log("ads update:", err.message);
        return renderUpdateError("Failed to update advertisement.");
    }
});

app.post("/admin/advertisements/:id/status", async (req, res) => {
    const ajax = wantsAjax(req);
    const id = parsePositiveInt(req.params.id);

    if (!id) {
        if (ajax) return res.status(400).json({ success: false, message: "Advertisement not found." });
        return res.redirect("/admin/advertisements?err=notfound");
    }

    try {
        const existing = await advertisements.findById(id);
        if (!existing) {
            if (ajax) return res.status(404).json({ success: false, message: "Advertisement not found." });
            return res.redirect("/admin/advertisements?err=notfound");
        }

        let nextStatus;
        if (req.body && Object.prototype.hasOwnProperty.call(req.body, "status")) {
            nextStatus = advertisements.normalizeStatus(req.body.status);
        } else {
            nextStatus = advertisements.normalizeStatus(existing.status) === "Active"
                ? "Inactive"
                : "Active";
        }

        const result = await advertisements.updateStatus(id, nextStatus);
        if (!result || Number(result.affectedRows) < 1) {
            throw new Error("Status update failed");
        }

        if (ajax) {
            return res.json({
                success: true,
                message: "Advertisement status updated successfully.",
                id: id,
                status: nextStatus
            });
        }
        return res.redirect("/admin/advertisements?saved=status");
    } catch (err) {
        console.log("ads status:", err.message);
        if (ajax) {
            return res.status(500).json({
                success: false,
                message: "Failed to update advertisement status."
            });
        }
        return res.redirect(
            "/admin/advertisements?err=1&msg=" +
                encodeURIComponent("Failed to update advertisement status.")
        );
    }
});

app.get("/admin/advertisements/:id/delete", (req, res) => {
    res.redirect(
        "/admin/advertisements?err=1&msg=" +
            encodeURIComponent("Please use the Delete button to confirm advertisement deletion.")
    );
});

app.post("/admin/advertisements/:id/delete", async (req, res) => {
    const ajax = wantsAjax(req);
    const id = parsePositiveInt(req.params.id);

    if (!id) {
        if (ajax) return res.status(400).json({ success: false, message: "Advertisement not found." });
        return res.redirect("/admin/advertisements?err=notfound");
    }

    try {
        const existing = await advertisements.findById(id);
        if (!existing) {
            if (ajax) return res.status(404).json({ success: false, message: "Advertisement not found." });
            return res.redirect("/admin/advertisements?err=notfound");
        }

        const del = await advertisements.deleteById(id);
        if (!del || Number(del.affectedRows) < 1) {
            throw new Error("Delete affected 0 rows");
        }

        if (ajax) {
            return res.json({
                success: true,
                message: "Advertisement deleted successfully.",
                redirect: "/admin/advertisements?saved=deleted"
            });
        }
        return res.redirect("/admin/advertisements?saved=deleted");
    } catch (err) {
        console.log("ads delete:", err.message);
        if (ajax) {
            return res.status(500).json({
                success: false,
                message: "Failed to delete advertisement."
            });
        }
        return res.redirect(
            "/admin/advertisements?err=1&msg=" +
                encodeURIComponent("Failed to delete advertisement.")
        );
    }
});

// ---- GALLERY (admin) ----
app.get("/admin/gallery", async (req, res) => {
    try {
        await gallery.ensureGallerySchema();
        const items = await gallery.listAll();
        res.render("admin/gallery", {
            items: items,
            adminPage: "gallery",
            flash: gallery.flashMessage(req.query),
            categories: gallery.CATEGORIES
        });
    } catch (err) {
        console.log("gallery list:", err.message);
        res.render("admin/gallery", {
            items: [],
            adminPage: "gallery",
            flash: { ok: false, text: "Unable to load gallery images. Please try again." },
            categories: gallery.CATEGORIES
        });
    }
});

app.get("/admin/gallery/add", (req, res) => {
    res.render("admin/gallery-form", {
        item: null,
        adminPage: "gallery",
        formError: null,
        formValues: null,
        categories: gallery.CATEGORIES,
        notFound: false
    });
});

app.post("/admin/gallery/add", upload.single("galleryImage"), async (req, res) => {
    function renderCreateError(message, values) {
        return res.status(400).render("admin/gallery-form", {
            item: null,
            adminPage: "gallery",
            formError: message,
            formValues: values || null,
            categories: gallery.CATEGORIES,
            notFound: false
        });
    }

    try {
        await gallery.ensureGallerySchema();

        const title = String((req.body && req.body.title) || "").trim();
        const category = gallery.normalizeCategory((req.body && req.body.category) || "");
        const status = gallery.normalizeStatus((req.body && req.body.status) || "Active");
        const sort_order = gallery.parseSortOrder(req.body && req.body.sort_order);

        const formValues = {
            title: title,
            category: category,
            status: status,
            sort_order: sort_order
        };

        if (!gallery.isAllowedCategory(category)) {
            return renderCreateError("Please select a valid gallery category.", formValues);
        }
        if (!req.file) {
            return renderCreateError("Gallery image is required.", formValues);
        }
        if (!gallery.isAllowedImageMime(req.file.mimetype)) {
            return renderCreateError("Failed to upload gallery image. Use JPG, PNG, WEBP or GIF.", formValues);
        }

        await gallery.create({
            title: title,
            image: req.file.filename,
            category: category,
            status: status,
            sort_order: sort_order
        });

        return res.redirect("/admin/gallery?saved=created");
    } catch (err) {
        console.log("gallery create:", err.message);
        return renderCreateError("Failed to save gallery image. Please try again.", {
            title: String((req.body && req.body.title) || "").trim(),
            category: String((req.body && req.body.category) || "").trim(),
            status: String((req.body && req.body.status) || "Active"),
            sort_order: gallery.parseSortOrder(req.body && req.body.sort_order)
        });
    }
});

app.get("/admin/gallery/:id/edit", async (req, res) => {
    try {
        await gallery.ensureGallerySchema();
        const id = parseInt(String(req.params.id || ""), 10);
        if (!Number.isFinite(id) || id < 1) {
            return res.status(404).render("admin/gallery-form", {
                item: null,
                adminPage: "gallery",
                formError: null,
                formValues: null,
                categories: gallery.CATEGORIES,
                notFound: true
            });
        }
        const item = await gallery.findById(id);
        if (!item) {
            return res.status(404).render("admin/gallery-form", {
                item: null,
                adminPage: "gallery",
                formError: null,
                formValues: null,
                categories: gallery.CATEGORIES,
                notFound: true
            });
        }
        res.render("admin/gallery-form", {
            item: item,
            adminPage: "gallery",
            formError: null,
            formValues: null,
            categories: gallery.CATEGORIES,
            notFound: false
        });
    } catch (err) {
        console.log("gallery edit:", err.message);
        res.status(500).render("admin/gallery-form", {
            item: null,
            adminPage: "gallery",
            formError: "Unable to load gallery image.",
            formValues: null,
            categories: gallery.CATEGORIES,
            notFound: true
        });
    }
});

app.post("/admin/gallery/:id/update", upload.single("galleryImage"), async (req, res) => {
    const id = parseInt(String(req.params.id || ""), 10);

    async function renderUpdateError(message, values, existing) {
        return res.status(400).render("admin/gallery-form", {
            item: existing || { id: id },
            adminPage: "gallery",
            formError: message,
            formValues: values || null,
            categories: gallery.CATEGORIES,
            notFound: false
        });
    }

    try {
        await gallery.ensureGallerySchema();
        if (!Number.isFinite(id) || id < 1) {
            return res.status(404).render("admin/gallery-form", {
                item: null,
                adminPage: "gallery",
                formError: null,
                formValues: null,
                categories: gallery.CATEGORIES,
                notFound: true
            });
        }

        const existing = await gallery.findById(id);
        if (!existing) {
            return res.status(404).render("admin/gallery-form", {
                item: null,
                adminPage: "gallery",
                formError: null,
                formValues: null,
                categories: gallery.CATEGORIES,
                notFound: true
            });
        }

        const title = String((req.body && req.body.title) || "").trim();
        const category = gallery.normalizeCategory((req.body && req.body.category) || "");
        const status = gallery.normalizeStatus((req.body && req.body.status) || "Active");
        const sort_order = gallery.parseSortOrder(req.body && req.body.sort_order);
        const formValues = {
            title: title,
            category: category,
            status: status,
            sort_order: sort_order
        };

        if (!gallery.isAllowedCategory(category)) {
            return renderUpdateError("Please select a valid gallery category.", formValues, existing);
        }
        if (req.file && !gallery.isAllowedImageMime(req.file.mimetype)) {
            return renderUpdateError("Failed to upload gallery image. Use JPG, PNG, WEBP or GIF.", formValues, existing);
        }

        await gallery.updateById(id, {
            title: title,
            image: req.file ? req.file.filename : null,
            category: category,
            status: status,
            sort_order: sort_order
        });

        return res.redirect("/admin/gallery?saved=updated");
    } catch (err) {
        console.log("gallery update:", err.message);
        return renderUpdateError("Failed to update gallery image. Please try again.", null, { id: id });
    }
});

app.post("/admin/gallery/:id/status", async (req, res) => {
    const ajax =
        req.query.ajax === "1" ||
        (req.get("accept") || "").includes("application/json") ||
        req.get("x-requested-with") === "XMLHttpRequest";
    try {
        await gallery.ensureGallerySchema();
        const id = parseInt(String(req.params.id || ""), 10);
        if (!Number.isFinite(id) || id < 1) {
            if (ajax) return res.status(404).json({ success: false, message: "Not found." });
            return res.redirect("/admin/gallery?err=notfound");
        }
        const existing = await gallery.findById(id);
        if (!existing) {
            if (ajax) return res.status(404).json({ success: false, message: "Not found." });
            return res.redirect("/admin/gallery?err=notfound");
        }
        const status = gallery.normalizeStatus((req.body && req.body.status) || "Inactive");
        await gallery.updateStatus(id, status);
        if (ajax) {
            return res.json({ success: true, message: "Status updated.", status: status });
        }
        return res.redirect("/admin/gallery?saved=status");
    } catch (err) {
        console.log("gallery status:", err.message);
        if (ajax) {
            return res.status(500).json({ success: false, message: "Failed to update status." });
        }
        return res.redirect(
            "/admin/gallery?err=1&msg=" + encodeURIComponent("Failed to update status.")
        );
    }
});

app.post("/admin/gallery/:id/delete", async (req, res) => {
    const ajax =
        req.query.ajax === "1" ||
        (req.get("accept") || "").includes("application/json") ||
        req.get("x-requested-with") === "XMLHttpRequest";
    try {
        await gallery.ensureGallerySchema();
        const id = parseInt(String(req.params.id || ""), 10);
        if (!Number.isFinite(id) || id < 1) {
            if (ajax) return res.status(404).json({ success: false, message: "Not found." });
            return res.redirect("/admin/gallery?err=notfound");
        }
        const existing = await gallery.findById(id);
        if (!existing) {
            if (ajax) return res.status(404).json({ success: false, message: "Not found." });
            return res.redirect("/admin/gallery?err=notfound");
        }
        await gallery.deleteById(id);
        if (ajax) {
            return res.json({
                success: true,
                message: "Gallery image deleted successfully.",
                redirect: "/admin/gallery?saved=deleted"
            });
        }
        return res.redirect("/admin/gallery?saved=deleted");
    } catch (err) {
        console.log("gallery delete:", err.message);
        if (ajax) {
            return res.status(500).json({ success: false, message: "Failed to delete gallery image." });
        }
        return res.redirect(
            "/admin/gallery?err=1&msg=" + encodeURIComponent("Failed to delete gallery image.")
        );
    }
});



function wantsAjax(req) {
    return (
        String(req.query.ajax || "") === "1" ||
        (req.get("accept") || "").includes("application/json") ||
        req.get("x-requested-with") === "XMLHttpRequest"
    );
}

function parsePositiveInt(value) {
    const n = parseInt(String(value == null ? "" : value), 10);
    return Number.isFinite(n) && n > 0 ? n : null;
}

function tourFlashMessage(query) {
    const q = query || {};
    if (q.saved === "added") return { ok: true, text: "Tour added successfully." };
    if (q.saved === "updated") return { ok: true, text: "Tour updated successfully." };
    if (q.saved === "deleted") return { ok: true, text: "Tour deleted successfully." };
    if (q.saved === "status") return { ok: true, text: "Tour status updated successfully." };
    if (q.err === "notfound") return { ok: false, text: "Tour not found." };
    if (q.msg) {
        try {
            return { ok: false, text: decodeURIComponent(String(q.msg)).slice(0, 240) };
        } catch (e) {
            return { ok: false, text: String(q.msg).slice(0, 240) };
        }
    }
    if (q.err) return { ok: false, text: "Something went wrong. Please try again." };
    return null;
}

async function loadTourEditPayload(tourId) {
    const [rows] = await db.query("SELECT * FROM tours WHERE id = ? LIMIT 1", [tourId]);
    if (!rows.length) return null;

    const [joiningPoints] = await db.query(
        `SELECT id, joining_point
         FROM tour_joining_points
         WHERE tour_id = ?
         ORDER BY id ASC`,
        [tourId]
    );

    const [itinerary] = await db.query(
        `SELECT id, day_number, day_title, transfer_text, hotel_name, hotel_desc
         FROM itinerary
         WHERE tour_id = ?
         ORDER BY day_number ASC`,
        [tourId]
    );

    for (const day of itinerary) {
        const [sightseeing] = await db.query(
            `SELECT id, title, description
             FROM itinerary_sightseeing
             WHERE itinerary_id = ?
             ORDER BY id ASC`,
            [day.id]
        );
        day.sightseeing = sightseeing;
    }

    return {
        tour: rows[0],
        joiningPoints: joiningPoints || [],
        itinerary: itinerary || []
    };
}

app.get("/admin/tours", async (req, res) => {

    try {

        const [tours] = await db.query(
            `SELECT tours.*, locations.name AS location_name
             FROM tours
             LEFT JOIN locations ON tours.location_id = locations.id
             ORDER BY tours.id DESC`
        );

        const [locations] = await db.query(
            "SELECT * FROM locations ORDER BY sort_order ASC, name ASC"
        );

        const [categories] = await db.query(
            "SELECT * FROM categories ORDER BY sort_order ASC, name ASC"
        );

        // Get all joining points
        const [joiningPoints] = await db.query(
            `SELECT *
             FROM tour_joining_points
             ORDER BY id ASC`
        );

        res.render("admin/managetour", {
            tours,
            locations,
            categories,
            joiningPoints,
            flash: tourFlashMessage(req.query),
            editId: parsePositiveInt(req.query.edit)
        });

    } catch (err) {

        console.log(err);

        return res.status(500).send("Unable to load tours. Please try again.");

    }

});

app.get("/admin/tour/:id/edit-data", async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
        return res.status(400).json({ success: false, message: "Invalid tour ID." });
    }

    try {
        const payload = await loadTourEditPayload(id);
        if (!payload) {
            return res.status(404).json({ success: false, message: "Tour not found." });
        }
        return res.json({
            success: true,
            tour: payload.tour,
            joiningPoints: payload.joiningPoints,
            itinerary: payload.itinerary
        });
    } catch (err) {
        console.log("tour edit-data:", err.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load the tour. Please try again."
        });
    }
});

async function toggleTourStatusHandler(req, res) {
    const id = parsePositiveInt(req.params.id);
    const ajax = wantsAjax(req);

    if (!id) {
        if (ajax) return res.status(400).json({ success: false, message: "Invalid tour ID." });
        return res.redirect("/admin/tours?err=notfound");
    }

    try {
        const [rows] = await db.query("SELECT id, status FROM tours WHERE id = ? LIMIT 1", [id]);
        if (!rows.length) {
            if (ajax) return res.status(404).json({ success: false, message: "Tour not found." });
            return res.redirect("/admin/tours?err=notfound");
        }

        const [result] = await db.query(
            `UPDATE tours
             SET status = CASE WHEN LOWER(COALESCE(NULLIF(status, ''), 'enable')) = 'enable'
                               THEN 'Disable' ELSE 'Enable' END
             WHERE id = ?`,
            [id]
        );

        if (!result || Number(result.affectedRows) < 1) {
            throw new Error("Status update failed");
        }

        const [after] = await db.query("SELECT id, status FROM tours WHERE id = ? LIMIT 1", [id]);
        const newStatus = after[0] && after[0].status ? after[0].status : "Enable";

        if (ajax) {
            return res.json({
                success: true,
                message: "Tour status updated successfully.",
                id: id,
                status: newStatus
            });
        }
        return res.redirect("/admin/tours?saved=status");
    } catch (err) {
        console.log("toggle tour status:", err.message);
        if (ajax) {
            return res.status(500).json({
                success: false,
                message: "Failed to update tour status."
            });
        }
        return res.redirect(
            "/admin/tours?err=1&msg=" + encodeURIComponent("Failed to update tour status.")
        );
    }
}

app.get("/admin/toggle-tour-status/:id", toggleTourStatusHandler);
app.post("/admin/toggle-tour-status/:id", toggleTourStatusHandler);

app.get("/admin/rating", (req, res) => {
    res.redirect("/admin/reviews");
});

app.get("/admin/subscriber", async (req, res) => {
    try {
        const [subscribers] = await db.query(
            "SELECT * FROM subscribers ORDER BY id DESC LIMIT 500"
        );
        res.render("admin/subscribers.ejs", {
            subscribers,
            adminPage: "subscribers"
        });
    } catch (err) {
        console.log(err);
        res.render("admin/subscribers.ejs", {
            subscribers: [],
            adminPage: "subscribers"
        });
    }
});

app.get("/admin/logout", (req, res) => {
    req.session.destroy(function () {
        res.redirect("/admin");
    });
});

// ---- BLOG ADMIN ----
app.get("/admin/blog", async (req, res) => {
    try {
        const [blogs] = await db.query("SELECT * FROM blogs ORDER BY id DESC");
        res.render("admin/blog.ejs", { blogs, adminPage: "blog" });
    } catch (err) {
        console.log(err);
        res.render("admin/blog.ejs", { blogs: [], adminPage: "blog" });
    }
});

app.get("/admin/blog/add", (req, res) => {
    res.render("admin/blog-form.ejs", { blog: null, adminPage: "blog" });
});

app.post("/admin/blog/add", upload.single("blogImage"), async (req, res) => {
    try {
        const title = (req.body.title || "").trim();
        const excerpt = (req.body.excerpt || "").trim();
        const content = (req.body.content || "").trim();
        const category = (req.body.category || "Travel").trim();
        const status = req.body.status === "draft" ? "draft" : "published";
        let slug = toSlug(req.body.slug || title);
        if (!title || !slug) return res.redirect("/admin/blog/add");

        const image = req.file ? req.file.filename : null;
        await db.query(
            `INSERT INTO blogs (title, slug, excerpt, content, image, category, status)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [title, slug, excerpt, content, image, category, status]
        );
        res.redirect("/admin/blog");
    } catch (err) {
        console.log(err);
        res.redirect("/admin/blog/add");
    }
});

app.get("/admin/blog/edit/:id", async (req, res) => {
    try {
        const [rows] = await db.query("SELECT * FROM blogs WHERE id = ?", [req.params.id]);
        if (!rows.length) return res.redirect("/admin/blog");
        res.render("admin/blog-form.ejs", { blog: rows[0], adminPage: "blog" });
    } catch (err) {
        console.log(err);
        res.redirect("/admin/blog");
    }
});

app.post("/admin/blog/edit/:id", upload.single("blogImage"), async (req, res) => {
    try {
        const id = req.params.id;
        const title = (req.body.title || "").trim();
        const excerpt = (req.body.excerpt || "").trim();
        const content = (req.body.content || "").trim();
        const category = (req.body.category || "Travel").trim();
        const status = req.body.status === "draft" ? "draft" : "published";
        let slug = toSlug(req.body.slug || title);

        if (req.file) {
            await db.query(
                `UPDATE blogs SET title=?, slug=?, excerpt=?, content=?, image=?, category=?, status=? WHERE id=?`,
                [title, slug, excerpt, content, req.file.filename, category, status, id]
            );
        } else {
            await db.query(
                `UPDATE blogs SET title=?, slug=?, excerpt=?, content=?, category=?, status=? WHERE id=?`,
                [title, slug, excerpt, content, category, status, id]
            );
        }
        res.redirect("/admin/blog");
    } catch (err) {
        console.log(err);
        res.redirect("/admin/blog");
    }
});

app.get("/admin/blog/delete/:id", async (req, res) => {
    try {
        await db.query("DELETE FROM blogs WHERE id = ?", [req.params.id]);
    } catch (err) {
        console.log(err);
    }
    res.redirect("/admin/blog");
});

//tours page

app.post(
    "/admin/add-tour",
    upload.fields([
        { name: "image1", maxCount: 1 },
        { name: "image2", maxCount: 1 },
        { name: "image3", maxCount: 1 },
        { name: "image4", maxCount: 1 },
        { name: "brochure", maxCount: 1 }

    ]),

    async (req, res) => {
        const ajax = wantsAjax(req);

        try {

            const {
                title,
                location_id,
                price,
                days,
                description,
                rating

            } = req.body || {};

            const titleTrim = String(title || "").trim();
            const locationId = parsePositiveInt(location_id);
            const priceTrim = String(price || "").trim();
            const daysTrim = String(days || "").trim();

            if (!titleTrim || !locationId || !priceTrim || !daysTrim) {
                const message = "Please fill title, location, price and days.";
                if (ajax) return res.status(400).json({ success: false, message: message });
                return res.status(400).send(message);
            }

            const files = req.files || {};
            if (!files.image1 || !files.image1[0] || !files.image2 || !files.image2[0] || !files.image3 || !files.image3[0]) {
                const message = "Add Tour failed: please upload Image 1, Image 2 and Image 3.";
                if (ajax) return res.status(400).json({ success: false, message: message });
                return res.status(400).send(message);
            }

            const image1 = files.image1[0].filename;
            const image2 = files.image2[0].filename;
            const image3 = files.image3[0].filename;
            const image4 = files.image4
                ? files.image4[0].filename
                : null;

            const brochure = files.brochure
                ? files.brochure[0].filename
                : null;

            const sql = `
                INSERT INTO tours
                (
                    title,
                    location_id,
                    price,
                    days,
                    image1,
                    image2,
                    image3,
                    hotel_image,
                    brochure,
                    description,
                    rating,
                    status
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Enable')
            `;

            const [result] = await db.query(
                sql,
                [
                    titleTrim,
                    locationId,
                    priceTrim,
                    daysTrim,
                    image1,
                    image2,
                    image3,
                    image4,
                    brochure,
                    String(description || "").trim(),
                    rating == null || rating === "" ? null : rating
                ]
            );

            const tourId = result && result.insertId;
            if (!tourId) {
                throw new Error("Insert did not return a tour id");
            }

            const nextUrl = "/admin/tour/itinerary/" + tourId;
            if (ajax) {
                return res.json({
                    success: true,
                    message: "Tour added successfully.",
                    id: tourId,
                    redirect: nextUrl
                });
            }

            res.redirect(nextUrl);

        } catch (err) {

            console.log("ADD TOUR ERROR:", err.message);
            const message = "Unable to save the tour. Please try again.";
            if (ajax) {
                return res.status(500).json({ success: false, message: message });
            }
            res.status(500).send(message);

        }

    }
);



// UPDATE TOUR PAGE OPEN

app.get("/admin/edit-tour/:id", async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
        return res.redirect("/admin/tours?err=notfound");
    }

    try {
        const [rows] = await db.query("SELECT id FROM tours WHERE id = ? LIMIT 1", [id]);
        if (!rows.length) {
            return res.redirect("/admin/tours?err=notfound");
        }
        return res.redirect("/admin/tours?edit=" + encodeURIComponent(String(id)));
    } catch (err) {
        console.log("edit-tour:", err.message);
        return res.redirect(
            "/admin/tours?err=1&msg=" + encodeURIComponent("Unable to load the tour. Please try again.")
        );
    }
});



// UPDATE TOUR

app.post(
    "/admin/update-tour/:id",
    upload.fields([
        { name: "image1", maxCount: 1 },
        { name: "image2", maxCount: 1 },
        { name: "image3", maxCount: 1 },
        { name: "image4", maxCount: 1 },
        { name: "brochure", maxCount: 1 }
    ]),
    async (req, res) => {
        const ajax = wantsAjax(req);
        const id = parsePositiveInt(req.params.id);

        try {

            if (!id) {
                if (ajax) return res.status(400).json({ success: false, message: "Invalid tour ID." });
                return res.status(400).send("Tour not found.");
            }

            const {
                title,
                location_id,
                location,
                price,
                days,
                description,
                status,
                show_home,
                show_domestic,
                show_international,
                show_honeymoon,
                feature_order_home,
                feature_order_domestic,
                feature_order_international,
                feature_order_honeymoon,
                joining_points,
                day_number,
                day_title,
                transfer_text,
                hotel_name,
                hotel_desc,
                sightseeing_day,
                sightseeing_title,
                sightseeing_description
            } = req.body || {};


            // =====================================
            // CHECK TOUR EXISTS
            // =====================================

            const [rows] = await db.query(
                "SELECT * FROM tours WHERE id = ?",
                [id]
            );

            if (rows.length === 0) {
                if (ajax) return res.status(404).json({ success: false, message: "Tour not found." });
                return res.status(404).send("Tour not found.");
            }

            const titleTrim = String(title || "").trim();
            const resolvedLocationId = parsePositiveInt(location_id) || parsePositiveInt(location) || parsePositiveInt(rows[0].location_id);
            const priceTrim = String(price == null ? rows[0].price : price).trim();
            const daysTrim = String(days == null ? rows[0].days : days).trim();
            const descriptionTrim = String(description == null ? (rows[0].description || "") : description).trim();

            if (!titleTrim || !resolvedLocationId || !priceTrim || !daysTrim) {
                const message = "Please fill title, location, price and days.";
                if (ajax) return res.status(400).json({ success: false, message: message });
                return res.status(400).send(message);
            }

            let nextStatus = rows[0].status || "Enable";
            if (status != null && String(status).trim() !== "") {
                const raw = String(status).trim().toLowerCase();
                nextStatus = raw === "disable" ? "Disable" : "Enable";
            }

            const pageFlag = function (value) {
                return String(value || "") === "1" ? 1 : 0;
            };
            const pageOrder = function (value) {
                const n = parseInt(String(value || "100"), 10);
                return Number.isFinite(n) && n > 0 ? n : 100;
            };
            const featured = {
                home: pageFlag(show_home),
                domestic: pageFlag(show_domestic),
                international: pageFlag(show_international),
                honeymoon: pageFlag(show_honeymoon),
                homeOrder: pageOrder(feature_order_home),
                domesticOrder: pageOrder(feature_order_domestic),
                internationalOrder: pageOrder(feature_order_international),
                honeymoonOrder: pageOrder(feature_order_honeymoon)
            };


            // =====================================
            // EXISTING IMAGES — keep unless replaced
            // =====================================

            let image1 = rows[0].image1;
            let image2 = rows[0].image2;
            let image3 = rows[0].image3;
            let hotelImage = rows[0].hotel_image;
            let brochure = rows[0].brochure;

            const files = req.files || {};

            if (files.image1 && files.image1[0]) {
                image1 = files.image1[0].filename;
            }

            if (files.image2 && files.image2[0]) {
                image2 = files.image2[0].filename;
            }

            if (files.image3 && files.image3[0]) {
                image3 = files.image3[0].filename;
            }

            if (files.image4 && files.image4[0]) {
                hotelImage = files.image4[0].filename;
            }

            if (files.brochure && files.brochure[0]) {
                brochure = files.brochure[0].filename;
            }


            // =====================================
            // UPDATE TOUR DETAILS (existing row only)
            // =====================================

            const [updateResult] = await db.query(
                `UPDATE tours
                 SET
                    title = ?,
                    location_id = ?,
                    price = ?,
                    days = ?,
                    image1 = ?,
                    image2 = ?,
                    image3 = ?,
                    hotel_image = ?,
                    brochure = ?,
                    description = ?,
                    status = ?,
                    show_home = ?,
                    show_domestic = ?,
                    show_international = ?,
                    show_honeymoon = ?,
                    feature_order_home = ?,
                    feature_order_domestic = ?,
                    feature_order_international = ?,
                    feature_order_honeymoon = ?
                 WHERE id = ?`,
                [
                    titleTrim,
                    resolvedLocationId,
                    priceTrim,
                    daysTrim,
                    image1,
                    image2,
                    image3,
                    hotelImage,
                    brochure,
                    descriptionTrim,
                    nextStatus,
                    featured.home,
                    featured.domestic,
                    featured.international,
                    featured.honeymoon,
                    featured.homeOrder,
                    featured.domesticOrder,
                    featured.internationalOrder,
                    featured.honeymoonOrder,
                    id
                ]
            );

            if (!updateResult || Number(updateResult.affectedRows) < 1) {
                // MySQL may report 0 when values are unchanged — verify row still exists
                const [check] = await db.query("SELECT id FROM tours WHERE id = ? LIMIT 1", [id]);
                if (!check.length) {
                    throw new Error("Tour update failed");
                }
            }


            // =====================================
            // JOINING POINTS + ITINERARY
            // Only replace when the edit form finished loading
            // extras (replace_tour_extras=1). Otherwise a racey/empty
            // submit would wipe all related rows.
            // =====================================

            const replaceExtras = String(req.body.replace_tour_extras || "") === "1";

            if (replaceExtras) {
                await db.query(
                    `DELETE FROM tour_joining_points WHERE tour_id = ?`,
                    [id]
                );

                if (joining_points) {
                    const points = Array.isArray(joining_points)
                        ? joining_points
                        : [joining_points];

                    for (const point of points) {
                        if (point && String(point).trim() !== "") {
                            await db.query(
                                `INSERT INTO tour_joining_points (tour_id, joining_point) VALUES (?, ?)`,
                                [id, String(point).trim()]
                            );
                        }
                    }
                }

                await db.query(
                    `DELETE s FROM itinerary_sightseeing s
                     INNER JOIN itinerary i ON s.itinerary_id = i.id
                     WHERE i.tour_id = ?`,
                    [id]
                );

                await db.query(`DELETE FROM itinerary WHERE tour_id = ?`, [id]);

                if (day_number) {
                    const dayNumbers = Array.isArray(day_number) ? day_number : [day_number];
                    const dayTitles = Array.isArray(day_title) ? day_title : [day_title];
                    const transferTexts = Array.isArray(transfer_text) ? transfer_text : [transfer_text];
                    const hotelNames = Array.isArray(hotel_name) ? hotel_name : [hotel_name];
                    const hotelDescs = Array.isArray(hotel_desc) ? hotel_desc : [hotel_desc];

                    const titles = Array.isArray(sightseeing_title)
                        ? sightseeing_title
                        : (sightseeing_title ? [sightseeing_title] : []);
                    const descriptions = Array.isArray(sightseeing_description)
                        ? sightseeing_description
                        : (sightseeing_description ? [sightseeing_description] : []);
                    const sgDays = Array.isArray(sightseeing_day)
                        ? sightseeing_day
                        : (sightseeing_day ? [sightseeing_day] : []);

                    for (let i = 0; i < dayNumbers.length; i++) {
                        const [result] = await db.query(
                            `INSERT INTO itinerary
                                (tour_id, day_number, day_title, transfer_text, hotel_name, hotel_desc)
                             VALUES (?, ?, ?, ?, ?, ?)`,
                            [
                                id,
                                dayNumbers[i],
                                dayTitles[i],
                                transferTexts[i],
                                hotelNames[i],
                                hotelDescs[i]
                            ]
                        );

                        const itineraryId = result.insertId;

                        for (let j = 0; j < titles.length; j++) {
                            if (!titles[j] || String(titles[j]).trim() === "") continue;
                            if (parseInt(sgDays[j], 10) !== parseInt(dayNumbers[i], 10)) continue;

                            await db.query(
                                `INSERT INTO itinerary_sightseeing (itinerary_id, title, description)
                                 VALUES (?, ?, ?)`,
                                [itineraryId, titles[j], descriptions[j] || ""]
                            );
                        }
                    }
                }
            }


            // =====================================
            // SUCCESS
            // =====================================

            if (ajax) {
                return res.json({
                    success: true,
                    message: "Tour updated successfully.",
                    id: id,
                    redirect: "/admin/tours?saved=updated"
                });
            }

            res.redirect("/admin/tours?saved=updated");


        } catch (err) {

            console.error("UPDATE TOUR ERROR:", err.message);
            const message = "Unable to save the tour. Please try again.";
            if (ajax) {
                return res.status(500).json({ success: false, message: message });
            }
            res.status(500).send(message);

        }

    }
);

// DELETE TOUR — POST only (GET kept as non-destructive redirect)

app.get("/admin/delete-tour/:id", (req, res) => {
    res.redirect(
        "/admin/tours?err=1&msg=" +
            encodeURIComponent("Please use the Delete button to confirm tour deletion.")
    );
});

app.post("/admin/delete-tour/:id", async (req, res) => {
    const ajax = wantsAjax(req);
    const id = parsePositiveInt(req.params.id);

    if (!id) {
        if (ajax) return res.status(400).json({ success: false, message: "Invalid tour ID." });
        return res.redirect("/admin/tours?err=notfound");
    }

    try {
        const [rows] = await db.query("SELECT id, title FROM tours WHERE id = ? LIMIT 1", [id]);
        if (!rows.length) {
            if (ajax) return res.status(404).json({ success: false, message: "Tour not found." });
            return res.redirect("/admin/tours?err=notfound");
        }

        // Never cascade-delete customer bookings
        let bookingCount = 0;
        try {
            const [bookingRows] = await db.query(
                "SELECT COUNT(*) AS c FROM bookings WHERE tour_id = ?",
                [id]
            );
            bookingCount = Number(bookingRows[0] && bookingRows[0].c) || 0;
        } catch (e) {
            console.log("delete-tour booking check:", e.message);
            const message = "Unable to verify bookings before delete. Please try again.";
            if (ajax) return res.status(500).json({ success: false, message: message });
            return res.redirect("/admin/tours?err=1&msg=" + encodeURIComponent(message));
        }

        if (bookingCount > 0) {
            const message =
                "Cannot delete this tour because it has existing bookings. Disable the tour instead.";
            if (ajax) return res.status(409).json({ success: false, message: message, bookings: bookingCount });
            return res.redirect("/admin/tours?err=1&msg=" + encodeURIComponent(message));
        }

        // Safe to remove tour-owned content for this tour_id only
        await db.query(
            `DELETE s FROM itinerary_sightseeing s
             INNER JOIN itinerary i ON s.itinerary_id = i.id
             WHERE i.tour_id = ?`,
            [id]
        );
        await db.query(`DELETE FROM itinerary WHERE tour_id = ?`, [id]);
        await db.query(`DELETE FROM tour_joining_points WHERE tour_id = ?`, [id]);

        const [del] = await db.query(`DELETE FROM tours WHERE id = ?`, [id]);
        if (!del || Number(del.affectedRows) < 1) {
            throw new Error("Tour delete affected 0 rows");
        }

        if (ajax) {
            return res.json({
                success: true,
                message: "Tour deleted successfully.",
                redirect: "/admin/tours?saved=deleted"
            });
        }
        return res.redirect("/admin/tours?saved=deleted");
    } catch (err) {
        console.log("delete-tour:", err.message);
        if (ajax) {
            return res.status(500).json({ success: false, message: "Failed to delete tour." });
        }
        return res.redirect(
            "/admin/tours?err=1&msg=" + encodeURIComponent("Failed to delete tour.")
        );
    }
});

app.get(
    "/admin/tour/itinerary/:id",

    async (req, res) => {

        try {

            const tourId = req.params.id;

            const sql =
                "SELECT * FROM tours WHERE id = ?";

            const [result] = await db.query(
                sql,
                [tourId]
            );

            res.render(
                "admin/itinerary",
                {
                    tour: result[0]
                }
            );

        } catch (err) {

            console.log(err);

            res.send("Database Error");

        }

    }
);


app.post("/admin/save-itinerary/:id", async (req, res) => {

    try {

        const tourId = req.params.id;

        const {
            day_title,
            transfer_text,
            hotel_name,
            hotel_desc,
            sightseeing_day,
            sightseeing_title,
            sightseeing_description
        } = req.body;

        const titles = Array.isArray(day_title) ? day_title : (day_title ? [day_title] : []);
        if (!titles.length) {
            return res.status(400).send("No itinerary days submitted.");
        }

        // Replace existing days (avoid duplicates on re-save)
        await db.query(
            `DELETE s FROM itinerary_sightseeing s
             INNER JOIN itinerary i ON s.itinerary_id = i.id
             WHERE i.tour_id = ?`,
            [tourId]
        );
        await db.query(`DELETE FROM itinerary WHERE tour_id = ?`, [tourId]);

        const transferTexts = Array.isArray(transfer_text) ? transfer_text : [];
        const hotelNames = Array.isArray(hotel_name) ? hotel_name : [];
        const hotelDescs = Array.isArray(hotel_desc) ? hotel_desc : [];

        // Day Number -> Itinerary ID mapping
        const itineraryMap = {};

        for (let i = 0; i < titles.length; i++) {
            const [result] = await db.query(
                `INSERT INTO itinerary
                (tour_id, day_number, day_title, transfer_text, hotel_name, hotel_desc)
                VALUES (?, ?, ?, ?, ?, ?)`,
                [
                    tourId,
                    i + 1,
                    titles[i],
                    transferTexts[i] || "",
                    hotelNames[i] || "",
                    hotelDescs[i] || ""
                ]
            );
            itineraryMap[i + 1] = result.insertId;
        }

        const sgTitles = Array.isArray(sightseeing_title)
            ? sightseeing_title
            : (sightseeing_title ? [sightseeing_title] : []);
        const sgDescs = Array.isArray(sightseeing_description)
            ? sightseeing_description
            : (sightseeing_description ? [sightseeing_description] : []);
        const sgDays = Array.isArray(sightseeing_day)
            ? sightseeing_day
            : (sightseeing_day ? [sightseeing_day] : []);

        for (let i = 0; i < sgTitles.length; i++) {
            if (!sgTitles[i] || String(sgTitles[i]).trim() === "") continue;
            const itineraryId = itineraryMap[Number(sgDays[i])];
            if (!itineraryId) continue;
            await db.query(
                `INSERT INTO itinerary_sightseeing (itinerary_id, title, description)
                 VALUES (?, ?, ?)`,
                [itineraryId, sgTitles[i], sgDescs[i] || ""]
            );
        }

        res.redirect("/admin/tours");

    } catch (err) {

        console.log(err);
        res.send("Error Saving Itinerary");

    }

});

// ---- CUSTOM PAGES (CMS) CRUD ----

app.get("/admin/custom-pages", async (req, res) => {
    try {
        const [pages] = await db.query(
            "SELECT * FROM custom_pages ORDER BY id DESC"
        );
        res.render("admin/custom-pages", {
            pages: pages || [],
            adminPage: "cms",
            flash: customPageFlashMessage(req.query)
        });
    } catch (err) {
        console.log("custom-pages list:", err.message);
        res.render("admin/custom-pages", {
            pages: [],
            adminPage: "cms",
            flash: { ok: false, text: "Unable to load pages. Please try again." }
        });
    }
});

app.get("/admin/custom-pages/add", (req, res) => {
    res.render("admin/edit-page", {
        page: null,
        adminPage: "cms",
        formError: null,
        formValues: null
    });
});

app.post("/admin/custom-pages/add", async (req, res) => {
    const page_name = String((req.body && req.body.page_name) || "").trim();
    const title = String((req.body && req.body.title) || "").trim();
    const page_slug = normalizeCustomPageSlug(
        (req.body && (req.body.page_slug || req.body.slug)) || ""
    );
    const content = sanitizeCustomPageHtml((req.body && req.body.content) || "");
    const status = normalizeCustomPageStatus((req.body && req.body.status) || "Active");

    const formValues = { page_name, title, page_slug, content, status };

    function renderCreateError(message) {
        return res.status(400).render("admin/edit-page", {
            page: null,
            adminPage: "cms",
            formError: message,
            formValues: formValues
        });
    }

    if (!page_name) return renderCreateError("Page name is required.");
    if (!title) return renderCreateError("Title is required.");
    if (!page_slug) return renderCreateError("Slug is required.");
    if (isReservedCustomPageSlug(page_slug)) {
        return renderCreateError("This slug is reserved by the website. Choose another slug.");
    }

    try {
        const [dup] = await db.query(
            "SELECT id FROM custom_pages WHERE page_slug = ? LIMIT 1",
            [page_slug]
        );
        if (dup.length) {
            return renderCreateError("Page slug already exists.");
        }

        await db.query(
            `INSERT INTO custom_pages (page_name, page_slug, title, content, status)
             VALUES (?, ?, ?, ?, ?)`,
            [page_name, page_slug, title, content, status]
        );

        return res.redirect("/admin/custom-pages?saved=created");
    } catch (err) {
        console.log("custom-pages create:", err.message);
        if (err && (err.code === "ER_DUP_ENTRY" || Number(err.errno) === 1062)) {
            return renderCreateError("Page slug already exists.");
        }
        return renderCreateError("Failed to create page.");
    }
});

app.get("/admin/custom-pages/:id/edit", async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
        return res.status(404).render("admin/edit-page", {
            page: null,
            adminPage: "cms",
            formError: "Page not found.",
            formValues: null,
            notFound: true
        });
    }

    try {
        const [result] = await db.query(
            "SELECT * FROM custom_pages WHERE id = ? LIMIT 1",
            [id]
        );

        if (!result.length) {
            return res.status(404).render("admin/edit-page", {
                page: null,
                adminPage: "cms",
                formError: "Page not found.",
                formValues: null,
                notFound: true
            });
        }

        res.render("admin/edit-page", {
            page: result[0],
            adminPage: "cms",
            formError: null,
            formValues: null,
            notFound: false
        });
    } catch (err) {
        console.log("custom-pages edit:", err.message);
        res.status(500).render("admin/edit-page", {
            page: null,
            adminPage: "cms",
            formError: "Unable to load page. Please try again.",
            formValues: null,
            notFound: true
        });
    }
});

app.post("/admin/custom-pages/:id/update", async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    const page_name = String((req.body && req.body.page_name) || "").trim();
    const title = String((req.body && req.body.title) || "").trim();
    const page_slug = normalizeCustomPageSlug(
        (req.body && (req.body.page_slug || req.body.slug)) || ""
    );
    const content = sanitizeCustomPageHtml((req.body && req.body.content) || "");
    const status = normalizeCustomPageStatus((req.body && req.body.status) || "Active");

    async function renderUpdateError(message, existingPage) {
        let page = existingPage || null;
        if (!page && id) {
            try {
                const [rows] = await db.query(
                    "SELECT * FROM custom_pages WHERE id = ? LIMIT 1",
                    [id]
                );
                page = rows[0] || null;
            } catch (e) { /* ignore */ }
        }
        return res.status(400).render("admin/edit-page", {
            page: page,
            adminPage: "cms",
            formError: message,
            formValues: { page_name, title, page_slug, content, status },
            notFound: !page
        });
    }

    if (!id) return renderUpdateError("Page not found.");
    if (!page_name) return renderUpdateError("Page name is required.");
    if (!title) return renderUpdateError("Title is required.");
    if (!page_slug) return renderUpdateError("Slug is required.");
    if (isReservedCustomPageSlug(page_slug)) {
        return renderUpdateError("This slug is reserved by the website. Choose another slug.");
    }

    try {
        const [existing] = await db.query(
            "SELECT * FROM custom_pages WHERE id = ? LIMIT 1",
            [id]
        );
        if (!existing.length) {
            return res.status(404).render("admin/edit-page", {
                page: null,
                adminPage: "cms",
                formError: "Page not found.",
                formValues: null,
                notFound: true
            });
        }

        const [dup] = await db.query(
            "SELECT id FROM custom_pages WHERE page_slug = ? AND id != ? LIMIT 1",
            [page_slug, id]
        );
        if (dup.length) {
            return renderUpdateError("Page slug already exists.", existing[0]);
        }

        const [result] = await db.query(
            `UPDATE custom_pages
             SET page_name = ?, page_slug = ?, title = ?, content = ?, status = ?
             WHERE id = ?`,
            [page_name, page_slug, title, content, status, id]
        );

        if (!result || Number(result.affectedRows) < 1) {
            return renderUpdateError("Failed to update page.", existing[0]);
        }

        return res.redirect("/admin/custom-pages?saved=updated");
    } catch (err) {
        console.log("custom-pages update:", err.message);
        if (err && (err.code === "ER_DUP_ENTRY" || Number(err.errno) === 1062)) {
            return renderUpdateError("Page slug already exists.");
        }
        return renderUpdateError("Failed to update page.");
    }
});

app.post("/admin/custom-pages/:id/status", async (req, res) => {
    const ajax = wantsAjax(req);
    const id = parsePositiveInt(req.params.id);

    if (!id) {
        if (ajax) return res.status(400).json({ success: false, message: "Page not found." });
        return res.redirect("/admin/custom-pages?err=notfound");
    }

    try {
        const [rows] = await db.query(
            "SELECT id, status FROM custom_pages WHERE id = ? LIMIT 1",
            [id]
        );
        if (!rows.length) {
            if (ajax) return res.status(404).json({ success: false, message: "Page not found." });
            return res.redirect("/admin/custom-pages?err=notfound");
        }

        let nextStatus;
        if (req.body && Object.prototype.hasOwnProperty.call(req.body, "status")) {
            nextStatus = normalizeCustomPageStatus(req.body.status);
        } else {
            nextStatus = normalizeCustomPageStatus(rows[0].status) === "Active"
                ? "Inactive"
                : "Active";
        }

        const [result] = await db.query(
            "UPDATE custom_pages SET status = ? WHERE id = ?",
            [nextStatus, id]
        );

        if (!result || Number(result.affectedRows) < 1) {
            throw new Error("Status update failed");
        }

        if (ajax) {
            return res.json({
                success: true,
                message: "Page status updated successfully.",
                id: id,
                status: nextStatus
            });
        }
        return res.redirect("/admin/custom-pages?saved=status");
    } catch (err) {
        console.log("custom-pages status:", err.message);
        if (ajax) {
            return res.status(500).json({
                success: false,
                message: "Failed to update page status."
            });
        }
        return res.redirect(
            "/admin/custom-pages?err=1&msg=" +
                encodeURIComponent("Failed to update page status.")
        );
    }
});

app.get("/admin/custom-pages/:id/delete", (req, res) => {
    res.redirect(
        "/admin/custom-pages?err=1&msg=" +
            encodeURIComponent("Please use the Delete button to confirm page deletion.")
    );
});

app.post("/admin/custom-pages/:id/delete", async (req, res) => {
    const ajax = wantsAjax(req);
    const id = parsePositiveInt(req.params.id);

    if (!id) {
        if (ajax) return res.status(400).json({ success: false, message: "Page not found." });
        return res.redirect("/admin/custom-pages?err=notfound");
    }

    try {
        const [rows] = await db.query(
            "SELECT id FROM custom_pages WHERE id = ? LIMIT 1",
            [id]
        );
        if (!rows.length) {
            if (ajax) return res.status(404).json({ success: false, message: "Page not found." });
            return res.redirect("/admin/custom-pages?err=notfound");
        }

        const [del] = await db.query("DELETE FROM custom_pages WHERE id = ?", [id]);
        if (!del || Number(del.affectedRows) < 1) {
            throw new Error("Delete affected 0 rows");
        }

        if (ajax) {
            return res.json({
                success: true,
                message: "Page deleted successfully.",
                redirect: "/admin/custom-pages?saved=deleted"
            });
        }
        return res.redirect("/admin/custom-pages?saved=deleted");
    } catch (err) {
        console.log("custom-pages delete:", err.message);
        if (ajax) {
            return res.status(500).json({ success: false, message: "Failed to delete page." });
        }
        return res.redirect(
            "/admin/custom-pages?err=1&msg=" +
                encodeURIComponent("Failed to delete page.")
        );
    }
});



// SINGLE TOUR DETAILS PAGE


app.get("/tour/:id", async (req, res) => {
    try {

        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return renderNotFound(res, {
                message: "This package link looks invalid. Browse trips from the menu below."
            });
        }

        const [result] = await db.query(
            `SELECT tours.*,
                    locations.name AS location_name,
                    locations.type AS location_type
             FROM tours
             LEFT JOIN locations ON tours.location_id = locations.id
             WHERE tours.id = ?
             LIMIT 1`,
            [id]
        );

        if (!result.length) {
            return renderNotFound(res, {
                heading: "This package is no longer available",
                message: "This tour may have been removed. Please browse other packages below."
            });
        }

        const tour = result[0];

        // soft view bump — never fail the page if column/update fails
        try {
            await db.query("UPDATE tours SET views = views + 1 WHERE id = ?", [id]);
        } catch (e) {
            console.log("tour views:", e.message);
        }

        const [itinerary] = await db.query(
            "SELECT * FROM itinerary WHERE tour_id = ? ORDER BY day_number ASC",
            [id]
        );

        for (const day of itinerary) {
            const [sightseeing] = await db.query(
                `SELECT id, title, description
                 FROM itinerary_sightseeing
                 WHERE itinerary_id = ?
                 ORDER BY id ASC`,
                [day.id]
            );
            day.sightseeing = sightseeing;
        }

        const [joiningPoints] = await db.query(
            `SELECT joining_point
             FROM tour_joining_points
             WHERE tour_id = ?
             ORDER BY id ASC`,
            [id]
        );

        // Related tours: same location, enabled, exclude current
        let relatedTours = [];
        try {
            if (tour.location_id) {
                const [related] = await db.query(
                    `SELECT id, title, price, days, image1, rating, location_id
                     FROM tours
                     WHERE location_id = ?
                       AND id != ?
                       AND (status IS NULL OR status = '' OR LOWER(status) = 'enable')
                     ORDER BY id DESC
                     LIMIT 4`,
                    [tour.location_id, id]
                );
                relatedTours = related || [];
            }
        } catch (e) {
            console.log("related tours:", e.message);
        }

        // Derive package highlights from itinerary + description (no fake hotel/flight claims)
        const derivedIncludes = [];
        const hasHotel = itinerary.some(function (d) { return String(d.hotel_name || "").trim(); });
        const hasTransfer = itinerary.some(function (d) { return String(d.transfer_text || "").trim(); });
        const hasSightseeing = itinerary.some(function (d) {
            return Array.isArray(d.sightseeing) && d.sightseeing.length > 0;
        });
        const itineraryBlob = itinerary.map(function (d) {
            return [d.hotel_name, d.transfer_text, d.day_title, d.description]
                .concat((d.sightseeing || []).map(function (s) { return s.title || s.description || ""; }))
                .join(" ");
        }).join(" ");
        const hasMeals = /breakfast|dinner|lunch|meal/i.test(itineraryBlob + " " + String(tour.description || ""));
        if (hasHotel) derivedIncludes.push({ icon: "fa-hotel", label: "Hotel accommodation as per itinerary" });
        if (hasMeals) derivedIncludes.push({ icon: "fa-utensils", label: "Meals as mentioned in itinerary" });
        if (hasTransfer) derivedIncludes.push({ icon: "fa-van-shuttle", label: "Transfers as mentioned in itinerary" });
        if (hasSightseeing) derivedIncludes.push({ icon: "fa-camera", label: "Sightseeing as per itinerary" });
        if (Number(tour.days) > 0 || parseInt(String(tour.days || "").replace(/[^\d].*$/, ""), 10) > 0) {
            const daysNum = parseInt(String(tour.days || "").replace(/[^\d].*$/, ""), 10) || Number(tour.days) || 0;
            if (daysNum > 0) {
                derivedIncludes.push({
                    icon: "fa-calendar-days",
                    label: daysNum + " day curated package"
                });
            }
        }
        derivedIncludes.push({ icon: "fa-headset", label: "Trip assistance from Swayogi Travels" });
        const fromDescIncludes = seoXml.parseTourIncludesFromDescription(tour);
        fromDescIncludes.forEach(function (inc) {
            if (!derivedIncludes.some(function (x) { return String(x.label).toLowerCase() === String(inc.label).toLowerCase(); })) {
                derivedIncludes.push(inc);
            }
        });

        let derivedExcludes = seoXml.parseTourExcludes(tour);
        let excludesAreStandardNotes = false;
        if (!derivedExcludes.length) {
            derivedExcludes = seoXml.standardExclusionNotes();
            excludesAreStandardNotes = true;
        }

        const pub = siteSettings.getPublicSettings();
        const waDigits = pub.whatsappNumber || pub.phone;
        const phoneDisplay = pub.phoneDisplay || siteSettings.formatPhoneDisplay(waDigits);
        const phoneTel = pub.phoneTel || siteSettings.formatPhoneTel(waDigits);

        const nights = Math.max(Number(tour.days || 1) - 1, 0);
        const locName = tour.location_name || "";
        const descSnippet = String(tour.description || "")
            .replace(/\s+/g, " ")
            .trim()
            .slice(0, 140);
        const seoTitle = String(tour.title || "Tour Package") + " | " + (pub.siteName || "Swayogi Travels");
        const seoDescription = [
            tour.title,
            locName ? ("in " + locName) : "",
            tour.days ? ("· " + tour.days + " Days / " + nights + " Nights") : "",
            tour.price ? ("· from ₹" + Number(tour.price).toLocaleString("en-IN")) : "",
            descSnippet ? ("· " + descSnippet) : ""
        ].filter(Boolean).join(" ").replace(/\s+/g, " ").trim().slice(0, 160);

        const siteOrigin = String(process.env.SITE_URL || process.env.BASE_URL || "https://swayogitravels.com")
            .replace(/\/$/, "");
        const canonicalPath = "/tour/" + id;
        const ogImagePath = tour.image1
            ? (siteOrigin + "/uploads/" + tour.image1)
            : (siteOrigin + (pub.logo || "/public/images/logo.png"));

        // Always serve the redesigned template; keep tour-package-old.ejs for rollback only
        res.render("pages/tour-package.ejs", {
            tour: tour,
            itinerary: itinerary,
            joiningPoints: joiningPoints,
            relatedTours: relatedTours,
            derivedIncludes: derivedIncludes,
            derivedExcludes: derivedExcludes,
            excludesAreStandardNotes: excludesAreStandardNotes,
            contact: {
                whatsapp: waDigits,
                phoneTel: phoneTel,
                phoneDisplay: phoneDisplay,
                email: pub.email || "",
                siteName: pub.siteName || "Swayogi Travels"
            },
            currentPage: "tour",
            tourUi: "new",
            razorpayKey: razorpay.getRazorpayKeyId(),
            razorpayEnabled: razorpay.razorpayEnabled(),
            seoOverride: {
                title: seoTitle,
                description: seoDescription,
                keywords: [tour.title, locName, "tour package", "Swayogi Travels"].filter(Boolean).join(", "),
                ogImage: ogImagePath,
                ogTitle: seoTitle,
                ogDescription: seoDescription,
                canonical: siteOrigin + canonicalPath,
                robots: "index, follow"
            }
        });

    } catch (err) {
        console.log("tour page error:", err.message);
        renderNotFound(res, { code: 500 });
    }
});


const crypto = require("crypto");

app.post("/api/callback", async (req, res) => {
    try {
        const name = (req.body.name || "").trim();
        const mobile = (req.body.mobile || "").trim();
        const email = (req.body.email || "").trim();
        const tourId = req.body.tourId || null;
        const tourName = req.body.tourName || req.body.destination || null;
        const message = req.body.message || null;
        const source = req.body.source || "callback";

        if (!mobile) {
            return res.status(400).json({ success: false, message: "Mobile required" });
        }

        try {
            await db.query(
                `INSERT INTO callback_leads (name, mobile, email, tour_id, tour_name, message, source)
                 VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [name || null, mobile, email || null, tourId, tourName, message, source]
            );
        } catch (e) {
            await db.query(
                `INSERT INTO callback_leads (mobile, email, tour_id, tour_name, message, source)
                 VALUES (?, ?, ?, ?, ?, ?)`,
                [mobile, email || null, tourId, tourName, message, source]
            );
        }

        return res.json({ success: true });
    } catch (err) {
        console.log(err);
        return res.status(500).json({ success: false, message: "Server error" });
    }
});

app.post("/api/subscribe", async (req, res) => {
    try {
        const email = (req.body.email || "").trim().toLowerCase();
        if (!email || email.indexOf("@") < 0) {
            return res.status(400).json({ success: false, message: "Valid email required" });
        }
        await db.query(
            "INSERT IGNORE INTO subscribers (email) VALUES (?)",
            [email]
        );
        return res.json({ success: true });
    } catch (err) {
        console.log(err);
        return res.status(500).json({ success: false, message: "Server error" });
    }
});

app.get("/admin/leads", async (req, res) => {
    try {
        const [leads] = await db.query(
            `SELECT * FROM callback_leads ORDER BY id DESC LIMIT 200`
        );
        res.render("admin/leads.ejs", { leads });
    } catch (err) {
        console.log(err);
        res.send("Could not load leads. Table may still be creating — refresh once.");
    }
});

app.post("/api/booking/create-order", async (req, res) => {
    try {
        const {
            tourId,
            tourName,
            joiningPoint,
            travelDate,
            adults,
            children,
            withoutBed,
            infants,
            totalTravellers,
            totalPrice,
            mobile,
            email
        } = req.body;

        if (!tourId || !mobile || !email || !totalPrice) {
            return res.status(400).json({ success: false, message: "Missing booking fields" });
        }

        const bookingId = "BK" + Date.now();
        const amount = Math.round(Number(totalPrice));
        if (!amount || amount < 1) {
            return res.status(400).json({ success: false, message: "Invalid amount" });
        }

        if (!razorpay.razorpayEnabled()) {
            await db.query(
                `INSERT INTO bookings(
                    booking_id, tour_id, tour_name, joining_point, travel_date,
                    adults, children, without_bed, infants, total_travellers,
                    total_price, mobile, email, payment_status, payment_method
                ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
                [
                    bookingId, tourId, tourName, joiningPoint, travelDate,
                    adults || 0, children || 0, withoutBed || 0, infants || 0, totalTravellers || 1,
                    amount, mobile, email, "pending", "offline"
                ]
            );
            return res.json({
                success: true,
                offline: true,
                bookingId,
                message: "Booking saved. Payment gateway not configured."
            });
        }

        const order = await razorpay.createRazorpayOrder({
            amountPaise: amount * 100,
            receipt: bookingId,
            notes: { tourId: String(tourId), tourName: String(tourName || "") }
        });

        await db.query(
            `INSERT INTO bookings(
                booking_id, tour_id, tour_name, joining_point, travel_date,
                adults, children, without_bed, infants, total_travellers,
                total_price, mobile, email, payment_status, razorpay_order_id, payment_method
            ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
            [
                bookingId, tourId, tourName, joiningPoint, travelDate,
                adults || 0, children || 0, withoutBed || 0, infants || 0, totalTravellers || 1,
                amount, mobile, email, "created", order.id, "razorpay"
            ]
        );

        return res.json({
            success: true,
            offline: false,
            bookingId,
            orderId: order.id,
            amount: order.amount,
            currency: order.currency,
            key: razorpay.getRazorpayKeyId(),
            prefill: { contact: mobile, email: email, name: tourName }
        });
    } catch (err) {
        console.log(err);
        return res.status(500).json({ success: false, message: err.message || "Order failed" });
    }
});

app.post("/api/booking/verify-payment", async (req, res) => {
    try {
        const {
            bookingId,
            razorpay_order_id,
            razorpay_payment_id,
            razorpay_signature
        } = req.body;

        const ok = razorpay.verifyRazorpaySignature({
            orderId: razorpay_order_id,
            paymentId: razorpay_payment_id,
            signature: razorpay_signature
        });

        if (!ok) {
            return res.status(400).json({ success: false, message: "Payment verification failed" });
        }

        await db.query(
            `UPDATE bookings
             SET payment_status = 'paid',
                 razorpay_payment_id = ?,
                 razorpay_order_id = ?
             WHERE booking_id = ?`,
            [razorpay_payment_id, razorpay_order_id, bookingId]
        );

        return res.json({ success: true, bookingId });
    } catch (err) {
        console.log(err);
        return res.status(500).json({ success: false, message: "Verify failed" });
    }
});

app.post("/booking", async (req, res) => {

    try {

        const {

            tourId,
            tourName,
            joiningPoint,
            travelDate,
            adults,
            children,
            withoutBed,
            infants,
            totalTravellers,
            totalPrice,
            mobile,
            email

        } = req.body;


        // Booking ID

        const bookingId = "BK" + Date.now();

        await db.query(

            `INSERT INTO bookings(

booking_id,
tour_id,
tour_name,
joining_point,
travel_date,
adults,
children,
without_bed,
infants,
total_travellers,
total_price,
mobile,
email

)

VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`,

            [
                bookingId,
                tourId,
                tourName,
                joiningPoint,
                travelDate,
                adults,
                children,
                withoutBed,
                infants,
                totalTravellers,
                totalPrice,
                mobile,
                email
            ]

        );


        res.redirect("/tour");

    } catch (err) {

        console.log(err);

        res.json({

            success: false

        });

    }

});


app.get("/api/tours", async (req, res) => {

    try {

        const { search, maxPrice, days, location } = req.query;

        let sql = `
        SELECT
            tours.*,
            locations.name AS location_name
        FROM tours
        LEFT JOIN locations
            ON tours.location_id = locations.id
        WHERE 1=1
          AND (tours.status IS NULL OR tours.status='' OR LOWER(tours.status)='enable')
    `;

        let values = [];

        // Search
        if (search && search.trim() !== "") {

            sql += " AND title LIKE ?";
            values.push(`%${search}%`);

        }

        // Price
        if (maxPrice && Number(maxPrice) < 25000) {

            sql += " AND price <= ?";
            values.push(Number(maxPrice));

        }

        // Days
        if (days) {

            sql += " AND days = ?";

            values.push(Number(days));

        }

        if (location) {

            if (Array.isArray(location)) {

                sql += ` AND location_id IN (${location.map(() => "?").join(",")})`;

                values.push(...location);

            } else {

                sql += ` AND location_id = ?`;

                values.push(location);

            }

        }

        sql += " ORDER BY id DESC";


        const [tours] = await db.query(sql, values);

        res.render("partials/tourCards", { tours });

    } catch (err) {

        console.log(err);
        res.status(500).send("Server Error");

    }

});


app.get("/admin/tour-joining-points/:id", async (req, res) => {

    try {

        const { id } = req.params;

        const [joiningPoints] = await db.query(
            `SELECT id, joining_point
             FROM tour_joining_points
             WHERE tour_id = ?`,
            [id]
        );

        res.json(joiningPoints);

    } catch (error) {

        console.log(error);

        res.status(500).json({
            error: "Failed to fetch joining points"
        });

    }

});

app.get("/admin/tour-itinerary/:id", async (req, res) => {

    try {

        const { id } = req.params;

        const [itinerary] = await db.query(
            `SELECT
                id,
                day_number,
                day_title,
                transfer_text,
                hotel_name,
                hotel_desc
             FROM itinerary
             WHERE tour_id = ?
             ORDER BY day_number ASC`,
            [id]
        );

        // Har day ki sightseeing nikalo
        for (let day of itinerary) {

            const [sightseeing] = await db.query(
                `SELECT
                    id,
                    title,
                    description
                 FROM itinerary_sightseeing
                 WHERE itinerary_id = ?
                 ORDER BY id ASC`,
                [day.id]
            );

            day.sightseeing = sightseeing;

        }

        res.json(itinerary);

    } catch (error) {

        console.log(error);

        res.status(500).json({
            error: "Failed to fetch itinerary"
        });

    }

});


app.get("/admin/reviews", async (req, res) => {
    try {

        const [reviews] = await db.query(
            "SELECT * FROM reviews ORDER BY id DESC"
        );

        res.render("admin/reviews", {
            reviews
        });

    } catch (err) {

        console.error(err);

        res.status(500).send("Server Error");

    }
});

app.get("/admin/reviews/add", (req, res) => {

    res.render("admin/addReview");

});

app.post(
    "/admin/reviews/add",
    upload.single("reviewImage"),
    async (req, res) => {
        console.log(req.body); 
        try {

            const {
                customer_name,
                destination,
                rating,
                review,
                status
            } = req.body;

             

            const image = req.file ? req.file.filename : null;

            await db.query(
                `INSERT INTO reviews
                (customer_name,destination,rating,review,image,status)
                VALUES (?,?,?,?,?,?)`,
                [
                    customer_name,
                    destination,
                    rating,
                    review,
                    image,
                    status
                ]
            );

            res.redirect("/admin/reviews");

        } catch (err) {

            console.log(err);
            res.send("Error while adding review");

        }

    }
);

app.get("/admin/reviews/edit/:id", async (req, res) => {

    try {

        const [review] = await db.query(
            "SELECT * FROM reviews WHERE id=?",
            [req.params.id]
        );

        res.render("admin/editReview", {
            review: review[0]
        });

    } catch (err) {

        console.log(err);

    }

});

app.post(
    "/admin/reviews/edit/:id",
    upload.single("reviewImage"),
    async (req, res) => {

        try {

            const {

                customer_name,
                destination,
                rating,
                review,
                status,
                oldImage

            } = req.body;

            let image = oldImage;

            if (req.file) {

                image = req.file.filename;

            }

            await db.query(

                `UPDATE reviews
                 SET
                 customer_name=?,
                 destination=?,
                 rating=?,
                 review=?,
                 image=?,
                 status=?
                 WHERE id=?`,

                [
                    customer_name,
                    destination,
                    rating,
                    review,
                    image,
                    status,
                    req.params.id
                ]

            );

            res.redirect("/admin/reviews");

        } catch (err) {

            console.log(err);

        }

    }
);

app.get("/admin/reviews/delete/:id", async (req, res) => {

    try {

        await db.query(
            "DELETE FROM reviews WHERE id=?",
            [req.params.id]
        );

        res.redirect("/admin/reviews");

    } catch (err) {

        console.log(err);

    }

});


app.get("/contact", (req, res) => {
    res.render("pages/contact.ejs", { currentPage: "contactus" });
});

app.get("/gallery", async (req, res) => {
    try {
        await gallery.ensureGallerySchema();
        const raw = String((req.query && req.query.category) || "").trim();
        const selected = gallery.normalizeCategory(raw);
        const category = selected || "All";
        let images = [];
        if (category === "All") {
            images = await gallery.getActiveAll();
        } else {
            images = await gallery.getActiveByCategory(category);
        }
        res.render("pages/gallery.ejs", {
            currentPage: "gallery",
            category: category,
            images: images
        });
    } catch (err) {
        console.log("gallery page:", err.message);
        res.render("pages/gallery.ejs", {
            currentPage: "gallery",
            category: "All",
            images: []
        });
    }
});

app.get("/blog", async (req, res) => {
    try {
        const [blogs] = await db.query(
            "SELECT * FROM blogs WHERE status='published' ORDER BY id DESC"
        );
        res.render("pages/blog.ejs", { currentPage: "blog", blogs });
    } catch (err) {
        console.log(err);
        res.render("pages/blog.ejs", { currentPage: "blog", blogs: [] });
    }
});

app.get("/blog/:slug", async (req, res) => {
    try {
        const [rows] = await db.query(
            "SELECT * FROM blogs WHERE slug=? AND status='published' LIMIT 1",
            [req.params.slug]
        );
        if (!rows.length) return renderNotFound(res, {
            heading: "Blog post not found",
            message: "This link may be outdated. Browse other articles on the blog page."
        });
        const [related] = await db.query(
            "SELECT id, title, slug, image, category, created_at FROM blogs WHERE status='published' AND id != ? ORDER BY id DESC LIMIT 3",
            [rows[0].id]
        );
        const post = rows[0];
        res.render("pages/blog-detail.ejs", {
            currentPage: "blog",
            blog: post,
            related,
            seoOverride: {
                title: (post.title || "Travel Blog") + " | Swayogi Travels",
                description: String(post.excerpt || post.title || "").replace(/<[^>]*>/g, "").slice(0, 160),
                ogImage: post.image ? "/uploads/" + post.image : ""
            }
        });
    } catch (err) {
        console.log(err);
        res.status(500).send("Server Error");
    }
});

function toLocationSlug(name) {
    return String(name || "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
}

app.get("/robots.txt", function (req, res) {
    res.type("text/plain; charset=utf-8");
    res.set("Cache-Control", "public, max-age=3600");
    res.send(seoXml.renderRobotsTxt());
});

app.get("/sitemap.xml", async function (req, res) {
    try {
        const collected = await seoXml.collectSitemapUrls(db);
        res.type("application/xml; charset=utf-8");
        res.set("Cache-Control", "public, max-age=3600");
        res.send(seoXml.renderSitemapXml(collected.urls));
    } catch (err) {
        console.log("sitemap error:", err.message);
        const origin = seoXml.siteOrigin();
        const fallback = [
            { loc: origin + "/", changefreq: "daily", priority: "1.0" },
            { loc: origin + "/tour", changefreq: "daily", priority: "0.9" },
            { loc: origin + "/contact", changefreq: "monthly", priority: "0.5" }
        ];
        res.type("application/xml; charset=utf-8");
        res.send(seoXml.renderSitemapXml(fallback));
    }
});

app.get("/destination/:slug", async (req, res) => {
    try {
        const slug = String(req.params.slug || "").toLowerCase();
        const [locations] = await db.query("SELECT * FROM locations ORDER BY sort_order ASC, name ASC");
        const location = locations.find(function (loc) {
            return toLocationSlug(loc.name) === slug;
        });

        if (!location) {
            return renderNotFound(res, {
                heading: "Destination not found",
                message: "No destination matches this name. Browse all packages below."
            });
        }

        const [tours] = await db.query(
            `SELECT t.*, l.name AS location_name, l.type AS location_type
             FROM tours t
             JOIN locations l ON t.location_id = l.id
             WHERE t.location_id = ?
               AND (t.status IS NULL OR t.status='' OR LOWER(t.status)='enable')
             ORDER BY t.id DESC`,
            [location.id]
        );

        const heroImage = tours.length && tours[0].image1
            ? "/uploads/" + tours[0].image1
            : "/public/images/logo.png";

        let reviews = [];
        try {
            const [dbReviews] = await db.query(
                "SELECT * FROM reviews WHERE status='Enable' ORDER BY id DESC LIMIT 6"
            );
            reviews = await getHomeReviews(dbReviews);
        } catch (revErr) {
            console.log("destination reviews:", revErr.message);
            reviews = [];
        }

        const pub = siteSettings.getPublicSettings();
        const brand = pub.siteName || "Swayogi Travels";
        const locName = String(location.name || "").trim() || "Destination";
        const locType = String(location.type || location.location_type || "").trim();
        const packageCount = (tours || []).length;
        const siteOrigin = seoXml.siteOrigin();
        const canonical = siteOrigin + "/destination/" + slug;
        const introParts = [
            "Explore " + locName + " tour packages with " + brand + ".",
            packageCount
                ? ("Browse " + packageCount + " curated package" + (packageCount === 1 ? "" : "s") + " currently listed for this destination.")
                : ("New packages for " + locName + " will appear here when published."),
            locType ? (locName + " is listed under our " + locType.toLowerCase() + " destinations.") : ""
        ].filter(Boolean);
        const seoDescription = introParts.join(" ").slice(0, 160);
        const ogImageAbs = heroImage.indexOf("http") === 0
            ? heroImage
            : (siteOrigin + (heroImage.startsWith("/") ? heroImage : "/" + heroImage));

        const jsonLd = {
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            name: locName + " Tour Packages",
            description: seoDescription,
            url: canonical,
            isPartOf: { "@type": "WebSite", name: brand, url: siteOrigin },
            numberOfItems: packageCount
        };

        res.render("pages/destination.ejs", {
            currentPage: "tour",
            location,
            tours,
            heroImage,
            packageCount,
            destinationIntro: introParts.join(" "),
            reviews: reviews,
            jsonLd: jsonLd,
            seoOverride: {
                title: locName + " Tour Packages | " + brand,
                description: seoDescription,
                canonical: canonical,
                ogTitle: locName + " Tour Packages | " + brand,
                ogDescription: seoDescription,
                ogImage: ogImageAbs,
                robots: "index, follow"
            }
        });
    } catch (err) {
        console.log(err);
        res.status(500).send("Database Error");
    }
});

// Friendly alias: /packages/goa  → same destination landing
app.get("/packages/:slug", (req, res) => {
    res.redirect("/destination/" + String(req.params.slug || "").toLowerCase());
});

app.get("/about-us", async (req, res) => {
    try {
        // Prefer an active custom page with slug about-us when present
        try {
            const [rows] = await db.query(
                `SELECT * FROM custom_pages
                 WHERE page_slug = 'about-us' AND status = 'Active'
                 LIMIT 1`
            );
            if (rows && rows.length) {
                const page = rows[0];
                const safeContent = sanitizeCustomPageHtml(page.content || page.page_content || "");
                const pub = siteSettings.getPublicSettings();
                const brand = pub.siteName || "Swayogi Travels";
                const pageTitle = page.page_title || page.title || "About Us";
                const desc = plainTextFromHtml(safeContent).slice(0, 160) ||
                    ("About " + brand);
                return res.render("pages/custom-page", {
                    page: Object.assign({}, page, { content: safeContent }),
                    currentPage: "about",
                    seoOverride: {
                        title: pageTitle + " | " + brand,
                        description: desc,
                        ogTitle: pageTitle + " | " + brand,
                        ogDescription: desc,
                        ogImage: pub.logo || "/public/images/logo.png",
                        canonical: siteOriginFromEnv() + "/about-us",
                        robots: "index, follow"
                    }
                });
            }
        } catch (e) {
            console.log("about-us custom page:", e.message);
        }

        const pub = siteSettings.getPublicSettings();
        const brand = pub.siteName || "Swayogi Travels";
        return res.render("pages/about.ejs", {
            currentPage: "about",
            seoOverride: {
                title: "About Us | " + brand,
                description: "Learn about " + brand + " — domestic, international and honeymoon packages with trusted support.",
                canonical: siteOriginFromEnv() + "/about-us",
                robots: "index, follow"
            }
        });
    } catch (err) {
        console.log("about-us error:", err.message);
        renderNotFound(res, { code: 500 });
    }
});

app.get("/:slug", async (req, res) => {
    try {
        const slug = normalizeCustomPageSlug(req.params.slug);

        if (!slug || isReservedCustomPageSlug(slug)) {
            return renderNotFound(res);
        }

        const sql = `
            SELECT *
            FROM custom_pages
            WHERE page_slug = ?
            AND status = 'Active'
            LIMIT 1
        `;

        const [result] = await db.query(sql, [slug]);

        if (!result.length) {
            return renderNotFound(res, {
                heading: "Page not found",
                message: "This page is unavailable or may have been moved."
            });
        }

        const page = result[0];
        const safeContent = sanitizeCustomPageHtml(page.content);
        const pub = siteSettings.getPublicSettings();
        const brand = pub.siteName || "Swayogi Travels";
        const pageTitle = String(page.title || page.page_name || "Page").trim() || "Page";
        const desc = plainTextFromHtml(safeContent).slice(0, 160) ||
            (pageTitle + " — " + brand);
        const origin = siteOriginFromEnv();
        const canonical = origin + "/" + slug;

        res.render("pages/custom-page", {
            page: Object.assign({}, page, { content: safeContent }),
            currentPage: "home",
            seoOverride: {
                title: pageTitle + " | " + brand,
                description: desc,
                ogTitle: pageTitle + " | " + brand,
                ogDescription: desc,
                ogImage: pub.logo || "/public/images/logo.png",
                canonical: canonical,
                robots: "index, follow"
            }
        });
    } catch (err) {
        console.error("custom page error:", err.message);
        renderNotFound(res, { code: 500 });
    }
});


// anything that reached here matched no route at all
app.use(function (req, res) {
    if (req.path.startsWith("/api/")) {
        return res.status(404).json({ success: false, message: "Not found" });
    }
    return renderNotFound(res);
});

// last line of defence: a template or DB error must not print a stack trace
app.use(function (err, req, res, next) {
    console.error("unhandled error on " + req.originalUrl + ":", err.message);

    if (res.headersSent) return next(err);

    if (req.path.startsWith("/api/")) {
        return res.status(500).json({ success: false, message: "Server error" });
    }
    return renderNotFound(res, { code: 500 });
});


ensurePhase3Schema()
    .then(function () {
        console.log("Phase3 schema ready");
        return ensurePageContentSchema();
    })
    .then(function () {
        return pageContent.initStore(db);
    })
    .then(function (status) {
        console.log("page-content store ready:", status && status.mode, status && status.table);
    })
    .catch(function (err) {
        console.log("Phase3 / page-content init error:", err.message);
    })
    .finally(function () {
        app.listen(Number(process.env.PORT) || 8080, () => {
            console.log("server is listeniing in port no " + (process.env.PORT || 8080));
            console.log("SWAYOGI BOOT OK — build 20260810seo2 — " + new Date().toISOString());
        });
    });
