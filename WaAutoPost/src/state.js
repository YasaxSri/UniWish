import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

export async function openState(file) {
  let sent = {};
  try {
    sent = JSON.parse(await readFile(file, 'utf8'));
  } catch (err) {
    if (err.code !== 'ENOENT') throw err; 
  }
  return {
    has: (key) => key in sent,
    async add(key, status) {
      sent[key] = { status, at: new Date().toISOString() };
      await mkdir(dirname(file), { recursive: true });
      await writeFile(`${file}.tmp`, JSON.stringify(sent, null, 2));
      await rename(`${file}.tmp`, file);
    },
  };
}
