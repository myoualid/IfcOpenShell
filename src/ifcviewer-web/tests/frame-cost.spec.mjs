// This file was generated with the assistance of an AI coding tool.
//
// What a frame draws besides the model, on which it depends whether the view stays smooth on a slow GPU: the
// shadow map while the camera moves, the outline of a selection, the ground that catches the shadows, what a
// wall hides, and the looks with lines.
import { test, expect } from '@playwright/test';

const BOX = 36; // vertices

// A large box between many small ones. `drawn` counts the vertices of each pass by its label.
async function open(page) {
  await page.addInitScript(() => {
    const begin = GPUCommandEncoder.prototype.beginRenderPass, draw = GPURenderPassEncoder.prototype.draw;
    const labels = new WeakMap();
    window.drawn = [];
    GPUCommandEncoder.prototype.beginRenderPass = function (options) {
      const pass = begin.call(this, options);
      const entry = { label: options.label, vertices: 0, indexed: [] };
      window.drawn.push(entry);
      labels.set(pass, entry);
      return pass;
    };
    GPURenderPassEncoder.prototype.draw = function (count, ...rest) {
      labels.get(this).vertices += count;
      return draw.call(this, count, ...rest);
    };
    const drawIndexed = GPURenderPassEncoder.prototype.drawIndexed;
    GPURenderPassEncoder.prototype.drawIndexed = function (count, ...rest) {
      labels.get(this).vertices += count;
      labels.get(this).indexed.push(count);
      return drawIndexed.call(this, count, ...rest);
    };
  });
  await page.goto('/scripting.html');
  await page.waitForFunction(() => !!(window.viewer && window.viewer.isLive()), null, { timeout: 30_000 });
  await page.evaluate(async () => {
    const v = window.viewer;
    const box = window.box = (id, name, size, x, y, z = 0, alpha = 1) => ({
      geometryId: name, verts: new Float64Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0, 0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1].map((c) => c * size)),
      faces: new Int32Array([0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7]),
      materialIds: new Int32Array(12), materials: new Float32Array([0.8, 0.8, 0.8, alpha]),
      placement: new Float64Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]),
      id, guid: String(id).padStart(22, '0'), name, type: 'IfcWall',
    });
    const { sessionModelId } = v.streamBegin({ name: 'boxes' });
    const small = Array.from({ length: 200 }, (_, i) => box(i + 2, 'small', 1, 14 + 2 * (i % 10), 2 * Math.floor(i / 10) - 20));
    v.streamShapes(sessionModelId, [box(1, 'large', 8, 0, 0), ...small]);
    await v.streamEnd(sessionModelId);
    window.frames = async (n) => { for (let f = 0; f < n; ++f) await new Promise((resolve) => requestAnimationFrame(resolve)); };
    window.of = (label) => window.drawn.filter((pass) => pass.label === 'ifcviewer-wgpu.' + label).map((pass) => pass.vertices);
    // The vertices of the main pass in each frame, which can be drawn in more than one part.
    window.perFrame = async (n, move) => {
      const all = [];
      for (let i = 1; i <= n; ++i) {
        window.drawn.length = 0;
        move?.(i);
        await window.frames(1);
        all.push(window.of('main_pass').reduce((a, b) => a + b, 0));
      }
      return all;
    };
    v.setCamera({ target: [4, 4, 0], distance: 60, yaw: 30, pitch: 40 });
    await new Promise((resolve) => setTimeout(resolve, 1500));   // at rest: nothing small is left out of the picture
  });
}

test('the small casters wait for the camera to rest', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(async () => {
    const v = window.viewer;
    v.setShadows({ enabled: true, viewExtent: 1.5, viewMin: 20 });
    await window.frames(5);
    const before = window.of('shadow_pass').at(-1);
    window.drawn.length = 0;
    for (let i = 1; i <= 30; ++i) { v.setCamera({ distance: 60 + 2 * i }); await window.frames(1); }
    const moving = window.of('shadow_pass');
    await new Promise((resolve) => setTimeout(resolve, 800));
    return { before, moving, rest: window.of('shadow_pass').at(-1) };
  });
  expect(r.before).toBe(201 * BOX);
  expect(r.moving.length, 'the map follows the zoom').toBeGreaterThan(1);
  expect(Math.max(...r.moving), JSON.stringify(r)).toBe(BOX);
  expect(r.rest).toBe(201 * BOX);
});

