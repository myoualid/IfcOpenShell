// This file was generated with the assistance of an AI coding tool.
// Open a built page in headless Chromium; print a JSON line with the result.
import { chromium } from 'playwright';

const url = process.argv[2];
const browser = await chromium.launch();
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (error) => errors.push(String(error)));
page.on('console', (message) => {
  if (message.type() === 'error' || message.type() === 'warning') errors.push(`${message.type()}: ${message.text()}`);
});
let outcome;
try {
  await page.goto(url);
  await page.waitForFunction(() => window.__result || window.__error, null, { timeout: 120000 });
  outcome = await page.evaluate(() => ({ result: window.__result ?? null, error: window.__error ?? null }));
} catch (error) {
  outcome = { result: null, error: String(error) };
}
await browser.close();
console.log(JSON.stringify({ ...outcome, console: errors.slice(0, 10) }));
