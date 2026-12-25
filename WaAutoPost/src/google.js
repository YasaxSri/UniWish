import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { GoogleAuth } from 'google-auth-library';
import { config } from './config.js';

let client;
async function google(url, responseType = 'json') {
  client ??= await new GoogleAuth({
    keyFile: config.keyFile,
    scopes: [
      'https://www.googleapis.com/auth/spreadsheets.readonly',
      'https://www.googleapis.com/auth/drive.readonly',
    ],
  }).getClient();
  const res = await client.request({ url, responseType, timeout: 30_000 });
  return res.data;
}

async function publicGet(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`Google returned ${res.status}. Check the ID and sharing settings.`);
  return res;
}

export async function readRows() {
  if (config.source === 'csv') return parseCsv(await readFile(config.csvPath, 'utf8'));
  if (config.source === 'public') {
    const gid = config.sheetGid ? `&gid=${config.sheetGid}` : '';
    const res = await publicGet(`https://docs.google.com/spreadsheets/d/${config.sheetId}/export?format=csv${gid}`);
    if (!res.headers.get('content-type')?.startsWith('text/csv')) {
      throw new Error('Sheet is not public. Share it as "Anyone with the link: Viewer".');
    }
    return parseCsv(await res.text());
  }
  const url =
    `https://sheets.googleapis.com/v4/spreadsheets/${config.sheetId}/values/` +
    `${encodeURIComponent(config.sheetRange)}?valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=SERIAL_NUMBER`;
  return (await google(url)).values ?? [];
}

export function driveFileId(link) {
  return link.match(/[?&]id=([\w-]+)/)?.[1] ?? link.match(/\/d\/([\w-]+)/)?.[1] ?? null;
}

/** Downloads a Form upload: with the service account if there is a key, else by public link. */
export async function downloadPhoto(link) {
  const id = driveFileId(link);
  if (!id) throw new Error('Photo cell is not a Google Drive link');
  if (!existsSync(config.keyFile)) {
    const res = await publicGet(`https://drive.google.com/uc?export=download&id=${id}`);
    const mimeType = res.headers.get('content-type') ?? '';
    if (!mimeType.startsWith('image/')) {
      // A private file answers with a sign-in web page instead of the image.
      throw new Error('Photo is not public. Share the upload folder as "Anyone with the link: Viewer".');
    }
    return { buffer: Buffer.from(await res.arrayBuffer()), mimeType };
  }
  const base = `https://www.googleapis.com/drive/v3/files/${id}`;
  const { mimeType } = await google(`${base}?fields=mimeType&supportsAllDrives=true`);
  if (!mimeType.startsWith('image/')) throw new Error(`Uploaded photo is not an image (${mimeType})`);
  const data = await google(`${base}?alt=media&supportsAllDrives=true`, 'arraybuffer');
  return { buffer: Buffer.from(data), mimeType };
}

export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  const s = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else if (c !== '\r') field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows;
}
