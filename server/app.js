// Server setup: security first, then the API, then the frontend files
import express from 'express';
import { fileURLToPath } from 'node:url';
import { query } from './db/pool.js';
import { securityHeaders, rateLimit, sameOrigin } from './security.js';
import { errorHandler, HttpError } from './errors.js';
import auth from './routes/auth.js';
import doctors from './routes/doctors.js';
import appointments from './routes/appointments.js';
import manage from './routes/manage.js';
import { openapi, docsPage } from './docs.js';

const app = express();
app.set('trust proxy', 1); // Needed to read the real user IP behind the hosting proxy (Railway)
app.disable('x-powered-by');
app.use(securityHeaders);

// Health check: is the server and database alive?
app.get('/api/health', async (req, res) => {
  await query('SELECT 1');
  res.json({ status: 'ok' });
});
app.get('/api/docs', (req, res) => res.send(docsPage));
app.get('/api/docs/openapi.json', (req, res) => res.json(openapi));

app.use('/api', rateLimit(600), sameOrigin, express.json({ limit: '3mb' }));
app.use('/api/v1/auth', auth);
// ADD A NEW ROUTES FILE HERE
app.use('/api/v1', doctors);
app.use('/api/v1', appointments);
app.use('/api/v1', manage);
app.use('/api', (req, res, next) => next(new HttpError(404, 'Not found')));

app.use(express.static(fileURLToPath(new URL('../client/public', import.meta.url))));
app.use(errorHandler);

export default app;
