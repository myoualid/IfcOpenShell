// This file is part of IfcOpenShell (LGPL-3.0-or-later).
// This file was generated with the assistance of an AI coding tool.
//
// The path tracer behind setRenderMode('rendered'): sunlight, sky light, soft shadows,
// light that bounces, glass, and a filter that takes the noise out. ifcviewer.js loads
// this file the first time that the mode is on.
//
//   geometry   ViewportTrace.cpp says which instances are drawn and where their meshes
//              are on the GPU. They are copied from there as they are, 16 bits a corner.
//   trees      pathtracer.wasm builds them in a worker: one per mesh, kept, and one over
//              the instances, again after something is hidden, moved or cut away.
//   rays       a compute shader, one sample of all pixels after the other. A slice of
//              rows at a time that takes the GPU about TARGET_MS, so the page stays smooth.
//   filter     an edge-aware à-trous wavelet filter (Dammertz et al. 2010) that follows
//              the noise left in each pixel (as SVGF, Schied et al. 2017).
//   network    denoiser.js, for the pictures after that: slower, and closer to what many
//              more samples give. Until it is there, or if it fails, the filter stays.
//   picture    the main pass of the viewer draws it, and of the geometry only the depth:
//              the sky, the grid, the section caps and all lines stay as they are.
//
// While the camera moves the viewer draws as usual. The picture comes a moment after it
// holds still, gets better up to `samples`, and then costs nothing.

const TARGET_MS = 16;
const STILL_MS = 120;            // the view holds still that long before a ray is sent
const SHOW_MS = 250;             // at least between two pictures of the same view
const BATCH_BYTES = 48 << 20;    // of meshes that are copied at once
const UPLOAD_BYTES = 4 << 20;    // that go to the GPU at once
const FILTER_PASSES = 5;
const NETWORKS = { 'ai': 'denoiser.tza', 'ai-fast': 'denoiser-small.tza' };
const SLOTS = 8;                 // dispatches in one go, for scenes that take no time
const TRI_BYTES = 28, NODE_BYTES = 16, TOP_BYTES = 32, INSTANCE_BYTES = 80;
const VIEW_FLOATS = 56;          // ViewportCore::TraceView
const MESH_WORDS = 14;           // ViewportCore::TraceMesh
const RECORD_WORDS = 16;         // ViewportCore::TraceInstance

const VIEW_WGSL = /* wgsl */ `
struct View {
  eye : vec3f, ortho : f32,
  right : vec3f, width : f32,
  up : vec3f, height : f32,
  forward : vec3f, clip_count : f32,
  view_proj : mat4x4f,
  clip : array<vec4f, 6>,
  sun : vec4f,         // towards it, and its strength
  size : vec2u, bounces : u32, spare : u32,
  ground : f32, start : f32, room_light : f32, spare2 : f32,
};
struct Ray { o : vec3f, d : vec3f };

// Through a place in the picture, 0..1 from its top left corner.
fn camera_ray(view : ptr<uniform, View>, at : vec2f) -> Ray {
  let x = view.right * (at.x * 2.0 - 1.0) + view.up * (1.0 - at.y * 2.0);
  if (view.ortho > 0.5) { return Ray(view.eye + x - view.forward * view.start, view.forward); }
  return Ray(view.eye, normalize(view.forward + x));
}

fn lum(c : vec3f) -> f32 { return dot(c, vec3f(0.2126, 0.7152, 0.0722)); }

fn oct(n : vec3f) -> vec2f {
  let e = n.xy / (abs(n.x) + abs(n.y) + abs(n.z));
  return select((1.0 - abs(e.yx)) * select(vec2f(-1.0), vec2f(1.0), e >= vec2f(0.0)), e, n.z >= 0.0);
}
fn unoct(e : vec2f) -> vec3f {
  var n = vec3f(e, 1.0 - abs(e.x) - abs(e.y));
  if (n.z < 0.0) { n = vec3f((1.0 - abs(e.yx)) * select(vec2f(-1.0), vec2f(1.0), e >= vec2f(0.0)), n.z); }
  return normalize(n);
}

// What a pixel shows first, on average: the colour of the surface, how much of the pixel
// it covers, how much the ground that only shows shadows, the distance and the normal.
struct Guide { albedo : vec3f, cover : f32, ground : f32, depth : f32, normal : vec3f };
fn pack_guide(g : Guide) -> vec4u {
  return vec4u(pack2x16float(g.albedo.rg), pack2x16float(vec2f(g.albedo.b, g.cover)),
               pack2x16float(vec2f(g.ground, min(g.depth, 65000.0))), pack2x16snorm(oct(g.normal)));
}
fn unpack_guide(p : vec4u) -> Guide {
  let b = unpack2x16float(p.y);
  let c = unpack2x16float(p.z);
  return Guide(vec3f(unpack2x16float(p.x), b.x), b.y, c.x, c.y, unoct(unpack2x16snorm(p.w)));
}
// The colour that the light of a pixel has from its surface.
fn tint(g : Guide) -> vec3f { return max(g.albedo + g.ground, vec3f(0.03)); }
`;

