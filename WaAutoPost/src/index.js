import { mkdir, writeFile } from 'node:fs/promises';
import cron from 'node-cron';
import { todayIn } from './birthdays.js';
import { config } from './config.js';
import { birthdaysOn, captionFor, postBirthdays } from './job.js';
import { generatePoster } from './poster.js';
import { openState } from './state.js';

const args = process.argv.slice(2);

/** Generates posters into ./out without touching WhatsApp. */
async function dryRun() {
  const date = todayIn(config.timezone);
  const override = args[args.indexOf('--dry-run') + 1]; // optional MM-DD
  if (override) {
    const m = override.match(/^(\d{1,2})-(\d{1,2})$/);
    if (!m) throw new Error('Date must be MM-DD, for example 12-09');
    [date.month, date.day] = [Number(m[1]), Number(m[2])];
  }
  const people = await birthdaysOn(date);
  console.log(`${people.length} birthday(s) on ${date.month}/${date.day}`);
  await mkdir('out', { recursive: true });
  for (const person of people) {
    const file = `out/${person.id.replaceAll(/[^\w-]/g, '_')}.png`;
    await writeFile(file, await generatePoster(person));
    console.log(`${file}\n${captionFor(person)}`);
  }
}

/** Prints group IDs, and a channel ID when given its invite link. */
async function showTargets() {
  const { connectWhatsApp } = await import('./whatsapp.js');
  const wa = await connectWhatsApp();
  const groups = await wa.socket.groupFetchAllParticipating();
  console.log('\nGroups:');
  for (const g of Object.values(groups)) console.log(`  ${g.id}  ${g.subject}`);
  const invite = args.find((a) => a.includes('whatsapp.com/channel/'));
  if (invite) {
    const code = invite.split('/channel/')[1].split(/[/?]/)[0];
    const channel = await wa.socket.newsletterMetadata('invite', code);
    console.log(`\nChannel ID: ${channel?.id ?? 'not found'}`);
  }
  process.exit(0);
}

async function run() {
  const invalid = config.targets.filter((t) => !/@(g\.us|newsletter)$/.test(t));
  if (!config.targets.length || invalid.length) {
    throw new Error('Set TARGETS in .env to group (@g.us) or channel (@newsletter) IDs. See "npm run targets".');
  }
  const { connectWhatsApp } = await import('./whatsapp.js');
  const state = await openState(config.stateFile);
  const wa = await connectWhatsApp();
  const job = () => postBirthdays({ send: wa.send, state });

  if (args.includes('--once')) process.exit((await job()) ? 1 : 0);

  let running = false;
  const safeJob = async () => {
    if (running) return;
    running = true;
    try {
      await job();
    } catch (err) {
      console.error(`Run failed, will retry: ${err.message}`);
    } finally {
      running = false;
    }
  };

  const options = { timezone: config.timezone };
  cron.schedule('0 0 * * *', safeJob, options); // midnight
  cron.schedule('15,30,45 * * * *', safeJob, options); // retries and late submissions
  cron.schedule('0 1-23 * * *', safeJob, options);
  console.log(`Scheduled for 00:00 ${config.timezone}`);
  await safeJob(); // catch up if the bot was offline at midnight
}

const main = args.includes('--dry-run') ? dryRun : args.includes('--targets') ? showTargets : run;
main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
