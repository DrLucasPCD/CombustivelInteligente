const assert = require('node:assert/strict');
const { mkdir } = require('node:fs/promises');
const { chromium } = require(process.env.BROWSER_TEST_PLAYWRIGHT_MODULE || 'playwright');
const BASE = process.env.BROWSER_TEST_URL || 'http://localhost:4173';
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-swiftshader'] });
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1100 } });
    const page = await context.newPage();
    const errors = [], requests = [], failures = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request => requests.push(request.url()));
    page.on('response', response => { if (response.status() >= 400) failures.push(`${response.status()} ${response.url()}`); });
    await page.goto(`${BASE}#polo-3d`); await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
    assert.equal(requests.some(url => url.endsWith('.glb')), false, 'The large model must not preload');
    assert.equal(requests.some(url => url.includes('model-viewer-4.4.0')), false, 'The rendering library must not preload');
    const before = await page.evaluate(() => ({ brand: document.getElementById('brand').value, version: document.getElementById('version').value, cost: document.getElementById('total-cost').textContent, garage: localStorage.getItem('combustivel-inteligente-revisoes-v1') }));
    await page.locator('#load-polo').click();
    await page.waitForSelector('#polo-stage[data-ready=true]', { timeout: 90000 });
    const state = await page.evaluate(() => {
      const viewer = document.getElementById('polo-model');
      return { loaded: viewer.loaded, dimensions: viewer.getDimensions(), canvas: !!viewer.shadowRoot.querySelector('canvas'), materials: viewer.model.materials.length, auto: viewer.autoRotate };
    });
    assert.equal(state.loaded, true); assert.equal(state.canvas, true); assert.ok(state.dimensions.z > 4 && state.dimensions.z < 5);
    assert.ok(state.materials > 10); assert.equal(state.auto, false);
    const after = await page.evaluate(() => ({ brand: document.getElementById('brand').value, version: document.getElementById('version').value, cost: document.getElementById('total-cost').textContent, garage: localStorage.getItem('combustivel-inteligente-revisoes-v1') }));
    assert.deepEqual(after, before, 'The 3D viewer must preserve calculator and garage data');
    for (const [view, theta] of [['front', 0], ['side', Math.PI / 2], ['rear', Math.PI]]) {
      await page.locator(`[data-polo-view=${view}]`).click();
      await page.waitForFunction(theta => Math.abs(document.getElementById('polo-model').getCameraOrbit().theta - theta) < .03, theta, { timeout: 15000 });
    }
    await page.locator('[data-polo-color=red]').click();
    assert.equal(await page.locator('#polo-color-name').innerText(), 'Vermelho');
    const color = await page.evaluate(() => document.getElementById('polo-model').model.materials.find(material => material.name.endsWith('Carpaint_Simple_Onyx21')).pbrMetallicRoughness.baseColorFactor);
    assert.ok(Math.abs(color[0] - .52) < .001);
    const radius = await page.evaluate(() => document.getElementById('polo-model').getCameraOrbit().radius);
    await page.locator('#polo-zoom-in').click();
    await page.waitForFunction(previous => document.getElementById('polo-model').getCameraOrbit().radius < previous - .01, radius);
    await page.locator('#polo-auto-rotate').click(); assert.equal(await page.locator('#polo-auto-rotate').getAttribute('aria-pressed'), 'true');
    await page.locator('#polo-auto-rotate').click(); assert.equal(await page.locator('#polo-auto-rotate').getAttribute('aria-pressed'), 'false');
    await page.locator('#polo-fullscreen').click(); assert.equal(await page.locator('#polo-stage').getAttribute('aria-modal'), 'true');
    await page.keyboard.press('Escape'); assert.equal(await page.locator('#polo-stage').getAttribute('aria-modal'), null);
    await page.locator('#polo-reset').click();
    const thetaBefore = await page.evaluate(() => document.getElementById('polo-model').getCameraOrbit().theta);
    const box = await page.locator('#polo-model').boundingBox();
    await page.mouse.move(box.x + box.width * .45, box.y + box.height * .55); await page.mouse.down();
    await page.mouse.move(box.x + box.width * .7, box.y + box.height * .55, { steps: 12 }); await page.mouse.up();
    await page.waitForFunction(theta => Math.abs(document.getElementById('polo-model').getCameraOrbit().theta - theta) > .08, thetaBefore);
    await page.locator('#polo-reset').click(); await page.locator('[data-polo-color=white]').click();
    await mkdir('test-results', { recursive: true });
    await page.locator('.polo-section').screenshot({ path: 'test-results/polo-desktop.png' });
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `overflow at ${width}`);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('.polo-section').screenshot({ path: 'test-results/polo-mobile.png' });
    assert.equal(requests.some(url => new URL(url).origin !== new URL(BASE).origin), false, 'All runtime assets must remain on the site origin');
    await page.waitForFunction(async () => !!await caches.match(new URL('./assets/models/polo-gti-2023.glb', location.href).href));
    await context.setOffline(true); await page.reload(); await page.locator('#load-polo').click();
    await page.waitForSelector('#polo-stage[data-ready=true]', { timeout: 90000 });
    await page.locator('[data-polo-color=blue]').click(); assert.equal(await page.locator('#polo-color-name').innerText(), 'Azul');
    assert.match(await page.locator('#polo-status').innerText(), /offline/);
    assert.deepEqual(errors, []); assert.deepEqual(failures, []);
    await context.close();
    // A failed model request must show recovery controls without blocking the app.
    const failureContext = await browser.newContext({ serviceWorkers: 'block', reducedMotion: 'reduce' });
    const failedPage = await failureContext.newPage();
    await failedPage.route('**/polo-gti-2023.glb', route => route.abort());
    await failedPage.goto(BASE); await failedPage.locator('#load-polo').click();
    await failedPage.waitForFunction(() => document.getElementById('polo-status').getAttribute('role') === 'alert', null, { timeout: 30000 });
    assert.equal(await failedPage.locator('#load-polo').isEnabled(), true);
    assert.notEqual(await failedPage.locator('#total-cost').innerText(), '—');
    await failedPage.unroute('**/polo-gti-2023.glb'); await failedPage.locator('#load-polo').click();
    await failedPage.waitForSelector('#polo-stage[data-ready=true]', { timeout: 90000 });
    assert.equal(await failedPage.evaluate(() => document.getElementById('polo-model').autoRotate), false);
    await failureContext.close();
    console.log('Passed Polo 3D: lazy loading, real WebGL scene, drag/orbit, views, paint, zoom, rotation/pause, expanded view, four widths, same-origin assets, offline reload, data preservation and error/retry.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
