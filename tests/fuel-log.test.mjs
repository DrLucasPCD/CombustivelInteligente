import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateTrip } from '../src/calculator.js';
import { parsePaidCents, summarize, validDate } from '../src/fuel-log-model.js';

test('R$ 6,97 a 10 km/l custa R$ 0,697/km e R$ 76,67 em 110 km', () => {
  const result = calculateTrip({ distance: 110, price: 6.97, cityShare: 1, consumption: { city: 10, highway: 10 } });
  assert.equal(result.costPerKm.toFixed(3), '0.697');
  assert.equal(result.cost.toFixed(2), '76.67');
});
test('valida datas e guarda valores monetários em centavos', () => {
  assert.equal(validDate('2026-02-29'), false);
  assert.equal(validDate('2028-02-29'), true);
  assert.equal(parsePaidCents('75,90'), 7590);
  assert.equal(parsePaidCents('0.10'), 10);
  for (const value of ['', '-1', '0', '0,697', '1.000,50', '1e2']) assert.equal(parsePaidCents(value), null);
});
test('não perde dois lançamentos no mesmo dia e separa mês de total geral', () => {
  const entries = [{ date: '2026-12-12', cents: 7590 }, { date: '2026-12-12', cents: 2000 }, { date: '2026-12-10', cents: 1000 }, { date: '2026-11-30', cents: 3000 }];
  const result = summarize(entries, '2026-12');
  assert.equal(result.monthCents, 10590);
  assert.equal(result.allCents, 13590);
  assert.equal(result.days[0].entries.length, 2);
  assert.equal(result.days[0].cents, 9590);
});
