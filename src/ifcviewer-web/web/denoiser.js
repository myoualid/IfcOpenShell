// This file is part of IfcOpenShell (LGPL-3.0-or-later).
// This file was generated with the assistance of an AI coding tool.
//
// The neural denoiser of the path tracer: the network of Open Image Denoise 2 in compute
// shaders, on the GPU device of the viewer, so the picture never leaves the GPU.
// pathtracer.js loads this file the first time that it is asked for.
//
//   weights    those that Open Image Denoise publishes for a picture in HDR with the colour
//              and the normal of each surface (denoiser-LICENSE.txt). denoiser.tza is the
//              whole model; denoiser-small.tza has the same layers with fewer channels.
//   network    a U-Net: 16 convolutions of 3 x 3, down to 1/16 of the size and back up.
//   tiles      of the picture, that overlap by what one pixel can see of the others.
//   slices     of rows, that take the GPU about TARGET_MS each, so the page stays smooth.
//
// All numbers between the layers are half floats, four channels in a vec2u.

const TARGET_MS = 16;
const SLOTS = 32;                // dispatches in one go
const SLOT_BYTES = 256;
const OVERLAP = 96;              // half of the 174 pixels that a pixel depends on, in whole tiles of 16
const TILE_PIXELS = 3 << 18;     // the large model needs about 340 bytes for each

// name, from, that is half the size, and with, to, how much smaller, by a 2 x 2 maximum
const LAYERS = [
  ['enc_conv0', 'input', false, null, 'full', 1, false],
  ['enc_conv1', 'full', false, null, 'pool1', 2, true],
  ['enc_conv2', 'pool1', false, null, 'pool2', 4, true],
  ['enc_conv3', 'pool2', false, null, 'pool3', 8, true],
  ['enc_conv4', 'pool3', false, null, 'pool4', 16, true],
  ['enc_conv5a', 'pool4', false, null, 'enc5a', 16, false],
  ['enc_conv5b', 'enc5a', false, null, 'enc5b', 16, false],
  ['dec_conv4a', 'enc5b', true, 'pool3', 'dec4a', 8, false],
  ['dec_conv4b', 'dec4a', false, null, 'dec4b', 8, false],
  ['dec_conv3a', 'dec4b', true, 'pool2', 'dec3a', 4, false],
  ['dec_conv3b', 'dec3a', false, null, 'dec3b', 4, false],
  ['dec_conv2a', 'dec3b', true, 'pool1', 'dec2a', 2, false],
  ['dec_conv2b', 'dec2a', false, null, 'dec2b', 2, false],
  ['dec_conv1a', 'dec2b', true, 'input', 'dec1a', 1, false],
  ['dec_conv1b', 'dec1a', false, null, 'full', 1, false],
  ['dec_conv0', 'full', false, null, 'output', 1, false],
];

const JOB_WGSL = /* wgsl */ `
struct Job {
  row : u32, width : u32, height : u32,   // where this slice starts, and what the layer makes
  samples : u32, split : u32,             // the rows of the picture above \`split\` have a sample more
  x : u32, y : u32, spare : u32,          // of the tile in the picture
  lo : vec2u, hi : vec2u,                 // the part of the tile that is kept
};
@group(0) @binding(0) var<uniform> job : Job;
fn half4(p : vec2u) -> vec4f { return vec4f(unpack2x16float(p.x), unpack2x16float(p.y)); }
// Rounded first: a GPU may just cut off what does not fit, and over 16 layers that makes it darker.
fn pack4(c : vec4f) -> vec2u {
  let r = bitcast<vec4f>((bitcast<vec4u>(c) + 0x1000u) & vec4u(0xffffe000u));
  return vec2u(pack2x16float(r.xy), pack2x16float(r.zw));
}
`;

