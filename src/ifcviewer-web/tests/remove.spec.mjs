// This file was generated with the assistance of an AI coding tool.
import { test, expect } from '@playwright/test';

// removeObjects takes objects out of the scene for good. A host refreshes an
// element whose geometry changed this way: it streams the new geometry into
// the element's source as one more model, then removes the old objects. The
// removed objects must not come back with showAll, must not be listed as
// objects or as hidden, and a model left with nothing in it must leave the
// scene with its GPU memory.
const GUIDS = ['13r0IXtWf5pf18Q1EGzHXl', '22CLYZYiz8ZhbpLaYDVIu6'];

async function open(page) {
  const errors = [];
  page.on('console', (msg) => {
    if (/Uncaptured WebGPU error|is invalid/i.test(msg.text())) errors.push(msg.text());
  });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto('/scripting.html');
  await page.waitForFunction(() => !!(window.viewer && window.viewer.isLive()), null,
    { timeout: 30_000 });
  await page.evaluate(async () => {
    window.viewer.clearScene();
    window.sourceId = await window.viewer.addUrl('/georef-a.ifcview');
  });
  await page.waitForFunction(() => window.viewer.modelCount() === 1, null, { timeout: 30_000 });
  return errors;
}

// The elements drawn again, as new geometry streamed into their source.
async function redraw(page, size) {
  await page.evaluate(async ({ guids, size }) => {
    const v = window.viewer;
    const { sessionModelId } = v.streamBegin({ sourceId: window.sourceId });
    v.streamShapes(sessionModelId, guids.map((guid, i) => ({
      geometryId: 'box' + size,
      verts: new Float64Array([0, 0, 0, size, 0, 0, 0, size, 0]),
      faces: new Int32Array([0, 1, 2]),
      materialIds: new Int32Array([0]),
      materials: new Float32Array([1, 0, 0, 1]),
      placement: new Float64Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, i * 2, 0, 0, 1]),
      id: i + 1,
      guid,
      name: 'redrawn',
      type: 'IfcWall',
    })));
    await v.streamEnd(sessionModelId);
  }, { guids: GUIDS, size });
}

const idsOf = (rows, guids) => rows.filter((o) => guids.includes(o.guid)).map((o) => o.objectId);

test('an element drawn again replaces its old objects', async ({ page }) => {
  const errors = await open(page);
  const before = await page.evaluate(() => window.viewer.getObjects());
  const old = idsOf(before, GUIDS);
  // The fixture holds these two elements and nothing else.
  expect(old.length).toBe(2);
  expect(before.length).toBe(2);

  await redraw(page, 1);
  expect(await page.evaluate(() => window.viewer.modelCount())).toBe(2);
  const doubled = await page.evaluate(() => window.viewer.getObjects());
  expect(doubled.filter((o) => o.guid === GUIDS[0]).length).toBe(2);

  // By objectId. The loaded model holds nothing else, so it leaves the scene.
  expect(await page.evaluate((ids) => window.viewer.removeObjects(ids), old)).toBe(1);
  expect(await page.evaluate(() => window.viewer.modelCount())).toBe(1);
  const after = await page.evaluate(() => window.viewer.getObjects());
  expect(after.length).toBe(before.length);
  for (const guid of GUIDS) {
    const rows = after.filter((o) => o.guid === guid);
    expect(rows.length, `${guid} is one object again`).toBe(1);
    expect(old).not.toContain(rows[0].objectId);
    expect(rows[0].sourceId).toBe(await page.evaluate(() => window.sourceId));
  }

  // GlobalIds resolve to the new objects.
  await page.evaluate((guid) => window.viewer.setSelection([guid]), GUIDS[0]);
  expect(await page.evaluate(() => window.viewer.getSelection()))
    .toEqual([after.find((o) => o.guid === GUIDS[0]).objectId]);

  // Show all and hide all leave removed objects out.
  await page.evaluate(() => { window.viewer.hideAll(); window.viewer.showAll(); });
  expect(await page.evaluate(() => window.viewer.getHidden())).toEqual([]);
  await page.evaluate(() => window.viewer.hideAll());
  const hidden = await page.evaluate(() => window.viewer.getHidden());
  expect(hidden.sort((a, b) => a - b)).toEqual(after.map((o) => o.objectId).sort((a, b) => a - b));
  await page.evaluate(() => window.viewer.showAll());

  // Drawn again once more: the model of the first redraw holds nothing else,
  // so it leaves the scene and its GPU memory goes with it.
  await redraw(page, 2);
  const vram = await page.evaluate(() => window.viewer.modelVramBytes(window.sourceId));
  expect(await page.evaluate((ids) => window.viewer.removeObjects(ids), idsOf(after, GUIDS))).toBe(1);
  expect(await page.evaluate(() => window.viewer.modelCount())).toBe(1);
  expect(await page.evaluate(() => window.viewer.modelVramBytes(window.sourceId))).toBeLessThan(vram);
  const last = await page.evaluate(() => window.viewer.getObjects());
  expect(last.length).toBe(before.length);
  // Frame stats count what is in the scene.
  await page.waitForFunction((n) => {
    const stats = window.viewer.stats();
    return stats && stats.objects.total === n;
  }, before.length, { timeout: 10_000 });
  expect(errors, errors.join('\n')).toEqual([]);
});

// Models that keep other objects stay in the scene.
test('a GlobalId removes every object of that product', async ({ page }) => {
  const errors = await open(page);
  const before = await page.evaluate(() => window.viewer.getObjects());
  await redraw(page, 1);
  await page.evaluate(() => window.viewer.getObjects());
  expect(await page.evaluate((guid) => window.viewer.removeObjects([guid]), GUIDS[0])).toBe(0);
  expect(await page.evaluate(() => window.viewer.modelCount())).toBe(2);
  const after = await page.evaluate(() => window.viewer.getObjects());
  expect(after.map((o) => o.guid)).not.toContain(GUIDS[0]);
  expect(after.filter((o) => o.guid === GUIDS[1]).length).toBe(2);
  expect(after.length).toBe(before.length);

  // It is gone: the GlobalId no longer resolves.
  await expect(page.evaluate((guid) => window.viewer.removeObjects([guid]), GUIDS[0]))
    .rejects.toThrow(/unknown GlobalId/);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('a selected object that is removed leaves the selection, and listeners hear it', async ({ page }) => {
  const errors = await open(page);
  const [first, second] = await page.evaluate(() => window.viewer.getObjects());
  const heard = await page.evaluate(({ a, b }) => new Promise((resolve) => {
    const v = window.viewer;
    v.setSelection([a, b]);
    const off = v.onSelectionChange((ids) => { off(); resolve(ids); });
    v.removeObjects([a]);
  }), { a: first.objectId, b: second.objectId });
  expect(heard).toEqual([second.objectId]);
  expect(await page.evaluate(() => window.viewer.getSelection())).toEqual([second.objectId]);
  expect(errors, errors.join('\n')).toEqual([]);
});
