const db = require("./db");

const TABLE = "gallery_images";

const CATEGORIES = [
  { value: "Domestic", label: "Domestic Tours" },
  { value: "International", label: "International Tours" },
  { value: "Honeymoon", label: "Honeymoon" }
];

const CATEGORY_VALUES = CATEGORIES.map(function (c) {
  return c.value;
});

function isAllowedCategory(value) {
  return CATEGORY_VALUES.indexOf(String(value || "")) >= 0;
}

function normalizeCategory(value) {
  const raw = String(value == null ? "" : value).trim().toLowerCase();
  if (raw === "domestic") return "Domestic";
  if (raw === "international") return "International";
  if (raw === "honeymoon") return "Honeymoon";
  if (isAllowedCategory(value)) return String(value);
  return "";
}

function normalizeStatus(value) {
  const raw = String(value == null ? "" : value).trim().toLowerCase();
  if (raw === "active" || raw === "enable" || raw === "enabled" || raw === "1") {
    return "Active";
  }
  return "Inactive";
}

function parseSortOrder(value) {
  const n = parseInt(String(value == null ? "0" : value), 10);
  return Number.isFinite(n) ? n : 0;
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

function categoryLabel(value) {
  const found = CATEGORIES.find(function (c) {
    return c.value === value;
  });
  return found ? found.label : value || "—";
}

async function ensureGallerySchema() {
  await db.query(`
    CREATE TABLE IF NOT EXISTS ${TABLE} (
      id INT AUTO_INCREMENT PRIMARY KEY,
      title VARCHAR(255) NULL,
      image VARCHAR(255) NOT NULL,
      category VARCHAR(40) NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'Active',
      sort_order INT NOT NULL DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_gallery_public (status, category, sort_order)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
}

async function listAll() {
  const [rows] = await db.query(
    `SELECT * FROM ${TABLE}
     ORDER BY category ASC, sort_order ASC, id DESC`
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
      (title, image, category, status, sort_order)
     VALUES (?, ?, ?, ?, ?)`,
    [
      data.title || null,
      data.image,
      data.category,
      data.status,
      data.sort_order
    ]
  );
  return result;
}

async function updateById(id, data) {
  const fields = [
    "title = ?",
    "category = ?",
    "status = ?",
    "sort_order = ?"
  ];
  const params = [
    data.title || null,
    data.category,
    data.status,
    data.sort_order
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

async function getActiveByCategory(category, limit) {
  const cat = normalizeCategory(category);
  if (!cat) return [];
  const lim = Number.isFinite(Number(limit)) && Number(limit) > 0 ? Number(limit) : null;
  let sql = `
    SELECT id, title, image, category, sort_order
    FROM ${TABLE}
    WHERE status = 'Active' AND category = ?
    ORDER BY sort_order ASC, id DESC
  `;
  const params = [cat];
  if (lim) {
    sql += " LIMIT ?";
    params.push(lim);
  }
  const [rows] = await db.query(sql, params);
  return rows || [];
}

async function getActiveAll(limit) {
  const lim = Number.isFinite(Number(limit)) && Number(limit) > 0 ? Number(limit) : null;
  let sql = `
    SELECT id, title, image, category, sort_order
    FROM ${TABLE}
    WHERE status = 'Active'
    ORDER BY category ASC, sort_order ASC, id DESC
  `;
  const params = [];
  if (lim) {
    sql += " LIMIT ?";
    params.push(lim);
  }
  const [rows] = await db.query(sql, params);
  return rows || [];
}

function flashMessage(query) {
  const q = query || {};
  if (q.saved === "created") return { ok: true, text: "Gallery image added successfully." };
  if (q.saved === "updated") return { ok: true, text: "Gallery image updated successfully." };
  if (q.saved === "deleted") return { ok: true, text: "Gallery image deleted successfully." };
  if (q.saved === "status") return { ok: true, text: "Gallery image status updated successfully." };
  if (q.err === "notfound") return { ok: false, text: "Gallery image not found." };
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
  CATEGORIES,
  CATEGORY_VALUES,
  isAllowedCategory,
  normalizeCategory,
  normalizeStatus,
  parseSortOrder,
  isAllowedImageMime,
  categoryLabel,
  ensureGallerySchema,
  listAll,
  findById,
  create,
  updateById,
  updateStatus,
  deleteById,
  getActiveByCategory,
  getActiveAll,
  flashMessage
};
