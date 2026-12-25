// This file was generated with the assistance of an AI coding tool.
import { test, expect } from '@playwright/test';

// A large mesh has a simpler one (LOD1) that is drawn while the object is
// small on screen. It is there on the first open, when the shapes stream in,
// and in the .ifcview that this open makes.
test('a mesh is drawn simpler from far, on the first open and from the .ifcview', async ({ page }) => {
  const errors = [];
  page.on('console', (msg) => {
    if (/Uncaptured WebGPU error|is invalid/i.test(msg.text())) errors.push(msg.text());
  });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto('/scripting.html');
  await page.waitForFunction(() => !!(window.viewer && window.viewer.isLive()), null,
    { timeout: 30_000 });

  const drawn = await page.evaluate(async () => {
    const v = window.viewer;
    const frames = (n) => new Promise((resolve) => {
      const off = v.onFrame(() => { if (--n <= 0) { off(); resolve(); } });
    });
    const trianglesAt = async (distance) => {
      v.setCamera({ target: [0, 0, 0], distance });
      await new Promise((resolve) => setTimeout(resolve, 500));  // past the motion culling
      let seen = 0;
      for (let i = 0; i < 100 && !seen; ++i) {  // the geometry can come some frames later
        await frames(3);
        seen = v.stats().triangles.visible;
      }
      return seen;
    };

    // A sphere of 1 m radius: 40 rings of 60 quads.
    const rings = 40, sides = 60, verts = [], faces = [];
    for (let r = 0; r <= rings; ++r) {
      for (let s = 0; s < sides; ++s) {
        const a = Math.PI * r / rings, b = 2 * Math.PI * s / sides;
        verts.push(Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b), Math.cos(a));
        if (r === rings) continue;
        const i = r * sides + s, j = r * sides + (s + 1) % sides;
        faces.push(i, i + sides, j, j, i + sides, j + sides);
      }
    }
    v.clearScene();
    const { sessionModelId } = v.streamBegin({ name: 'sphere' });
    v.streamShapes(sessionModelId, [{
      geometryId: 'sphere',
      verts: new Float64Array(verts),
      faces: new Int32Array(faces),
      materialIds: new Int32Array(faces.length / 3),
      materials: new Float32Array([0.8, 0.8, 0.8, 1]),
      placement: new Float64Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
      id: 1, guid: '13r0IXtWf5pf18Q1EGzHXl', name: 'sphere', type: 'IfcBuildingElementProxy',
    }]);
    const ifcview = await v.streamEnd(sessionModelId, { sidecar: true });
    const height = v.canvas().clientHeight;
    const near = 4, far = height / 10;  // a bounding radius of about 21 pixels at 45 degrees
    const first = { near: await trianglesAt(near), far: await trianglesAt(far) };

    const loaded = new Promise((resolve) => {
      const off = v.onModelLoaded(() => { off(); resolve(); });
    });
    await v.addFile(new File([ifcview], 'sphere.ifcview'), { replace: true });
    await loaded;
    v.setDetail({ simpleRadius: 0 });  // the simpler mesh is off
    const off = await trianglesAt(far);
    v.setDetail({ simpleRadius: 30 });
    return { first, off, reopened: { near: await trianglesAt(near), far: await trianglesAt(far) } };
  });

  for (const { near, far } of [drawn.first, drawn.reopened]) {
    expect(near).toBe(40 * 60 * 2);
    expect(far).toBeGreaterThan(0);
    expect(far).toBeLessThanOrEqual(near / 4);
  }
  expect(drawn.off).toBe(40 * 60 * 2);
  expect(errors).toEqual([]);
});
