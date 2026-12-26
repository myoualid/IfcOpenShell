import { test, expect } from '@playwright/test';

// Viewport snapshot API (web/ifcviewer.js). Driven against the real GPU
// through /scripting.html so captureViewport can hide overlays, read the
// presented canvas, and restore the previous grid/gizmo state.

async function open(page) {
  const errors = [];
  page.on('console', (msg) => {
    const t = msg.text();
    if (/Uncaptured WebGPU error|is invalid|Not enough memory left/i.test(t)) errors.push(t);
  });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

  await page.goto('/scripting.html');
  await page.waitForFunction(() => !!(window.viewer && window.viewer.isLive()), null,
    { timeout: 30_000 });
  await page.waitForFunction(() => {
    const v = window.viewer;
    const p = v.modelProgress(0);
    return v.modelCount() > 0 && p.total > 0 && p.resident === p.total;
  }, null, { timeout: 30_000 });
  await page.waitForTimeout(500);
  return errors;
}

test('captureViewport returns a PNG and restores overlays', async ({ page }) => {
  const errors = await open(page);

  const result = await page.evaluate(async () => {
    const before = {
      grid: window.viewer.gridVisible(),
      axes: window.viewer.worldAxesVisible(),
      gizmos: window.viewer.orientationGizmosVisible(),
    };
    const shot = await window.viewer.captureViewport({ transparent: false });
    const header = Array.from(new Uint8Array(await shot.blob.slice(0, 8).arrayBuffer()));
    return {
      before,
      after: {
        grid: window.viewer.gridVisible(),
        axes: window.viewer.worldAxesVisible(),
        gizmos: window.viewer.orientationGizmosVisible(),
      },
      type: shot.blob.type,
      size: shot.blob.size,
      width: shot.width,
      height: shot.height,
      transparent: shot.transparent,
      header,
    };
  });

  expect(result.header, 'PNG signature').toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
  expect(result.size, 'snapshot should contain scene pixels').toBeGreaterThan(1000);
  expect(result.width).toBeGreaterThan(0);
  expect(result.height).toBeGreaterThan(0);
  expect(result.transparent).toBe(false);
  expect(result.after, 'overlays must be restored after capture').toEqual(result.before);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('showSnapshotPreview opens a floating panel with a save action', async ({ page }) => {
  const errors = await open(page);

  await page.evaluate(() => window.viewer.showSnapshotPreview());
  const panel = page.locator('.ifcv-snapshot-panel');
  await expect(panel).toBeVisible();
  await expect(panel.locator('img')).toHaveAttribute('src', /data:image\/png/);
  await expect(panel.locator('[data-act=save]')).toBeVisible();
  await expect(panel.locator('input[type=checkbox]')).toBeVisible();

  await panel.locator('header button').click();
  await expect(panel).toHaveCount(0);
  expect(errors, errors.join('\n')).toEqual([]);
});
