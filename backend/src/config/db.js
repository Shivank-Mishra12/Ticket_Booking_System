const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

pool.on('error', (err) => {
  console.error('Unexpected error on idle PostgreSQL client', err);
});

module.exports = {
  pool,
  query: (text, params) => pool.query(text, params),
  // Wait for the DB to become available with retries.
  ensureConnected: async (opts = {}) => {
    const retries = Number(opts.retries || 6);
    const baseDelay = Number(opts.delayMs || 2000);
    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        await pool.query('SELECT 1');
        return;
      } catch (err) {
        const last = attempt === retries;
        console.error(`DB connection attempt ${attempt}/${retries} failed:`, err.code || err.message || err);
        if (last) throw err;
        const delay = baseDelay * attempt;
        await new Promise((res) => setTimeout(res, delay));
      }
    }
  },
  // Helper to run a callback inside a transaction with a dedicated client.
  // Used for anything touching seat holds/bookings so we can use
  // SELECT ... FOR UPDATE row locks safely.
  withTransaction: async (callback) => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const result = await callback(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  },
};
