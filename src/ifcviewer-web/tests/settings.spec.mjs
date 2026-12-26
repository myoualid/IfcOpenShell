// This file was generated with the assistance of an AI coding tool.
import { test, expect } from '@playwright/test';

// The settings groups round-trip through the wasm: a set changes only the
// fields it names, `true` / `false` set `enabled`, colours come back as hex,
// and a bad enum name throws.
test('settings groups round-trip', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/scripting.html');
  await page.waitForFunction(() => !!(window.viewer && window.viewer.isLive()), null, { timeout: 30_000 });

  const r = await page.evaluate(() => {
    const v = window.viewer;
    const out = {};
    const s0 = v.getShading();
    v.setShading({ surface: 'clay', baseColor: '#336699', linear: true, exposure: 1.5, toneMap: 'agx',
                   keyDir: [0, 0, 1], key: 0.75, sky: '#ffffff', smoothNormals: true,
                   keyColor: '#ffcc99', contrast: 1.25, saturation: 0.5 });
    out.shading = v.getShading();
    out.shadingKept = { fillDir: s0.fillDir, fill: s0.fill, ambient: s0.ambient, ground: s0.ground };
    v.setShading({ keyDir: null });
    out.keyDirAfterNull = v.getShading().keyDir;
    try { v.setShading({ toneMap: 'filmic' }); out.badEnum = null; } catch (e) { out.badEnum = e.message; }

    v.setEdges({ mode: 'feature', color: '#ff0000', opacity: 0.5, width: 2, creaseAngle: 40, antialias: false });
    out.edges = v.getEdges();
    v.setAmbientOcclusion(true);
    v.setAmbientOcclusion({ radius: 2, intensity: 0.5 });
    out.ao = v.getAmbientOcclusion();
    v.setSky({ enabled: true, zenith: '#0000ff', horizon: '#00ff00', ground: '#ff0000' });
    out.sky = v.getSky();
    v.setGround({ enabled: true, height: 3, extent: 2, opacity: 0.4 });
    out.ground = v.getGround();
    v.setGround({ height: null });
    out.groundNull = v.getGround().height;
    v.setDetail({ simpleRadius: 0 });
    out.detail = v.getDetail();
    v.setShadows({ enabled: true, resolution: 2048, strength: 0.6, softness: 2, normalBias: 0.1,
                   viewExtent: 3, viewMin: 50, viewDepth: 500 });
    out.shadows = v.getShadows();
    v.setShadows(false);
    out.shadowsOff = v.getShadows();
    out.sun = v.setSun({ latitude: 50, longitude: 4, date: '2026-06-21T12:00:00Z', trueNorth: [1, 0] });
    out.sunKey = v.getShading().keyDir;
    return out;
  });

  const near = (a, b) => a.forEach((x, i) => expect(x).toBeCloseTo(b[i], 4));
  expect(r.shading).toMatchObject({ surface: 'clay', baseColor: '#336699', linear: true, exposure: 1.5,
                                    toneMap: 'agx', key: 0.75, sky: '#ffffff', smoothNormals: true,
                                    keyColor: '#ffcc99', contrast: 1.25, saturation: 0.5 });
  near(r.shading.keyDir, [0, 0, 1]);
  expect(r.shading).toMatchObject(r.shadingKept);
  near(r.keyDirAfterNull, [0, 0, 1]);
  expect(r.badEnum).toContain('toneMap');
  expect(r.edges).toMatchObject({ enabled: true, mode: 'feature', color: '#ff0000', opacity: 0.5,
                                  width: 2, creaseAngle: 40, antialias: false });
  expect(r.ao).toMatchObject({ enabled: true, radius: 2, intensity: 0.5 });
  expect(r.sky).toEqual({ enabled: true, zenith: '#0000ff', horizon: '#00ff00', ground: '#ff0000' });
  expect(r.ground.enabled).toBe(true);
  expect(r.ground.height).toBeCloseTo(3);
  expect(r.ground.extent).toBeCloseTo(2);
  expect(r.ground.opacity).toBeCloseTo(0.4);
  expect(r.groundNull).toBeNull();
  expect(r.detail).toEqual({ minRadius: 3, movingMinRadius: 15, simpleRadius: 0, resolution: 1 });
  expect(r.shadows.enabled).toBe(true);
  expect(r.shadows.viewExtent).toBeCloseTo(3);
  expect(r.shadows.viewMin).toBeCloseTo(50);
  expect(r.shadows.viewDepth).toBeCloseTo(500);
  expect(r.shadows.strength).toBeCloseTo(0.6);
  expect(r.shadowsOff.enabled).toBe(false);
  expect(r.shadowsOff.strength).toBeCloseTo(0.6);
  near(r.sunKey, r.sun.direction);
  expect(r.sun.elevation).toBeGreaterThan(50);
  expect(errors, errors.join('\n')).toEqual([]);
});

