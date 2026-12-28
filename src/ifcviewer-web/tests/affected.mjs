// This file was generated with the assistance of an AI coding tool.
//
// Runs only the specs that a change can affect.
//
//   node affected.mjs [--base <ref>] [--all] [--dry] [-- <playwright args>]
//
// The change is the working tree against HEAD, or against the merge base
// with <ref> (for a whole branch). Selection, in order:
//   1. a changed spec runs;
//   2. a test-harness file (server, config) runs every spec;
//   3. a file in AREAS runs the specs of its area;
//   4. a change in a shared file (SHARED) runs the specs that call the API
//      it reaches: changed C++ function -> C export -> ifcviewer.js member
//      -> specs that call that member. A change that reaches no member
//      (the render loop, a helper) runs every spec;
//   5. any other file under src/ifcviewer* runs every spec.
// smoke.spec always runs. --all runs every spec (the strategy before a PR).
import { execFileSync, spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const git = (...a) => execFileSync('git', a, { cwd: here, encoding: 'utf8' });
const root = git('rev-parse', '--show-toplevel').trim();
const web = join(here, '..');
const ALWAYS = ['smoke.spec.mjs'];
const OPT_IN = ['bench.spec.mjs'];   // runs only when named or changed

// Files with their own specs. Paths are relative to the repository root.
const AREAS = [
  [/^src\/ifcviewer\/(GpuKit\.h|Viewport(Oit|Shadow|Post|Sky|Fog)\.cpp)$/, ['features', 'snapshot', 'background', 'frame-cost']],
  [/^src\/ifcviewer\/ViewportSnapshot\.cpp$/, ['snapshot', 'background']],
  [/^src\/ifcviewer\/(MeasureReadout|LengthMeasurement)\./, ['measure']],
  [/^src\/ifcviewer\/(AxisIndicator|Grid|OriginAxes)[^/]*$/, ['axis', 'snapshot']],
  [/^src\/ifcviewer\/SelectionGroups[^/]*$/, ['scripting', 'xray-marquee', 'outline']],
  [/^src\/ifcviewer\/Section(Gizmo|Cap|Plane)[^/]*$/, ['section-planes', 'section-caps']],
  [/^src\/ifcviewer\/(GpuBudget|GpuMemory|GpuAllocScope|BufferPool|ModelGpuData)[^/]*$/, ['memory', 'bindgroup-heap', 'remove']],
  [/^src\/ifcviewer\/(StreamedRecords|IfcView)[^/]*$/, ['model-loaded-objects', 'remove', 'opfs-cache', 'memory']],
  [/^src\/ifcviewer\/(SnapMesh|ViewportSnap)\./, ['snap']],
  [/^src\/ifcviewer\/LodBuilder\./, ['lod']],
  [/^src\/ifcviewer\/ViewportTrace\.cpp$|^src\/ifcviewer-web\/(pathtracer\/|web\/(pathtracer|denoiser)[^/]*$)/, ['pathtracer']],
  [/^src\/ifcviewer-web\/WebFederation\./, ['federation', 'model-order']],
  [/^src\/ifcviewer-web\/WebViewportHost\./, ['redraw', 'destroy']],
  // No spec covers these yet: smoke only.
  [/\.(md|txt)$|^src\/ifcviewer-web\/npm\//, []],
];
const SHARED = /^src\/ifcviewer\/ViewportCore\.(cpp|h)$|^src\/ifcviewer-web\/(main_web\.cpp|web\/ifcviewer\.js)$/;
const HARNESS = /^src\/ifcviewer-web\/tests\/(serve\.mjs|playwright\.config\.mjs|package\.json|affected\.mjs)$|CMakeLists\.txt$/;

const args = process.argv.slice(2);
const pass = args.includes('--') ? args.splice(args.indexOf('--')).slice(1) : [];
const opt = (k) => { const i = args.indexOf(k); return i < 0 ? null : args[i + 1]; };
const base = opt('--base') ? git('merge-base', opt('--base'), 'HEAD').trim() : 'HEAD';

const specs = readdirSync(here).filter((f) => f.endsWith('.spec.mjs') && !f.startsWith('_'));
const specText = Object.fromEntries(specs.map((f) => [f, readFileSync(join(here, f), 'utf8')]));
const chosen = new Map();   // spec -> reason
let all = args.includes('--all') ? '--all' : null;
const pick = (list, why) => list.forEach((s) => {
  const f = s.endsWith('.spec.mjs') ? s : s + '.spec.mjs';
  if (specText[f] !== undefined && !chosen.has(f) && (!OPT_IN.includes(f) || why === 'changed')) chosen.set(f, why);
});

// ifcviewer.js member -> exports it calls; main_web.cpp export -> core methods it calls.
function owners(file, open, ref) {
  const map = new Map();
  let cur = null;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(open);
    if (m) cur = m[1];
    if (!cur) continue;
    for (const r of line.matchAll(ref)) {
      if (!map.has(r[1])) map.set(r[1], new Set());
      map.get(r[1]).add(cur);
    }
  }
  return map;
}
const jsByExport = owners(join(web, 'web/ifcviewer.js'), /^ {6}(\w+): (?:async )?function/, /Module\._(\w+)/g);
const exportByMethod = owners(join(web, 'main_web.cpp'), /EMSCRIPTEN_KEEPALIVE [^(]*?\b(\w+)\(/, /core\.(\w+)\(/g);
const apiSource = readFileSync(join(web, "web/ifcviewer.js"), "utf8");
const apiMembers = new Set([...apiSource.matchAll(/^ {6}(\w+): (?:async )?function/gm), ...apiSource.matchAll(/(\w+): \w+Group\.(?:get|set)\b/g)].map((m) => m[1]));
const callers = (name) => apiMembers.has(name)
  ? specs.filter((f) => new RegExp('\\.' + name + '\\(').test(specText[f])) : [];
function specsFor(token) {
  const members = new Set([token]);
  for (const e of [token, ...(exportByMethod.get(token) || [])]) (jsByExport.get(e) || []).forEach((m) => members.add(m));
  return [...members].flatMap(callers);
}

// The function a line is in: an ifcviewer.js API member or helper, or a
// C++ function defined at column 0.
function enclosing(text, line, js) {
  for (let i = Math.min(line, text.length) - 1; i >= 0; i--) {
    const l = text[i];
    const m = js ? l.match(/^ {6}(\w+): |^\s*(?:async )?function (\w+)/)
                 : !/^[\s{}#/]|^namespace/.test(l) && !/;\s*$/.test(l) && l.match(/\b(\w+)\s*\(/);
    if (m) return m[1] || m[2];
  }
  return null;
}

// The changed files, with hunks for the shared ones.
const files = new Set(git('diff', '--name-only', base).split('\n').filter(Boolean));
git('ls-files', '--others', '--exclude-standard', root).split('\n').filter(Boolean)
  .forEach((f) => files.add(relative(root, join(here, f)).replace(/\\/g, '/')));
for (const f of files) {
  if (!/^src\/ifcviewer/.test(f) || all) continue;
  const name = f.split('/').pop();
  if (/\.spec\.mjs$/.test(f)) { if (!name.startsWith('_')) pick([name], 'changed'); continue; }
  if (HARNESS.test(f)) { all = f; continue; }
  const area = AREAS.find(([re]) => re.test(f));
  if (area) { pick(area[1], f); continue; }
  if (!SHARED.test(f)) { all = f; continue; }
  // One hunk at a time: the function around it and the identifiers on
  // its changed lines.
  const text = readFileSync(join(root, f), 'utf8').split(/\r?\n/);
  const diff = git('diff', '-U0', base, '--', join(root, f));
  for (const hunk of diff.split(/^@@/m).slice(1)) {
    const [head, ...lines] = hunk.split('\n');
    const fn = enclosing(text, Number((head.match(/\+(\d+)/) || [])[1] || 1), f.endsWith('.js'));
    const words = lines.filter((l) => /^[-+]/.test(l)).join(' ').match(/\b[a-zA-Z_]\w{3,}\b/g) || [];
    const found = [...new Set([fn, ...words].filter(Boolean))].flatMap(specsFor);
    if (!found.length) { all = `${f} (${fn || 'top level'}: reaches no API a spec calls)`; break; }
    pick(found, `${f} (${fn || 'top level'})`);
  }
}

let run;
if (all) {
  run = specs.filter((f) => !OPT_IN.includes(f) || chosen.has(f));
  console.log(`every spec: ${all}`);
} else {
  pick(ALWAYS, 'always');
  run = [...chosen.keys()];
  for (const [f, why] of chosen) console.log(`${f.padEnd(32)} ${why}`);
}
if (args.includes('--dry')) process.exit(0);
const r = spawnSync('npx', ['playwright', 'test', ...run, ...pass], { cwd: here, stdio: 'inherit', shell: true });
process.exit(r.status ?? 1);
