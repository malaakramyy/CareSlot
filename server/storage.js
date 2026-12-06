// File upload to Cloudinary (a cloud service that stores files). No extra library needed
import crypto from 'node:crypto';

// Returns the web address of the stored file, or null if Cloudinary is not configured
export async function uploadToCloud(base64, mime) {
  const { CLOUDINARY_CLOUD_NAME: cloud, CLOUDINARY_API_KEY: key, CLOUDINARY_API_SECRET: secret } = process.env;
  if (!cloud || !key || !secret) return null; // Not configured: the file is saved in the database

  const timestamp = Math.floor(Date.now() / 1000);
  // Cloudinary needs a signature to prove the request is ours (made with our secret key)
  const signature = crypto.createHash('sha1').update(`timestamp=${timestamp}${secret}`).digest('hex');
  // Build the form that we send
  const form = new FormData();
  form.append('file', `data:${mime};base64,${base64}`);
  form.append('api_key', key);
  form.append('timestamp', String(timestamp));
  form.append('signature', signature);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/auto/upload`, { method: 'POST', body: form });
  if (!res.ok) throw new Error(`Cloudinary upload failed: ${res.status}`);
  return (await res.json()).secure_url; // The address of the file on the internet
}
