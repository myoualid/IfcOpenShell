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
  const errors = await rendered(page, { samples: 4, denoise: 'filter' });
  await done(page);
  const smooth = await picture(page);
  await page.evaluate(() => window.viewer.setPathTracing({ denoise: false }));
  expect(smooth.equals(await picture(page))).toBe(false);
  expect((await state(page)).samples).toBe(4);
  expect(await page.evaluate(() => window.viewer.getPathTracing())).toMatchObject({ samples: 4, denoise: false });
  expect(errors).toEqual([]);
});

// Each way to clean the same 8 samples, against a picture of many samples.
test('the network cleans the picture, better than the filter', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = await rendered(page, { samples: 8, denoise: false });
  await page.evaluate(() => window.viewer.setCamera({ distance: window.viewer.getCamera().distance * 0.5 }));
  await page.waitForFunction(() => window.viewer.pathTracingState().samples === 8, null, { timeout: 30_000 });
  const pictures = {};
  for (const denoise of [false, 'filter', 'ai-fast', 'ai']) {
    await page.evaluate((o) => window.viewer.setPathTracing({ denoise: o }), denoise);
    await done(page);
    const s = await state(page);
    expect(s.samples).toBe(8);
    expect(s.denoised, String(denoise)).toBe(String(denoise).startsWith('ai') ? 8 : 0);
    pictures[denoise] = (await picture(page)).toString('base64');
  }
  await page.evaluate(() => window.viewer.setPathTracing({ denoiseStrength: 0 }));
  pictures.weak = (await picture(page)).toString('base64');
  await page.evaluate(() => window.viewer.setPathTracing({ samples: 1500, denoise: false, denoiseStrength: 1 }));
  await page.waitForFunction(() => window.viewer.pathTracingState().done, null, { timeout: 60_000 });
  pictures.truth = (await picture(page)).toString('base64');
  const off = await page.evaluate(async (pictures) => {
    const pixels = {}, off = {};
    for (const name in pictures) {
      const bitmap = await createImageBitmap(await (await fetch('data:image/png;base64,' + pictures[name])).blob());
      const ctx = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d');
      ctx.drawImage(bitmap, 0, 0);
      pixels[name] = ctx.getImageData(0, 0, bitmap.width, bitmap.height).data;
    }
    for (const name in pictures) {
      let sum = 0;
      for (let i = 0; i < pixels.truth.length; i++) sum += (pixels[name][i] - pixels.truth[i]) ** 2;
      off[name] = Math.sqrt(sum / pixels.truth.length);
    }
    return off;
  }, pictures);
  const all = JSON.stringify(off);
  expect(off.filter, all).toBeLessThan(off.false * 0.8);
  expect(off.ai, all).toBeLessThan(off.filter);
  expect(off['ai-fast'], all).toBeLessThan(off.filter);
  expect(Math.abs(off.weak - off.false), all).toBeLessThan(0.05);
  console.log('off by, of 255: ' + all);
  expect(errors).toEqual([]);
});

test('without its files the filter does the work of the network', async ({ page }) => {
  await page.route('**/denoiser.tza', (route) => route.fulfill({ status: 404 }));
  await rendered(page);
  await done(page);
  expect(await state(page)).toMatchObject({ samples: 16, denoised: 0 });
  const kept = await page.evaluate(() => {
    const v = window.viewer, before = v.getPathTracing();
    try { v.setPathTracing({ denoise: 'magic' }); } catch (e) { return [before, e.message, v.getPathTracing()]; }
  });
  expect(kept[0]).toMatchObject({ denoise: 'ai', denoiseStart: 8, denoiseStrength: 1 });
  expect(kept[1]).toContain('unknown denoise');
  expect(kept[2]).toEqual(kept[0]);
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

test('a room without lamps has light, and the view from outside stays', async ({ page }) => {
  await page.goto('/scripting.html');
  await page.waitForFunction(() => window.viewer && window.viewer.isLive(), null, { timeout: 30_000 });
  // A closed box of 4 x 4 x 2.7 m, and in it a table of 0.7 m, under which it stays darker.
  await page.evaluate(async () => {
    const v = window.viewer;
    v.setFalseOrigin({ easting: 0, northing: 0, elevation: 0 });
    const { sessionModelId } = v.streamBegin({ name: 'room' });
    const box = (x, y, z) => new Float64Array([0, 1, 2, 3, 4, 5, 6, 7].flatMap((i) => [i & 1 ? x : -x, i & 2 ? y : -y, i & 4 ? z : 0]));
    v.streamShapes(sessionModelId, [[box(2, 2, 2.7), 0, 'IfcWall'], [box(0.6, 0.6, 0.05), 0.7, 'IfcFurniture']].map(([verts, z, type], i) => ({
      geometryId: 'box' + i, verts, normals: null,
      faces: new Int32Array([0, 2, 1, 1, 2, 3, 4, 5, 6, 5, 7, 6, 0, 1, 4, 1, 5, 4, 2, 6, 3, 3, 6, 7, 0, 4, 2, 2, 4, 6, 1, 3, 5, 3, 7, 5]),
      materialIds: new Int32Array(12), materials: new Float32Array([0.7, 0.7, 0.7, 1]),
      placement: new Float64Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, z, 1]),
      id: i + 1, guid: '000000000000000000000' + (i + 1), name: type, type,
    })));
    await v.streamEnd(sessionModelId);
  });
  // The brightness at places on the floor, for each strength of the light.
  const seen = async (camera, places) => {
    const all = [];
    for (const roomLight of [0, 1]) {
      const at = await page.evaluate(([camera, places, roomLight]) => {
        const v = window.viewer;
        v.setCamera(camera);
        v.setPathTracing({ samples: 64, roomLight });
        v.setRenderMode('rendered');
        return places.map((p) => v.projectWorld(p));
      }, [camera, places, roomLight]);
      await page.waitForTimeout(400);
      await page.waitForFunction(() => { const s = window.viewer.pathTracingState(); return s.objects === 2 && s.done; }, null, { timeout: 30_000 });
      const png = (await picture(page)).toString('base64');
      all.push(await page.evaluate(async ([png, at]) => {
        const bitmap = await createImageBitmap(await (await fetch('data:image/png;base64,' + png)).blob());
        const ctx = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d');
        ctx.drawImage(bitmap, 0, 0);
        return at.map(({ x, y }) => {
          const d = ctx.getImageData(x - 4, y - 4, 8, 8).data;
          let sum = 0;
          for (let i = 0; i < d.length; i += 4) sum += d[i + 1];
          return sum / (d.length / 4);
        });
      }, [png, at]));
    }
    return all;
  };
  const [dark, lit] = await seen({ target: [0, 0, 0.8], distance: 1.9, yaw: 0, pitch: 20, fov: 80 }, [[0, 1.3, 0], [0, 0, 0]]);
  expect(lit[0], `${dark} and ${lit}`).toBeGreaterThan(dark[0] + 40);
  expect(lit[1], `${dark} and ${lit}`).toBeLessThan(lit[0] - 20);
  const [without, withIt] = await seen({ target: [0, 0, 1], distance: 14, yaw: 30, pitch: 30, fov: 45 }, [[0, 0, 2.7], [2, 0, 1.3]]);
  withIt.forEach((v, i) => expect(Math.abs(v - without[i]), `${without} and ${withIt}`).toBeLessThan(2));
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
