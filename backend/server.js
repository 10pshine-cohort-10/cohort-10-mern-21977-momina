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

const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

// Bounded in-memory rate limiter for login attempts (prevents CWE-770 & email rotation exhaustion)
const loginAttempts = new Map();
const ipNewKeyAttempts = new Map();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;
const MAX_NEW_KEYS_PER_IP = 20;
const MAX_TRACKED_KEYS = 10000;
const MAX_TRACKED_IPS = 10000;

const pruneExpiredMap = (map, now) => {
  for (const [key, entry] of map.entries()) {
    if (now - entry.windowStart > WINDOW_MS) {
      map.delete(key);
    }
  }
};

const cleanupTimer = setInterval(() => {
  const now = Date.now();
  pruneExpiredMap(loginAttempts, now);
  pruneExpiredMap(ipNewKeyAttempts, now);
}, WINDOW_MS);
cleanupTimer.unref();

const loginRateLimiter = (req, res, next) => {
  const ip = req.ip || req.socket?.remoteAddress || 'unknown';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const key = `${ip}:${email}`;
  const now = Date.now();

  const entry = loginAttempts.get(key);
  if (entry && now - entry.windowStart <= WINDOW_MS) {
    if (entry.count >= MAX_ATTEMPTS) {
      return res.status(429).json({
        success: false,
        message: 'Too many login attempts. Please try again later.',
      });
    }
    entry.count += 1;
    return next();
  }

  // Per-IP cap on allocating new ip:email keys
  let ipEntry = ipNewKeyAttempts.get(ip);
  if (!ipEntry || now - ipEntry.windowStart > WINDOW_MS) {
    if (ipNewKeyAttempts.size >= MAX_TRACKED_IPS) {
      pruneExpiredMap(ipNewKeyAttempts, now);
      if (ipNewKeyAttempts.size >= MAX_TRACKED_IPS) {
        return res.status(429).json({
          success: false,
          message: 'Too many login attempts. Please try again later.',
        });
      }
    }
    ipEntry = { windowStart: now, count: 1 };
    ipNewKeyAttempts.set(ip, ipEntry);
  } else {
    if (ipEntry.count >= MAX_NEW_KEYS_PER_IP) {
      return res.status(429).json({
        success: false,
        message: 'Too many login attempts. Please try again later.',
      });
    }
    ipEntry.count += 1;
  }

  if (loginAttempts.size >= MAX_TRACKED_KEYS) {
    pruneExpiredMap(loginAttempts, now);
    if (loginAttempts.size >= MAX_TRACKED_KEYS) {
      return res.status(429).json({
        success: false,
        message: 'Too many login attempts. Please try again later.',
      });
    }
  }

  loginAttempts.set(key, { windowStart: now, count: 1 });
  return next();
};

app.use(
  cors({
    origin(origin, callback) {
      // Allow non-browser requests (curl, Postman, same-origin server calls) with no Origin header
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
  })
);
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