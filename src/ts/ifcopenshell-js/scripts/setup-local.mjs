// This file was generated with the assistance of an AI coding tool.
// SPDX-License-Identifier: LGPL-3.0-or-later

// Local setup, run by `npm install` (the `prepare` script) and by `npm run setup`.
// Brings in what `npm run build` needs that git does not track:
//
//   1. ../ifcopenshell-wasm/wasm/, the WASM binaries and API glue that
//      @ifcopenshell/wasm (linked to ../ifcopenshell-wasm) types and loads. Staged from
//      a native WASM build of this checkout when there is one (see that package's
//      scripts/stage.mjs), otherwise from the published @ifcopenshell/wasm package,
//      at the version src/bonsaiweb depends on.
//   2. src/python/util and src/python/api, transpiled from ifcopenshell-python by
//      src/transpiler/generate.py. Regenerated when the Python sources or the
//      transpiler changed since the last run.
//
// Skipped on CI (the workflows stage and transpile explicitly) and when
// IFCOPENSHELL_SKIP_SETUP=1. `--force` redoes both steps.
//   IFCOPENSHELL_WASM_DIR      an ifcwrap/wasm build output to stage from
//   IFCOPENSHELL_WASM_VERSION  the @ifcopenshell/wasm version to download instead
//   PYTHON                     the Python interpreter for the transpiler

import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const PACKAGE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const REPO_ROOT = resolve(PACKAGE_ROOT, '..', '..', '..');
const WASM_PACKAGE = resolve(PACKAGE_ROOT, '..', 'ifcopenshell-wasm');
const BONSAIWEB = resolve(REPO_ROOT, 'src', 'bonsaiweb');
const TRANSPILER = resolve(REPO_ROOT, 'src', 'transpiler');
const PYTHON_PACKAGE = resolve(REPO_ROOT, 'src', 'ifcopenshell-python', 'ifcopenshell');
const GENERATED = join(PACKAGE_ROOT, 'src', 'python');
// Inside src/python/util, which is ignored, so the stamp is never committed.
const STAMP = join(GENERATED, 'util', '.generated');

const force = process.argv.includes('--force');
const isWindows = process.platform === 'win32';

function log(message) {
  console.log(`[ifcopenshell setup] ${message}`);
}

function fail(message) {
  console.error(`[ifcopenshell setup] ${message}`);
  console.error('[ifcopenshell setup] Set IFCOPENSHELL_SKIP_SETUP=1 to install without this step.');
  process.exit(1);
}

function run(command, args, options = {}) {
  // npm and npx are .cmd files on Windows, which need a shell.
  const result = spawnSync(command, args, { stdio: 'inherit', shell: isWindows, ...options });
  return result.status === 0;
}

// With the Windows shell, arguments containing spaces need quoting.
const code = source => (isWindows ? `"${source}"` : source);

function capture(command, args, options = {}) {
  const result = spawnSync(command, args, { encoding: 'utf8', shell: isWindows, ...options });
  return result.status === 0 ? result.stdout.trim() : null;
}

// --- 1. WASM assets ---------------------------------------------------------

function hasNativeBuild() {
  return ['Linux', 'Darwin'].some(host =>
    existsSync(join(REPO_ROOT, 'build', host, 'wasm', 'build', 'ifcopenshell', 'ifcwrap', 'wasm', 'ifcopenshell_api.d.ts')),
  );
}

function wasmVersion() {
  if (process.env.IFCOPENSHELL_WASM_VERSION) return process.env.IFCOPENSHELL_WASM_VERSION;
  try {
    const pkg = JSON.parse(readFileSync(join(BONSAIWEB, 'package.json'), 'utf8'));
    const range = pkg.dependencies?.['@ifcopenshell/wasm'];
    if (range) return range;
  } catch {
    // No bonsaiweb, fall through.
  }
  return 'latest';
}

function downloadPublishedWasm() {
  const version = wasmVersion();
  const temp = mkdtempSync(join(tmpdir(), 'ifcopenshell-wasm-'));
  log(`Downloading @ifcopenshell/wasm@${version}...`);
  const json = capture('npm', ['pack', `@ifcopenshell/wasm@${version}`, '--json', '--pack-destination', temp], { cwd: temp });
  if (!json) fail(`npm pack @ifcopenshell/wasm@${version} failed.`);
  // A relative path: GNU tar (Git for Windows) reads `C:\...` as a remote host.
  const tarball = JSON.parse(json)[0].filename;
  if (!run('tar', ['-xzf', tarball], { cwd: temp, shell: false })) fail(`Could not extract ${join(temp, tarball)}.`);
  return { dir: join(temp, 'package', 'wasm'), temp };
}