test('the outline draws only the selected object', async ({ page }) => {
  await open(page);
  const vertices = await page.evaluate(async () => {
    const v = window.viewer, rows = await v.getObjects();
    window.drawn.length = 0;
    v.setSelection([rows.find((row) => row.name === 'large').objectId]);
    await window.frames(5);
    return window.of('sel_mask_pass').at(-1);
  });
  expect(vertices).toBe(BOX);
});

// The sun stands low, so the shadow of the large box ends 20 m beside it.
test('the ground catches a long shadow to its end', async ({ page }) => {
  await open(page);
  const lit = await page.evaluate(async () => {
    const v = window.viewer, rows = await v.getObjects();
    v.hide(rows.filter((row) => row.name === 'small').map((row) => row.objectId));
    v.setBackground('#ffffff');
    v.setGridVisible(false);
    v.setOriginAxesVisible(false);
    v.setEdges({ enabled: false });
    v.setShading({ keyDir: [1, 0, 0.4] });
    v.setShadows({ enabled: true, resolution: 2048, strength: 1, softness: 1 });
    v.setGround({ enabled: true, extent: 20, opacity: 1 });
    v.setCamera({ target: [0, 4, 0], distance: 60, yaw: 0, pitch: 89, ortho: true });
    await window.frames(10);
    const bitmap = await createImageBitmap(await v.snapshot({ width: 512, height: 512 }));
    const ctx = new OffscreenCanvas(512, 512).getContext('2d');
    ctx.drawImage(bitmap, 0, 0);
    // The darkest pixel around a point of the ground. The picture shows it from above, whatever its axes are.
    const rect = v.canvas().getBoundingClientRect(), a = v.projectWorld([0, 4, 0]), b = v.projectWorld([10, 4, 0]);
    const scale = 512 / rect.height, dir = [(b.x - a.x) / 10 * scale, (b.y - a.y) / 10 * scale];
    return Object.fromEntries([-24, -18, -6, 12].map((x) => {
      const d = ctx.getImageData(Math.round(256 + dir[0] * x) - 1, Math.round(256 + dir[1] * x) - 1, 3, 3).data;
      return [x, d[4 * 4 + 1]];
    }));
  });
  const all = JSON.stringify(lit);
  expect(lit[-6], all).toBeLessThan(240);
  expect(lit[-18], all).toBeLessThan(240);
  expect(lit[-24], all).toBeGreaterThan(250);
  expect(lit[12], all).toBeGreaterThan(250);
});

// A hall around all the boxes: seen from outside, its walls hide them from every side.
async function addHall(page, alpha) {
  await page.evaluate(async (alpha) => {
    const v = window.viewer, { sessionModelId } = v.streamBegin({ name: 'hall' });
    v.streamShapes(sessionModelId, [window.box(900, 'hall', 60, -12, -26, -10, alpha)]);
    await v.streamEnd(sessionModelId);
    v.setGridVisible(false);
    v.setOriginAxesVisible(false);
    v.setDetail({ minRadius: 0, movingMinRadius: 0 });
    v.setCamera({ target: [18, 4, 20], distance: 160, yaw: 30, pitch: 20 });
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }, alpha);
}

for (const [name, alpha] of [['a wall', 1], ['glass', 0.3]]) {
  test(`${name} ${alpha === 1 ? 'hides' : 'does not hide'} what is behind it while the view moves`, async ({ page }) => {
    await open(page);
    await addHall(page, alpha);
    const r = await page.evaluate(async () => {
      const v = window.viewer;
      const moving = (await window.perFrame(40, (i) => v.setCamera({ yaw: 30 + i }))).slice(10);
      await new Promise((resolve) => setTimeout(resolve, 800));
      // At rest it is drawn in full, and the first frame of the next move knows nothing yet.
      const next = await window.perFrame(3, (i) => v.setCamera({ yaw: 70 + i }));
      return { moving, first: Math.max(...next) };
    });
    const all = 202 * BOX;
    if (alpha === 1) expect(Math.max(...r.moving), JSON.stringify(r)).toBeLessThan(10 * BOX);
    else expect(Math.min(...r.moving), JSON.stringify(r)).toBeGreaterThanOrEqual(all);
    expect(r.first, JSON.stringify(r)).toBeGreaterThanOrEqual(all);
  });
}

