// This file was generated with the assistance of an AI coding tool.
//
// snap(): the corner, midpoint or edge near a canvas point, from what is drawn.
import { test, expect } from '@playwright/test';

const settle = (page) => page.waitForTimeout(400);

// A box of 4 by 0.2 by 3 m as a model of its own, at `place`.
const addBox = (page, place) => page.evaluate(async (at) => {
  const verts = [], faces = [];
  for (const z of [0, 3]) for (const y of [0, 0.2]) for (const x of [0, 4]) verts.push(x, y, z);
  for (const [a, b, c, d] of [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]]) faces.push(a, b, c, a, c, d);
  const v = window.viewer;
  const { sessionModelId } = v.streamBegin({ name: 'box' });
  v.streamShapes(sessionModelId, [{
    geometryId: 'box', verts: new Float64Array(verts), faces: new Int32Array(faces),
    materialIds: new Int32Array(12), materials: new Float32Array([0.8, 0.8, 0.8, 1]),
    placement: new Float64Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, ...at, 1]),
    id: 1, guid: 'box ' + at, name: 'box', type: 'IfcWall',
  }]);
  await v.streamEnd(sessionModelId);
  return (await v.getObjects()).find((o) => o.guid === 'box ' + at).objectId;
}, place);

// The viewer puts its origin in the middle of the first box.
const ORIGIN = [2, 0.1, 1.5];
const toViewer = (point) => point.map((v, i) => v - ORIGIN[i]);

// What snap() gives beside a point.
const beside = (page, point, dx = 3, dy = 3) => page.evaluate(async ([p, x, y]) => {
  const at = window.viewer.projectWorld(p);
  return (await window.viewer.snap(at.x + x, at.y + y, 12)).snap;
}, [toViewer(point), dx, dy]);

// The view, from the front (-y) and a little above.
async function open(page) {
  const errors = [];
  page.on('console', (m) => { if (/Uncaptured WebGPU error|is invalid/i.test(m.text())) errors.push(m.text()); });
  await page.goto('/scripting.html');
  await page.waitForFunction(() => !!(window.viewer && window.viewer.isLive()), null, { timeout: 30_000 });
  const id = await addBox(page, [0, 0, 0]);
  await page.evaluate(() => window.viewer.setCamera({ target: [0, 0, 0], distance: 8, yaw: -80, pitch: 15 }));
  await expect.poll(() => beside(page, [4, 0, 3]), 'the box is drawn').not.toBeNull();
  return { errors, id };
}

const near = (point, want) => toViewer(want).forEach((v, i) => expect(point[i]).toBeCloseTo(v, 3));

test('a corner counts before a midpoint and that before an edge', async ({ page }) => {
  const { errors, id } = await open(page);
  const corner = await beside(page, [4, 0, 3]);
  expect(corner).toMatchObject({ kind: 'Corner', objectId: id, edge: null });
  near(corner.point, [4, 0, 3]);
  const midpoint = await beside(page, [2, 0, 3]);
  expect(midpoint.kind).toBe('Midpoint');
  near(midpoint.point, [2, 0, 3]);
  const edge = await beside(page, [3, 0, 3]);
  expect(edge.kind).toBe('Edge');
  expect(Math.abs(edge.edge.a[0] - edge.edge.b[0])).toBeCloseTo(4, 3);
  const face = await page.evaluate(async (p) => {
    const at = window.viewer.projectWorld(p);
    return window.viewer.snap(at.x, at.y, 12);
  }, toViewer([1, 0, 1]));
  expect(face.snap).toBeNull();
  expect(face.surface.objectId).toBe(id);
  expect(face.surface.normal[1]).toBeCloseTo(-1, 2);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('only what is in view counts', async ({ page }) => {
  const { errors, id } = await open(page);
  const top = [4, 0, 3];
  // a corner behind the box itself: only the front of it can be given there
  expect((await beside(page, [0, 0.2, 0], 0, 0)).point[1]).toBeCloseTo(0 - ORIGIN[1], 3);
  // cut away, with a corner where the cut goes through the edge
  await page.evaluate(() => window.viewer.setSectionPlanes([{ normal: [0, 0, 1], offset: 0 }]));
  await settle(page);
  expect(await beside(page, top)).toBeNull();
  const cut = await beside(page, [4, 0, 1.5]);
  expect(cut.kind).toBe('Corner');
  near(cut.point, [4, 0, 1.5]);
  await page.evaluate(() => window.viewer.setSectionPlanes([]));
  // hidden
  await page.evaluate((x) => window.viewer.hide([x]), id);
  await settle(page);
  expect(await beside(page, top)).toBeNull();
  await page.evaluate(() => window.viewer.showAll());
  // covered by an object that came later
  await addBox(page, [1, -1, 0.5]);
  await settle(page);
  expect(await beside(page, [2, 0, 3], 0, 0)).toBeNull();
  expect(errors, errors.join('\n')).toEqual([]);
});

test('an object that came later or moved snaps where it is', async ({ page }) => {
  const { errors, id } = await open(page);
  const later = await addBox(page, [0, -1, 0]);
  await settle(page);
  expect(await beside(page, [4, -1, 3])).toMatchObject({ kind: 'Corner', objectId: later });
  await page.evaluate((x) => window.viewer.moveObjects([x], [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0.5, 1]), later);
  await settle(page);
  near((await beside(page, [4, -1, 3.5])).point, [4, -1, 3.5]);
  await page.evaluate((x) => window.viewer.removeObjects([x]), later);
  await settle(page);
  expect(await beside(page, [4, 0, 3])).toMatchObject({ kind: 'Corner', objectId: id });
  // for a moment, as the gizmo shows it, and out of its old box
  await page.evaluate((x) => window.viewer.setOffset([x], [0, 0, 0.7]), id);
  await settle(page);
  near((await beside(page, [4, 0, 3.7])).point, [4, 0, 3.7]);
  expect((await beside(page, [4, 0, 3])).kind, 'no corner is left at its old place').toBe('Edge');
  await page.evaluate(() => window.viewer.clearOffsets());
  await settle(page);
  near((await beside(page, [4, 0, 3])).point, [4, 0, 3]);
  expect(errors, errors.join('\n')).toEqual([]);
});