// The way from the samples into the network and back, as Open Image Denoise does it.
const ENDS_WGSL = JOB_WGSL + /* wgsl */ `
@group(0) @binding(1) var<uniform> view : View;
@group(0) @binding(2) var<storage, read> accum : array<vec4f>;
@group(0) @binding(2) var<storage, read> made : array<vec2u>;
@group(0) @binding(3) var<storage, read> guides : array<vec4u>;
@group(0) @binding(4) var<storage, read> scale : array<f32>;
@group(0) @binding(5) var<storage, read_write> dst : array<vec2u>;
@group(0) @binding(5) var<storage, read_write> measured : array<f32>;

fn colour_at(q : vec2u) -> vec3f {
  return accum[q.y * view.size.x + q.x].rgb / f32(job.samples + select(0u, 1u, q.y < job.split));
}

// The curve that spreads the brightness as the eye does (PU), and back. 1 is the most that a half float holds.
const TOP = 3.1351190;           // of the curve, at 65504
fn curve(y : f32) -> f32 {
  if (y <= 1.57945760e-06) { return 1.41283765e+03 * y / TOP; }
  if (y <= 3.22087631e-02) { return (1.64593172 * pow(y, 4.31384981e-01) - 2.94139609e-03) / TOP; }
  return (1.92653254e-01 * log(y + 6.26026094e-03) + 9.98620152e-01) / TOP;
}
fn curve_back(v : f32) -> f32 {
  let x = v * TOP;
  if (x <= 2.23151711e-03) { return x / 1.41283765e+03; }
  if (x <= 3.70974749e-01) { return pow((x + 2.94139609e-03) / 1.64593172, 1.0 / 4.31384981e-01); }
  return exp((x - 9.98620152e-01) / 1.92653254e-01) - 6.26026094e-03;
}

// What brings the picture to a middle grey: the network knows pictures of that brightness.
@compute @workgroup_size(1)
fn meter() {
  var sum = 0.0;
  var count = 0.0;
  for (var k = 0u; k < 4096u; k = k + 1u) {
    var l = 0.0;
    for (var s = 0u; s < 4u; s = s + 1u) {
      let cell = vec2u(k % 64u, k / 64u) * 2u + vec2u(s & 1u, s >> 1u);
      l = l + lum(colour_at((cell * 2u + 1u) * view.size / 256u)) * 0.25;
    }
    if (l > 1e-8) { sum = sum + log2(l); count = count + 1.0; }
  }
  measured[0] = select(1.0, 0.18 / exp2(sum / max(count, 1.0)), count > 0.0);
}

@compute @workgroup_size(8, 8)
fn gather(@builtin(global_invocation_id) id : vec3u) {
  let at = vec2u(id.x, id.y + job.row);
  if (at.x >= job.width || at.y >= job.height) { return; }
  let q = at + vec2u(job.x, job.y);
  var c = vec3f(0.0);
  var a = vec3f(0.0);
  var n = vec3f(0.0);
  if (all(q < view.size)) {
    let g = unpack_guide(guides[q.y * view.size.x + q.x]);
    let light = colour_at(q) * scale[0];
    c = vec3f(curve(light.r), curve(light.g), curve(light.b));
    a = min(g.albedo + g.ground, vec3f(1.0));
    n = g.normal * min(g.cover + g.ground, 1.0) * 0.5 + 0.5;
  }
  let i = (at.y * job.width + at.x) * 3u;
  dst[i] = pack4(vec4f(c, a.r));
  dst[i + 1u] = pack4(vec4f(a.gb, n.xy));
  dst[i + 2u] = pack4(vec4f(n.z, 0.0, 0.0, 0.0));
}

// Out as the filter leaves it: the light on the surface, without its colour.
@compute @workgroup_size(8, 8)
fn place(@builtin(global_invocation_id) id : vec3u) {
  let at = vec2u(id.x, id.y + job.row);
  if (any(at < job.lo) || any(at >= job.hi)) { return; }
  let q = at + vec2u(job.x, job.y);
  if (any(q >= view.size)) { return; }
  let i = q.y * view.size.x + q.x;
  let v = half4(made[at.y * job.width + at.x]);
  let light = vec3f(curve_back(v.r), curve_back(v.g), curve_back(v.b)) / scale[0];
  dst[i] = pack4(vec4f(light / tint(unpack_guide(guides[i])), 0.0));
}`;

