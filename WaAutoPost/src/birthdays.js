/** Today's date in the given timezone. */
export function todayIn(timezone, now = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  return { year: Number(parts.year), month: Number(parts.month), day: Number(parts.day) };
}

/** Accepts a Google Sheets serial number or an M/D/YYYY string. The year is ignored. */
export function parseBirthday(value) {
  if (typeof value === 'number') {
    const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(value) * 86_400_000);
    return { month: d.getUTCMonth() + 1, day: d.getUTCDate() };
  }
  const m = String(value ?? '').trim().match(/^(\d{1,2})\/(\d{1,2})\/\d{4}$/);
  if (!m) return null;
  const month = Number(m[1]);
  const day = Number(m[2]);
  const check = new Date(Date.UTC(2000, month - 1, day)); // 2000 is a leap year
  return check.getUTCMonth() === month - 1 && check.getUTCDate() === day ? { month, day } : null;
}

export function isBirthday(birthday, { year, month, day }) {
  if (birthday.month === month && birthday.day === day) return true;
  const leap = new Date(Date.UTC(year, 1, 29)).getUTCMonth() === 1;
  // 29 February birthdays are celebrated on 28 February in non-leap years.
  return !leap && birthday.month === 2 && birthday.day === 29 && month === 2 && day === 28;
}

/** Turns sheet rows (header row first) into people. A later submission replaces an earlier one. */
export function toPeople(rows, warn = console.warn) {
  if (!rows.length) return [];
  const header = rows[0].map((h) => String(h).trim().toLowerCase());
  const column = (prefix) => {
    const i = header.findIndex((h) => h.startsWith(prefix));
    if (i === -1) throw new Error(`Sheet column starting with "${prefix}" not found`);
    return i;
  };
  const col = {
    first: column('first name'),
    last: column('last name'),
    birthday: column('birthday'),
    id: column('student id'),
    consent: column('permission'),
    photo: column('your photo'),
  };

  const people = new Map();
  rows.slice(1).forEach((row, i) => {
    const cell = (c) => String(row[c] ?? '').trim();
    const name = `${cell(col.first)} ${cell(col.last)}`.trim();
    const id = cell(col.id).toUpperCase() || `ROW-${i + 2}`;
    const birthday = parseBirthday(row[col.birthday]);
    if (!name || !birthday) {
      if (name || cell(col.birthday)) warn(`Row ${i + 2} skipped: missing name or unreadable birthday`);
      return;
    }
    people.set(id, {
      id,
      name,
      birthday,
      consent: /^yes\b/i.test(cell(col.consent)),
      photo: cell(col.photo),
    });
  });
  return [...people.values()];
}