test('a look with lines draws the model once', async ({ page }) => {
  const errors = [];
  page.on('console', (msg) => { if (/WebGPU error|is invalid/i.test(msg.text())) errors.push(msg.text()); });
  await open(page);
  const r = await page.evaluate(async () => {
    const v = window.viewer, { sessionModelId } = v.streamBegin({ name: 'flush' });
    // Two boxes side by side with their fronts level, and a pane of glass.
    v.streamShapes(sessionModelId, [window.box(901, 'left', 8, 100, 0), window.box(902, 'right', 8, 108, 0),
      window.box(903, 'glass', 8, 130, 0, 0, 0.3)]);
    await v.streamEnd(sessionModelId);
    v.setGridVisible(false);
    v.setOriginAxesVisible(false);
    v.setDetail({ minRadius: 0, movingMinRadius: 0 });
    v.setRenderMode('technical');
    v.setCamera({ target: [108, 4, 8], distance: 400, yaw: 0, pitch: 89 });
    await new Promise((resolve) => setTimeout(resolve, 1500));
    const main = Math.max(...await window.perFrame(5, (i) => v.setCamera({ distance: 400 + i })));
    const again = window.of('gbuffer_pass');

    // From above, in a row of pixels across both: how wide each white face is, and the line between them.
    v.setCamera({ target: [108, 4, 8], distance: 40, yaw: 0, pitch: 89, ortho: true });
    await window.frames(5);
    const bitmap = await createImageBitmap(await v.snapshot({ width: 512, height: 512 }));
    const ctx = new OffscreenCanvas(512, 512).getContext('2d');
    ctx.drawImage(bitmap, 0, 0);
    const { data } = ctx.getImageData(0, 0, 512, 512), rows = [];
    for (let y = 0; y < 512; ++y) {
      const row = Array.from({ length: 512 }, (_, x) => (data[4 * (512 * y + x) + 1] > 200 ? 'w' : '-')).join('');
      rows.push(row.match(/w{50,}-+w{50,}/)?.[0].match(/-+/)[0].length);
    }
    return { main, again, joint: rows.filter(Boolean) };
  });
  const all = JSON.stringify(r);
  expect(r.again, all).toEqual([]);   // the glass neither: its own draw fills the G-buffer
  expect(r.main, all).toBeLessThan(205 * BOX);
  expect(r.joint.length, all).toBeGreaterThan(50);
  expect(Math.max(...r.joint), all).toBeLessThanOrEqual(3);
  expect(errors).toEqual([]);
});

for (const ortho of [false, true]) {
  test(`a cut face has no lines of what is behind it${ortho ? ', in a flat view' : ''}`, async ({ page }) => {
    await open(page);
    const r = await page.evaluate(async (ortho) => {
      const v = window.viewer, { sessionModelId } = v.streamBegin({ name: 'cut' });
      v.streamShapes(sessionModelId, [window.box(901, 'left', 8, 100, 0), window.box(902, 'right', 8, 108, 0)]);
      await v.streamEnd(sessionModelId);
      v.setGridVisible(false);
      v.setOriginAxesVisible(false);
      v.setRenderMode('technical');
      v.setSectionCapStyle({ hatch: 'none', outlineWidth: 0 });
      // Behind the cut the sides of the two boxes touch: seen at an angle they cover a strip of it.
      v.setSectionPlanes([{ point: [0, 3, 0], normal: [0, -1, 0] }]);
      v.setCamera({ target: [108, 3, 4], distance: 30, yaw: 300, pitch: 30, ortho });
      await new Promise((resolve) => setTimeout(resolve, 1000));
      const dark = async () => {
        const bitmap = await createImageBitmap(await v.snapshot({ width: 512, height: 512 }));
        const ctx = new OffscreenCanvas(512, 512).getContext('2d');
        ctx.drawImage(bitmap, 0, 0);
        const { data } = ctx.getImageData(0, 0, 512, 512);
        let n = 0;
        for (let i = 0; i < data.length; i += 4) n += Math.max(data[i], data[i + 1], data[i + 2]) < 15;
        return n;
      };
      const capped = await dark();
      v.setSectionCaps(false);
      await new Promise((resolve) => setTimeout(resolve, 500));
      return { capped, hollow: await dark() };
    }, ortho);
    // Without the face the lines inside show; with it only those around it are left.
    expect(r.capped, JSON.stringify(r)).toBeGreaterThan(50);
    expect(r.capped, JSON.stringify(r)).toBeLessThan(0.7 * r.hollow);
  });
}

