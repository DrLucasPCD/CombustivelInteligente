export function validDate(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date.startsWith('0000')) return false;
  const value = new Date(date);
  return Number.isFinite(value.valueOf()) && value.toISOString().slice(0, 10) === date;
}
export function parsePaidCents(value) {
  const match = /^(\d{1,6})(?:[,.](\d{1,2}))?$/.exec(value.trim());
  if (!match) return null;
  const cents = Number(match[1]) * 100 + Number((match[2] || '').padEnd(2, '0'));
  return cents > 0 ? cents : null;
}
export function summarize(entries, month) {
  const days = new Map();
  let monthCents = 0;
  let allCents = 0;
  for (const entry of entries) {
    allCents += entry.cents;
    if (!entry.date.startsWith(month + '-')) continue;
    monthCents += entry.cents;
    if (!days.has(entry.date)) days.set(entry.date, { date: entry.date, cents: 0, entries: [] });
    const day = days.get(entry.date);
    day.entries.push(entry);
    day.cents += entry.cents;
  }
  return { monthCents, allCents, days: [...days.values()].sort((a, b) => b.date.localeCompare(a.date)) };
}