// Technical and clay replace the model's colour and its opacity: a glass pane
// reads as a lit surface, not as the background behind it. A colour set with
// setColor keeps its own opacity.
test('technical and clay draw a translucent model opaque', async ({ page }) => {
  await page.goto('/scripting.html');
  await page.waitForFunction(() => !!(window.viewer && window.viewer.isLive()), null, { timeout: 30_000 });
  const centre = await page.evaluate(async () => {
    const v = window.viewer;
    v.setBackground('#ff0000');
    const verts = new Float64Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0, 0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1]);
    const faces = new Int32Array([0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4,
      1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7]);
    const { sessionModelId } = v.streamBegin({ name: 'glass' });
    v.streamShapes(sessionModelId, [{
      geometryId: 'glass', verts, faces, materialIds: new Int32Array(12),
      materials: new Float32Array([0.8, 1, 1, 0.2]),
      placement: new Float64Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
      id: 1, guid: '0000000000000000000001', name: 'Glass', type: 'IfcWindow',
    }]);
    await v.streamEnd(sessionModelId);
    v.viewAll();
    const pixel = async () => {
      for (let i = 0; i < 10; ++i) await new Promise((resolve) => requestAnimationFrame(resolve));
      const bitmap = await createImageBitmap(await v.snapshot({ width: 64, height: 64 }));
      const ctx = new OffscreenCanvas(64, 64).getContext('2d');
      ctx.drawImage(bitmap, 0, 0);
      return Array.from(ctx.getImageData(32, 32, 1, 1).data.slice(0, 3));
    };
    const out = { shaded: await pixel() };
    v.setRenderMode('clay');
    out.clay = await pixel();
    v.setRenderMode('technical');
    out.technical = await pixel();
    return out;
  });
  // shaded: the red background shows through; clay and technical: a grey surface
  expect(centre.shaded[0] - centre.shaded[1]).toBeGreaterThan(60);
  for (const mode of ['clay', 'technical']) {
    expect(Math.abs(centre[mode][0] - centre[mode][1]), mode).toBeLessThan(25);
  }
});

// Normals that come with a shape round off its light. A shape without them keeps
// the light of its own faces.
test('smooth normals light a shape that has them, and leave another alone', async ({ page }) => {
  await page.goto('/scripting.html');
  await page.waitForFunction(() => !!(window.viewer && window.viewer.isLive()), null, { timeout: 30_000 });
  const r = await page.evaluate(async () => {
    const v = window.viewer, tilt = [Math.SQRT1_2, 0, Math.SQRT1_2];
    const { sessionModelId } = v.streamBegin({ name: 'floors' });
    v.streamShapes(sessionModelId, [null, new Float32Array([...tilt, ...tilt, ...tilt, ...tilt])].map((normals, i) => ({
      geometryId: 'floor' + i, verts: new Float64Array([-2, -2, 0, 2, -2, 0, 2, 2, 0, -2, 2, 0]), normals,
      faces: new Int32Array([0, 1, 2, 0, 2, 3]), materialIds: new Int32Array(2),
      materials: new Float32Array([0.5, 0.5, 0.5, 1]),
      placement: new Float64Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
      id: i + 1, guid: '000000000000000000000' + (i + 1), name: 'Floor ' + i, type: 'IfcSlab',
    })));
    const out = {};
    try { v.streamShapes(sessionModelId, [{ geometryId: 'bad', verts: new Float64Array(9), normals: new Float32Array(3), faces: new Int32Array(3), materialIds: new Int32Array(1), materials: new Float32Array(4), placement: new Float64Array(16) }]); } catch (e) { out.short = e.message; }
    await v.streamEnd(sessionModelId);
    v.setCamera({ target: [0, 0, 0], distance: 1, yaw: 0, pitch: 60 });
    const rows = (await v.getObjects()).sort((a, b) => a.name.localeCompare(b.name));
    for (const [name, i] of [['none', 0], ['tilted', 1]]) for (const smoothNormals of [false, true]) {
      v.showAll();
      v.hide([rows[1 - i].objectId]);
      v.setShading({ keyDir: [0, 0, 1], smoothNormals });
      for (let f = 0; f < 10; ++f) await new Promise((resolve) => requestAnimationFrame(resolve));
      const bitmap = await createImageBitmap(await v.snapshot({ width: 32, height: 32 }));
      const ctx = new OffscreenCanvas(32, 32).getContext('2d');
      ctx.drawImage(bitmap, 0, 0);
      out[name + (smoothNormals ? 'Smooth' : 'Flat')] = ctx.getImageData(16, 16, 1, 1).data[1];
    }
    return out;
  });
  expect(r.noneSmooth).toBe(r.noneFlat);
  expect(r.tiltedFlat).toBe(r.noneFlat);
  expect(r.tiltedSmooth).toBeLessThan(r.tiltedFlat - 5);
  expect(r.short).toContain('one normal per vertex');
});

