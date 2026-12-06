// Server setup: security first, then the API, then the frontend files
import express from 'express';
import { fileURLToPath } from 'node:url';
import { query } from './db/pool.js';
import { securityHeaders, rateLimit, sameOrigin } from './security.js';
import { errorHandler, HttpError } from './errors.js';
import auth from './routes/auth.js';
import doctors from './routes/doctors.js';
import appointments from './routes/appointments.js';
import status from './routes/status.js';
import files from './routes/files.js';
import notifications from './routes/notifications.js';
import dashboard from './routes/dashboard.js';
import admin from './routes/admin.js';
import slots from './routes/slots.js';
import { openapi, docsPage } from './docs.js';

const app = express();
app.set('trust proxy', 1); // Needed to read the real user IP behind the hosting proxy (Railway)
app.disable('x-powered-by'); // Do not tell hackers which server software we use
app.use(securityHeaders);

// Health check: is the server and database alive? Hosting platforms call this address
app.get('/api/health', async (req, res) => {
  await query('SELECT 1');
  res.json({ status: 'ok' });
});

// API documentation page (Swagger) and its data
app.get('/api/docs', (req, res) => res.send(docsPage));
app.get('/api/docs/openapi.json', (req, res) => res.json(openapi));

// Everything under /api passes these 3 guards first:
// rate limit (max requests), same-origin check, and reading JSON bodies
app.use('/api', rateLimit(600), sameOrigin, express.json({ limit: '3mb' }));

// Each routes file handles one topic. The URL starts with /api/v1
app.use('/api/v1/auth', auth);
// ADD A NEW ROUTES FILE HERE
app.use('/api/v1', doctors);
app.use('/api/v1', appointments);
app.use('/api/v1', status);
app.use('/api/v1', files);
app.use('/api/v1', notifications);
app.use('/api/v1', dashboard);
app.use('/api/v1', admin);
app.use('/api/v1', slots);
// Any other /api address does not exist
app.use('/api', (req, res, next) => next(new HttpError(404, 'Not found')));

// Everything else is the React website (client/public)
app.use(express.static(fileURLToPath(new URL('../client/public', import.meta.url))));
app.use(errorHandler); // Always last: it turns every error into a JSON answer

export default app;
