const db = require("./db");

async function ensurePhase3Schema() {
  try {
    await db.query(`
      CREATE TABLE IF NOT EXISTS callback_leads (
        id INT AUTO_INCREMENT PRIMARY KEY,
        mobile VARCHAR(20) NOT NULL,
        email VARCHAR(120) NULL,
        tour_id INT NULL,
        tour_name VARCHAR(255) NULL,
        message TEXT NULL,
        source VARCHAR(50) DEFAULT 'callback',
        status VARCHAR(20) DEFAULT 'new',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
  } catch (err) {
    console.log("callback_leads schema:", err.message);
  }

  try {
    await db.query(`
      CREATE TABLE IF NOT EXISTS blogs (
        id INT AUTO_INCREMENT PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        slug VARCHAR(255) NOT NULL UNIQUE,
        excerpt TEXT NULL,
        content LONGTEXT NULL,
        image VARCHAR(255) NULL,
        category VARCHAR(100) DEFAULT 'Travel',
        status VARCHAR(20) DEFAULT 'published',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);
  } catch (err) {
    console.log("blogs schema:", err.message);
  }

  try {
    await db.query(`
      CREATE TABLE IF NOT EXISTS subscribers (
        id INT AUTO_INCREMENT PRIMARY KEY,
        email VARCHAR(150) NOT NULL UNIQUE,
        status VARCHAR(20) DEFAULT 'active',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
  } catch (err) {
    console.log("subscribers schema:", err.message);
  }

  const alterStatements = [
    "ALTER TABLE bookings ADD COLUMN payment_status VARCHAR(30) DEFAULT 'pending'",
    "ALTER TABLE bookings ADD COLUMN razorpay_order_id VARCHAR(100) NULL",
    "ALTER TABLE bookings ADD COLUMN razorpay_payment_id VARCHAR(100) NULL",
    "ALTER TABLE bookings ADD COLUMN payment_method VARCHAR(40) DEFAULT 'offline'",
    "ALTER TABLE bookings ADD COLUMN created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP",
    "ALTER TABLE callback_leads ADD COLUMN name VARCHAR(120) NULL",
    "ALTER TABLE tours ADD COLUMN status VARCHAR(20) DEFAULT 'Enable'",
    // tours created before the status column existed show a blank badge in admin
    "UPDATE tours SET status='Enable' WHERE status IS NULL OR status=''"
  ];

  for (const sql of alterStatements) {
    try {
      await db.query(sql);
    } catch (err) {
      // ignore duplicate column errors
    }
  }
}

module.exports = { ensurePhase3Schema };
