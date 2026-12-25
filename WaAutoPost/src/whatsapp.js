import makeWASocket, { DisconnectReason, useMultiFileAuthState } from 'baileys';
import pino from 'pino';
import qrcode from 'qrcode-terminal';
import { setTimeout as sleep } from 'node:timers/promises';
import { config } from './config.js';

/** Connects to WhatsApp, shows a QR code on first run, and reconnects when dropped. */
export async function connectWhatsApp() {
  const { state, saveCreds } = await useMultiFileAuthState(config.authDir);
  const acks = new Map(); // message id -> error code, or null when accepted
  let sock;
  let open = false;
  let ready;
  const firstOpen = new Promise((resolve) => (ready = resolve));

  function start() {
    sock = makeWASocket({ auth: state, logger: pino({ level: process.env.LOG_LEVEL || 'silent' }) });
    sock.ev.on('creds.update', saveCreds);
    sock.ws.on('CB:ack,class:message', ({ attrs }) => acks.set(attrs.id, attrs.error ?? null));
    sock.ev.on('connection.update', ({ connection, lastDisconnect, qr }) => {
      if (qr) {
        console.log('WhatsApp > Linked devices > Link a device, then scan:');
        qrcode.generate(qr, { small: true });
      }
      if (connection === 'open') {
        open = true;
        console.log('WhatsApp connected');
        ready();
      }
      if (connection === 'close') {
        open = false;
        const code = lastDisconnect?.error?.output?.statusCode;
        if (code === DisconnectReason.loggedOut) {
          console.error(`Logged out. Delete the "${config.authDir}" folder and scan again.`);
          process.exit(1);
        }
        setTimeout(start, code === DisconnectReason.restartRequired ? 0 : 5000);
      }
    });
  }

  start();
  await firstOpen;

  return {
    get socket() {
      return sock;
    },

    async send(target, image, caption) {
      if (!open) throw new Error('WhatsApp is not connected');
      const message = await sock.sendMessage(target, { image, caption });
      const id = message.key.id;
      for (let i = 0; i < 60 && !acks.has(id); i++) await sleep(500);
      if (!acks.has(id)) return 'unconfirmed'; // may have arrived, so do not send again
      const error = acks.get(id);
      if (error) throw new Error(`WhatsApp rejected the post (error ${error})`);
      return 'sent';
    },
  };
}
