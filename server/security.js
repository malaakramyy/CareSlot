// Security: headers, rate limit, and blocking other origins
import { HttpError } from './errors.js';

// Headers added to every answer. They tell the browser to be careful
export function securityHeaders(req, res, next) {
  // Content-Security-Policy blocks unknown scripts (protects against XSS attacks).
  // The API documentation page needs outside scripts, so it is skipped
  if (!req.path.startsWith('/api/docs')) {
    res.setHeader('Content-Security-Policy',
      "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'");
  }
  res.setHeader('X-Content-Type-Options', 'nosniff'); // The browser must trust our file types
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('Strict-Transport-Security', 'max-age=31536000'); // Always use HTTPS for one year
  next();
}

// Rate limit: maximum requests per IP address in 15 minutes.
// Example: rateLimit(20) allows 20 requests, then answers 429 (too many requests)
export function rateLimit(max, windowMs = 15 * 60 * 1000) {
  const hits = new Map(); // IP address => { count, reset time }
  return (req, res, next) => {
    const now = Date.now();
    let record = hits.get(req.ip);
    // First request, or the 15 minutes are over: start counting again
    if (!record || now > record.reset) record = { count: 0, reset: now + windowMs };
    record.count++;
    hits.set(req.ip, record);
    if (record.count > max) return next(new HttpError(429, 'Too many requests, try again later'));
    next();
  };
}

// CORS/CSRF: changes (POST, PATCH, DELETE) are accepted only from our own website
export function sameOrigin(req, res, next) {
  const origin = req.headers.origin; // The website that sent the request
  const allowed = process.env.APP_ORIGIN || process.env.RENDER_EXTERNAL_URL || `http://localhost:${process.env.PORT || 3000}`;
  if (req.method !== 'GET' && origin && origin !== allowed) {
    return next(new HttpError(403, 'Origin not allowed'));
  }
  next();
}
