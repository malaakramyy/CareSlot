// File upload to Cloudinary (no extra library)
import crypto from 'node:crypto';

export async function uploadToCloud(base64, mime) {
  const { CLOUDINARY_CLOUD_NAME: cloud, CLOUDINARY_API_KEY: key, CLOUDINARY_API_SECRET: secret } = process.env;
  if (!cloud || !key || !secret) return null; // Not configured: the file is saved in the database

  const timestamp = Math.floor(Date.now() / 1000);
  // Cloudinary needs a signature to prove the request is ours
  const signature = crypto.createHash('sha1').update(`timestamp=${timestamp}${secret}`).digest('hex');
  const form = new FormData();
  form.append('file', `data:${mime};base64,${base64}`);
  form.append('api_key', key);
  form.append('timestamp', String(timestamp));
  form.append('signature', signature);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/auto/upload`, { method: 'POST', body: form });
  if (!res.ok) throw new Error(`Cloudinary upload failed: ${res.status}`);
  return (await res.json()).secure_url;
}
