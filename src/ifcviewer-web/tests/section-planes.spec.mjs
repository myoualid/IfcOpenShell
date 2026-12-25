// This file was generated with the assistance of an AI coding tool.
//
// The gizmos of the section planes: a plane lights up under the mouse, a click
// selects it with any tool, its arrow drags it (with a finger too), and a click on
// the face of a cut takes that cut instead of a second one in the same place.
import { test, expect } from '@playwright/test';

const settle = (page) => page.waitForTimeout(400);
const picked = (page) => page.waitForTimeout(900);  // async surface pick + add plane
const state = (page) => page.evaluate(() => ({
  selected: window.viewer.selectedSection(),
  planes: window.viewer.getSectionPlanes(),
  objects: window.viewer.getSelection().length,
}));

// Opens the sample and drops a cut on the end of its beam, then leaves the tool.
async function cutBeam(page) {
  await page.goto('/scripting.html');
  await page.waitForFunction(() => !!(window.viewer && window.viewer.isLive()), null, { timeout: 30_000 });
  await page.waitForFunction(() => document.getElementById('sample-btn').onclick, null, { timeout: 30_000 });
  await page.click('#sample-btn');
  await page.waitForTimeout(1500);
  const box = await page.locator('#viewer-canvas').boundingBox();
  await page.evaluate(() => window.viewer.toggleSection());
  await page.mouse.click(box.x + box.width * 0.525, box.y + box.height * 0.535);
  await picked(page);
  await page.evaluate(() => window.viewer.toggleSection());
  // Points on the page beside the handle of the cut, in pixels.
  const handle = () => page.evaluate(() => {
    const v = window.viewer, { point, normal } = v.getSectionPlanes()[0];
    const at = v.projectWorld(point), ahead = v.projectWorld(point.map((x, i) => x + normal[i] * 0.01));
    const length = Math.hypot(ahead.x - at.x, ahead.y - at.y);
    return { x: at.x, y: at.y, along: [(ahead.x - at.x) / length, (ahead.y - at.y) / length] };
  });
  return {
    away: [box.x + 5, box.y + box.height - 5],
    on: async (along, across = 0) => {
      const { x, y, along: [u, v] } = await handle();
      return [box.x + x + u * along - v * across, box.y + y + v * along + u * across];
    },
  };
}

