const env = process.env;
const list = (v) => (v || '').split(',').map((s) => s.trim()).filter(Boolean);

export const config = {
  source: env.DATA_SOURCE || 'public', // public | google (service account) | csv
  csvPath: env.CSV_PATH || './sample.csv',
  sheetId: env.SHEET_ID || '',
  sheetGid: env.SHEET_GID || '', // tab number from the sheet URL; empty = first tab
  sheetRange: env.SHEET_RANGE || 'Form Responses 1',
  keyFile: env.GOOGLE_KEY_FILE || './service-account.json',

  apiUrl: env.POSTER_API_URL || 'http://localhost:3000/birthday?scale=2&format=png',

  // Address the poster API uses to reach this bot when it downloads a photo.
  photoHost: env.PHOTO_HOST || '127.0.0.1',
  photoPort: Number(env.PHOTO_PORT || 3999),
  requireConsent: env.REQUIRE_CONSENT !== 'false',
  defaultPhoto: env.DEFAULT_PHOTO ?? './assets/placeholder.png',

  // Group IDs end in @g.us, channel IDs end in @newsletter.
  targets: list(env.TARGETS),
  caption: env.CAPTION || '🎉 Happy Birthday {name}! 🎂\\nWishing you a wonderful year ahead. 🥳',
  timezone: env.TIMEZONE || 'Asia/Colombo',
  authDir: env.AUTH_DIR || './auth',
  stateFile: env.STATE_FILE || './data/sent.json',
};