const TRACE_WGSL = VIEW_WGSL + /* wgsl */ `
struct Step { row : u32, sample : u32, seed : u32, spare : u32 };
struct TopNode { lo : vec3f, at : u32, hi : vec3f, count : u32 };
struct Instance {
  to_mesh : array<vec4f, 3>,      // rows: from the world into the 16 bits of the mesh
  step : vec3f, root : u32,       // metres per bit, and the tree of the mesh
  color : u32, material : u32, object_id : u32, spare : u32,
};

@group(0) @binding(0) var<uniform> view : View;
@group(0) @binding(1) var<storage, read> nodes : array<vec4u>;
@group(0) @binding(2) var<storage, read> tris : array<u32>;
@group(0) @binding(3) var<storage, read> top : array<TopNode>;
@group(0) @binding(4) var<storage, read> instances : array<Instance>;
@group(0) @binding(5) var<storage, read_write> accum : array<vec4f>;
@group(0) @binding(6) var<storage, read_write> guides : array<vec4u>;
@group(0) @binding(7) var<storage, read_write> indoors : array<f32>;
@group(1) @binding(0) var<uniform> job : Step;

const PI = 3.14159265;
const NONE = 0xffffffffu;
const FAR = 1e30;

var<private> rng : u32;
fn hash(x : u32) -> u32 {
  let s = x * 747796405u + 2891336453u;
  let w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u;
  return (w >> 22u) ^ w;
}
fn rand() -> f32 {
  rng = rng * 747796405u + 2891336453u;
  let w = ((rng >> ((rng >> 28u) + 4u)) ^ rng) * 277803737u;
  return f32(((w >> 22u) ^ w) >> 8u) / 16777216.0;
}

struct Hit { t : f32, tri : u32, instance : u32, u : f32, v : f32 };

// Where the ray enters a box, FAR if it misses it.
fn enter(o : vec3f, inv : vec3f, lo : vec3f, hi : vec3f, t0 : f32, t1 : f32) -> f32 {
  let a = (lo - o) * inv;
  let b = (hi - o) * inv;
  let n = min(a, b);
  let f = max(a, b);
  let tn = max(max(n.x, n.y), max(n.z, t0));
  return select(FAR, tn, tn <= min(min(f.x, f.y), min(f.z, t1)) * 1.0000004);
}
fn low(n : vec4u) -> vec3f { return vec3f(f32(n.x & 0xffffu), f32(n.x >> 16u), f32(n.y & 0xffffu)); }
fn high(n : vec4u) -> vec3f { return vec3f(f32(n.y >> 16u), f32(n.z & 0xffffu), f32(n.z >> 16u)); }
fn inverse_of(d : vec3f) -> vec3f { return 1.0 / select(d, vec3f(1e-20), abs(d) < vec3f(1e-20)); }

fn color_of(tri : u32, instance : u32) -> vec4f {
  let over = instances[instance].color;
  return unpack4x8unorm(select(tris[tri * 7u + 6u], over, (over >> 24u) != 0u));
}

// The nearest triangle between t0 and t1. For a shadow (any) the first one found will do,
// and glass lets the light through as often as it is clear.
fn trace(o : vec3f, d : vec3f, t0 : f32, t1 : f32, any : bool) -> Hit {
  var hit = Hit(t1, NONE, 0u, 0.0, 0.0);
  let inv = inverse_of(d);
  var stack : array<u32, 48>;
  var sp = 0u;
  var n = 0u;
  loop {
    let node = top[n];
    if (node.count == 0u) {
      let l = n + 1u;
      let r = node.at;
      let tl = enter(o, inv, top[l].lo, top[l].hi, t0, hit.t);
      let tr = enter(o, inv, top[r].lo, top[r].hi, t0, hit.t);
      if (min(tl, tr) < FAR) {
        if (max(tl, tr) < FAR && sp < 48u) { stack[sp] = select(l, r, tl <= tr); sp = sp + 1u; }
        n = select(r, l, tl <= tr);
        continue;
      }
    } else {
      // Into the mesh: its corners are whole numbers there, and t stays the same.
      let instance = node.at;
      let m = instances[instance].to_mesh;
      let lo = vec3f(dot(m[0], vec4f(o, 1.0)), dot(m[1], vec4f(o, 1.0)), dot(m[2], vec4f(o, 1.0)));
      let ld = vec3f(dot(m[0].xyz, d), dot(m[1].xyz, d), dot(m[2].xyz, d));
      let linv = inverse_of(ld);
      let base = sp;
      var b = instances[instance].root;
      loop {
        let w = nodes[b];
        if ((w.w >> 31u) == 0u) {
          let l = b + 1u;
          let r = w.w;
          let nl = nodes[l];
          let nr = nodes[r];
          let tl = enter(lo, linv, low(nl), high(nl), t0, hit.t);
          let tr = enter(lo, linv, low(nr), high(nr), t0, hit.t);
          if (min(tl, tr) < FAR) {
            if (max(tl, tr) < FAR && sp < 48u) { stack[sp] = select(l, r, tl <= tr); sp = sp + 1u; }
            b = select(r, l, tl <= tr);
            continue;
          }
        } else {
          let first = w.w & 0x07ffffffu;
          for (var i = first; i < first + ((w.w >> 27u) & 15u); i = i + 1u) {
            let k = i * 7u;
            let w0 = tris[k]; let w1 = tris[k + 1u]; let w2 = tris[k + 2u]; let w3 = tris[k + 3u]; let w4 = tris[k + 4u];
            let p0 = vec3f(f32(w0 & 0xffffu), f32(w0 >> 16u), f32(w1 & 0xffffu));
            let e1 = vec3f(f32(w1 >> 16u), f32(w2 & 0xffffu), f32(w2 >> 16u)) - p0;
            let e2 = vec3f(f32(w3 & 0xffffu), f32(w3 >> 16u), f32(w4 & 0xffffu)) - p0;
            let p = cross(ld, e2);
            let det = dot(e1, p);
            if (det == 0.0) { continue; }
            let id = 1.0 / det;
            let s = lo - p0;
            let u = dot(s, p) * id;
            if (u < 0.0 || u > 1.0) { continue; }
            let q = cross(s, e1);
            let v = dot(ld, q) * id;
            if (v < 0.0 || u + v > 1.0) { continue; }
            let t = dot(e2, q) * id;
            if (t <= t0 || t >= hit.t) { continue; }
            if (any && rand() >= color_of(i, instance).a) { continue; }
            hit = Hit(t, i, instance, u, v);
            if (any) { return hit; }
          }
        }
        if (sp == base) { break; }
        sp = sp - 1u;
        b = stack[sp];
      }
    }
    if (sp == 0u) { break; }
    sp = sp - 1u;
    n = stack[sp];
  }
  return hit;
}

// The part of a ray that the section planes leave.
fn kept(o : vec3f, d : vec3f) -> vec2f {
  var r = vec2f(0.0, FAR);
  for (var i = 0u; i < u32(view.clip_count); i = i + 1u) {
    let s = dot(view.clip[i], vec4f(o, 1.0));
    let c = dot(view.clip[i].xyz, d);
    if (c > 1e-9) { r.y = min(r.y, -s / c); }
    else if (c < -1e-9) { r.x = max(r.x, -s / c); }
    else if (s > 0.0) { r.y = -1.0; }
  }
  return r;
}
fn blocked(o : vec3f, d : vec3f) -> bool {
  let range = kept(o, d);
  return range.x < range.y && trace(o, d, range.x, range.y, true).tri != NONE;
}

const SUN = vec3f(1.0, 0.95, 0.86);
fn sky(d : vec3f) -> vec3f {
  if (d.z < 0.0) { return vec3f(0.35, 0.33, 0.30) * (0.6 + 0.4 * (1.0 + d.z)); }
  return mix(vec3f(0.84, 0.88, 0.94), vec3f(0.38, 0.54, 0.82), pow(d.z, 0.6));
}

fn turned(n : vec3f, x : f32, y : f32, z : f32) -> vec3f {
  let a = select(vec3f(1.0, 0.0, 0.0), vec3f(0.0, 1.0, 0.0), abs(n.x) > 0.9);
  let t = normalize(cross(a, n));
  return normalize(t * x + cross(n, t) * y + n * z);
}
fn cosine_dir(n : vec3f, u : vec2f) -> vec3f {
  let phi = 2.0 * PI * u.y;
  return turned(n, cos(phi) * sqrt(u.x), sin(phi) * sqrt(u.x), sqrt(1.0 - u.x));
}
// A place on the disc of the sun, a little larger than the real one.
fn sun_dir() -> vec3f {
  let r = sqrt(rand()) * 0.008;
  let phi = 2.0 * PI * rand();
  return turned(view.sun.xyz, cos(phi) * r, sin(phi) * r, 1.0);
}

struct Surface { p : vec3f, face : vec3f, normal : vec3f, color : vec3f, alpha : f32 };
fn surface(o : vec3f, d : vec3f, h : Hit) -> Surface {
  let k = h.tri * 7u;
  let w0 = tris[k]; let w1 = tris[k + 1u]; let w2 = tris[k + 2u]; let w3 = tris[k + 3u]; let w4 = tris[k + 4u]; let w5 = tris[k + 5u];
  let p0 = vec3f(f32(w0 & 0xffffu), f32(w0 >> 16u), f32(w1 & 0xffffu));
  let e1 = vec3f(f32(w1 >> 16u), f32(w2 & 0xffffu), f32(w2 >> 16u)) - p0;
  let e2 = vec3f(f32(w3 & 0xffffu), f32(w3 >> 16u), f32(w4 & 0xffffu)) - p0;
  let m = instances[h.instance].to_mesh;
  let step = instances[h.instance].step;
  let c = cross(e1, e2);
  var face = normalize(m[0].xyz * c.x + m[1].xyz * c.y + m[2].xyz * c.z);
  face = select(face, -face, dot(face, d) > 0.0);
  // The normals of the corners, where they are near that of the triangle: round things.
  let corners = unpack4x8snorm(w5);
  var local = unoct(unpack4x8snorm(w4).zw) * (1.0 - h.u - h.v) + unoct(corners.xy) * h.u + unoct(corners.zw) * h.v;
  local = local * step;
  var normal = m[0].xyz * local.x + m[1].xyz * local.y + m[2].xyz * local.z;
  normal = normal / max(length(normal), 1e-20);
  normal = select(normal, -normal, dot(normal, face) < 0.0);
  normal = select(face, normal, dot(normal, face) > 0.7 && dot(normal, d) < 0.0);
  if ((w5 & 0xffffu) == 0x8080u) { normal = face; }   // -128 twice: the mesh has none (VertexQuantization.h)
  let color = color_of(h.tri, h.instance);
  return Surface(o + d * h.t, face, normal, pow(color.rgb, vec3f(2.2)) * 0.9, color.a);
}

// How far the eye is in a room, 0..1: by how much of the sky over it is hidden. Glass
// hides little, so a glass roof is as good as none.
@compute @workgroup_size(1)
fn look_up() {
  rng = 1u;
  var open = 0.0;
  for (var k = 0u; k < 256u; k = k + 1u) {
    let u = fract(vec2f(0.5) + f32(k) * vec2f(0.7548777, 0.5698403));
    if (!blocked(view.eye, cosine_dir(vec3f(0.0, 0.0, 1.0), u))) { open = open + 1.0 / 256.0; }
  }
  indoors[0] = select(1.0 - smoothstep(0.1, 0.4, open), 0.0, view.ortho > 0.5);
}

// The light of a room without lamps, which is most of them in a model: all of its ceiling
// gives some, most of it straight down. A ceiling faces down and has room for a person under it.
const ROOM = 1.8;                // metres
fn room_light(s : Surface, d : vec3f, up : f32, eps : f32) -> vec3f {
  let strength = view.room_light * indoors[0];
  if (strength <= 0.0 || s.face.z > -0.5 || s.alpha < 0.98) { return vec3f(0.0); }
  if (up < ROOM) {
    let down = vec3f(0.0, 0.0, -1.0);
    let o = s.p + s.face * eps;
    let range = kept(o, down);
    if (range.x < range.y && trace(o, down, range.x, min(range.y, ROOM), true).tri != NONE) { return vec3f(0.0); }
  }
  let c = abs(dot(s.face, d));
  return vec3f(1.0, 0.95, 0.88) * (strength * c * c * c);
}

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id : vec3u) {
  let at = vec2u(id.x, id.y + job.row);
  if (any(at >= view.size)) { return; }
  let px = at.y * view.size.x + at.x;
  rng = hash(px ^ hash(job.seed));

  let ray = camera_ray(&view, (vec2f(at) + vec2f(rand(), rand())) / vec2f(view.size));
  var o = ray.o;
  var d = ray.d;
  var walked = 0.0;                // from the camera, for the distance of the guide
  var light = vec3f(0.0);
  var through = vec3f(1.0);
  var guide = Guide(vec3f(0.0), 0.0, 0.0, 0.0, vec3f(0.0, 0.0, 1.0));
  var seen = false;                // the guide is filled
  var bounces = 0u;
  var panes = 0u;
  var pane = vec4f(0.0);           // normal and distance of the glass in front, for the guide
  // Directions of the first two bounces, spread evenly over the samples of a pixel (the R4
  // sequence) from a start of its own: a small window is then found much sooner.
  let even = fract(vec4f(vec4u(hash(px), hash(px + 0x9e3779b9u), hash(px + 0x3c6ef372u), hash(px + 0xdaa66d2bu)) >> vec4u(8u)) / 16777216.0
                 + f32(job.sample) * vec4f(0.8566749, 0.7338919, 0.6287067, 0.5385973));

  for (var i = 0u; i < 32u; i = i + 1u) {
    let range = kept(o, d);
    var h = Hit(FAR, NONE, 0u, 0.0, 0.0);
    if (range.x < range.y) { h = trace(o, d, range.x, range.y, false); }
    if (h.tri == NONE) {
      if (seen) { light = light + through * sky(d); break; }
      // Behind the model is the background of the viewer, and under it a ground that is
      // not there but for the shadows on it. How much light it gets of what it could.
      let t = (view.ground - o.z) / d.z;
      if (d.z < -1e-4 && t > range.x && t < range.y) {
        let p = o + d * t + vec3f(0.0, 0.0, 2e-3);
        let sun = max(view.sun.z, 0.0) * view.sun.w / PI;
        var got = 0.0;
        if (sun > 0.0 && !blocked(p, sun_dir())) { got = got + sun; }
        if (!blocked(p, cosine_dir(vec3f(0.0, 0.0, 1.0), even.xy))) { got = got + 0.6; }
        light = vec3f(got / (sun + 0.6));
        guide.ground = 1.0;
        guide.depth = walked + t;
      }
      break;
    }
    let s = surface(o, d, h);
    let eps = 5e-4 + 2e-6 * (max(abs(s.p.x), max(abs(s.p.y), abs(s.p.z))) + h.t);
    walked = walked + h.t;

    var mirror = false;
    if (s.alpha < 0.98) {           // glass: some of the light turns back, more at a flat angle
      let back = 0.04 + 0.96 * pow(1.0 - abs(dot(s.normal, d)), 5.0);
      // For the first two panes evenly over the samples (the R2 sequence), and the same for
      // all pixels: a few samples then have the right share of each, without grain.
      var pick = rand();
      if (panes < 2u) { pick = fract(0.5 + f32(job.sample) * select(0.7548777, 0.5698403, panes == 1u)); }
      if (panes == 0u && !seen) { pane = vec4f(s.normal, walked); }
      panes = panes + 1u;
      mirror = pick < back;
      if (pick >= back + (1.0 - back) * s.alpha) {
        through = through * mix(vec3f(1.0), s.color / max(max(s.color.r, max(s.color.g, s.color.b)), 1e-3), s.alpha);
        o = s.p - s.face * eps;
        continue;
      }
    }
    if (!seen) {
      seen = true;
      guide = Guide(select(s.color, vec3f(1.0), mirror), 1.0, 0.0, walked, s.normal);
      if (pane.w > 0.0) { guide.normal = pane.xyz; guide.depth = pane.w; }
    }
    o = s.p + s.face * eps;
    if (mirror) {
      d = reflect(d, s.normal);
      if (dot(d, s.face) <= 0.0) { d = reflect(d, s.face); }
      continue;
    }

    if (bounces > 0u) { light = light + through * room_light(s, d, h.t * d.z, eps); }   // it does not show itself
    through = through * s.color;
    // A very weak lamp at the eye, so that a room without a window is not black.
    if (bounces == 0u) { light = light + through * 0.02 * abs(dot(s.normal, d)); }
    let l = sun_dir();
    if (dot(s.face, l) > 0.0 && dot(s.normal, l) > 0.0 && !blocked(o, l)) {
      light = light + through * SUN * (view.sun.w * dot(s.normal, l) / PI);
    }
    if (bounces >= view.bounces) { break; }
    bounces = bounces + 1u;
    var u = vec2f(rand(), rand());
    if (bounces == 1u) { u = even.xy; } else if (bounces == 2u) { u = even.zw; }
    d = cosine_dir(s.normal, u);
    if (dot(d, s.face) <= 0.0) { d = reflect(d, s.face); }
    if (bounces > 2u) {
      let q = min(max(through.r, max(through.g, through.b)), 0.95);
      if (rand() >= q) { break; }
      through = through / q;
    }
  }

  light = min(light, vec3f(12.0));
  let n = f32(job.sample);
  let l = lum(light);
  accum[px] = select(accum[px], vec4f(0.0), job.sample == 0u) + vec4f(light, l * l);
  if (job.sample > 0u) {
    let before = unpack_guide(guides[px]);
    let share = 1.0 / (n + 1.0);
    let hits = (before.cover + before.ground) * n;
    let now = guide.cover + guide.ground;
    guide.depth = (before.depth * hits + guide.depth * now) / max(hits + now, 1.0);
    guide.normal = normalize(before.normal * hits + guide.normal * now + vec3f(0.0, 0.0, 1e-6));
    guide.albedo = mix(before.albedo, guide.albedo, share);
    guide.cover = mix(before.cover, guide.cover, share);
    guide.ground = mix(before.ground, guide.ground, share);
  }
  guides[px] = pack_guide(guide);
}`;