// One layer. Its weights are matrices of 4 channels in by 4 out, for each of the 9 places,
// and one with what is added at the end. An invocation makes up to 16 channels of a pixel.
function layerCode(layer) {
  const outs = Array.from({ length: layer.each }, function (_, n) { return n; });
  const all = function (code) { return outs.map(code).join(' '); };
  const read = function (name, groups, first, at) {
    return `
        let ${name}_at = ${at} * ${groups}u;
        for (var g = 0u; g < ${groups}u; g = g + 1u) {
          let v = half4(${name}[${name}_at + g]);
          let k = w + (g + ${first}u) * ${layer.each}u;
          ${all(function (n) { return `s${n} = s${n} + weights[k + ${n}u] * v;`; })}
        }`;
  };
  return JOB_WGSL + /* wgsl */ `
@group(0) @binding(1) var<storage, read> weights : array<mat4x4f>;
@group(0) @binding(2) var<storage, read> a : array<vec2u>;
@group(0) @binding(3) var<storage, read> b : array<vec2u>;
@group(0) @binding(4) var<storage, read_write> dst : array<vec2u>;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id : vec3u, @builtin(workgroup_id) group : vec3u) {
  let at = vec2u(id.x, id.y + job.row);
  if (at.x >= job.width || at.y >= job.height) { return; }
  // From the workgroup, not from the pixel: a GPU then reads the weights once for all of
  // its pixels. On an Intel chip that makes the network three times faster.
  let part = ${layer.base}u + group.z * ${layer.stride}u;
  let more = weights[part + ${layer.stride - 1}u];
  let size = vec2u(job.width, job.height) * ${layer.pool ? 2 : 1}u;
  ${all(function (n) { return `var m${n} = vec4f(0.0);`; })}
  for (var p = 0u; p < ${layer.pool ? 4 : 1}u; p = p + 1u) {
    let middle = ${layer.pool ? 'at * 2u + vec2u(p & 1u, p >> 1u)' : 'at'};
    ${all(function (n) { return `var s${n} = more[${n}];`; })}
    for (var t = 0u; t < 9u; t = t + 1u) {
      let q = middle + vec2u(t % 3u, t / 3u) - 1u;    // past the edge it is huge
      if (all(q < size)) {
        let w = part + t * ${layer.ins * layer.each}u;${read('a', layer.a, 0, layer.up ? '((q.y >> 1u) * (size.x >> 1u) + (q.x >> 1u))' : '(q.y * size.x + q.x)')}${layer.b ? read('b', layer.b, layer.a, '(q.y * size.x + q.x)') : ''}
      }
    }
    ${all(function (n) { return `m${n} = max(m${n}, s${n});`; })}
  }
  let i = (at.y * job.width + at.x) * ${layer.out}u + id.z * ${layer.each}u;
  ${all(function (n) { return `dst[i + ${n}u] = pack4(m${n});`; })}
}`;
}

function halfFloat(h) {
  const e = (h >> 10) & 31, m = h & 1023, sign = h >> 15 ? -1 : 1;
  return sign * (e ? 2 ** (e - 25) * (1024 + m) : 2 ** -24 * m);
}

// A .tza file: a table with the name, the size and the place of each tensor. They are half floats.
function readTensors(data) {
  const v = new DataView(data), tensors = {};
  if (v.getUint16(0, true) !== 0x41D7 || v.getUint8(2) !== 2) throw new Error('denoiser: this is no .tza file of version 2');
  let at = Number(v.getBigUint64(4, true));
  const count = v.getUint32(at, true);
  at += 4;
  for (let i = 0; i < count; i++) {
    const length = v.getUint16(at, true), name = new TextDecoder().decode(new Uint8Array(data, at + 2, length));
    at += 2 + length;
    const dims = Array.from({ length: v.getUint8(at) }, function (_, d) { return v.getUint32(at + 1 + d * 4, true); });
    at += 1 + dims.length * 5;
    if (v.getUint8(at) !== 104) throw new Error('denoiser: ' + name + ' has no half floats');
    const from = Number(v.getBigUint64(at + 1, true));
    at += 9;
    tensors[name] = { dims: dims, value: function (k) { return halfFloat(v.getUint16(from + k * 2, true)); } };
  }
  return tensors;
}

