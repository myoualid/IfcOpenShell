// This file was generated with the assistance of an AI coding tool.
import { test, expect } from '@playwright/test';

// The viewer starts empty: no sample, no grid, no fog, no axes. create()
// options add them (the full demo page /IfcViewerWeb.html asks for all of
// them; smoke.spec.mjs and axis.spec.mjs cover that page).
//
// With an empty start, the first streamed model is also the first thing into
// the GPU pool. On the web the pool grows one frame after the first request,
// so finalizeModel keeps a chunk that did not fit and uploads it on a later
// frame. Before that, the chunk was lost and the model never drew.

async function open(page) {
  await page.goto('/scripting.html');
  await page.waitForFunction(() => !!(window.viewer && window.viewer.isLive()), null,
    { timeout: 30_000 });
}

test('the viewer starts with no model and no overlay', async ({ page }) => {
  await open(page);
  const state = await page.evaluate(() => {
    const v = window.viewer;
    return {
      models: v.modelCount(),
      grid: v.gridVisible(),
      fog: v.fogVisible(),
      cornerAxis: v.cornerAxisVisible(),
      originAxes: v.originAxesVisible(),
    };
  });
  expect(state).toEqual({ models: 0, grid: false, fog: false, cornerAxis: false, originAxes: false });
});

test('a model streamed into an empty viewer draws', async ({ page }) => {
  await open(page);
  const stats = await page.evaluate(async () => {
    const v = window.viewer;
    // A 1 m cube: 8 corners, 12 triangles, one grey material.
    const verts = new Float64Array([
      0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0,
      0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1,
    ]);
    const faces = new Int32Array([
      0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4,
      1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7,
    ]);
    const placement = new Float64Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    const { sessionModelId } = v.streamBegin({ name: 'cube' });
    v.streamShapes(sessionModelId, [{
      geometryId: 'cube', verts, faces,
      materialIds: new Int32Array(12), materials: new Float32Array([0.7, 0.7, 0.7, 1]),
      placement, id: 1, guid: '0000000000000000000001', name: 'Cube', type: 'IfcWall',
    }]);
    await v.streamEnd(sessionModelId);
    for (let i = 0; i < 30; ++i) await new Promise((resolve) => requestAnimationFrame(resolve));
    return v.stats();
  });
  expect(stats.workingSet.chunksMissing).toBe(0);
  expect(stats.vram.usedBytes).toBeGreaterThan(0);
});
