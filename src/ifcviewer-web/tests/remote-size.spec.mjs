// This file was generated with the assistance of an AI coding tool.
import { statSync } from 'node:fs';
import { test, expect } from '@playwright/test';

// addUrl has to know the size of a file, because the end of an .ifcview says
// what is in it. With a wrong size the model never arrives, without an error.
const size = statSync(new URL('../sample.ifcview', import.meta.url)).size;

test.beforeEach(async ({ page }) => {
  await page.goto('/scripting.html');
  await page.waitForFunction(() => !!(window.viewer && window.viewer.isLive()), null,
    { timeout: 30_000 });
});

const add = (page, url, options) => page.evaluate(async ([url, options]) => {
  const v = window.viewer;
  if (options?.otherOrigin) url = `http://127.0.0.1:${location.port}${url}`;
  const loaded = new Promise((resolve, reject) => {
    const off = v.onModelLoaded(() => { off(); resolve(); });
    setTimeout(() => reject(new Error('the model did not arrive')), 30_000);
  });
  await v.addUrl(url, { replace: true, cache: options?.cache });
  await loaded;
  return { size: await IfcViewer.sizeUrl(url), objects: (await v.getObjects()).length };
}, [url, options]);

for (const [name, url, options] of [
  ['a server that compresses files', '/sample.ifcview?packed'],
  ['such a server on another origin', '/sample.ifcview?packed', { otherOrigin: true }],
  ['a server that sends the whole file for a range', '/sample.ifcview?whole'],
]) {
  test(`addUrl opens a model from ${name}`, async ({ page }) => {
    const plain = await add(page, '/sample.ifcview');
    expect(plain.size).toBe(size);
    expect(plain.objects).toBeGreaterThan(0);
    expect(await add(page, url, options)).toEqual(plain);
  });
}

test('the local copy of a compressed file is complete', async ({ page }) => {
  const url = '/sample.ifcview?packed';
  await page.evaluate(() => window.viewer.clearCache());
  await add(page, url, { cache: true });
  await expect.poll(() => page.evaluate(async () => (await window.viewer.cacheInfo()).entries
    .map(({ size, cachedBytes, complete }) => ({ size, cachedBytes, complete }))), { timeout: 20_000 })
    .toEqual([{ size, cachedBytes: size, complete: true }]);

  // The next visit reads it from there.
  const ranges = [];
  page.on('request', (request) => {
    if (request.method() === 'GET' && request.headers()['range']) ranges.push(request.url());
  });
  await page.reload();
  await page.waitForFunction(() => !!(window.viewer && window.viewer.isLive()), null,
    { timeout: 30_000 });
  const loaded = page.evaluate(() => new Promise((resolve) => {
    const off = window.viewer.onModelLoaded(() => { off(); resolve(true); });
  }));
  await page.evaluate((url) => window.viewer.addUrl(url, { replace: true, cache: true }), url);
  expect(await loaded).toBe(true);
  expect(ranges).toEqual([]);
});
