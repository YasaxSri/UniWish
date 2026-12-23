const express = require('express');
const multer = require('multer');
const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');
const app = express();
app.use(express.json({ limit: '15mb' }));
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });
const W = 1080, H = 1350;
const template = fs.readFileSync(path.join(__dirname, 'template.html'), 'utf8');
const toDataUri = (buf, mime) => `data:${mime};base64,${buf.toString('base64')}`;
const BG = toDataUri(fs.readFileSync(path.join(__dirname, 'assets/bg.jpg')), 'image/jpeg');
const samplePath = path.join(__dirname, 'assets/sample.jpg');
const DEFAULT_PHOTO = fs.existsSync(samplePath)
  ? toDataUri(fs.readFileSync(samplePath), 'image/jpeg')
  : 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="380"><rect width="100%" height="100%" fill="#ccc"/></svg>');

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let browserPromise;
const getBrowser = () => (browserPromise ||= puppeteer.launch({
  headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--font-render-hinting=none']
}));

async function render({ name, photo, scale = 2, format = 'png', quality = 95 }) {
  const html = template
    .replace('{{BG}}', () => BG)
    .replace('{{PHOTO}}', () => photo || DEFAULT_PHOTO)
    .replace('{{NAME}}', () => esc(name));

  const browser = await getBrowser();
  const page = await browser.newPage();
  try {
    await page.setViewport({ width: W, height: H, deviceScaleFactor: scale });
    await page.setContent(html, { waitUntil: 'networkidle0', timeout: 30000 });
    await page.evaluate(async () => {
      await document.fonts.ready;
      await document.getElementById('photo').decode().catch(() => {});
      fitTag();
    });
    const opts = { type: format, clip: { x: 0, y: 0, width: W, height: H } };
    if (format === 'jpeg') opts.quality = quality;
    return Buffer.from(await page.screenshot(opts));
  } finally {
    await page.close();
  }
}

app.post('/birthday', upload.single('photo'), async (req, res) => {
  try {
    const b = { ...req.query, ...req.body };
    const name = (b.name || '').trim();
    if (!name) return res.status(400).json({ error: 'name is required' });

    let photo;
    if (req.file) photo = toDataUri(req.file.buffer, req.file.mimetype);
    else if (b.photoBase64) photo = b.photoBase64.startsWith('data:') ? b.photoBase64 : `data:image/jpeg;base64,${b.photoBase64}`;
    else if (b.photoUrl) photo = b.photoUrl;

    const scale = Math.min(3, Math.max(1, Number(b.scale) || 2));
    const format = b.format === 'jpeg' ? 'jpeg' : 'png';
    const quality = Math.min(100, Math.max(1, Number(b.quality) || 95));

    const img = await render({ name, photo, scale, format, quality });
    res.set({
      'Content-Type': `image/${format}`,
      'Content-Disposition': `inline; filename="birthday-${name.replace(/[^\w]+/g, '_')}.${format === 'jpeg' ? 'jpg' : 'png'}"`
    }).send(img);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'render failed', detail: e.message });
  }
});

app.get('/health', (_, res) => res.json({ ok: true }));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Birthday API on http://localhost:${PORT}`));
process.on('SIGINT', async () => { if (browserPromise) (await browserPromise).close(); process.exit(); });
