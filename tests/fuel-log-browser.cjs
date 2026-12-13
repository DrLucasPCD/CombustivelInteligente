const assert = require('node:assert/strict');
const { chromium } = require(process.env.BROWSER_TEST_PLAYWRIGHT_MODULE || 'playwright');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'America/Recife' });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const loc = name => page.locator('#' + name);
    await page.goto(process.env.BROWSER_TEST_URL || 'http://localhost:4173');
    await page.locator('a[href="#calculadora"]').last().click();
    await loc('manual-mode').click();
    await loc('manual-city').fill('10');
    await page.locator('[data-route="city"]').click();
    await loc('gasoline-price').fill('6,97');
    await loc('distance').fill('110');
    await loc('round-trip').uncheck();
    await page.locator('#trip-form button[type=submit]').click();
    assert.match(await loc('cost-per-km').innerText(), /0,697/);
    assert.match(await loc('total-cost').innerText(), /76,67/);
    await page.getByRole('link', { name: 'Registrar abastecimento', exact: true }).click();
    const add = async (date, amount) => {
      await loc('fuel-log-date').fill(date);
      await loc('fuel-log-amount').fill(amount);
      await loc('fuel-log-save').click();
    };
    await add('2026-12-12', '75,90');
    await add('2026-12-12', '20');
    assert.match(await loc('fuel-log-days').innerText(), /95,90/);
    await add('2026-11-30', '30');
    assert.match(await loc('fuel-log-total').innerText(), /30,00/);
    assert.match(await loc('fuel-log-all').innerText(), /125,90/);
    await page.reload();
    await loc('fuel-log-month').selectOption('2026-12');
    assert.match(await loc('fuel-log-total').innerText(), /95,90/);
    await page.getByRole('button', { name: /Editar abastecimento 1/ }).click();
    await add('2026-12-10', '70,50');
    assert.match(await loc('fuel-log-days').innerText(), /10\/12\/2026/);
    assert.match(await loc('fuel-log-total').innerText(), /90,50/);
    page.once('dialog', dialog => dialog.accept());
    await page.getByRole('button', { name: /Excluir abastecimento.*20,00/ }).click();
    assert.match(await loc('fuel-log-total').innerText(), /70,50/);
    await add('2026-12-12', '0');
    assert.match(await loc('fuel-log-error').innerText(), /maior que zero/);
    assert.match(await loc('fuel-log-all').innerText(), /100,50/);
    for (const width of [320, 390, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    }
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await context.setOffline(true);
    await page.reload();
    await loc('fuel-log-month').selectOption('2026-12');
    await add('2026-12-12', '5,25');
    assert.match(await loc('fuel-log-total').innerText(), /75,75/);
    assert.deepEqual(errors, []);
    console.log('Abastecimentos: cálculo, mês, edição, exclusão, persistência, responsividade e offline OK.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
