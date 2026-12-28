// This file was generated with the assistance of an AI coding tool.
//
// What a frame draws besides the model, on which it depends whether the view stays smooth on a slow GPU: the
// shadow map while the camera moves, the outline of a selection, and the ground that catches the shadows.
import { test, expect } from '@playwright/test';

const BOX = 36; // vertices

// A large box between many small ones. `drawn` counts the vertices of each pass by its label.
async function open(page) {
  await page.addInitScript(() => {
    const begin = GPUCommandEncoder.prototype.beginRenderPass, draw = GPURenderPassEncoder.prototype.draw;
    const labels = new WeakMap();
    window.drawn = [];
    GPUCommandEncoder.prototype.beginRenderPass = function (options) {
      const pass = begin.call(this, options);
      const entry = { label: options.label, vertices: 0 };
      window.drawn.push(entry);
      labels.set(pass, entry);
      return pass;
    };
    GPURenderPassEncoder.prototype.draw = function (count, ...rest) {
      labels.get(this).vertices += count;
      return draw.call(this, count, ...rest);
    };
  });
  await page.goto('/scripting.html');
  await page.waitForFunction(() => !!(window.viewer && window.viewer.isLive()), null, { timeout: 30_000 });
  await page.evaluate(async () => {
    const v = window.viewer;
    const box = (id, name, size, x, y) => ({
      geometryId: name, verts: new Float64Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0, 0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1].map((c) => c * size)),
      faces: new Int32Array([0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7]),
      materialIds: new Int32Array(12), materials: new Float32Array([0.8, 0.8, 0.8, 1]),
      placement: new Float64Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, 0, 1]),
      id, guid: String(id).padStart(22, '0'), name, type: 'IfcWall',
    });
    const { sessionModelId } = v.streamBegin({ name: 'boxes' });
    const small = Array.from({ length: 200 }, (_, i) => box(i + 2, 'small', 1, 14 + 2 * (i % 10), 2 * Math.floor(i / 10) - 20));
    v.streamShapes(sessionModelId, [box(1, 'large', 8, 0, 0), ...small]);
    await v.streamEnd(sessionModelId);
    window.frames = async (n) => { for (let f = 0; f < n; ++f) await new Promise((resolve) => requestAnimationFrame(resolve)); };
    window.of = (label) => window.drawn.filter((pass) => pass.label === 'ifcviewer-wgpu.' + label).map((pass) => pass.vertices);
    v.setCamera({ target: [4, 4, 0], distance: 60, yaw: 30, pitch: 40 });
    await new Promise((resolve) => setTimeout(resolve, 1500));   // at rest: nothing small is left out of the picture
  });
}

test('the small casters wait for the camera to rest', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(async () => {
    const v = window.viewer;
    v.setShadows({ enabled: true, viewExtent: 1.5, viewMin: 20 });
    await window.frames(5);
    const before = window.of('shadow_pass').at(-1);
    window.drawn.length = 0;
    for (let i = 1; i <= 30; ++i) { v.setCamera({ distance: 60 + 2 * i }); await window.frames(1); }
    const moving = window.of('shadow_pass');
    await new Promise((resolve) => setTimeout(resolve, 800));
    return { before, moving, rest: window.of('shadow_pass').at(-1) };
  });
  expect(r.before).toBe(201 * BOX);
  expect(r.moving.length, 'the map follows the zoom').toBeGreaterThan(1);
  expect(Math.max(...r.moving), JSON.stringify(r)).toBe(BOX);
  expect(r.rest).toBe(201 * BOX);
});

test('the outline draws only the selected object', async ({ page }) => {
  await open(page);
  const vertices = await page.evaluate(async () => {
    const v = window.viewer, rows = await v.getObjects();
    window.drawn.length = 0;
    v.setSelection([rows.find((row) => row.name === 'large').objectId]);
    await window.frames(5);
    return window.of('sel_mask_pass').at(-1);
  });
  expect(vertices).toBe(BOX);
});

// The sun stands low, so the shadow of the large box ends 20 m beside it.
test('the ground catches a long shadow to its end', async ({ page }) => {
  await open(page);
  const lit = await page.evaluate(async () => {
    const v = window.viewer, rows = await v.getObjects();
    v.hide(rows.filter((row) => row.name === 'small').map((row) => row.objectId));
    v.setBackground('#ffffff');
    v.setGridVisible(false);
    v.setOriginAxesVisible(false);
    v.setEdges({ enabled: false });
    v.setShading({ keyDir: [1, 0, 0.4] });
    v.setShadows({ enabled: true, resolution: 2048, strength: 1, softness: 1 });
    v.setGround({ enabled: true, extent: 20, opacity: 1 });
    v.setCamera({ target: [0, 4, 0], distance: 60, yaw: 0, pitch: 89, ortho: true });
    await window.frames(10);
    const bitmap = await createImageBitmap(await v.snapshot({ width: 512, height: 512 }));
    const ctx = new OffscreenCanvas(512, 512).getContext('2d');
    ctx.drawImage(bitmap, 0, 0);
    // The darkest pixel around a point of the ground. The picture shows it from above, whatever its axes are.
    const rect = v.canvas().getBoundingClientRect(), a = v.projectWorld([0, 4, 0]), b = v.projectWorld([10, 4, 0]);
    const scale = 512 / rect.height, dir = [(b.x - a.x) / 10 * scale, (b.y - a.y) / 10 * scale];
    return Object.fromEntries([-24, -18, -6, 12].map((x) => {
      const d = ctx.getImageData(Math.round(256 + dir[0] * x) - 1, Math.round(256 + dir[1] * x) - 1, 3, 3).data;
      return [x, d[4 * 4 + 1]];
    }));
  });
  const all = JSON.stringify(lit);
  expect(lit[-6], all).toBeLessThan(240);
  expect(lit[-18], all).toBeLessThan(240);
  expect(lit[-24], all).toBeGreaterThan(250);
  expect(lit[12], all).toBeGreaterThan(250);
});