function stageWasm() {
  if (!force && existsSync(join(WASM_PACKAGE, 'wasm', 'ifcopenshell_api.d.ts'))) {
    log('WASM assets already staged.');
    return;
  }

  if (!existsSync(join(WASM_PACKAGE, 'node_modules', 'esbuild'))) {
    log('Installing @ifcopenshell/wasm staging dependencies...');
    if (!run('npm', ['ci', '--no-audit', '--no-fund'], { cwd: WASM_PACKAGE })) fail('npm ci in src/ts/ifcopenshell-wasm failed.');
  }

  let download = null;
  const env = { ...process.env };
  if (!env.IFCOPENSHELL_WASM_DIR && !hasNativeBuild()) {
    download = downloadPublishedWasm();
    env.IFCOPENSHELL_WASM_DIR = download.dir;
  }

  // stage.mjs rewrites the tracked asset-manifest.js; keep it untouched when only
  // the line endings would change.
  const manifestPath = join(WASM_PACKAGE, 'asset-manifest.js');
  const manifestBefore = readFileSync(manifestPath, 'utf8');
  try {
    if (!run('npm', ['run', 'stage'], { cwd: WASM_PACKAGE, env })) fail('Staging the WASM assets failed.');
  } finally {
    if (download) rmSync(download.temp, { recursive: true, force: true });
  }
  const normalize = text => text.replace(/\r\n/g, '\n');
  if (normalize(readFileSync(manifestPath, 'utf8')) === normalize(manifestBefore)) {
    writeFileSync(manifestPath, manifestBefore);
  }
}

// --- 2. Transpiled ifcopenshell.util and ifcopenshell.api -------------------

function newestMtime(path) {
  if (!existsSync(path)) return 0;
  const stat = statSync(path);
  if (!stat.isDirectory()) return stat.mtimeMs;
  let newest = 0;
  for (const entry of readdirSync(path, { withFileTypes: true })) {
    if (entry.name === '__pycache__' || entry.name === 'parity') continue;
    newest = Math.max(newest, newestMtime(join(path, entry.name)));
  }
  return newest;
}

function transpiledUpToDate() {
  if (!existsSync(STAMP) || !existsSync(join(GENERATED, 'api'))) return false;
  const inputs = Math.max(
    newestMtime(join(PYTHON_PACKAGE, 'util')),
    newestMtime(join(PYTHON_PACKAGE, 'api')),
    newestMtime(TRANSPILER),
  );
  return statSync(STAMP).mtimeMs >= inputs;
}

function findPython() {
  const candidates = [
    process.env.PYTHON && [process.env.PYTHON],
    ['python'],
    ['python3'],
    isWindows && ['py', '-3'],
  ].filter(Boolean);
  for (const [command, ...args] of candidates) {
    const version = capture(command, [...args, '-c', code('import sys; print(sys.version_info[0])')]);
    if (version === '3') return [command, ...args];
  }
  return null;
}

function transpile() {
  if (!force && transpiledUpToDate()) {
    log('Transpiled ifcopenshell.util and ifcopenshell.api are up to date.');
    return;
  }

  const python = findPython();
  if (!python) fail('Python 3 was not found. Install it, or set PYTHON to the interpreter.');
  const [command, ...args] = python;

  if (capture(command, [...args, '-c', code('import yaml, jinja2')]) === null) {
    log('Installing the transpiler requirements (PyYAML, Jinja2)...');
    if (!run(command, [...args, '-m', 'pip', 'install', '-q', '-r', join(TRANSPILER, 'requirements.txt')])) {
      fail(`Could not install ${join(TRANSPILER, 'requirements.txt')}.`);
    }
  }

  log('Transpiling ifcopenshell.util and ifcopenshell.api (takes a minute)...');
  if (!run(command, [...args, join(TRANSPILER, 'generate.py')])) fail('src/transpiler/generate.py failed.');
  writeFileSync(STAMP, `${new Date().toISOString()}\n`);
}

if (process.env.IFCOPENSHELL_SKIP_SETUP === '1') {
  log('Skipped (IFCOPENSHELL_SKIP_SETUP=1).');
} else if (process.env.CI && !force) {
  log('Skipped on CI.');
} else {
  stageWasm();
  transpile();
  log('Done. Run `npm run build` next.');
}
