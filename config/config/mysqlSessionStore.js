const session = require("express-session");

/**
 * Simple MySQL session store so login survives across Passenger workers.
 * MemoryStore loses sessions when the next request hits a different process.
 */
class MysqlSessionStore extends session.Store {
  constructor(db) {
    super();
    this.db = db;
    this.ready = null;
  }

  ensureTable() {
    if (this.ready) return this.ready;
    this.ready = this.db
      .query(
        `CREATE TABLE IF NOT EXISTS admin_sessions (
          session_id VARCHAR(128) NOT NULL PRIMARY KEY,
          data MEDIUMTEXT NOT NULL,
          expires BIGINT NOT NULL,
          INDEX (expires)
        )`
      )
      .then(function () {
        return true;
      })
      .catch((err) => {
        this.ready = null;
        throw err;
      });
    return this.ready;
  }

  get(sid, cb) {
    this.ensureTable()
      .then(() =>
        this.db.query(
          "SELECT data, expires FROM admin_sessions WHERE session_id = ? LIMIT 1",
          [sid]
        )
      )
      .then(([rows]) => {
        if (!rows.length) return cb(null, null);
        const row = rows[0];
        if (Number(row.expires) < Date.now()) {
          return this.destroy(sid, function () {
            cb(null, null);
          });
        }
        try {
          cb(null, JSON.parse(row.data));
        } catch (e) {
          cb(null, null);
        }
      })
      .catch((err) => {
        console.log("session get error:", err.message);
        cb(null, null);
      });
  }

  set(sid, sess, cb) {
    const maxAge =
      (sess && sess.cookie && sess.cookie.maxAge) || 8 * 60 * 60 * 1000;
    const expires = Date.now() + Number(maxAge);
    const data = JSON.stringify(sess || {});

    this.ensureTable()
      .then(() =>
        this.db.query(
          `INSERT INTO admin_sessions (session_id, data, expires)
           VALUES (?, ?, ?)
           ON DUPLICATE KEY UPDATE data = VALUES(data), expires = VALUES(expires)`,
          [sid, data, expires]
        )
      )
      .then(() => cb(null))
      .catch((err) => {
        console.log("session set error:", err.message);
        // do not block login if DB session write fails
        cb(null);
      });
  }

  destroy(sid, cb) {
    this.ensureTable()
      .then(() =>
        this.db.query("DELETE FROM admin_sessions WHERE session_id = ?", [sid])
      )
      .then(() => cb(null))
      .catch((err) => {
        console.log("session destroy error:", err.message);
        cb(null);
      });
  }

  touch(sid, sess, cb) {
    this.set(sid, sess, cb);
  }
}

module.exports = MysqlSessionStore;
