// This file was generated with the assistance of an AI coding tool.
import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Each render feature on the sample (half of it translucent): the canvas
// must change and the GPU must report no error. FEATURES_OUT=<dir> also
// writes each picture as a PNG, to compare two builds pixel by pixel.
const LOOKS = {
  plain: {},
  oit: { oit: true },
  ao: { ao: { enabled: true, radius: 1.5, intensity: 1 } },
  shadows: { shadows: { enabled: true, resolution: 2048, strength: 0.8 }, ground: { enabled: true } },
  shadowsView: { shadows: { enabled: true, viewExtent: 2, viewMin: 20 } },
  sky: { sky: { enabled: true } },
  edgesFeature: { edges: { enabled: true, mode: 'feature', color: '#202020', width: 2 } },
  edgesDepth: { edges: { enabled: true, mode: 'depth' } },
  clayAgx: { shading: { surface: 'clay', toneMap: 'agx', exposure: 1.3 } },
  technicalAces: { shading: { surface: 'technical', toneMap: 'aces' } },
  xray: { mode: 'xray' },
  everything: {
    oit: true, ao: { enabled: true }, shadows: { enabled: true }, ground: { enabled: true },
    sky: { enabled: true }, edges: { enabled: true, mode: 'feature' }, shading: { toneMap: 'agx' },
  },
};

test('render features change the picture without GPU errors', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = [];
  page.on('console', (m) => { if (/Uncaptured WebGPU error|is invalid/i.test(m.text())) errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/scripting.html');
  await page.waitForFunction(() => !!(window.viewer && window.viewer.isLive()), null, { timeout: 30_000 });
  await page.waitForFunction(() => document.getElementById('sample-btn').onclick, null, { timeout: 30_000 });
  await page.click('#sample-btn');
  await page.waitForFunction(() => {
    const v = window.viewer, p = v.modelProgress(0);
    return v.modelCount() > 0 && p.total > 0 && p.resident === p.total;
  }, null, { timeout: 30_000 });

  await page.evaluate(async () => {
    const rows = await window.viewer.getObjects();
    window.viewer.setColor(rows.filter((r, i) => i % 2).map((r) => r.objectId), '#6080ff80');
  });

  const out = process.env.FEATURES_OUT;
  if (out) mkdirSync(out, { recursive: true });
  const shots = {};
  for (const [name, look] of Object.entries(LOOKS)) {
    await page.evaluate(async (look) => {
      const v = window.viewer;
      v.setRenderMode(look.mode || 'shaded');
      v.setOrderIndependentTransparency(!!look.oit);
      v.setAmbientOcclusion({ enabled: false, ...look.ao });
      v.setShadows({ enabled: false, resolution: 4096, strength: 0.85, softness: 1.5, normalBias: 0,
                     viewExtent: 0, viewMin: 30, viewDepth: 0, ...look.shadows });
      v.setGround({ enabled: false, height: null, ...look.ground });
      v.setSky({ enabled: false, ...look.sky });
      v.setEdges({ enabled: false, mode: 'depth', ...look.edges });
      v.setShading({ surface: 'color', toneMap: 'none', exposure: 1, ...look.shading });
      v.setCamera({ yaw: 35, pitch: 25 });
      v.viewAll();
      for (let i = 0; i < 4; i++) await new Promise((r) => requestAnimationFrame(r));
      await new Promise((r) => setTimeout(r, 400));
    }, look);
    const png = await page.locator('#viewer-canvas').screenshot();
    shots[name] = png.toString('base64');
    if (out) writeFileSync(join(out, name + '.png'), png);
  }
  for (const name of Object.keys(LOOKS)) {
    if (name !== 'plain') expect(shots[name], name + ' looks the same as plain').not.toBe(shots.plain);
  }
  expect(errors, errors.join('\n')).toEqual([]);
});
