import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import crypto from 'crypto';
import { env } from '../config/env.js';
import { sanitizeInput } from '../utils/sanitize.js';
import { logger } from '../utils/logger.js';
import { SystemLog } from '../models/SystemLog.js';

export const helmetMiddleware = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'blob:'],
      //connectSrc: ["'self'", env.corsOrigin],
      connectSrc: [
      "'self'",
      ...env.corsOrigin.split(',').map((origin) => origin.trim()).filter(Boolean)
      ],
      fontSrc: ["'self'", 'data:'],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
    },
  },
  crossOriginEmbedderPolicy: false,
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  hsts: env.isProduction ? { maxAge: 31536000, includeSubDomains: true, preload: true } : false,
});

// export const corsMiddleware = cors({
//   origin(origin, callback) {
//     if (!origin) return callback(null, true);
//     const allowed = env.corsOrigin.split(',').map((s) => s.trim());
//     if (allowed.includes(origin)) {
//       return callback(null, true);
//     }
//     return callback(new Error('Origin not allowed by CORS policy'));
//   },
//   credentials: true,
//   methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
//   allowedHeaders: ['Content-Type', 'X-CSRF-Token'],
// });
export const corsMiddleware = cors({
  origin(origin, callback) {
    if (!origin) return callback(null, true);

    const allowed = env.corsOrigin
      .split(',')
      .map((s) => s.trim());

    if (allowed.includes(origin)) {
      return callback(null, true);
    }

    return callback(new Error('Origin not allowed by CORS policy'));
  },

  credentials: true,

  methods: [
    'GET', 'POST', 'PUT',
    'PATCH', 'DELETE', 'OPTIONS'
  ],

  allowedHeaders: [
    'Content-Type',
    'X-CSRF-Token',
    'Authorization'
  ],
});


export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.isTest ? 500 : 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please wait 15 minutes and try again.' },
});

export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.isTest ? 5000 : 600,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please slow down.' },
});

/**
 * Sanitizes req.body, req.query, and req.params against NoSQL injection and XSS payloads.
 */
export function sanitizeRequestMiddleware(req, _res, next) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    req.body = sanitizeInput(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    const cleanQuery = sanitizeInput(req.query);
    Object.keys(req.query).forEach((k) => delete req.query[k]);
    Object.assign(req.query, cleanQuery);
  }
  if (req.params && typeof req.params === 'object') {
    const cleanParams = sanitizeInput(req.params);
    Object.assign(req.params, cleanParams);
  }
  next();
}

// export function issueCsrfCookie(res) {
//   const token = crypto.randomBytes(32).toString('hex');
//   res.cookie('csrf_token', token, {
//     httpOnly: false, // readable by SPA to reflect in X-CSRF-Token header (double-submit pattern)
//     sameSite: env.isProduction ? 'strict' : 'lax',
//     secure: env.isProduction,
//     path: '/',
//     maxAge: 7 * 24 * 60 * 60 * 1000,
//   });
//   return token;
// }
export function issueCsrfCookie(res) {
  const token = crypto.randomBytes(32).toString('hex');

  res.cookie('csrf_token', token, {
    httpOnly: false,
    sameSite: env.isProduction ? 'none' : 'lax',
    secure: env.isProduction,
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  return token;
}

/**
 * Enforces Double-Submit Cookie CSRF protection for state-changing requests.
 */
export function csrfProtection(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    return next();
  }
  // Webhook endpoints authenticate via HMAC-SHA256 signature instead of browser cookies
  if (req.path === '/api/billing/webhook' || req.originalUrl === '/api/billing/webhook') {
    return next();
  }

  const cookieToken = req.cookies?.csrf_token;
  const headerToken = req.get('X-CSRF-Token');

  if (!cookieToken || !headerToken || cookieToken.length !== headerToken.length) {
    return res.status(403).json({ error: 'Invalid or missing CSRF token' });
  }

  const valid = crypto.timingSafeEqual(Buffer.from(cookieToken), Buffer.from(headerToken));
  if (!valid) {
    return res.status(403).json({ error: 'CSRF token mismatch' });
  }
  return next();
}

export async function errorHandler(err, req, res, _next) {
  const status = err.statusCode || err.status || 500;
  const safeMessage = status >= 500 && env.isProduction
    ? 'An unexpected server error occurred'
    : (err.message || 'Request failed');

  logger.error('Request error', {
    status,
    path: req.originalUrl,
    method: req.method,
    message: err.message,
  });

  if (status >= 500 && !env.isTest) {
    try {
      await SystemLog.create({
        level: 'error',
        category: 'system',
        message: String(err.message || 'Unhandled error').slice(0, 300),
        path: String(req.originalUrl || '').slice(0, 200),
        method: req.method,
        statusCode: status,
        actorId: req.user?.id,
        actorRole: req.user?.role,
      });
    } catch {
      // Never throw from error logger
    }
  }

  res.status(status).json({
    error: safeMessage,
  });
}
