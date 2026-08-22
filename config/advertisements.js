const db = require("./db");

const TABLE = "advertisements";

const POSITIONS = [
  { value: "home_banner", label: "Home Banner" },
  { value: "tour_listing", label: "Tour Listing" },
  { value: "tour_detail", label: "Tour Detail" }
];

const POSITION_VALUES = POSITIONS.map(function (p) {
  return p.value;
});

function isAllowedPosition(value) {
  return POSITION_VALUES.indexOf(String(value || "")) >= 0;
}

function normalizeStatus(value) {
  const raw = String(value == null ? "" : value).trim().toLowerCase();
  if (raw === "active" || raw === "enable" || raw === "enabled" || raw === "1") {
    return "Active";
  }
  return "Inactive";
}

function sanitizeLinkUrl(value) {
  const s = String(value == null ? "" : value).trim();
  if (!s) return "";
  const lower = s.toLowerCase();
  if (
    lower.indexOf("javascript:") === 0 ||
    lower.indexOf("data:") === 0 ||
    lower.indexOf("vbscript:") === 0
  ) {
    return null;
  }
  if (/^https?:\/\//i.test(s)) return s;
  if (s.charAt(0) === "/") return s; // internal path
  if (/^[a-z0-9.-]+\.[a-z]{2,}([\/?#].*)?$/i.test(s)) return "https://" + s;
  return null; // invalid
}

function parseSortOrder(value) {
  const n = parseInt(String(value == null ? "0" : value), 10);
  return Number.isFinite(n) ? n : 0;
}

function parseOptionalDate(value) {
  const s = String(value == null ? "" : value).trim();
  if (!s) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return undefined; // invalid
  const d = new Date(s + "T00:00:00");
  if (isNaN(d.getTime())) return undefined;
  return s;
}

function isAllowedImageMime(mime) {
  const m = String(mime || "").toLowerCase();
  return (
    m === "image/jpeg" ||
    m === "image/jpg" ||
    m === "image/png" ||
    m === "image/webp" ||
    m === "image/gif"
  );
}

async function ensureAdvertisementsSchema() {
  await db.query(`
    CREATE TABLE IF NOT EXISTS ${TABLE} (
      id INT AUTO_INCREMENT PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      image VARCHAR(255) NOT NULL,
      link_url VARCHAR(500) NULL,
      position VARCHAR(50) NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'Active',
      sort_order INT NOT NULL DEFAULT 0,
      start_date DATE NULL,
      end_date DATE NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_ads_public (status, position, sort_order),
      INDEX idx_ads_dates (start_date, end_date)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
}

async function listAll() {
  const [rows] = await db.query(
    `SELECT * FROM ${TABLE}
     ORDER BY sort_order ASC, id DESC`
  );
  return rows || [];
}

async function findById(id) {
  const [rows] = await db.query(
    `SELECT * FROM ${TABLE} WHERE id = ? LIMIT 1`,
    [id]
  );
  return rows && rows[0] ? rows[0] : null;
}

async function create(data) {
  const [result] = await db.query(
    `INSERT INTO ${TABLE}
      (title, image, link_url, position, status, sort_order, start_date, end_date)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.title,
      data.image,
      data.link_url || null,
      data.position,
      data.status,
      data.sort_order,
      data.start_date,
      data.end_date
    ]
  );
  return result;
}

async function updateById(id, data) {
  const fields = [
    "title = ?",
    "link_url = ?",
    "position = ?",
    "status = ?",
    "sort_order = ?",
    "start_date = ?",
    "end_date = ?"
  ];
  const params = [
    data.title,
    data.link_url || null,
    data.position,
    data.status,
    data.sort_order,
    data.start_date,
    data.end_date
  ];

  if (data.image) {
    fields.splice(1, 0, "image = ?");
    params.splice(1, 0, data.image);
  }

  params.push(id);
  const [result] = await db.query(
    `UPDATE ${TABLE} SET ${fields.join(", ")} WHERE id = ?`,
    params
  );
  return result;
}

async function updateStatus(id, status) {
  const [result] = await db.query(
    `UPDATE ${TABLE} SET status = ? WHERE id = ?`,
    [normalizeStatus(status), id]
  );
  return result;
}

async function deleteById(id) {
  const [result] = await db.query(`DELETE FROM ${TABLE} WHERE id = ?`, [id]);
  return result;
}

/** Active + in-schedule ads, ordered, grouped by position. */
async function getActiveGrouped() {
  const [rows] = await db.query(
    `SELECT id, title, image, link_url, position, sort_order
     FROM ${TABLE}
     WHERE status = 'Active'
       AND (start_date IS NULL OR start_date <= CURDATE())
       AND (end_date IS NULL OR end_date >= CURDATE())
     ORDER BY sort_order ASC, id DESC`
  );

  const grouped = {};
  POSITION_VALUES.forEach(function (p) {
    grouped[p] = [];
  });

  (rows || []).forEach(function (row) {
    if (!grouped[row.position]) grouped[row.position] = [];
    grouped[row.position].push({
      id: row.id,
      title: row.title,
      image: row.image,
      link_url: row.link_url || "",
      position: row.position,
      sort_order: row.sort_order
    });
  });

  return grouped;
}

function positionLabel(value) {
  const found = POSITIONS.find(function (p) {
    return p.value === value;
  });
  return found ? found.label : value || "—";
}

function flashMessage(query) {
  const q = query || {};
  if (q.saved === "created") return { ok: true, text: "Advertisement created successfully." };
  if (q.saved === "updated") return { ok: true, text: "Advertisement updated successfully." };
  if (q.saved === "deleted") return { ok: true, text: "Advertisement deleted successfully." };
  if (q.saved === "status") return { ok: true, text: "Advertisement status updated successfully." };
  if (q.err === "notfound") return { ok: false, text: "Advertisement not found." };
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

module.exports = {
  TABLE,
  POSITIONS,
  POSITION_VALUES,
  isAllowedPosition,
  normalizeStatus,
  sanitizeLinkUrl,
  parseSortOrder,
  parseOptionalDate,
  isAllowedImageMime,
  ensureAdvertisementsSchema,
  listAll,
  findById,
  create,
  updateById,
  updateStatus,
  deleteById,
  getActiveGrouped,
  positionLabel,
  flashMessage
};