test('a cut can be selected again after the tool is off', async ({ page }) => {
  const errors = [];
  page.on('console', (m) => { if (/Uncaptured WebGPU error|is invalid/i.test(m.text())) errors.push(m.text()); });
  const { away, on } = await cutBeam(page);
  const shot = () => page.locator('#viewer-canvas').screenshot();
  const square = await on(-4, 25);  // off the arrow, on the square

  expect(await state(page)).toMatchObject({ selected: 0, objects: 0 });
  await page.evaluate(() => window.viewer.selectSection(-1));
  await page.mouse.move(...away);
  await settle(page);
  const idle = await shot();

  await page.mouse.move(...square);
  await settle(page);
  expect(Buffer.compare(idle, await shot()), 'the cut did not light up under the mouse').not.toBe(0);
  await page.mouse.move(...away);
  await settle(page);
  expect(Buffer.compare(idle, await shot()), 'the cut stayed lit').toBe(0);

  await page.mouse.click(...square);
  await settle(page);
  expect(await state(page)).toMatchObject({ selected: 0, objects: 0 });

  // Hidden gizmos leave the mouse alone, and the cut stays.
  await page.evaluate(() => { window.viewer.selectSection(-1); window.viewer.setSectionGizmos(false); });
  await page.mouse.click(...square);
  await settle(page);
  const hidden = await state(page);
  expect(hidden.selected).toBe(-1);
  expect(hidden.planes).toHaveLength(1);
  await page.evaluate(() => window.viewer.setSectionGizmos(true));

  await page.evaluate(() => window.viewer.selectSection(0));
  await page.mouse.move(...square);
  await page.keyboard.press('Delete');
  expect((await state(page)).planes).toHaveLength(0);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('the arrow drags the cut under the mouse, and flip turns it around', async ({ page }) => {
  const { on } = await cutBeam(page);
  const before = (await state(page)).planes[0];
  const from = await on(25), to = await on(-60);
  await page.mouse.move(...from);
  await page.mouse.down();
  await page.mouse.move(...to, { steps: 6 });
  await page.mouse.up();
  const after = (await state(page)).planes[0];
  after.normal.forEach((n, i) => expect(n).toBeCloseTo(before.normal[i], 5));
  expect(after.offset).toBeGreaterThan(before.offset);  // it went against its normal
  const [x, y] = await on(25);
  expect(Math.hypot(x - to[0], y - to[1]), 'the arrow left the mouse').toBeLessThan(3);

  // Escape in the middle of a drag puts the cut back.
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(...await on(60), { steps: 4 });
  expect(await page.evaluate(() => window.viewer.sectionDragged())).toBeGreaterThan(0);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  expect((await state(page)).planes[0].offset).toBeCloseTo(after.offset, 5);
  expect(await page.evaluate(() => window.viewer.sectionDragged())).toBe(null);

  await page.evaluate(() => window.viewer.flipSection(0));
  const flipped = (await state(page)).planes[0];
  after.normal.forEach((n, i) => expect(flipped.normal[i]).toBeCloseTo(-n, 5));
  flipped.point.forEach((p, i) => expect(p).toBeCloseTo(after.point[i], 5));
});

test('a finger drags the arrow, and beside it the camera turns', async ({ page }) => {
  const { away, on } = await cutBeam(page);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 });
  const touch = (type, ...points) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
  const slide = async (from, to) => {
    for (let i = 1; i <= 6; i++) await touch('touchMove', from.map((x, k) => x + (to[k] - x) * i / 6));
  };
  const all = async () => ({ ...await state(page), camera: await page.evaluate(() => window.viewer.getCamera()) });
  const before = await all();

  // 20 pixels beside the arrow is near enough for a finger, not for a mouse.
  await page.evaluate(() => window.viewer.selectSection(-1));
  const from = await on(25, 20), to = await on(-35, 20);
  await touch('touchStart', from);
  await slide(from, to);
  expect(await page.evaluate(() => window.viewer.sectionDragged())).toBeLessThan(0);
  await touch('touchEnd');
  const after = await all();
  expect(after.selected).toBe(0);
  expect(after.planes[0].offset).toBeGreaterThan(before.planes[0].offset);
  expect(after.camera).toEqual(before.camera);
  expect(await page.evaluate(() => window.viewer.sectionDragged())).toBe(null);
  const now = await on(25, 20);
  expect(Math.hypot(now[0] - to[0], now[1] - to[1]), 'the arrow left the finger').toBeLessThan(4);

  // A second finger takes over for the camera; the cut stays where it is.
  await touch('touchStart', now);
  await touch('touchStart', now, [now[0] + 80, now[1]]);
  await touch('touchMove', [now[0] - 40, now[1]], [now[0] + 120, now[1]]);
  await touch('touchEnd');
  const zoomed = await all();
  expect(zoomed.planes).toEqual(after.planes);
  expect(zoomed.camera.distance).toBeLessThan(after.camera.distance);

  // The system takes the touch away: the cut goes back.
  const again = await on(25);
  await touch('touchStart', again);
  await slide(again, await on(80));
  await touch('touchCancel');
  expect((await all()).planes[0].offset).toBeCloseTo(after.planes[0].offset, 5);

  const beside = [away[0] + 60, away[1] - 60];
  await touch('touchStart', beside);
  await slide(beside, [beside[0] + 60, beside[1]]);
  await touch('touchEnd');
  const turned = await all();
  expect(turned.camera.yaw).not.toBeCloseTo(zoomed.camera.yaw, 1);
  expect(turned.planes).toEqual(zoomed.planes);
});

test('a click on the face of a cut takes that cut', async ({ page }) => {
  const { on } = await cutBeam(page);
  await page.mouse.move(...await on(25));
  await page.mouse.down();
  await page.mouse.move(...await on(-35), { steps: 6 });
  await page.mouse.up();
  // The face is a cap, which is no surface of the model: the pick has to know it.
  const [cut] = (await state(page)).planes;
  const hit = await page.evaluate(async (point) => {
    const at = window.viewer.projectWorld(point);
    return (await window.viewer.pickSurface(at.x, at.y)).point;
  }, cut.point);
  expect(hit.reduce((sum, x, i) => sum + x * cut.normal[i], cut.offset)).toBeCloseTo(0, 3);

  await page.evaluate(() => { window.viewer.selectSection(-1); window.viewer.setSectionGizmos(false); window.viewer.toggleSection(); });
  await page.mouse.click(...await on(0));
  await picked(page);
  const { selected, planes } = await state(page);
  expect(planes).toHaveLength(1);
  expect(selected).toBe(0);
});