const FILTER_WGSL = VIEW_WGSL + /* wgsl */ `
// The rows above \`row\` have a sample more than the others.
struct Pass { samples : u32, row : u32, step : u32, strength : f32 };
@group(0) @binding(0) var<uniform> view : View;
@group(0) @binding(1) var<uniform> job : Pass;
@group(0) @binding(2) var<storage, read> accum : array<vec4f>;
@group(0) @binding(3) var<storage, read> guides : array<vec4u>;
@group(0) @binding(4) var<storage, read> src : array<vec2u>;
@group(0) @binding(5) var<storage, read_write> dst : array<vec2u>;

fn load(i : u32) -> vec4f { return vec4f(unpack2x16float(src[i].x), unpack2x16float(src[i].y)); }
fn store(i : u32, c : vec4f) { dst[i] = vec2u(pack2x16float(c.rg), pack2x16float(c.ba)); }
fn samples_at(y : u32) -> f32 { return f32(job.samples + select(0u, 1u, y < job.row)); }

// The light on the surface, without its colour, and how much that still varies.
@compute @workgroup_size(8, 8)
fn prepare(@builtin(global_invocation_id) id : vec3u) {
  if (any(id.xy >= view.size)) { return; }
  let i = id.y * view.size.x + id.x;
  let n = samples_at(id.y);
  let a = accum[i];
  let mean = a.rgb / n;
  var spread = max(a.w / n - lum(mean) * lum(mean), 0.0);
  if (n < 16.0) {                  // too few to tell: ask the neighbours too
    var m = vec3f(0.0);
    let near = max(vec2i(id.xy) - 3, vec2i(0));
    let far = min(vec2i(id.xy) + 3, vec2i(view.size) - 1);
    for (var y = near.y; y <= far.y; y = y + 1) {
      for (var x = near.x; x <= far.x; x = x + 1) {
        let l = lum(accum[u32(y) * view.size.x + u32(x)].rgb) / samples_at(u32(y));
        m = m + vec3f(l, l * l, 1.0);
      }
    }
    spread = max(spread, (m.y / m.z - m.x * m.x / (m.z * m.z)) * n);
  }
  let t = tint(unpack_guide(guides[i]));
  store(i, vec4f(mean / t, min(spread / n / (lum(t) * lum(t)), 1000.0)));
}

@compute @workgroup_size(8, 8)
fn smooth_out(@builtin(global_invocation_id) id : vec3u) {
  if (any(id.xy >= view.size)) { return; }
  let i = id.y * view.size.x + id.x;
  let c0 = load(i);
  let g0 = unpack_guide(guides[i]);
  if (g0.cover + g0.ground == 0.0) { dst[i] = src[i]; return; }
  let size = vec2f(view.size);
  let r0 = camera_ray(&view, (vec2f(id.xy) + 0.5) / size);
  let p0 = r0.o + r0.d * g0.depth;
  let l0 = lum(c0.rgb);
  let last = vec2i(view.size) - 1;

  var noise = 0.0;                 // what varies here, over 3 x 3 pixels
  for (var y = -1; y <= 1; y = y + 1) {
    for (var x = -1; x <= 1; x = x + 1) {
      let q = vec2u(clamp(vec2i(id.xy) + vec2i(x, y), vec2i(0), last));
      noise = noise + load(q.y * view.size.x + q.x).a * f32((2 - abs(x)) * (2 - abs(y))) / 16.0;
    }
  }
  let same = 4.0 * sqrt(max(noise, 0.0)) + 1e-3;
  let apart = 0.004 + 0.002 * g0.depth;   // metres off the plane of this pixel

  let kernel = array<f32, 3>(0.375, 0.25, 0.0625);
  var sum = vec4f(0.0);
  var weights = 0.0;
  var edge = vec4f(0.0);           // the same for a pixel on an edge, that is on no one plane
  var edges = 0.0;
  for (var y = -2; y <= 2; y = y + 1) {
    for (var x = -2; x <= 2; x = x + 1) {
      let q = vec2i(id.xy) + vec2i(x, y) * i32(job.step);
      if (any(q < vec2i(0)) || any(q > last)) { continue; }
      let j = u32(q.y) * view.size.x + u32(q.x);
      let g = unpack_guide(guides[j]);
      if (g.cover + g.ground == 0.0 || (g.ground > 0.5) != (g0.ground > 0.5)) { continue; }
      let c = load(j);
      let r = camera_ray(&view, (vec2f(q) + 0.5) / size);
      let off = abs(dot(g0.normal, r.o + r.d * g.depth - p0));
      let k = kernel[abs(x)] * kernel[abs(y)] * exp(-abs(l0 - lum(c.rgb)) / same);
      let w = k * pow(max(dot(g0.normal, g.normal), 0.0), 64.0) * exp(-off / apart);
      sum = sum + vec4f(c.rgb * w, c.a * w * w);
      weights = weights + w;
      let v = k * exp(-abs(g.depth - g0.depth) / (0.02 * g0.depth));
      edge = edge + vec4f(c.rgb * v, c.a * v * v);
      edges = edges + v;
    }
  }
  if (weights < 0.2) { sum = edge; weights = edges; }
  if (weights < 1e-5) { dst[i] = src[i]; return; }
  store(i, vec4f(sum.rgb / weights, sum.a / (weights * weights)));
}

// Back to colours, and how much of what is behind them they hide.
@compute @workgroup_size(8, 8)
fn finish(@builtin(global_invocation_id) id : vec3u) {
  if (any(id.xy >= view.size)) { return; }
  let i = id.y * view.size.x + id.x;
  let g = unpack_guide(guides[i]);
  let c = mix(accum[i].rgb / samples_at(id.y) / tint(g), load(i).rgb, job.strength);
  store(i, vec4f(c * g.albedo, g.cover + g.ground * 0.75 * (1.0 - min(lum(c), 1.0))));
}

// How bright to show it: a room is much darker than the street, as for the eye. It goes
// by the light on the surfaces, so a dark model stays dark.
@compute @workgroup_size(1)
fn expose() {
  var sum = 0.0;
  var count = 0.0;
  for (var k = 0u; k < 4096u; k = k + 1u) {
    let q = (vec2u(k % 64u, k / 64u) * 2u + 1u) * view.size / 128u;
    let i = q.y * view.size.x + q.x;
    if (unpack_guide(guides[i]).cover < 0.95) { continue; }
    sum = sum + log2(max(lum(load(i).rgb), 1e-4));
    count = count + 1.0;
  }
  dst[0] = vec2u(bitcast<u32>(clamp(0.7 / exp2(sum / max(count, 1.0)), 0.3, 12.0)), 0u);
}`;

