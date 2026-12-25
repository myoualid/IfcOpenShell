// This file was generated with the assistance of an AI coding tool.
import { test, expect } from '@playwright/test';

// onModelLoaded promises that the model's element table is in: in the
// handler, getObjects() has the rows of the model, and its GlobalIds resolve
// at once. A host (Bonsai Web) selects the saved GlobalIds of a reopened
// model from that handler, with no getObjects() of its own.
//
// The defect this pins: the element table is fetched lazily, so the event came
// first. A getObjects() made before the model arrived left an empty GlobalId
// index, and a GlobalId of the model then threw "unknown GlobalId".
//
// georef-a carries fixed GlobalIds. It is opened as a File, as a host opens a
// cached .ifcview.
const GUIDS = ['13r0IXtWf5pf18Q1EGzHXl', '22CLYZYiz8ZhbpLaYDVIu6'];

test('in onModelLoaded, getObjects() has the rows of an .ifcview and its GlobalIds resolve', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto('/scripting.html');
  await page.waitForFunction(() => !!(window.viewer && window.viewer.isLive()), null,
    { timeout: 30_000 });

  const seen = await page.evaluate(async (guids) => {
    const v = window.viewer;
    v.clearScene();
    // Asked before the model is there: the index is built, and empty.
    const before = (await v.getObjects()).length;
    const bytes = await (await fetch('/georef-a.ifcview')).arrayBuffer();
    const loaded = new Promise((resolve) => {
      v.onModelLoaded(async (detail) => {
        // Synchronous, before any await: the index must have the model now.
        let selectError = null;
        try { v.setSelection(guids); } catch (e) { selectError = e.message; }
        const selected = v.getSelection().length;
        const rows = await v.getObjects();
        resolve({ detail, selectError, selected, rows });
      });
    });
    const sourceId = await v.addFile(new File([bytes], 'georef-a.ifcview'));
    const r = await loaded;
    return {
      before,
      sourceId,
      eventSource: r.detail.sourceId,
      selectError: r.selectError,
      selected: r.selected,
      rows: r.rows.length,
      guidsInRows: guids.filter((g) => r.rows.some((o) => o.guid === g && o.sourceId === sourceId)).length,
    };
  }, GUIDS);

  expect(seen.before).toBe(0);
  expect(seen.eventSource).toBe(seen.sourceId);
  expect(seen.selectError).toBeNull();
  expect(seen.selected).toBe(GUIDS.length);
  expect(seen.rows).toBeGreaterThan(0);
  expect(seen.guidsInRows).toBe(GUIDS.length);
  expect(errors, errors.join('\n')).toEqual([]);
});
