// Security: headers, rate limit, and blocking other origins
import { HttpError } from './errors.js';

export function securityHeaders(req, res, next) {
  // Content-Security-Policy blocks unknown scripts (XSS)
  if (!req.path.startsWith('/api/docs')) {
    res.setHeader('Content-Security-Policy',
      "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'");
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('Strict-Transport-Security', 'max-age=31536000');
  next();
}

// Rate limit: maximum requests per IP in 15 minutes
export function rateLimit(max, windowMs = 15 * 60 * 1000) {
  const hits = new Map();
  return (req, res, next) => {
    const now = Date.now();
    let record = hits.get(req.ip);
    if (!record || now > record.reset) record = { count: 0, reset: now + windowMs };
    record.count++;
    hits.set(req.ip, record);
    if (record.count > max) return next(new HttpError(429, 'Too many requests, try again later'));
    next();
  };
}

// CORS/CSRF: changes are accepted only from our own site
export function sameOrigin(req, res, next) {
  const origin = req.headers.origin;
  const allowed = process.env.APP_ORIGIN || process.env.RENDER_EXTERNAL_URL || `http://localhost:${process.env.PORT || 3000}`;
  if (req.method !== 'GET' && origin && origin !== allowed) {
    return next(new HttpError(403, 'Origin not allowed'));
  }
  next();
}
