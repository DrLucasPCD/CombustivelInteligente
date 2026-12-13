import test from 'node:test';
import assert from 'node:assert/strict';
import { readDrivingCost, summarizeDriving } from '../src/daily-fuel-model.js';

test('custo diário usa toda a precisão e arredonda apenas os centavos finais', () => {
  assert.deepEqual(readDrivingCost({ price: '6,97', efficiency: '10', distance: '110' }),
    { price: 6.97, efficiency: 10, distance: 110, cents: 7667, perKm: .697 });
  assert.equal(readDrivingCost({ price: '6,90', efficiency: '10', distance: '110' }).cents, 7590);
  assert.equal(readDrivingCost({ price: '5,005', efficiency: '10', distance: '10' }).cents, 501);
});
test('rejeita zero, números inválidos e separadores ambíguos', () => {
  for (const [field, value] of [['price', '-1'], ['price', '6,9783'], ['efficiency', '0'], ['distance', '1.000,1'], ['distance', '10001']])
    assert.equal(readDrivingCost({ price: '6', efficiency: '10', distance: '100', [field]: value }).field, field);
});
test('consolida múltiplos percursos, preserva tipo e não inclui outro mês', () => {
  const source = [
    { date: '2026-12-12', fuel: 'common', price: 6.97, efficiency: 10, distance: 110 },
    { date: '2026-12-12', fuel: 'ethanol', price: 4, efficiency: 8, distance: 12.34 },
    { date: '2026-11-30', fuel: 'additive', price: 7.2, efficiency: 10, distance: 80 }
  ];
  const result = summarizeDriving(source, '2026-12');
  assert.equal(result.cents, 8284);
  assert.equal(result.hundredthsKm, 12234);
  assert.equal(result.days.length, 1);
  assert.deepEqual(result.days[0].entries.map(x => x.fuel), ['common', 'ethanol']);
});
