import { isBirthday, toPeople, todayIn } from './birthdays.js';
import { config } from './config.js';
import { readRows } from './google.js';
import { generatePoster } from './poster.js';

export async function birthdaysOn(date = todayIn(config.timezone)) {
  return toPeople(await readRows()).filter((p) => isBirthday(p.birthday, date));
}

export const captionFor = (person) =>
  config.caption.replaceAll('{name}', person.name).replaceAll('\\n', '\n');

/**
 * Posts today's wishes. `send` resolves to "sent" or "unconfirmed" and throws if
 * the message definitely did not go out. Returns the number of failures.
 */
export async function postBirthdays({ send, state, date = todayIn(config.timezone) }) {
  const people = await birthdaysOn(date);
  const day = `${date.year}-${date.month}-${date.day}`;
  let failures = 0;
  console.log(`[${day}] ${people.length} birthday(s)`);

  for (const person of people) {
    const pending = config.targets.filter((t) => !state.has(`${day}|${person.id}|${t}`));
    if (!pending.length) continue;
    try {
      const image = await generatePoster(person);
      for (const target of pending) {
        try {
          const status = await send(target, image, captionFor(person));
          await state.add(`${day}|${person.id}|${target}`, status);
          console.log(`${person.name} -> ${target}: ${status}`);
        } catch (err) {
          failures++;
          console.error(`${person.name} -> ${target} failed: ${err.message}`);
        }
      }
    } catch (err) {
      failures++;
      console.error(`${person.name}: ${err.message}`);
    }
  }
  return failures;
}