const SHOW_WGSL = VIEW_WGSL + /* wgsl */ `
@group(0) @binding(0) var<uniform> view : View;
@group(0) @binding(1) var<uniform> exposure : vec4f;
@group(0) @binding(2) var<storage, read> picture : array<vec2u>;
@group(0) @binding(3) var<storage, read> guides : array<vec4u>;
@group(0) @binding(4) var<storage, read> measured : array<vec2u>;

@vertex
fn vs(@builtin(vertex_index) i : u32) -> @builtin(position) vec4f {
  return vec4f(f32(i & 1u) * 4.0 - 1.0, f32(i >> 1u) * 4.0 - 1.0, 0.0, 1.0);
}
fn aces(x : vec3f) -> vec3f { return clamp(x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14), vec3f(0.0), vec3f(1.0)); }

@fragment
fn fs(@builtin(position) pos : vec4f) -> @location(0) vec4f {
  let at = pos.xy / vec2f(view.width, view.height);
  let q = min(vec2u(at * vec2f(view.size)), view.size - 1u);
  let i = q.y * view.size.x + q.x;
  let c = vec4f(unpack2x16float(picture[i].x), unpack2x16float(picture[i].y));
  if (c.a < 0.002) { discard; }
  let g = unpack_guide(guides[i]);
  let e = bitcast<f32>(measured[0].x) * exposure.x;
  // The part of the pixel that is covered gets the tone, not that part mixed with nothing.
  return vec4f(aces(c.rgb / max(g.cover, 0.02) * e) * g.cover, c.a);
}`;