for (const [look, alpha] of [['a solid', 1], ['a glass', 0.5]]) test(look + ' object of many triangles gets an indexed call, and looks the same', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(async (alpha) => {
    const v = window.viewer, { sessionModelId } = v.streamBegin({ name: 'fine' });
    // The same box, each side cut into 8 x 8.
    const fine = (id, size, x, y) => {
      const from = window.box(id, 'fine', size, x, y, 0, alpha), verts = [], faces = [];
      for (const side of [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]) {
        const corners = side.map((i) => from.verts.slice(3 * i, 3 * i + 3)), first = verts.length / 3;
        for (let i = 0; i <= 8; ++i) for (let j = 0; j <= 8; ++j) {
          for (let k = 0; k < 3; ++k) verts.push(corners[0][k] + (corners[1][k] - corners[0][k]) * i / 8 + (corners[3][k] - corners[0][k]) * j / 8);
        }
        for (let i = 0; i < 8; ++i) for (let j = 0; j < 8; ++j) {
          const p = first + 9 * i + j;
          faces.push(p, p + 9, p + 10, p, p + 10, p + 1);
        }
      }
      return { ...from, verts: new Float64Array(verts), faces: new Int32Array(faces), materialIds: new Int32Array(faces.length / 3) };
    };
    v.streamShapes(sessionModelId, [window.box(901, 'left', 8, 100, 0, 0, alpha), fine(902, 8, 100, 0), window.box(903, 'small', 3, 110, 1),
      window.box(904, 'right', 8, 115, 0, 0, alpha), fine(905, 8, 115, 0), window.box(906, 'small', 3, 125, 1)]);
    await v.streamEnd(sessionModelId);
    v.setGridVisible(false);
    v.setOriginAxesVisible(false);
    v.setCamera({ target: [112, 4, 4], distance: 50, yaw: 300, pitch: 30 });
    const id = new Map((await v.getObjects()).map((o) => [o.guid, o.objectId])), of = (...ids) => ids.map((i) => id.get(String(i).padStart(22, '0')));
    const show = async (on, off) => {
      v.show(of(...on));
      v.hide(of(...off));
      await new Promise((resolve) => setTimeout(resolve, 800));
      window.drawn.length = 0;
      v.setCamera({ distance: 50.01 });
      await window.frames(2);
      v.setCamera({ distance: 50 });
      const sizes = new Set(window.drawn.filter((pass) => pass.label === 'ifcviewer-wgpu.main_pass').flatMap((pass) => pass.indexed));
      const bitmap = await createImageBitmap(await v.snapshot({ width: 512, height: 384 }));
      const ctx = new OffscreenCanvas(512, 384).getContext('2d');
      ctx.drawImage(bitmap, 0, 0);
      return { indexed: [...sizes], data: ctx.getImageData(0, 0, 512, 384).data };
    };
    const plain = await show([901, 904], [902, 905]), cut = await show([902, 905], [901, 904]);
    let differ = 0, bright = 0;
    for (let i = 0; i < plain.data.length; i += 4) {
      differ += Math.abs(plain.data[i] - cut.data[i]) > 8;
      bright += plain.data[i] > 90;
    }
    return { plain: plain.indexed, cut: cut.indexed, differ, bright };
  }, alpha);
  const all = JSON.stringify(r);
  expect(r.plain, all).toEqual([]);
  expect(r.cut, all).toEqual([6 * 64 * 6]);
  expect(r.bright, all).toBeGreaterThan(5000);
  expect(r.differ, all).toBeLessThan(r.bright / 100);   // the edges of glass, as more triangles meet there
});

