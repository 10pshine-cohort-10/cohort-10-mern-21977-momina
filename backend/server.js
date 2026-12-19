require('dotenv').config();
const express = require('express');
const cors = require('cors');
const pinoHttp = require('pino-http');
const logger = require('./config/logger');
const errorHandler = require('./middleware/errorHandler');
const notesRoutes = require('./routes/notesRoutes');
const authRoutes = require('./routes/authRoutes');

const app = express();
const port = Number(process.env.PORT) || 5000;

// Bounded in-memory rate limiter for login attempts (prevents CWE-770 unbounded growth)
const loginAttempts = new Map();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;
const MAX_TRACKED_KEYS = 10000;

const pruneExpiredAttempts = (now) => {
  for (const [key, entry] of loginAttempts.entries()) {
    if (now - entry.windowStart > WINDOW_MS) {
      loginAttempts.delete(key);
    }
  }
};

const enforceMapBound = (key, value) => {
  if (loginAttempts.has(key)) {
    loginAttempts.delete(key);
  }
  loginAttempts.set(key, value);

  while (loginAttempts.size > MAX_TRACKED_KEYS) {
    const oldestKey = loginAttempts.keys().next().value;
    if (oldestKey === undefined) break;
    loginAttempts.delete(oldestKey);
  }
};

const cleanupTimer = setInterval(() => {
  pruneExpiredAttempts(Date.now());
}, WINDOW_MS);
cleanupTimer.unref();

const loginRateLimiter = (req, res, next) => {
  const ip = req.ip || req.socket?.remoteAddress || 'unknown';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const key = `${ip}:${email}`;
  const now = Date.now();

  const entry = loginAttempts.get(key);
  if (!entry || now - entry.windowStart > WINDOW_MS) {
    if (loginAttempts.size >= MAX_TRACKED_KEYS) {
      pruneExpiredAttempts(now);
    }
    enforceMapBound(key, { windowStart: now, count: 1 });
    return next();
  }

  if (entry.count >= MAX_ATTEMPTS) {
    enforceMapBound(key, entry);
    return res.status(429).json({
      success: false,
      message: 'Too many login attempts. Please try again later.',
    });
  }

  entry.count += 1;
  enforceMapBound(key, entry);
  return next();
};

app.use(cors());
app.use(express.json());
app.use(
  pinoHttp({
    logger,
    redact: {
      paths: ['req.headers.authorization', 'req.headers.cookie'],
      censor: '[REDACTED]',
    },
    customLogLevel: (req, res, err) => {
      if (res.statusCode >= 500 || err) return 'error';
      if (res.statusCode >= 400) return 'warn';
      return 'info';
    },
  })
);

app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    service: 'notes-app-backend',
    status: 'ok',
  });
});

app.use('/api/notes', notesRoutes);
app.use('/api/auth/login', loginRateLimiter);
app.use('/api/auth', authRoutes);

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found',
  });
});

app.use(errorHandler);

if (require.main === module) {
  if (!process.env.AUTH_SECRET || !String(process.env.AUTH_SECRET).trim()) {
    logger.error('AUTH_SECRET environment variable is required to start the server');
    process.exit(1);
  }
  app.listen(port, () => {
    logger.info({ port }, 'Notes App backend server started');
  });
}

module.exports = app;