// Runs in the worker. A message is { wasm } first, then meshes or instances.
function treeWorker() {
  let core = null;
  const into = function (array) {
    const at = core.pt_alloc(array.byteLength) >>> 0;
    new Uint8Array(core.memory.buffer, at, array.byteLength).set(new Uint8Array(array.buffer || array, array.byteOffset || 0, array.byteLength));
    return at;
  };
  const out = function (at, bytes) { return core.memory.buffer.slice(at >>> 0, (at >>> 0) + bytes); };
  const work = {
    async wasm(m) {
      const imports = {};
      for (const i of WebAssembly.Module.imports(m.wasm)) (imports[i.module] = imports[i.module] || {})[i.name] = function () { return 0; };
      core = (await WebAssembly.instantiate(m.wasm, imports)).exports;
      if (core._initialize) core._initialize();
      return [{}];
    },
    // `rows`: vertices at, their count, indices at, their count; `sizes`: 3 a mesh.
    meshes(m) {
      core.pt_begin();
      const at = into(m.data), rows = m.rows, roots = new Int32Array(rows.length / 4);
      for (let i = 0; i < roots.length; i++) {
        roots[i] = core.pt_mesh(at + rows[i * 4], rows[i * 4 + 1], at + rows[i * 4 + 2], rows[i * 4 + 3],
                                m.sizes[i * 3], m.sizes[i * 3 + 1], m.sizes[i * 3 + 2], m.triBase, m.nodeBase);
      }
      core.pt_free(at);
      const tris = out(core.pt_tris(), core.pt_tri_count() * 28), nodes = out(core.pt_nodes(), core.pt_node_count() * 16);
      return [{ roots: roots, tris: tris, nodes: nodes }, [tris, nodes]];
    },
    instances(m) {
      const a = into(m.instances), b = into(m.places);
      const count = core.pt_top(a, m.instances.byteLength / 64, b);
      core.pt_free(a);
      core.pt_free(b);
      const top = out(core.pt_top_nodes(), core.pt_top_count() * 32), instances = out(core.pt_instances(), count * 80);
      return [{ count: count, top: top, instances: instances, bounds: new Float32Array(out(core.pt_bounds(), 24)) }, [top, instances]];
    },
  };
  onmessage = async function (e) {
    try {
      const answer = await work[e.data.work](e.data);
      postMessage(answer[0], answer[1] || []);
    } catch (error) {
      postMessage({ error: String(error && error.message || error) });
    }
  };
}

