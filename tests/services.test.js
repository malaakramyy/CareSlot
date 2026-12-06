// Unit tests for security and cloud upload (no database, no internet)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { rateLimit } from '../server/security.js';
import { uploadToCloud } from '../server/storage.js';

test('rate limit blocks after the maximum', () => {
  const limit = rateLimit(2); // Allow only 2 requests
  const results = [];
  // Send 3 requests from the same IP. The last argument records what "next" received
  for (let i = 0; i < 3; i++) limit({ ip: '1.1.1.1' }, {}, (error) => results.push(error?.status ?? 200));
  assert.deepEqual(results, [200, 200, 429]); // The third one is blocked
});

test('cloud upload sends a signed request', async (t) => {
  Object.assign(process.env, { CLOUDINARY_CLOUD_NAME: 'demo', CLOUDINARY_API_KEY: 'key', CLOUDINARY_API_SECRET: 'secret' });
  // Replace fetch so nothing is sent over the internet
  const fake = t.mock.method(globalThis, 'fetch', async () => Response.json({ secure_url: 'https://example.test/file' }));
  assert.equal(await uploadToCloud('aGVsbG8=', 'application/pdf'), 'https://example.test/file');
  // Check what our code tried to send
  const [url, options] = fake.mock.calls[0].arguments;
  assert.match(url, /\/demo\/auto\/upload$/);
  const timestamp = options.body.get('timestamp');
  const expected = crypto.createHash('sha1').update(`timestamp=${timestamp}secret`).digest('hex');
  assert.equal(options.body.get('signature'), expected); // The signature is made with the secret
});
