import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname } from 'node:path';
import { config } from './config.js';
import { downloadPhoto } from './google.js';

const photos = new Map();
let server;

/** Serves a downloaded photo on a random, temporary URL so the poster API can fetch it. */
async function hostPhoto(photo) {
  if (!server) {
    const s = createServer((req, res) => {
      const item = photos.get(req.url);
      if (!item) return res.writeHead(404).end();
      res.writeHead(200, { 'Content-Type': item.mimeType }).end(item.buffer);
    });
    const bindHost = ['127.0.0.1', 'localhost'].includes(config.photoHost) ? '127.0.0.1' : '0.0.0.0';
    await new Promise((resolve, reject) => {
      s.once('error', reject).listen(config.photoPort, bindHost, resolve);
    });
    s.unref();
    server = s;
  }
  const path = `/photo/${randomUUID()}`;
  photos.set(path, photo);
  return {
    url: `http://${config.photoHost}:${server.address().port}${path}`,
    remove: () => photos.delete(path),
  };
}

const imageTypes = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };

async function placeholder() {
  const mimeType = imageTypes[extname(config.defaultPhoto).toLowerCase()];
  if (!mimeType) throw new Error('DEFAULT_PHOTO must be a png, jpg or webp file');
  return { buffer: await readFile(config.defaultPhoto), mimeType };
}

export async function generatePoster(person) {
  let photo;
  if (person.photo && config.requireConsent && !person.consent) {
    console.log(`${person.name}: no photo permission, not using the uploaded photo`);
  } else if (person.photo) {
    photo = await downloadPhoto(person.photo);
  }
  if (!photo && config.defaultPhoto) photo = await placeholder();
  const hosted = photo && (await hostPhoto(photo));

  try {
    const res = await fetch(config.apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: person.name, photoUrl: hosted?.url ?? '' }),
      redirect: 'follow',
      signal: AbortSignal.timeout(90_000),
    });
    const type = res.headers.get('content-type') ?? '';
    if (!res.ok || !type.startsWith('image/')) {
      const detail = (await res.text()).slice(0, 200);
      throw new Error(`Poster API returned ${res.status} ${type}: ${detail}`);
    }
    return Buffer.from(await res.arrayBuffer());
  } finally {
    hosted?.remove();
  }
}