// host: { Module, redraw(), sun() and ground() }, the last two as the viewer's settings
// have them now: the direction of the sun, and the height of the ground or null.
export async function createPathTracer(host) {
  const Module = host.Module;
  const handle = Module._ifcv_trace_device_c();   // the call makes __ifcvGpu
  const device = Module.__ifcvGpu(handle);
  const format = ['bgra8unorm', 'bgra8unorm-srgb', 'rgba8unorm', 'rgba8unorm-srgb'][Module._ifcv_trace_format_c()];
  const queue = device.queue;
  const options = {};             // ifcviewer.js has the defaults, and sets them all at the start
  const bindingLimit = device.limits.maxStorageBufferBindingSize;
  const triLimit = Math.floor(Math.min(bindingLimit, device.limits.maxBufferSize) / TRI_BYTES);

  // ---- The worker -----------------------------------------------------------
  const source = URL.createObjectURL(new Blob(['(' + treeWorker + ')()'], { type: 'text/javascript' }));
  const worker = new Worker(source);
  URL.revokeObjectURL(source);
  const answers = [];              // it does one thing after the other
  worker.onmessage = function (e) {
    const answer = answers.shift();
    if (e.data.error) answer.reject(new Error('path tracer: ' + e.data.error)); else answer.resolve(e.data);
  };
  worker.onerror = function (e) { while (answers.length) answers.shift().reject(new Error('path tracer: ' + e.message)); };
  function ask(work, message, transfer) {
    return new Promise(function (resolve, reject) {
      answers.push({ resolve: resolve, reject: reject });
      worker.postMessage(Object.assign({ work: work }, message), transfer || []);
    });
  }

  // ---- Pipelines ------------------------------------------------------------
  const COMPUTE = GPUShaderStage.COMPUTE, FRAGMENT = GPUShaderStage.FRAGMENT;
  const layoutOf = function (visibility, types) {
    return device.createBindGroupLayout({ entries: types.map(function (type, i) { return { binding: i, visibility: visibility, buffer: { type: type } }; }) });
  };
  const RO = 'read-only-storage';
  const traceLayout = layoutOf(COMPUTE, ['uniform', RO, RO, RO, RO, 'storage', 'storage', 'storage']);
  const stepLayout = layoutOf(COMPUTE, ['uniform']);
  const filterLayout = layoutOf(COMPUTE, ['uniform', 'uniform', RO, RO, RO, 'storage']);
  const showLayout = layoutOf(FRAGMENT, ['uniform', 'uniform', RO, RO, RO]);
  const module = function (code, label) { return device.createShaderModule({ code: code, label: 'pathtracer.' + label }); };
  const traceModule = module(TRACE_WGSL, 'trace'), filterModule = module(FILTER_WGSL, 'filter'), showModule = module(SHOW_WGSL, 'show');
  const compute = function (shader, entry, layouts) {
    return device.createComputePipelineAsync({
      layout: device.createPipelineLayout({ bindGroupLayouts: layouts }), compute: { module: shader, entryPoint: entry },
    });
  };
  const over = { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' };
  const wasm = fetch(new URL('pathtracer.wasm', import.meta.url)).then(function (r) {
    if (!r.ok) throw new Error('path tracer: pathtracer.wasm answers ' + r.status);
    return r.arrayBuffer();
  }).then(function (bytes) { return WebAssembly.compile(bytes); });
  const made = await Promise.all([
    compute(traceModule, 'main', [traceLayout, stepLayout]),
    compute(traceModule, 'look_up', [traceLayout]),
    compute(filterModule, 'prepare', [filterLayout]),
    compute(filterModule, 'smooth_out', [filterLayout]),
    compute(filterModule, 'finish', [filterLayout]),
    compute(filterModule, 'expose', [filterLayout]),
    device.createRenderPipelineAsync({
      layout: device.createPipelineLayout({ bindGroupLayouts: [showLayout] }),
      vertex: { module: showModule, entryPoint: 'vs' },
      fragment: { module: showModule, entryPoint: 'fs', targets: [{ format: format, blend: { color: over, alpha: over } }] },
      primitive: { topology: 'triangle-list' },
      depthStencil: { format: 'depth32float', depthWriteEnabled: false, depthCompare: 'always' },
      multisample: { count: 4 },
    }),
    wasm.then(function (compiled) { return ask('wasm', { wasm: compiled }); }),
  ]);
  const tracePipe = made[0], lookPipe = made[1], preparePipe = made[2], smoothPipe = made[3], finishPipe = made[4], exposePipe = made[5], showPipe = made[6];

  const uniform = function (bytes) { return device.createBuffer({ size: bytes, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }); };
  const storage = function (bytes) {
    return device.createBuffer({ size: Math.max(16, Math.ceil(bytes / 4) * 4), usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC });
  };
  const group = function (layout, buffers) {
    return device.createBindGroup({ layout: layout, entries: buffers.map(function (b, i) { return { binding: i, resource: { buffer: b } }; }) });
  };
  const viewBuffer = uniform(272), exposureBuffer = uniform(16), measured = storage(16), indoors = storage(16);
  const steps = Array.from({ length: SLOTS }, function () { const b = uniform(16); return { buffer: b, group: group(stepLayout, [b]) }; });
  const passes = Array.from({ length: FILTER_PASSES + 1 }, function () { return uniform(16); });

  // ---- State ----------------------------------------------------------------
  let on = false, gone = false;
  // The scene
  let known = new Map();           // mesh key -> { root, tris, lo, hi }
  let triBuffer = null, nodeBuffer = null, topBuffer = null, instanceBuffer = null;
  let triCount = 0, nodeCount = 0;
  let records = null;              // the instances of the last sync, to see what changed
  let count = 0, bounds = null;    // what the rays can hit now
  let leftOut = 0;                 // triangles that do not fit
  let revision = -1, stale = true, syncing = false, traceGroup = null;
  // The picture
  let pixels = null;               // its buffers and bind groups
  const viewAt = Module._malloc(VIEW_FLOATS * 4);
  let view = new Float32Array(VIEW_FLOATS), viewKey = '';
  let samples = 0, row = 0, shown = 0, shownAt = 0, startedAt = 0, changedAt = 0;
  let turn = 0, running = false, rows = 64, seed = 1;
  let cleaned = 0;                 // the samples in the last picture of the network
  const networks = {};             // file -> { denoiser, failed }

  function restart() { turn++; samples = row = shown = cleaned = 0; startedAt = 0; }

  // The network that the options ask for, null without one. It loads when it is asked for first.
  function network() {
    const file = NETWORKS[options.denoise];
    if (!file) return null;
    if (!networks[file]) {
      const it = networks[file] = { denoiser: null, failed: false };
      import(new URL('denoiser.js', import.meta.url).href)
        .then(function (m) { return m.createDenoiser(device, VIEW_WGSL, file); })
        .then(function (d) { if (gone) d.destroy(); else it.denoiser = d; })
        .catch(function (e) { it.failed = true; if (!gone) console.error(e); });
    }
    return networks[file].failed ? null : networks[file];
  }

  // Reads the camera; true when the picture is not of this view any more.
  function viewChanged() {
    Module._ifcv_trace_view_c(viewAt);
    const now = Module.HEAPF32.subarray(viewAt >>> 2, (viewAt >>> 2) + VIEW_FLOATS);
    const key = host.sun().concat(host.ground(), options.bounces, options.roomLight).join();
    let same = key === viewKey;
    for (let i = 0; same && i < VIEW_FLOATS; i++) same = now[i] === view[i];
    if (same) return false;
    view = now.slice();
    viewKey = key;
    changedAt = performance.now();
    restart();
    return true;
  }

  // ---- The scene ------------------------------------------------------------
  const pause = function () { return new Promise(function (resolve) { setTimeout(resolve); }); };
  async function upload(buffer, offset, bytes) {
    for (let at = 0; at < bytes.byteLength; at += UPLOAD_BYTES) {
      if (at) await pause();
      queue.writeBuffer(buffer, offset + at, bytes, at, Math.min(UPLOAD_BYTES, bytes.byteLength - at));
    }
  }
  // The buffer, or a larger one with the same in it.
  function grown(buffer, used, needed, room) {
    if (buffer && buffer.size >= needed) return buffer;
    const larger = storage(Math.min(Math.max(needed, room), device.limits.maxBufferSize));
    if (buffer) {
      const encoder = device.createCommandEncoder();
      if (used) encoder.copyBufferToBuffer(buffer, 0, larger, 0, used);
      queue.submit([encoder.finish()]);
      buffer.destroy();
    }
    traceGroup = null;
    return larger;
  }

  // What the viewer draws now. The records are copied: they are in its heap.
  function list() {
    const at = Module._malloc(16);
    Module._ifcv_trace_scene_c(at);
    const out = Module.HEAPU32.slice(at >>> 2, (at >>> 2) + 4);
    Module._free(at);
    const words = function (from, n) { return Module.HEAPU32.slice(from >>> 2, (from >>> 2) + n); };
    return { meshes: words(out[0], out[1] * MESH_WORDS), instances: words(out[2], out[3] * RECORD_WORDS) };
  }

  // The meshes that fit, the largest things first when not all do.
  function choose(meshes, instances) {
    const n = meshes.length / MESH_WORDS, all = [];
    let total = 0;
    for (let i = 0; i < n; i++) { all.push(i); total += Math.floor(meshes[i * MESH_WORDS + 3] / 3); }
    leftOut = 0;
    if (total <= triLimit) return all;
    const f = new Float32Array(meshes.buffer), t = new Float32Array(instances.buffer), size = new Float32Array(n);
    for (let i = 0; i < instances.length; i += RECORD_WORDS) {
      const m = instances[i], k = m * MESH_WORDS + 8;
      size[m] = Math.max(size[m], Math.hypot(f[k + 3] - f[k], f[k + 4] - f[k + 1], f[k + 5] - f[k + 2]) * Math.hypot(t[i + 4], t[i + 8], t[i + 12]));
    }
    all.sort(function (a, b) { return size[b] - size[a]; });
    let used = 0;
    return all.filter(function (i) {
      const tris = Math.floor(meshes[i * MESH_WORDS + 3] / 3);
      if (used + tris > triLimit) { leftOut += tris; return false; }
      used += tris;
      return true;
    });
  }

  function forget() {
    known = new Map();
    triCount = nodeCount = 0;
    records = null;
  }

  // Brings the trees up to date, in rounds: meshes that are new, then the instances.
  async function sync() {
    syncing = true;
    try {
      const at = Module._ifcv_trace_revision_c() >>> 0;
      const scene = list(), meshes = scene.meshes, f = new Float32Array(meshes.buffer);
      const keys = new Array(meshes.length / MESH_WORDS);
      const keyOf = function (i) {
        const m = i * MESH_WORDS;
        return keys[i] || (keys[i] = meshes[m] + ' ' + meshes[m + 1] + ' ' + meshes[m + 2] + ' ' + meshes[m + 3]);
      };
      const chosen = choose(meshes, scene.instances);
      const batch = [];
      let bytes = 0, tris = 0, more = 0;
      for (const i of chosen) {
        const m = i * MESH_WORDS;
        if (!meshes[m + 4] || known.has(keyOf(i))) continue;
        const need = meshes[m + 2] * 12 + meshes[m + 3] * 4;
        more += Math.floor(meshes[m + 3] / 3);
        if (batch.length && bytes + need > BATCH_BYTES) continue;
        batch.push(i);
        bytes += need;
        tris += Math.floor(meshes[m + 3] / 3);
      }
      if (triCount + more > triLimit && known.size) { forget(); return; }   // of models that are gone

      if (batch.length) {
        // Copied before anything else can move them, then read without waiting for the GPU.
        const staging = device.createBuffer({ size: bytes, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
        const encoder = device.createCommandEncoder();
        const rowsOf = new Uint32Array(batch.length * 4), sizes = new Float32Array(batch.length * 3);
        let to = 0;
        batch.forEach(function (i, k) {
          const m = i * MESH_WORDS, vertexBytes = meshes[m + 2] * 12, indexBytes = meshes[m + 3] * 4;
          encoder.copyBufferToBuffer(Module.__ifcvGpu(meshes[m + 4]), meshes[m + 6], staging, to, vertexBytes);
          encoder.copyBufferToBuffer(Module.__ifcvGpu(meshes[m + 5]), meshes[m + 7], staging, to + vertexBytes, indexBytes);
          rowsOf.set([to, meshes[m + 2], to + vertexBytes, meshes[m + 3]], k * 4);
          for (let a = 0; a < 3; a++) sizes[k * 3 + a] = f[m + 11 + a] - f[m + 8 + a];
          to += vertexBytes + indexBytes;
        });
        queue.submit([encoder.finish()]);
        await staging.mapAsync(GPUMapMode.READ);
        const data = staging.getMappedRange().slice(0);
        staging.destroy();
        const built = await ask('meshes', { data: data, rows: rowsOf, sizes: sizes, triBase: triCount, nodeBase: nodeCount }, [data]);
        if (gone) return;
        const triEnd = triCount * TRI_BYTES + built.tris.byteLength, nodeEnd = nodeCount * NODE_BYTES + built.nodes.byteLength;
        if (nodeEnd > bindingLimit || triEnd > bindingLimit) throw new Error('path tracer: the model is too large');
        triBuffer = grown(triBuffer, triCount * TRI_BYTES, triEnd, (triCount + more) * TRI_BYTES);
        nodeBuffer = grown(nodeBuffer, nodeCount * NODE_BYTES, nodeEnd, nodeEnd * 1.5);
        await upload(triBuffer, triCount * TRI_BYTES, built.tris);
        await upload(nodeBuffer, nodeCount * NODE_BYTES, built.nodes);
        triCount += built.tris.byteLength / TRI_BYTES;
        nodeCount += built.nodes.byteLength / NODE_BYTES;
        batch.forEach(function (i, k) { known.set(keyOf(i), built.roots[k]); });
        records = null;
        return;                    // the next round looks for more
      }

      const same = records && records.length === scene.instances.length && records.every(function (w, i) { return w === scene.instances[i]; });
      if (!same) {
        const places = new Uint32Array(keys.length * 7), kept = new Set(chosen);
        for (let i = 0; i < keys.length; i++) {
          const root = kept.has(i) ? known.get(keyOf(i)) : undefined;
          places[i * 7] = root === undefined ? 0xffffffff : root;   // -1 for a mesh with nothing in it
          places.set(meshes.subarray(i * MESH_WORDS + 8, i * MESH_WORDS + 14), i * 7 + 1);
        }
        const built = await ask('instances', { instances: scene.instances, places: places });
        if (gone) return;
        if (built.instances.byteLength > bindingLimit) throw new Error('path tracer: too many objects');
        count = 0;                 // no rays while the two buffers do not belong together
        topBuffer = grown(topBuffer, 0, built.top.byteLength, built.top.byteLength * 1.2);
        instanceBuffer = grown(instanceBuffer, 0, built.instances.byteLength, built.instances.byteLength * 1.2);
        await upload(topBuffer, 0, built.top);
        await upload(instanceBuffer, 0, built.instances);
        count = built.count;
        bounds = built.bounds;
        records = scene.instances;
        restart();
      }
      revision = at;
      stale = false;
      host.redraw();
    } finally {
      syncing = false;
    }
  }

  // ---- The picture ----------------------------------------------------------
  function release() {
    for (const file in networks) if (networks[file].denoiser) networks[file].denoiser.free();
    if (pixels) pixels.buffers.forEach(function (b) { b.destroy(); });
    pixels = traceGroup = null;
  }

  function ready() {
    const width = view[7], height = view[11];
    const scale = Math.min(1, Math.sqrt(bindingLimit / 16 / (width * height)));   // 16 bytes a pixel, in one buffer
    const w = Math.max(1, Math.floor(width * scale)), h = Math.max(1, Math.floor(height * scale));
    if (!pixels || pixels.w !== w || pixels.h !== h) {
      release();
      const accum = storage(w * h * 16), guides = storage(w * h * 16);
      const ping = storage(w * h * 8), pong = storage(w * h * 8), picture = storage(w * h * 8);
      const step = function (k, src, dst) { return group(filterLayout, [viewBuffer, passes[k], accum, guides, src, dst]); };
      // The light goes from one buffer to the other, and from the last one to the picture.
      const smooth = [];
      for (let k = 0; k < FILTER_PASSES; k++) smooth.push(step(k + 1, k % 2 ? pong : ping, k % 2 ? ping : pong));
      const light = FILTER_PASSES % 2 ? pong : ping;
      pixels = {
        w: w, h: h, accum: accum, guides: guides, picture: picture, step: step, cleaned: null,
        buffers: [accum, guides, ping, pong, picture],
        prepare: step(0, picture, ping), smooth: smooth,
        // With the filter and without it: to colours, and the exposure.
        filtered: [step(0, light, picture), step(0, light, measured)], plain: [step(0, ping, picture), step(0, ping, measured)],
        show: group(showLayout, [viewBuffer, exposureBuffer, picture, guides, measured]),
      };
    }
    if (!traceGroup) traceGroup = group(traceLayout, [viewBuffer, nodeBuffer, triBuffer, topBuffer, instanceBuffer, pixels.accum, pixels.guides, indoors]);
    const data = new ArrayBuffer(272), f = new Float32Array(data), u = new Uint32Array(data);
    f.set(view);
    const sun = host.sun(), length = Math.hypot(sun[0], sun[1], sun[2]) || 1, ground = host.ground();
    f.set([sun[0] / length, sun[1] / length, sun[2] / length, sun[2] > 0 ? 5.5 : 0], 56);
    u.set([w, h, options.bounces], 60);
    f[64] = ground === null ? bounds[2] : ground;
    f[65] = Math.hypot(bounds[3] - bounds[0], bounds[4] - bounds[1], bounds[5] - bounds[2])
          + Math.hypot(view[0] - bounds[0], view[1] - bounds[1], view[2] - bounds[2]);
    f[66] = options.roomLight;
    queue.writeBuffer(viewBuffer, 0, data);
  }

  function tracing() {
    const net = network();
    return on && !gone && !stale && !syncing && count > 0 && !document.hidden
        && (samples < options.samples || net !== null && net.denoiser !== null && cleaned < samples)
        && performance.now() - changedAt > STILL_MS;
  }

  // The samples so far through the network; true when they are a picture.
  async function clean(net) {
    const mine = turn, kind = options.denoise, now = samples;
    device.pushErrorScope('out-of-memory');
    if (!pixels.cleaned) {
      const buffer = storage(pixels.w * pixels.h * 8);
      pixels.buffers.push(buffer);
      pixels.cleaned = { buffer: buffer, finish: [pixels.step(0, buffer, pixels.picture), pixels.step(0, buffer, measured)] };
    }
    net.denoiser.fit(pixels.w, pixels.h, { view: viewBuffer, accum: pixels.accum, guides: pixels.guides }, pixels.cleaned.buffer);
    const full = await device.popErrorScope();
    if (full) {
      console.error(new Error('path tracer: no memory for the denoiser. ' + full.message));
      net.failed = true;
      net.denoiser.destroy();
      cleaned = 0;                 // the filter takes over
      return mine === turn && on && !gone;
    }
    const wanted = function () { return mine === turn && on && !gone && options.denoise === kind; };
    if (!wanted() || !await net.denoiser.run(now, row, wanted)) return false;
    cleaned = now;
    if (samples >= options.samples) net.denoiser.free();   // it was the last one
    return true;
  }

  // One slice of rows, or more where they take no time.
  async function rays() {
    const encoder = device.createCommandEncoder();
    const pass = encoder.beginComputePass({ label: 'pathtracer.trace' });
    pass.setBindGroup(0, traceGroup);
    if (samples === 0 && row === 0) { pass.setPipeline(lookPipe); pass.dispatchWorkgroups(1); }
    pass.setPipeline(tracePipe);
    for (let left = Math.round(rows), k = 0; left > 0 && k < SLOTS && samples < options.samples; k++) {
      const slice = Math.min(Math.ceil(left / 8) * 8, pixels.h - row);
      queue.writeBuffer(steps[k].buffer, 0, new Uint32Array([row, samples, seed + samples, 0]));
      pass.setBindGroup(1, steps[k].group);
      pass.dispatchWorkgroups(Math.ceil(pixels.w / 8), Math.ceil(slice / 8));
      left -= slice;
      row += slice;
      if (row >= pixels.h) { row = 0; samples++; }
    }
    pass.end();
    const from = performance.now();
    queue.submit([encoder.finish()]);
    await queue.onSubmittedWorkDone();
    const took = performance.now() - from;
    rows = Math.min(pixels ? pixels.h * SLOTS : 64, Math.max(8, rows * Math.min(2, Math.max(0.4, TARGET_MS / took))));
  }

  async function run() {
    running = true;
    try {
      while (tracing()) {
        const mine = turn;
        if (!startedAt) { startedAt = performance.now(); ready(); }
        if (samples < options.samples) {
          await rays();
          if (mine !== turn || !on || gone) continue;
        }
        const net = network(), now = performance.now();
        if (net && net.denoiser && (samples >= options.samples || samples >= Math.max(options.denoiseStart, cleaned * 4))) {
          if (await clean(net)) resolve();
          continue;
        }
        if (cleaned) continue;     // the next picture is of the network too
        const due = shown === 0 ? samples >= 4 || (samples > 0 && now - startedAt > 500)
                                : samples >= options.samples || (samples >= shown * 1.3 && now - shownAt > SHOW_MS);
        if (due) resolve();
      }
    } finally {
      running = false;
    }
  }

  // Samples to picture, and the viewer draws it.
  function resolve() {
    const strength = new Uint32Array(new Float32Array([options.denoise ? options.denoiseStrength : 0]).buffer)[0];
    for (let k = 0; k < passes.length; k++) queue.writeBuffer(passes[k], 0, new Uint32Array([samples, row, k ? 1 << (k - 1) : 1, strength]));
    queue.writeBuffer(exposureBuffer, 0, new Float32Array([options.exposure, 0, 0, 0]));
    const encoder = device.createCommandEncoder();
    const pass = encoder.beginComputePass({ label: 'pathtracer.filter' });
    const dispatch = function (pipe, bind, x, y) { pass.setPipeline(pipe); pass.setBindGroup(0, bind); pass.dispatchWorkgroups(x, y); };
    const x = Math.ceil(pixels.w / 8), y = Math.ceil(pixels.h / 8);
    if (!cleaned) dispatch(preparePipe, pixels.prepare, x, y);
    if (!cleaned && options.denoise) pixels.smooth.forEach(function (bind) { dispatch(smoothPipe, bind, x, y); });
    const last = cleaned ? pixels.cleaned.finish : options.denoise ? pixels.filtered : pixels.plain;
    dispatch(finishPipe, last[0], x, y);
    dispatch(exposePipe, last[1], 1, 1);
    pass.end();
    queue.submit([encoder.finish()]);
    shown = samples;
    shownAt = performance.now();
    host.redraw();
  }

  // In the main pass of the viewer; true when it is the picture that is drawn.
  Module.__ifcvDrawSceneImage = function (pass) {
    if (!on || gone) return false;
    if ((Module._ifcv_trace_revision_c() >>> 0) !== revision) stale = true;
    if (viewChanged() || stale || !shown || !count || !pixels) return false;
    pass.setPipeline(showPipe);
    pass.setBindGroup(0, pixels.show);
    pass.draw(3);
    return true;
  };

  const failed = function (e) { if (!gone) { console.error(e); on = false; host.redraw(); } };

  return {
    // Once per animation frame.
    tick: function () {
      if (!on || gone || document.hidden) return;
      viewChanged();
      if (!stale && (Module._ifcv_trace_revision_c() >>> 0) !== revision) stale = true;
      if (performance.now() - changedAt < STILL_MS) return;
      if (stale) {
        if (!syncing) sync().catch(failed);
      } else if (!running && tracing()) {
        run().catch(failed);
      }
    },
    enable: function (value) {
      if (on === !!value) return;
      on = !!value;
      restart();
      if (!on) release();
      host.redraw();
    },
    setOptions: function (o) {
      if (o.denoise !== undefined && o.denoise !== options.denoise) {
        const before = networks[NETWORKS[options.denoise]];
        if (before && before.denoiser) before.denoiser.free();
        cleaned = 0;
      }
      Object.assign(options, o);
      if (on && !stale && !viewChanged() && pixels && samples > 0 && !document.hidden) resolve();
    },
    // preparing: the trees are not up to date yet. leftOut: triangles that do not fit.
    // denoised: the samples in the last picture of the network, 0 before the first one.
    state: function () {
      return { on: on, preparing: on && stale, samples: samples, denoised: cleaned,
               done: on && !stale && samples >= options.samples && (cleaned >= samples || !network()),
               triangles: triCount, objects: count, leftOut: leftOut };
    },
    destroy: function () {
      gone = true;
      worker.terminate();
      Module.__ifcvDrawSceneImage = null;
      Module._free(viewAt);
    },
  };
}
