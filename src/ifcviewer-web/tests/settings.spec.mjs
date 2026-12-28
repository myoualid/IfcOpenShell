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
    v.setSky({ enabled: true, zenith: '#0000ff', horizon: '#00ff00', ground: '#ff0000', haze: 250 });
    out.sky = v.getSky();
    v.setGround({ enabled: true, height: 3, extent: 2, opacity: 0.4 });
    out.ground = v.getGround();
    v.setGround({ height: null });
    out.groundNull = v.getGround().height;
    v.setDetail({ simpleRadius: 0 });
    out.detail = v.getDetail();
    v.setShadows({ enabled: true, resolution: 2048, strength: 0.6, softness: 2, normalBias: 0.1,
                   viewExtent: 3, viewMin: 50, viewDepth: 500, sunRadius: 0.5 });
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
  expect(r.sky).toEqual({ enabled: true, zenith: '#0000ff', horizon: '#00ff00', ground: '#ff0000', haze: 250 });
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
  expect(r.shadows.sunRadius).toBeCloseTo(0.5);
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
    v.streamShapes(sessionModelId, [null, new Float32Array([...tilt, ...tilt, ...tilt, ...tilt]), new Float32Array([1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0])].map((normals, i) => ({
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
    for (const [name, i] of [['none', 0], ['tilted', 1], ['along', 2]]) for (const smoothNormals of [false, true]) {
      v.showAll();
      v.hide(rows.filter((row, k) => k !== i).map((row) => row.objectId));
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
  expect(r.alongSmooth).toBe(r.noneFlat);  // no normal of this face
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

// Under a sun with a size, the edge of a shadow is wide where the thing that
// casts it is high above the floor, and sharp where it is close.
test('a sun radius softens a shadow with the distance it falls', async ({ page }) => {
  await page.goto('/scripting.html');
  await page.waitForFunction(() => !!(window.viewer && window.viewer.isLive()), null, { timeout: 30_000 });
  const r = await page.evaluate(async () => {
    const v = window.viewer, PLACE = new Float64Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    const plate = (name, i, x0, x1, half, z) => ({
      geometryId: name, verts: new Float64Array([x0, -half, z, x1, -half, z, x1, half, z, x0, half, z]),
      faces: new Int32Array([0, 1, 2, 0, 2, 3]), materialIds: new Int32Array(2), materials: new Float32Array([0.6, 0.6, 0.6, 1]),
      placement: PLACE, id: i, guid: '000000000000000000000' + i, name, type: 'IfcSlab',
    });
    const { sessionModelId } = v.streamBegin({ name: 'plates' });
    v.streamShapes(sessionModelId, [plate('floor', 1, -10, 10, 10, 0), plate('low', 2, -8, -3, 4, 0.3), plate('high', 3, 3, 8, 4, 8)]);
    await v.streamEnd(sessionModelId);
    const rows = await v.getObjects(), id = (name) => rows.find((o) => o.name === name).objectId;
    v.setShading({ keyDir: [0, 0, 1] });
    v.setCamera({ target: [0, 0, 0], distance: 24, yaw: 0, pitch: 89, ortho: true });
    // How many pixels of a row across the shadow's inner edge are half lit.
    const edge = async (name, sunRadius) => {
      v.showAll();
      v.hide([id(name === 'low' ? 'high' : 'low')]);
      v.setShadows({ enabled: true, resolution: 4096, strength: 1, softness: 1, sunRadius });
      v.setSectionPlanes([]);
      for (let f = 0; f < 10; ++f) await new Promise((resolve) => requestAnimationFrame(resolve));
      const bitmap = await createImageBitmap(await v.snapshot({ width: 1024, height: 256 }));
      const ctx = new OffscreenCanvas(1024, 256).getContext('2d');
      ctx.drawImage(bitmap, 0, 0);
      const d = ctx.getImageData(0, 60, 1024, 136).data, mean = [];
      for (let x = 0; x < 1024; ++x) { let s = 0; for (let y = 0; y < 136; ++y) s += d[(y * 1024 + x) * 4 + 1]; mean.push(s / 136); }
      return mean;
    };
    return { lowSharp: await edge('low', 0), lowSoft: await edge('low', 2), highSharp: await edge('high', 0), highSoft: await edge('high', 2) };
  });
  // The camera looks straight down, so the plate hides its own shadow but for the
  // soft rim that comes out from under it.
  const apart = (a, b) => a.filter((x, i) => Math.abs(x - b[i]) > 1.5).length;
  const low = apart(r.lowSharp, r.lowSoft), high = apart(r.highSharp, r.highSoft);
  expect(high, JSON.stringify({ low, high })).toBeGreaterThan(4);
  expect(high).toBeGreaterThan(low * 3);
});

// The ground far behind the model lies past the end of the shadow map, where
// nothing casts: a sun with a size leaves it as lit as a sharp one.
test('a soft sun leaves the ground past the shadow map lit', async ({ page }) => {
  await page.goto('/scripting.html');
  await page.waitForFunction(() => !!(window.viewer && window.viewer.isLive()), null, { timeout: 30_000 });
  const dark = await page.evaluate(async () => {
    const v = window.viewer;
    const { sessionModelId } = v.streamBegin({ name: 'box' });
    v.streamShapes(sessionModelId, [{
      geometryId: 'box', verts: new Float64Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0, 0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1]),
      faces: new Int32Array([0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7]),
      materialIds: new Int32Array(12), materials: new Float32Array([0.8, 0.8, 0.8, 1]),
      placement: new Float64Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
      id: 1, guid: '0000000000000000000001', name: 'Box', type: 'IfcWall',
    }]);
    await v.streamEnd(sessionModelId);
    v.setBackground('#ffffff');
    v.setGridVisible(false);
    v.setGround({ enabled: true, extent: 20, opacity: 1 });
    v.setShading({ keyDir: [-0.5, -0.62, 0.78] });
    v.setCamera({ target: [0.5, 0.5, 0], distance: 12, yaw: 0, pitch: 89, ortho: true });
    const covered = async (sunRadius) => {
      v.setShadows({ enabled: true, resolution: 2048, strength: 1, softness: 2, sunRadius });
      for (let f = 0; f < 10; ++f) await new Promise((resolve) => requestAnimationFrame(resolve));
      const bitmap = await createImageBitmap(await v.snapshot({ width: 256, height: 256 }));
      const ctx = new OffscreenCanvas(256, 256).getContext('2d');
      ctx.drawImage(bitmap, 0, 0);
      const d = ctx.getImageData(0, 0, 256, 256).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i + 1] < 250) ++n;
      return n;
    };
    return { sharp: await covered(0), soft: await covered(0.5) };
  });
  expect(dark.sharp).toBeGreaterThan(100);
  expect(dark.soft, JSON.stringify(dark)).toBeLessThan(dark.sharp * 1.05);
});

// Haze takes a far surface to the horizon colour and leaves a near one, with the
// sky on or off.
test('haze fades a far surface into the horizon, also without a sky', async ({ page }) => {
  await page.goto('/scripting.html');
  await page.waitForFunction(() => !!(window.viewer && window.viewer.isLive()), null, { timeout: 30_000 });
  const r = await page.evaluate(async () => {
    const v = window.viewer;
    const { sessionModelId } = v.streamBegin({ name: 'floor' });
    v.streamShapes(sessionModelId, [{
      geometryId: 'floor', verts: new Float64Array([-50, -50, 0, 50, -50, 0, 50, 50, 0, -50, 50, 0]),
      faces: new Int32Array([0, 1, 2, 0, 2, 3]), materialIds: new Int32Array(2),
      materials: new Float32Array([0.5, 0.5, 0.5, 1]),
      placement: new Float64Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
      id: 1, guid: '0000000000000000000001', name: 'Floor', type: 'IfcSlab',
    }]);
    await v.streamEnd(sessionModelId);
    v.setShading({ linear: true });
    const colour = async (distance, sky) => {
      v.setCamera({ target: [0, 0, 0], distance, yaw: 0, pitch: 60 });
      v.setSky({ enabled: false, horizon: '#ff0000', haze: 0, ...sky });
      for (let f = 0; f < 10; ++f) await new Promise((resolve) => requestAnimationFrame(resolve));
      const bitmap = await createImageBitmap(await v.snapshot({ width: 32, height: 32 }));
      const ctx = new OffscreenCanvas(32, 32).getContext('2d');
      ctx.drawImage(bitmap, 0, 0);
      return Array.from(ctx.getImageData(16, 16, 1, 1).data.slice(0, 3));
    };
    return { clear: await colour(60, {}), far: await colour(60, { haze: 20 }), near: await colour(1, { haze: 20 }), sky: await colour(60, { haze: 20, enabled: true }) };
  });
  const red = ([r, g]) => r - g;
  expect(red(r.clear)).toBeLessThan(10);
  expect(red(r.near)).toBeLessThan(20);
  expect(red(r.far)).toBeGreaterThan(80);
  expect(r.sky).toEqual(r.far);
});

// A pattern breaks up a plain surface in linear light, and no two of them look
// the same. Without linear light it does nothing.
test('each surface pattern draws a surface of its own', async ({ page }) => {
  await page.goto('/scripting.html');
  await page.waitForFunction(() => !!(window.viewer && window.viewer.isLive()), null, { timeout: 30_000 });
  const patterns = ['grass', 'asphalt', 'concrete', 'earth', 'foliage', 'gravel'];
  const r = await page.evaluate(async (patterns) => {
    const v = window.viewer;
    const { sessionModelId } = v.streamBegin({ name: 'floor' });
    v.streamShapes(sessionModelId, [{
      geometryId: 'floor', verts: new Float64Array([-2, -2, 0, 2, -2, 0, 2, 2, 0, -2, 2, 0]),
      faces: new Int32Array([0, 1, 2, 0, 2, 3]), materialIds: new Int32Array(2),
      materials: new Float32Array([0.5, 0.5, 0.5, 1]),
      placement: new Float64Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
      id: 1, guid: '0000000000000000000001', name: 'Floor', type: 'IfcSlab',
    }]);
    await v.streamEnd(sessionModelId);
    v.setCamera({ target: [0, 0, 0], distance: 0.6, yaw: 0, pitch: 60 });
    const [{ objectId }] = await v.getObjects();
    const look = async (pattern) => {
      v.setMaterial(objectId, pattern ? { pattern } : null);
      for (let i = 0; i < 10; ++i) await new Promise((resolve) => requestAnimationFrame(resolve));
      const bitmap = await createImageBitmap(await v.snapshot({ width: 128, height: 128 }));
      const ctx = new OffscreenCanvas(128, 128).getContext('2d');
      ctx.drawImage(bitmap, 0, 0);
      return Array.from(ctx.getImageData(44, 44, 40, 40).data).filter((_, i) => i % 4 === 1);
    };
    const out = { flat: await look('gravel') };
    v.setShading({ linear: true });
    out.plain = await look(null);
    for (const name of patterns) out[name] = await look(name);
    try { v.setMaterial(objectId, { pattern: 'lava' }); } catch (e) { out.unknown = e.message; }
    return out;
  }, patterns);
  const spread = (a) => Math.max(...a) - Math.min(...a);
  const apart = (a, b) => a.reduce((sum, x, i) => sum + Math.abs(x - b[i]), 0) / a.length;
  expect(spread(r.flat)).toBeLessThan(4);
  expect(spread(r.plain)).toBeLessThan(4);
  for (const name of patterns) {
    // Leaves are drawn by the light that comes through them, not by a grain.
    if (name === 'foliage') expect(apart(r.foliage, r.plain)).toBeGreaterThan(1);
    else expect(spread(r[name]), name).toBeGreaterThan(spread(r.plain) + 4);
    for (const other of patterns) if (other !== name) expect(apart(r[name], r[other]), `${name} and ${other}`).toBeGreaterThan(1);
  }
  expect(r.unknown).toContain('unknown pattern');
});

// Without linear light, and on a clay surface, no pattern changes the picture.
test('surface patterns leave other looks alone', async ({ page }) => {
  await page.goto('/scripting.html');
  await page.waitForFunction(() => !!(window.viewer && window.viewer.isLive()), null, { timeout: 30_000 });
  const r = await page.evaluate(async () => {
    const v = window.viewer;
    const { sessionModelId } = v.streamBegin({ name: 'floor' });
    v.streamShapes(sessionModelId, [{
      geometryId: 'floor', verts: new Float64Array([-2, -2, 0, 2, -2, 0, 2, 2, 0, -2, 2, 0]),
      faces: new Int32Array([0, 1, 2, 0, 2, 3]), materialIds: new Int32Array(2),
      materials: new Float32Array([0.5, 0.5, 0.5, 1]),
      placement: new Float64Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
      id: 1, guid: '0000000000000000000001', name: 'Floor', type: 'IfcSlab',
    }]);
    await v.streamEnd(sessionModelId);
    v.setCamera({ target: [0, 0, 0], distance: 0.6, yaw: 0, pitch: 60 });
    const [{ objectId }] = await v.getObjects(), out = [];
    for (const shading of [{ surface: 'color', linear: false }, { surface: 'clay', linear: true }]) {
      v.setShading({ keyDir: [1, 0, 0.3], ...shading });
      for (const pattern of [null, 'foliage', 'gravel']) {
        v.setMaterial(objectId, pattern ? { pattern } : null);
        for (let f = 0; f < 10; ++f) await new Promise((resolve) => requestAnimationFrame(resolve));
        const bitmap = await createImageBitmap(await v.snapshot({ width: 64, height: 64 }));
        const ctx = new OffscreenCanvas(64, 64).getContext('2d');
        ctx.drawImage(bitmap, 0, 0);
        out.push(Array.from(ctx.getImageData(32, 32, 1, 1).data.slice(0, 3)).join());
      }
    }
    return out;
  });
  expect(r[1]).toBe(r[0]);
  expect(r[2]).toBe(r[0]);
  expect(r[4]).toBe(r[3]);
  expect(r[5]).toBe(r[3]);
});
