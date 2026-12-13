import { validDate } from './fuel-log-model.js';

export const dailyFuels = Object.freeze({ common: 'Gasolina comum', additive: 'Gasolina aditivada', ethanol: 'Álcool (etanol)' });
const fields = {
  price: [3, 1000, 'Informe um preço por litro maior que zero, com até 3 casas decimais.'],
  efficiency: [2, 1000, 'Informe quantos quilômetros o carro faz com 1 litro, com até 2 casas decimais.'],
  distance: [2, 10000, 'Informe quantos quilômetros você rodou, de 0,01 a 10.000 km.']
};

export function readDrivingCost(values) {
  const parsed = {};
  for (const [key, [places, max, message]] of Object.entries(fields)) {
    const value = String(values[key] ?? '').trim().replace(',', '.');
    if (!new RegExp('^\\d+(?:\\.\\d{1,' + places + '})?$').test(value) || !(Number(value) > 0 && Number(value) <= max)) return { field: key, message };
    parsed[key] = Number(value);
  }
  const { price, efficiency, distance } = parsed;
  // Use integers to round only the final cost to cents, including exact half cents.
  const numerator = BigInt(Math.round(price * 1000)) * BigInt(Math.round(distance * 100));
  const denominator = BigInt(Math.round(efficiency * 100)) * 10n;
  const cents = Number((2n * numerator + denominator) / (2n * denominator));
  return { ...parsed, cents, perKm: price / efficiency };
}

export function summarizeDriving(entries, month) {
  const days = new Map();
  let cents = 0, hundredthsKm = 0;
  for (const entry of entries) {
    if (!validDate(entry.date) || entry.date.slice(0, 7) !== month) continue;
    const result = readDrivingCost(entry);
    if (result.field) continue;
    const km = Math.round(result.distance * 100);
    if (!days.has(entry.date)) days.set(entry.date, { date: entry.date, cents: 0, hundredthsKm: 0, entries: [] });
    const day = days.get(entry.date);
    day.cents += result.cents;
    day.hundredthsKm += km;
    day.entries.push({ ...entry, ...result });
    cents += result.cents;
    hundredthsKm += km;
  }
  return { cents, hundredthsKm, days: [...days.values()].sort((a,b) => b.date.localeCompare(a.date)) };
}
