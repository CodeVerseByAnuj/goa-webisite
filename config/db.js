require("dotenv").config();

const mysql = require("mysql2");

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  port: 3306,
  charset: "utf8mb4"
});

// Promise version
const db = pool.promise();

// Connection check
pool.getConnection((err, connection) => {

  if (err) {

    console.log("Database connection failed:", err);

  } else {

    console.log("MySQL Connected");

    connection.release();

  }

});

module.exports = db;