// Half the resolution draws half the pixels on each side, and a point of the
// page still picks what is drawn there.
test('a lower resolution keeps the picture and the picking in place', async ({ page }) => {
  await page.goto('/scripting.html');
  await page.waitForFunction(() => !!(window.viewer && window.viewer.isLive()), null, { timeout: 30_000 });
  // The page starts empty; the sample comes in through its button.
  await page.waitForFunction(() => document.getElementById('sample-btn').onclick, null, { timeout: 30_000 });
  await page.click('#sample-btn');
  await page.waitForFunction(() => window.viewer.modelCount() > 0, null, { timeout: 30_000 });
  const r = await page.evaluate(async () => {
    const v = window.viewer, c = v.canvas(), box = c.getBoundingClientRect(), frame = () => new Promise(requestAnimationFrame);
    v.viewAll();
    const settle = async () => { for (let i = 0; i < 30; i++) { v.requestRedraw(); await frame(); } };
    await settle();
    const at = [];
    for (let i = 1; i < 10; i++) for (let j = 1; j < 10; j++) at.push([box.width * i / 10, box.height * j / 10]);
    const pick = async () => { const out = []; for (const p of at) { const h = await v.pickSurface(...p); out.push(h && h.point); } return out; };
    const full = { w: c.width, h: c.height, hits: await pick() };
    v.setDetail({ resolution: 0.5 });
    await settle();
    const half = { w: c.width, h: c.height, hits: await pick() };
    v.setDetail({ resolution: 1 });
    await settle();
    return { full, half, back: c.width };
  });
  expect(Math.abs(r.half.w - r.full.w / 2)).toBeLessThanOrEqual(1);
  expect(Math.abs(r.half.h - r.full.h / 2)).toBeLessThanOrEqual(1);
  expect(r.back).toBe(r.full.w);
  const both = r.full.hits.map((p, i) => [p, r.half.hits[i]]).filter(([a, b]) => a && b);
  expect(both.length).toBeGreaterThan(5);
  // Rays half a pixel apart, on the same surface for nearly all of them.
  const apart = both.map(([a, b]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])).sort((x, y) => x - y);
  expect(apart[apart.length >> 1]).toBeLessThan(0.2);
});

// A picture taken right after a setting shows it, with no frame drawn before.
test('a snapshot has the look that was just set', async ({ page }) => {
  await page.goto('/scripting.html');
  await page.waitForFunction(() => !!(window.viewer && window.viewer.isLive()), null, { timeout: 30_000 });
  const [first, second] = await page.evaluate(async () => {
    const v = window.viewer;
    v.setSky({ enabled: false });
    const { sessionModelId } = v.streamBegin({ name: 'floor' });
    v.streamShapes(sessionModelId, [{
      geometryId: 'floor', verts: new Float64Array([-2, -2, 0, 2, -2, 0, 2, 2, 0, -2, 2, 0]),
      faces: new Int32Array([0, 1, 2, 0, 2, 3]), materialIds: new Int32Array(2),
      materials: new Float32Array([0.3, 0.6, 0.3, 1]),
      placement: new Float64Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
      id: 1, guid: '0000000000000000000001', name: 'Floor', type: 'IfcSlab',
    }]);
    await v.streamEnd(sessionModelId);
    v.setCamera({ target: [0, 0, 0], distance: 1, yaw: 0, pitch: 60 });
    // On the GPU first: then the snapshot is all that comes after the setting.
    const there = () => { const set = v.stats()?.workingSet; return set?.chunks > 0 && set.chunksMissing === 0; };
    while (!there()) await new Promise((done) => setTimeout(done, 20));
    v.setShading({ linear: true, saturation: 0 });
    const colour = async () => {
      const bitmap = await createImageBitmap(await v.snapshot({ width: 32, height: 32 }));
      const ctx = new OffscreenCanvas(32, 32).getContext('2d');
      ctx.drawImage(bitmap, 0, 0);
      return Array.from(ctx.getImageData(16, 16, 1, 1).data.slice(0, 3));
    };
    return [await colour(), await colour()];
  });
  expect(first).toEqual(second);
  expect(Math.max(...first) - Math.min(...first), 'grey').toBeLessThan(4);
});
