'use strict';
require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host:               process.env.DB_HOST     || 'localhost',
  port:               parseInt(process.env.DB_PORT || '3306'),
  user:               process.env.DB_USER     || 'root',
  password:           process.env.DB_PASSWORD || '',
  database:           process.env.DB_NAME     || 'quizmaster_pro',
  waitForConnections: true,
  connectionLimit:    10,
  timezone:           '+00:00',
  charset:            'utf8mb4',
});

async function testConnection() {
  try {
    const c = await pool.getConnection();
    console.log('✅  MySQL connected —', process.env.DB_NAME || 'quizmaster_pro');
    c.release();
  } catch (err) {
    console.error('❌  MySQL failed:', err.message);
    console.error('   → Check DB_HOST, DB_USER, DB_PASSWORD, DB_NAME in your .env file');
    process.exit(1);
  }
}

module.exports = { pool, testConnection };
