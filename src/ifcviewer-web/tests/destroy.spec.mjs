// This file was generated with the assistance of an AI coding tool.
//
// destroy() releases a viewer: the WebGPU device is destroyed, the frame loop
// and the window listeners stop, and the wasm module can be collected. The
// test makes its own viewer on its own canvas, next to the page's, so nothing
// else holds it. GPUDevice.destroy and the window key listeners are counted
// by patches put in before the wasm loads; gc() comes from --expose-gc in
// playwright.config.mjs.
import { test, expect } from '@playwright/test';

test('destroy() releases the device, the listeners and the module', async ({ page }) => {
  const errors = [];
  page.on('console', (msg) => {
    if (/Uncaptured WebGPU error|is invalid/i.test(msg.text())) errors.push(msg.text());
  });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

  await page.addInitScript(() => {
    window.__devicesDestroyed = 0;
    const destroy = GPUDevice.prototype.destroy;
    GPUDevice.prototype.destroy = function () {
      window.__devicesDestroyed++;
      return destroy.apply(this, arguments);
    };
    window.__keyListeners = 0;
    const add = window.addEventListener, remove = window.removeEventListener;
    window.addEventListener = function (type) {
      if (type === 'keydown') window.__keyListeners++;
      return add.apply(this, arguments);
    };
    window.removeEventListener = function (type) {
      if (type === 'keydown') window.__keyListeners--;
      return remove.apply(this, arguments);
    };
  });
  await page.goto('/scripting.html');
  await page.waitForFunction(() => !!(window.viewer && window.viewer.isLive()), null,
    { timeout: 30_000 });

  const result = await page.evaluate(async () => {
    const frames = (n) => new Promise((resolve) => {
      const step = () => (n-- > 0 ? requestAnimationFrame(step) : resolve());
      step();
    });
    const out = {};
    // In a function of its own, so that none of its locals holds the module
    // when the collection is checked.
    const run = async () => {
      const canvas = document.createElement('canvas');
      canvas.style.cssText = 'position:fixed;left:0;top:0;width:200px;height:150px;';
      document.body.appendChild(canvas);
      const keysBefore = window.__keyListeners;
      const viewer = await IfcViewer.create({ canvas, sidecarFormatVersion: window.viewer.sidecarFormatVersion });
      await viewer.ready;

      let ticks = 0;
      const tick = viewer.module._raf_tick_c;
      viewer.module._raf_tick_c = function (app) { ticks++; return tick(app); };
      await frames(3);
      out.ticksLive = ticks;
      out.keysLive = window.__keyListeners - keysBefore;

      const destroyedBefore = window.__devicesDestroyed;
      viewer.destroy();
      viewer.destroy();
      viewer.requestRedraw();
      ticks = 0;
      await frames(5);
      out.ticksAfter = ticks;
      out.live = viewer.isLive();
      out.devicesDestroyed = window.__devicesDestroyed - destroyedBefore;
      out.keysAfter = window.__keyListeners - keysBefore;
      canvas.remove();
      return new WeakRef(viewer.module);
    };
    const module = await run();
    for (let i = 0; i < 20 && module.deref(); i++) {
      await new Promise((resolve) => setTimeout(resolve, 50));
      gc();
    }
    out.moduleCollected = module.deref() === undefined;
    return out;
  });

  expect(result.ticksLive).toBeGreaterThan(0);
  expect(result.keysLive).toBe(1);
  expect(result.ticksAfter).toBe(0);
  expect(result.live).toBe(false);
  expect(result.devicesDestroyed).toBe(1);
  expect(result.keysAfter).toBe(0);
  expect(result.moduleCollected).toBe(true);

  // The page's own viewer is untouched.
  expect(await page.evaluate(() => window.viewer.isLive())).toBe(true);
  expect(errors).toEqual([]);
});
