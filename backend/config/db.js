const mysql = require('mysql2/promise');
const logger = require('./logger');

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'notes_app',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  allowPublicKeyRetrieval: true,
});

const verifyDbConnection = async () => {
  const connection = await pool.getConnection();
  logger.info({ dbHost: process.env.DB_HOST || 'localhost' }, 'MySQL connection verified');
  connection.release();
};

module.exports = { pool, verifyDbConnection };