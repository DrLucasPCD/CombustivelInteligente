const assert = require('node:assert/strict');
const { chromium } = require(process.env.BROWSER_TEST_PLAYWRIGHT_MODULE || 'playwright');
(async () => {
  const browser = await chromium.launch(process.env.BROWSER_TEST_CHROMIUM ? { executablePath: process.env.BROWSER_TEST_CHROMIUM, headless: true } : { channel: 'chrome', headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'America/Recife' });
    const page = await context.newPage(), errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const loc = id => page.locator('#' + id);
    const fuel = value => page.locator('[name="daily-fuel-type"][value="' + value + '"]').check();
    await page.goto(process.env.BROWSER_TEST_URL || 'http://localhost:4173');
    await page.locator('a[href="#gasto-diario"]').click();
    async function fill(price, efficiency, km, date = '2026-12-12') {
      await loc('daily-price').fill(price);
      await loc('daily-efficiency').fill(efficiency);
      await loc('daily-date').fill(date);
      await loc('daily-distance').fill(km);
    }
    await fill('6,97', '10', '110');
    assert.match(await loc('daily-rate').innerText(), /0,697/);
    assert.match(await loc('daily-cost').innerText(), /76,67/);
    await loc('daily-save').click();
    await fuel('additive');
    await fill('7,20', '10', '10');
    assert.match(await loc('daily-cost').innerText(), /7,20/);
    await loc('daily-save').click();
    await fuel('ethanol');
    await fill('4,00', '8', '20');
    assert.match(await loc('daily-cost').innerText(), /10,00/);
    await loc('daily-save').click();
    assert.match(await loc('daily-month-cost').innerText(), /93,87/);
    assert.match(await loc('daily-month-km').innerText(), /140 km/);
    await page.reload();
    await loc('daily-month').selectOption('2026-12');
    await fuel('additive');
    assert.equal(await loc('daily-price').inputValue(), '7,20');
    await fuel('ethanol');
    assert.equal(await loc('daily-efficiency').inputValue(), '8');
    await fuel('common');
    await loc('daily-price').fill('8,00');
    await loc('daily-distance').focus();
    assert.match(await loc('daily-month-cost').innerText(), /93,87/);
    await page.getByRole('button', { name: /Editar percurso 1 de/ }).click();
    assert.equal(await loc('daily-price').inputValue(), '6,97');
    await loc('daily-distance').fill('100');
    await loc('daily-save').click();
    assert.match(await loc('daily-month-cost').innerText(), /86,90/);
    assert.equal(await loc('daily-price').inputValue(), '8,00');
    page.once('dialog', dialog => dialog.accept());
    await page.getByRole('button', { name: /Excluir.*aditivada/ }).click();
    assert.match(await loc('daily-month-cost').innerText(), /79,70/);
    await loc('fuel-log-date').fill('2026-12-12');
    await loc('fuel-log-amount').fill('25,50');
    await loc('fuel-log-save').click();
    assert.match(await loc('fuel-log-total').innerText(), /25,50/);
    assert.match(await loc('daily-month-cost').innerText(), /79,70/);
    for (const width of [320, 390, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    }
    if (!process.env.BROWSER_TEST_SKIP_OFFLINE) {
      await page.evaluate(() => navigator.serviceWorker.ready);
      await page.waitForFunction(() => !!navigator.serviceWorker.controller);
      await context.setOffline(true);
      await page.reload();
      await loc('daily-month').selectOption('2026-12');
      await fill('8,00', '10', '10', '2026-11-30');
      await loc('daily-save').click();
      assert.match(await loc('daily-month-cost').innerText(), /8,00/);
      await loc('daily-month').selectOption('2026-12');
      assert.match(await loc('daily-month-cost').innerText(), /79,70/);
    }
    assert.deepEqual(errors, []);
    console.log('Gasto diário: 3 combustíveis, preços separados, histórico, cálculo, edição, layout e persistência OK.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
