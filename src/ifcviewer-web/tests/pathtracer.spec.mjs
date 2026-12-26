// This file was generated with the assistance of an AI coding tool.
//
// The 'rendered' mode: the path tracer's picture instead of the geometry.
import { test, expect } from '@playwright/test';

async function rendered(page, options) {
  const errors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !msg.location().url.endsWith('/favicon.ico')) errors.push(`${msg.text()} ${msg.location().url}`);
  });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto('/scripting.html');
  await page.waitForFunction(() => window.viewer && window.viewer.isLive() && document.getElementById('sample-btn').onclick,
                             null, { timeout: 30_000 });
  await page.click('#sample-btn');
  await page.waitForFunction(() => window.viewer.stats().objects.visible > 0, null, { timeout: 30_000 });
  await page.evaluate((o) => {
    window.viewer.setPathTracing(o);
    window.viewer.setRenderMode('rendered');
  }, { samples: 16, ...options });
  return errors;
}
const done = (page) => page.waitForFunction(() => window.viewer.pathTracingState().done, null, { timeout: 30_000 });
const state = (page) => page.evaluate(() => window.viewer.pathTracingState());
const picture = async (page) => {
  await page.waitForTimeout(300);
  return page.locator('#viewer-canvas').screenshot();
};

test('traces the scene up to the samples asked for, then stops', async ({ page }) => {
  const errors = await rendered(page);
  await done(page);
  const s = await state(page);
  expect(s.samples).toBe(16);
  expect(s.objects).toBeGreaterThan(0);
  expect(s.triangles).toBeGreaterThan(0);
  expect(s.leftOut).toBe(0);
  const traced = await picture(page);
  expect(traced.equals(await picture(page)), 'a finished picture stays as it is').toBe(true);

  await page.evaluate(() => window.viewer.setRenderMode('shaded'));
  expect(traced.equals(await picture(page)), 'the mode shows').toBe(false);
  expect((await state(page)).on).toBe(false);
  expect(errors).toEqual([]);
});

test('starts again when the view or the scene changes', async ({ page }) => {
  const errors = await rendered(page);
  await done(page);
  const before = (await state(page)).objects;

  await page.evaluate(() => {
    const v = window.viewer;
    v.setCamera({ yaw: v.getCamera().yaw + 40 });
  });
  await page.waitForFunction(() => !window.viewer.pathTracingState().done, null, { timeout: 5_000 });
  await done(page);

  await page.evaluate(async () => window.viewer.hide([(await window.viewer.getObjects())[0].objectId]));
  await page.waitForFunction((n) => window.viewer.pathTracingState().objects < n, before, { timeout: 5_000 });
  await done(page);

  await page.evaluate(() => window.viewer.showAll());
  await page.waitForFunction((n) => window.viewer.pathTracingState().objects === n, before, { timeout: 5_000 });
  expect(errors).toEqual([]);
});

test('the filter changes the picture without new samples', async ({ page }) => {
  const errors = await rendered(page, { samples: 4 });
  await done(page);
  const smooth = await picture(page);
  await page.evaluate(() => window.viewer.setPathTracing({ denoise: false }));
  expect(smooth.equals(await picture(page))).toBe(false);
  expect((await state(page)).samples).toBe(4);
  expect(await page.evaluate(() => window.viewer.getPathTracing())).toMatchObject({ samples: 4, denoise: false });
  expect(errors).toEqual([]);
});

test('a slope without normals is lit as a slope', async ({ page }) => {
  await page.goto('/scripting.html');
  await page.waitForFunction(() => window.viewer && window.viewer.isLive(), null, { timeout: 30_000 });
  // The same roof twice, side by side in one picture, as the exposure adapts to
  // it: without normals, and with the one that its triangles have.
  const at = await page.evaluate(async () => {
    const v = window.viewer, n = [0.5, 0, Math.sqrt(0.75)], drop = 2 * Math.tan(Math.PI / 6);
    v.setFalseOrigin({ easting: 0, northing: 0, elevation: 0 });
    const { sessionModelId } = v.streamBegin({ name: 'roofs' });
    v.streamShapes(sessionModelId, [null, new Float32Array([...n, ...n, ...n, ...n])].map((normals, i) => ({
      geometryId: 'roof' + i, verts: new Float64Array([-2, -2, drop, 2, -2, -drop, 2, 2, -drop, -2, 2, drop]), normals,
      faces: new Int32Array([0, 1, 2, 0, 2, 3]), materialIds: new Int32Array(2),
      materials: new Float32Array([0.5, 0.5, 0.5, 1]),
      placement: new Float64Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, i ? 3 : -3, 0, 1]),
      id: i + 1, guid: '000000000000000000000' + (i + 1), name: 'Roof ' + i, type: 'IfcRoof',
    })));
    await v.streamEnd(sessionModelId);
    v.setCamera({ target: [0, 0, 0], distance: 16, yaw: 0, pitch: 80 });
    v.setPathTracing({ samples: 64 });
    v.setRenderMode('rendered');
    v.setShading({ keyDir: [-0.5, 0, 0.5] });   // after the mode, which sets its own
    return [-3, 3].map((y) => v.projectWorld([0, y, 0]));
  });
  await page.waitForFunction(() => { const s = window.viewer.pathTracingState(); return s.objects === 2 && s.done; }, null, { timeout: 30_000 });
  const png = (await picture(page)).toString('base64');
  const [none, own] = await page.evaluate(async ([png, at]) => {
    const bitmap = await createImageBitmap(await (await fetch('data:image/png;base64,' + png)).blob());
    const ctx = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d');
    ctx.drawImage(bitmap, 0, 0);
    return at.map(({ x, y }) => {
      const d = ctx.getImageData(x - 10, y - 10, 20, 20).data;
      let sum = 0;
      for (let i = 0; i < d.length; i += 4) sum += d[i + 1];
      return sum / (d.length / 4);
    });
  }, [png, at]);
  expect(own).toBeGreaterThan(60);
  expect(Math.abs(none - own), `${none} and ${own}`).toBeLessThan(4);
});

test('a viewer destroyed while it traces lets go of everything', async ({ page }) => {
  const errors = await rendered(page);
  await done(page);
  const collected = await page.evaluate(async () => {
    // In a function of its own, so that none of its locals holds the module below.
    const run = async () => {
      const canvas = document.createElement('canvas');
      canvas.style.cssText = 'position:fixed;left:0;top:0;width:400px;height:300px;';
      document.body.appendChild(canvas);
      const viewer = await IfcViewer.create({ canvas, showSample: true, sidecarFormatVersion: window.viewer.sidecarFormatVersion });
      await viewer.ready;
      viewer.setPathTracing({ samples: 100000 });
      viewer.setRenderMode('rendered');
      for (let i = 0; i < 200 && viewer.pathTracingState().samples < 8; i++) await new Promise((resolve) => setTimeout(resolve, 50));
      if (viewer.pathTracingState().samples < 8) throw new Error('it did not trace');
      viewer.destroy();
      canvas.remove();
      return new WeakRef(viewer.module);
    };
    const module = await run();
    // Collected in a task of its own: a plain gc() also keeps what is left on the
    // stack of this script, and that is now and then the module.
    for (let i = 0; i < 100 && module.deref(); i++) {
      await new Promise((resolve) => setTimeout(resolve, 50));
      await gc({ type: 'major', execution: 'async' });
    }
    return module.deref() === undefined;
  });
  expect(collected).toBe(true);
  expect(errors).toEqual([]);
});