test('of a large object only the pieces that show are drawn', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(async () => {
    const v = window.viewer, { sessionModelId } = v.streamBegin({ name: 'row' }), COUNT = 386;
    // Cubes in a row of 771 m, as one object with its triangles in a mixed order, and the same as one object each.
    // 771 divides 65535, so the corners of the row are exact on the grid that the viewer stores them on.
    const cube = window.box(0, 'cube', 1, 0, 0), verts = [], faces = [];
    for (let i = 0; i < COUNT; ++i) cube.verts.forEach((c, k) => verts.push(c + (k % 3 === 0 ? 2 * i : 0)));
    for (let t = 0; t < 12 * COUNT; ++t) {
      const at = (t * 1009) % (12 * COUNT), i = Math.floor(at / 12);
      for (let k = 0; k < 3; ++k) faces.push(8 * i + cube.faces[3 * (at % 12) + k]);
    }
    const row = { ...window.box(901, 'row', 1, 0, 100), verts: new Float64Array(verts), faces: new Int32Array(faces), materialIds: new Int32Array(12 * COUNT) };
    v.streamShapes(sessionModelId, [row, window.box(902, 'wall', 60, 200, 30), window.box(903, 'wall', 60, 260, 30),
      ...Array.from({ length: COUNT }, (_, i) => window.box(1000 + i, 'single', 1, 2 * i, 100))]);
    await v.streamEnd(sessionModelId);
    v.setGridVisible(false);
    v.setOriginAxesVisible(false);
    v.setDetail({ minRadius: 0, movingMinRadius: 0, simpleRadius: 0 });
    const ids = new Map((await v.getObjects()).map((o) => [Number(o.guid), o.objectId])), rest = () => new Promise((resolve) => setTimeout(resolve, 800));
    const only = async (...wanted) => { v.hide([...ids.values()]); v.show(wanted.map((id) => ids.get(id))); await rest(); };
    const singles = Array.from({ length: COUNT }, (_, i) => 1000 + i), out = { all: 36 * COUNT, differ: [] };
    const cost = async (camera) => {
      v.setCamera(camera);
      await rest();
      return Math.max(...await window.perFrame(3, (i) => v.setCamera({ distance: camera.distance + i / 1000 })));
    };
    const picture = async () => {
      const bitmap = await createImageBitmap(await v.snapshot({ width: 512, height: 384 })), ctx = new OffscreenCanvas(512, 384).getContext('2d');
      ctx.drawImage(bitmap, 0, 0);
      return ctx.getImageData(0, 0, 512, 384).data;
    };
    const near = { target: [30, 100, 0], distance: 60, yaw: 300, pitch: 30 }, far = { target: [400, 100, 0], distance: 900, yaw: 270, pitch: 20 };
    const same = async (wanted) => {
      const one = await picture();
      await only(...wanted);
      const many = await picture();
      let n = 0, bright = 0;
      for (let i = 0; i < one.length; i += 4) {
        n += Math.abs(one[i] - many[i]) > 8;
        bright += many[i] > 90;
      }
      out.differ.push(n / bright);
    };
    await only(901);
    out.far = await cost(far);
    out.near = await cost(near);
    await same(singles);
    // A cut takes away all but the first 100 m, and then everything.
    await only(901);
    v.setSectionPlanes([{ point: [100, 0, 0], normal: [1, 0, 0] }]);
    out.cut = await cost(far);
    v.setCamera(near);
    await rest();
    await same(singles);
    await only(901);
    v.setSectionPlanes([{ point: [-10, 0, 0], normal: [1, 0, 0] }]);
    out.gone = await cost(far);
    v.setSectionPlanes([]);
    // Two walls in front of 120 m of it, seen so that the view has little else of the row, and the view moves.
    await only(901, 902, 903);
    const behind = (i) => v.setCamera({ target: [260, 30, 20], distance: 40, yaw: 270 + i / 10, pitch: 5 });
    behind(0);
    await rest();
    out.hidden = Math.max(...(await window.perFrame(40, behind)).slice(15));
    return out;
  });
  const all = JSON.stringify(r);
  expect(r.far, all).toBeGreaterThanOrEqual(r.all);
  expect(r.near, all).toBeLessThan(r.all / 3);
  expect(r.cut, all).toBeLessThan(r.all / 3);
  expect(r.gone, all).toBeLessThan(BOX);   // the background
  expect(r.hidden, all).toBeLessThan(r.all / 3);   // what is at the edge of the view stays
  for (const share of r.differ) expect(share, all).toBeLessThan(0.002);
});
