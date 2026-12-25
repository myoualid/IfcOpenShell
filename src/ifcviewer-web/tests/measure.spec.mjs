// This file was generated with the assistance of an AI coding tool.
import { test, expect } from '@playwright/test';

// The measure API (pickSurface, measure, volumeOf in web/ifcviewer.js): the
// surface pick the section tool uses, the length tool's readout that the
// desktop LengthMeasurement draws (measure::lengthReadout), and the mesh
// volume of objects. Runs against the embedded sample on /scripting.html.

async function open(page) {
  const errors = [];
  page.on('console', (msg) => {
    if (/Uncaptured WebGPU error|is invalid|Not enough memory left/i.test(msg.text())) errors.push(msg.text());
  });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto('/scripting.html');
  await page.waitForFunction(() => !!(window.viewer && window.viewer.isLive()), null, { timeout: 30_000 });
  await page.waitForFunction(() => document.getElementById('sample-btn').onclick, null, { timeout: 30_000 });
  await page.click('#sample-btn');
  await page.waitForFunction(() => {
    const v = window.viewer;
    const p = v.modelProgress(0);
    return v.modelCount() > 0 && p.total > 0 && p.resident === p.total;
  }, null, { timeout: 30_000 });
  await page.waitForTimeout(500);
  return errors;
}

test('the readout follows the point count', async ({ page }) => {
  const errors = await open(page);
  const r = await page.evaluate(() => ({
    none: window.viewer.measure([]),
    two: window.viewer.measure([[0, 0, 0], [3, 4, 0]]),
    three: window.viewer.measure([[1, 0, 0], [0, 0, 0], [0, 2, 0]]),
    square: window.viewer.measure([[0, 0, 0], [2, 0, 0], [2, 2, 0], [0, 2, 0]]),
    walls: window.viewer.measure([[0, 0, 0], [1, 0, 0]], [[Math.SQRT1_2, Math.SQRT1_2, 0], [-Math.SQRT1_2, -Math.SQRT1_2, 0]]),
    sameAsDx: window.viewer.measure([[0, 0, 0], [0.5, 0.2, 3]], [[1, 0, 0], [-1, 0, 0]]),
  }));

  expect(r.none).toEqual({ lines: ['Length tool: click first point'], segments: [] });

  expect(r.two.lines[0]).toBe('Length: 5.0000 m');
  expect(r.two.segments.map((s) => s.label)).toEqual(['5.000 m', 'ΔX: 3.000 m', 'ΔY: 4.000 m']);
  expect(r.two.segments[1]).toMatchObject({ a: [0, 0, 0], b: [3, 0, 0], color: '#ff4d4d', dashed: false });

  expect(r.three.lines).toEqual(['Angle at pt 2: 90.00°', 'Triangle area: 1.0000 m²', 'Perimeter: 5.2361 m']);
  expect(r.three.segments).toHaveLength(2);

  expect(r.square.lines).toEqual(['Polygon (4 pts, planar)', 'Area: 4.0000 m²', 'Perimeter: 8.0000 m']);
  expect(r.square.segments, 'the loop is closed').toHaveLength(4);

  // Opposite parallel faces: the distance between them is drawn dashed,
  // unless it is one of ΔX/ΔY/ΔZ already.
  expect(r.walls.segments.find((s) => s.dashed).label).toBe('perp: 0.707 m');
  expect(r.sameAsDx.segments.some((s) => s.dashed)).toBe(false);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('pickSurface gives the point under the cursor and its normal', async ({ page }) => {
  const errors = await open(page);
  const hit = await page.evaluate(async () => {
    const v = window.viewer;
    const objects = await v.getObjects();
    const canvas = document.getElementById('viewer-canvas');
    const x = canvas.clientWidth / 2;
    const y = canvas.clientHeight / 2;
    const picked = await v.pickSurface(x, y);
    return { picked, back: picked && v.projectWorld(picked.point), x, y, ids: objects.map((o) => o.objectId) };
  });
  expect(hit.picked, 'the sample covers the canvas centre').not.toBeNull();
  expect(hit.ids).toContain(hit.picked.objectId);
  expect(Math.hypot(...hit.picked.normal)).toBeCloseTo(1, 2);
  // The point projects back to the pixel that was clicked.
  expect(Math.abs(hit.back.x - hit.x)).toBeLessThan(2);
  expect(Math.abs(hit.back.y - hit.y)).toBeLessThan(2);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('volumeOf adds the mesh volume of objects', async ({ page }) => {
  const errors = await open(page);
  const v = await page.evaluate(async () => {
    const ids = (await window.viewer.getObjects()).map((o) => o.objectId);
    return { all: window.viewer.volumeOf(ids), one: window.viewer.volumeOf(ids[0]), none: window.viewer.volumeOf([]) };
  });
  expect(v.all).toBeGreaterThan(0);
  expect(v.one).toBeGreaterThan(0);
  expect(v.one).toBeLessThan(v.all);
  expect(v.none).toBe(0);
  expect(errors, errors.join('\n')).toEqual([]);
});
