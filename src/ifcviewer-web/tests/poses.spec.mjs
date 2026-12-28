// This file was generated with the assistance of an AI coding tool.
import { test, expect } from '@playwright/test';

const PLACE = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const shift = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];

// Flat squares of 1 m around x = 0, 10 and 20, seen from above. `at` gives the
// object that is drawn at a place of the world, or null.
async function open(page) {
  const errors = [];
  page.on('console', (m) => { if (/Uncaptured WebGPU error|is invalid/i.test(m.text())) errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/scripting.html');
  await page.waitForFunction(() => !!(window.viewer && window.viewer.isLive()), null, { timeout: 30_000 });
  const ids = await page.evaluate(async (placement) => {
    const v = window.viewer;
    v.setFalseOrigin({ easting: 0, northing: 0, elevation: 0 });
    const { sessionModelId } = v.streamBegin({ name: 'tiles' });
    v.streamShapes(sessionModelId, [0, 10, 20].map((x, i) => ({
      geometryId: 'tile' + i, verts: new Float64Array([x - .5, -.5, 0, x + .5, -.5, 0, x + .5, .5, 0, x - .5, .5, 0]),
      faces: new Int32Array([0, 1, 2, 0, 2, 3]), materialIds: new Int32Array(2),
      materials: new Float32Array([0.5, 0.5, 0.5, 1]), placement: new Float64Array(placement),
      id: i + 1, guid: '000000000000000000000' + (i + 1), name: 'Tile ' + i, type: 'IfcSlab',
    })));
    await v.streamEnd(sessionModelId);
    window.settle = async () => { for (let i = 0; i < 20; i++) { v.requestRedraw(); await new Promise(requestAnimationFrame); } };
    window.at = async (x, y) => {
      const p = v.projectWorld([x, y, 0]), hit = await v.pickSurface(p.x, p.y);
      return hit ? hit.objectId : null;
    };
    return (await v.getObjects()).sort((a, b) => a.name.localeCompare(b.name)).map((o) => o.objectId);
  }, PLACE);
  await look(page, 10, 40);
  return { errors, ids };
}

const look = (page, x, distance) => page.evaluate(async ([x, distance]) => {
  window.viewer.setCamera({ target: [x, 0, 0], distance, yaw: 0, pitch: 89 });
  await window.settle();
}, [x, distance]);

const pose = (page, ids, matrices) => page.evaluate(async ([ids, m]) => {
  window.viewer.setPoses(new Uint32Array(ids), new Float32Array(m));
  await window.settle();
}, [ids, matrices.flat()]);

const at = (page, places) => page.evaluate(async (places) => {
  const out = [];
  for (const [x, y] of places) out.push(await window.at(x, y));
  return out;
}, places);

test('boxesOf gives the box of each object as it was loaded', async ({ page }) => {
  const { errors, ids: [a, b, c] } = await open(page);
  const boxes = (ids) => page.evaluate((ids) => window.viewer.boxesOf(ids), ids);
  const box = (x) => ({ min: [x - .5, -.5, 0], max: [x + .5, .5, 0] });
  expect(await boxes([b, a, 999999, c])).toEqual([box(10), box(0), null, box(20)]);
  await pose(page, [a], [shift(0, 5, 0)]);
  await page.evaluate((id) => window.viewer.removeObjects(id), c);
  expect(await boxes([a, c])).toEqual([box(0), null]);
  expect(await boxes([])).toEqual([]);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('poses put many objects in place in one call, and clearPoses puts them back', async ({ page }) => {
  const { errors, ids: [a, b, c] } = await open(page);
  expect(await at(page, [[0, 0], [10, 0], [20, 0]])).toEqual([a, b, c]);
  // one goes up, one gets four times as long, the last stays
  await pose(page, [a, b], [shift(0, 5, 0), [1, 0, 0, 0, 0, 4, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]]);
  expect(await at(page, [[0, 0], [0, 5], [10, 0], [10, 1.8], [20, 0], [20, 1.8]])).toEqual([null, a, b, b, c, null]);
  await page.evaluate(async () => { window.viewer.clearPoses(); await window.settle(); });
  expect(await at(page, [[0, 0], [0, 5], [10, 1.8]])).toEqual([a, null, null]);
  expect(await page.evaluate(() => {
    try { window.viewer.setPoses(new Uint32Array(2), new Float32Array(16)); } catch (e) { return e.message; }
  })).toContain('16 numbers per object');
  expect(errors, errors.join('\n')).toEqual([]);
});

test('a pose comes before the turn, and the turn before the offset', async ({ page }) => {
  const { errors, ids: [a] } = await open(page);
  await pose(page, [a], [shift(3, 0, 0)]);
  await page.evaluate(async (id) => {
    window.viewer.setRotation([id], { origin: [0, 0, 0], axis: [0, 0, 1], angle: 90 });
    window.viewer.setOffset([id], [6, 0, 0]);
    await window.settle();
  }, a);
  // to (3, 0), turned to (0, 3), shifted to (6, 3)
  expect(await at(page, [[6, 3], [0, 0], [3, 0], [0, 3]])).toEqual([a, null, null, null]);
  // each part goes back by itself
  await page.evaluate(async () => { window.viewer.clearRotations(); await window.settle(); });
  expect(await at(page, [[9, 0], [6, 3]])).toEqual([a, null]);
  await page.evaluate(async () => { window.viewer.clearOffsets(); await window.settle(); });
  expect(await at(page, [[3, 0], [9, 0]])).toEqual([a, null]);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('an object is drawn where its pose puts it, also from out of view', async ({ page }) => {
  const { errors, ids: [a, , c] } = await open(page);
  await look(page, 20, 4);   // only the last one is in view
  await pose(page, [a, c], [shift(20, 0, 0), shift(-20, 0, 0)]);
  expect(await at(page, [[20, 0]])).toEqual([a]);
  await look(page, 0, 4);
  expect(await at(page, [[0, 0]])).toEqual([c]);
  expect(errors, errors.join('\n')).toEqual([]);
});