// `common` is the WGSL that the shaders of pathtracer.js share, `file` the weights.
export async function createDenoiser(device, common, file) {
  const response = await fetch(new URL(file, import.meta.url));
  if (!response.ok) throw new Error('denoiser: ' + file + ' answers ' + response.status);
  const tensors = readTensors(await response.arrayBuffer());

  // ---- The layers, and their weights as matrices ------------------------------
  let matrices = 0;
  const channels = { input: 9 };
  const layers = LAYERS.map(function (l) {
    const outs = tensors[l[0] + '.weight'].dims[0];
    channels[l[4]] = outs;
    const groups = function (name) { return name ? Math.ceil(channels[name] / 4) : 0; };
    const layer = { name: l[0], from: l[1], up: l[2], and: l[3], to: l[4], scale: l[5], pool: l[6],
                    a: groups(l[1]), b: groups(l[3]), out: Math.ceil(outs / 4), base: matrices };
    layer.ins = layer.a + layer.b;
    layer.each = Math.min(4, layer.out);
    layer.parts = layer.out / layer.each;
    layer.stride = 9 * layer.ins * layer.each + 1;
    layer.cost = 9 * 16 * layer.ins * layer.out * (layer.pool ? 4 : 1);   // multiplications for a pixel
    matrices += layer.parts * layer.stride;
    return layer;
  });
  const numbers = new Float32Array(matrices * 16);
  for (const layer of layers) {
    const weight = tensors[layer.name + '.weight'], bias = tensors[layer.name + '.bias'];
    const outs = weight.dims[0], ins = weight.dims[1], first = channels[layer.from];
    for (let o = 0; o < outs; o++) {
      const part = Math.floor(o / 4 / layer.each), n = Math.floor(o / 4) % layer.each;
      const start = layer.base + part * layer.stride;
      numbers[(start + layer.stride - 1) * 16 + n * 4 + o % 4] = bias.value(o);
      for (let i = 0; i < ins; i++) {
        const c = i < first ? i : layer.a * 4 + i - first;
        for (let t = 0; t < 9; t++) {
          numbers[(start + (t * layer.ins + Math.floor(c / 4)) * layer.each + n) * 16 + c % 4 * 4 + o % 4] = weight.value((o * ins + i) * 9 + t);
        }
      }
    }
  }

  // ---- Pipelines ----------------------------------------------------------------
  const queue = device.queue;
  const layoutOf = function (types) {
    return device.createBindGroupLayout({ entries: types.map(function (type, i) {
      return { binding: i, visibility: GPUShaderStage.COMPUTE, buffer: { type: type, hasDynamicOffset: i === 0 } };
    }) });
  };
  const RO = 'read-only-storage';
  const endsLayout = layoutOf(['uniform', 'uniform', RO, RO, RO, 'storage']), layerLayout = layoutOf(['uniform', RO, RO, RO, 'storage']);
  const pipeline = function (module, entry, layout) {
    return device.createComputePipelineAsync({ layout: device.createPipelineLayout({ bindGroupLayouts: [layout] }), compute: { module: module, entryPoint: entry } });
  };
  const ends = device.createShaderModule({ code: common + ENDS_WGSL, label: 'pathtracer.denoiser' });
  const pipes = await Promise.all(['meter', 'gather', 'place'].map(function (entry) { return pipeline(ends, entry, endsLayout); }).concat(
    layers.map(function (layer) { return pipeline(device.createShaderModule({ code: layerCode(layer), label: 'pathtracer.' + layer.name }), 'main', layerLayout); })));

  const buffer = function (bytes, usage) { return device.createBuffer({ size: Math.max(16, bytes), usage: usage | GPUBufferUsage.COPY_DST }); };
  const weights = buffer(numbers.byteLength, GPUBufferUsage.STORAGE);
  queue.writeBuffer(weights, 0, numbers);
  const jobs = buffer(SLOTS * SLOT_BYTES, GPUBufferUsage.UNIFORM), scale = buffer(16, GPUBufferUsage.STORAGE);
  const bound = function (layout, buffers) {
    return device.createBindGroup({ layout: layout, entries: buffers.map(function (b, i) {
      return { binding: i, resource: i ? { buffer: b } : { buffer: b, size: 48 } };
    }) });
  };

  // ---- The picture --------------------------------------------------------------
  // How a side is cut: tiles of one size that overlap, all at a multiple of 16.
  const cut = function (length, count) {
    const whole = Math.ceil(length / 16) * 16;
    const tile = count === 1 ? whole : Math.ceil((whole - 2 * OVERLAP) / count / 16) * 16 + 2 * OVERLAP;
    return { tile: Math.min(tile, whole), step: tile - 2 * OVERLAP, count: count };
  };
  let picture = null, budget = 2e8;

  function free() {
    if (picture) picture.buffers.forEach(function (b) { b.destroy(); });
    picture = null;
  }

  // The buffers for a picture of w x h, whose samples, guides and view are in `from`. `to` gets the result.
  function fit(w, h, from, to) {
    if (picture && picture.to === to) return;
    free();
    let x = null, y = null;
    for (let i = 1; i <= 64; i++) {
      for (let k = 1; k <= 64; k++) {
        const a = cut(w, i), b = cut(h, k);
        if (a.tile * b.tile > TILE_PIXELS || i > 1 && a.step < 16 || k > 1 && b.step < 16) continue;
        if (!x || i * k * a.tile * b.tile < x.count * y.count * x.tile * y.tile) { x = a; y = b; }
      }
    }
    const made = {}, sizes = { input: 3 * x.tile * y.tile * 8 };
    for (const l of layers) sizes[l.to] = Math.max(sizes[l.to] || 0, l.out * x.tile * y.tile / l.scale / l.scale * 8);
    for (const name in sizes) made[name] = buffer(sizes[name], GPUBufferUsage.STORAGE);

    const work = [{ pipe: pipes[0], group: bound(endsLayout, [jobs, from.view, from.accum, from.guides, from.guides, scale]), width: 1, height: 1, parts: 1, cost: 1e7, job: new Uint32Array(12) }];
    const groups = layers.map(function (l) { return bound(layerLayout, [jobs, weights, made[l.from], l.and ? made[l.and] : weights, made[l.to]]); });
    const gather = bound(endsLayout, [jobs, from.view, from.accum, from.guides, scale, made.input]);
    const place = bound(endsLayout, [jobs, from.view, made.output, from.guides, scale, to]);
    for (let k = 0; k < x.count * y.count; k++) {
      const i = k % x.count, j = Math.floor(k / x.count);
      const add = function (pipe, group, by, parts, cost) {
        const width = x.tile / by, height = y.tile / by;
        work.push({ pipe: pipe, group: group, width: width, height: height, parts: parts, cost: cost * width, job: new Uint32Array([
          0, width, height, 0, 0, i * x.step, j * y.step, 0, i ? OVERLAP : 0, j ? OVERLAP : 0,
          i < x.count - 1 ? x.tile - OVERLAP : x.tile, j < y.count - 1 ? y.tile - OVERLAP : y.tile]) });
      };
      add(pipes[1], gather, 1, 1, 500);
      layers.forEach(function (l, n) { add(pipes[3 + n], groups[n], l.scale, l.parts, l.cost); });
      add(pipes[2], place, 1, 1, 500);
    }
    picture = { to: to, work: work, buffers: Object.values(made) };
  }

  // Cleans the samples as they are; `row` is where the current one has come to. False
  // when `wanted` says no before it is done, and then `to` has only a part of it.
  async function run(samples, row, wanted) {
    const work = picture.work;
    let i = 0, from = 0;
    while (i < work.length) {
      const encoder = device.createCommandEncoder();
      const pass = encoder.beginComputePass({ label: 'pathtracer.denoiser' });
      let left = budget;
      for (let slot = 0; slot < SLOTS && i < work.length && left > 0; slot++) {
        const w = work[i], rows = Math.min(w.height - from, Math.max(8, Math.floor(left / w.cost / 8) * 8));
        w.job[0] = from;
        w.job[3] = samples;
        w.job[4] = row;
        queue.writeBuffer(jobs, slot * SLOT_BYTES, w.job);
        pass.setPipeline(w.pipe);
        pass.setBindGroup(0, w.group, [slot * SLOT_BYTES]);
        pass.dispatchWorkgroups(Math.ceil(w.width / 8), Math.ceil(rows / 8), w.parts);
        left -= rows * w.cost;
        from += rows;
        if (from >= w.height) { i++; from = 0; }
      }
      pass.end();
      const start = performance.now();
      queue.submit([encoder.finish()]);
      await queue.onSubmittedWorkDone();
      budget *= Math.min(2, Math.max(0.4, TARGET_MS / (performance.now() - start)));
      if (!wanted()) return false;
    }
    return true;
  }

  return { fit: fit, run: run, free: free, destroy: function () { free(); weights.destroy(); jobs.destroy(); scale.destroy(); } };
}
