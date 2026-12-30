const crypto = require('crypto');
const { pool } = require('../config/db');
const logger = require('../config/logger');

const getTokenSecret = () => {
  const secret = process.env.AUTH_SECRET;
  if (!secret || !String(secret).trim()) {
    const err = new Error('AUTH_SECRET environment variable is required');
    err.statusCode = 500;
    throw err;
  }
  return String(secret);
};

const hashPassword = (password) => {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
};

const verifyPassword = (password, storedHash) => {
  const [salt, key] = String(storedHash || '').split(':');
  if (!salt || !key) return false;
  const derivedBuffer = crypto.scryptSync(password, salt, 64);
  const keyBuffer = Buffer.from(key, 'hex');
  if (derivedBuffer.length !== keyBuffer.length) return false;
  return crypto.timingSafeEqual(derivedBuffer, keyBuffer);
};

const signTokenWithSecret = (payload, secret) => {
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', secret)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
};

const signToken = (payload) => {
  const secret = getTokenSecret();
  return signTokenWithSecret(payload, secret);
};

const verifyToken = (token) => {
  const secret = getTokenSecret();
  const [encodedPayload, signature] = String(token || '').split('.');
  if (!encodedPayload || !signature) return null;

  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(encodedPayload)
    .digest('base64url');

  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  const parsed = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8'));
  if (parsed.exp && Date.now() > parsed.exp) return null;
  return parsed;
};

const registerUser = async ({ name, email, password }) => {
  const secret = getTokenSecret(); // Fail before any DB write
  const normalizedName = String(name).trim();
  const normalizedEmail = String(email).trim().toLowerCase();

  const [existing] = await pool.execute(
    'SELECT id FROM users WHERE email = ?',
    [normalizedEmail]
  );

  if (existing.length > 0) {
    const err = new Error('Email already registered');
    err.statusCode = 409;
    throw err;
  }

  const passwordHash = hashPassword(password);
  const [result] = await pool.execute(
    'INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)',
    [normalizedName, normalizedEmail, passwordHash]
  );

  const user = {
    id: result.insertId,
    name: normalizedName,
    email: normalizedEmail,
  };

  logger.info({ userId: user.id, email: user.email }, 'New user registered');
  const token = signTokenWithSecret(
    {
      userId: user.id,
      email: user.email,
      exp: Date.now() + 24 * 60 * 60 * 1000,
    },
    secret
  );
  return { user, token };
};

const loginUser = async ({ email, password }) => {
  const secret = getTokenSecret(); // Fail before issuing/returning login response
  const normalizedEmail = String(email).trim().toLowerCase();
  const [rows] = await pool.execute(
    'SELECT id, name, email, password_hash FROM users WHERE email = ?',
    [normalizedEmail]
  );

  const userRow = rows[0];
  if (!userRow || !verifyPassword(password, userRow.password_hash)) {
    const err = new Error('Invalid email or password');
    err.statusCode = 401;
    throw err;
  }

  logger.info({ userId: userRow.id }, 'User logged in');
  const token = signTokenWithSecret(
    {
      userId: userRow.id,
      email: userRow.email,
      exp: Date.now() + 24 * 60 * 60 * 1000,
    },
    secret
  );

  return {
    user: {
      id: userRow.id,
      name: userRow.name,
      email: userRow.email,
    },
    token,
  };
};

module.exports = {
  registerUser,
  loginUser,
  verifyToken,
};