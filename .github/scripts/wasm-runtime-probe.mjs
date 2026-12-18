// This file was generated with the assistance of an AI coding tool.
// Load plugins of an IfcOpenShell wasm package in Node, iterate an IFC file and
// write it as SVG and STEP, and report the exact error of each call.
//
// The plugin loader passes allowUndefined, so an import that nothing provides
// becomes a stub that fails with "x is not a function" when it is called. To
// name the symbol, each plugin's function imports are wrapped when the plugin
// is instantiated: a call that fails that way records the import's name.
//
// Usage: copy next to the package's node_modules, then
// node wasm-runtime-probe.mjs <package> <ifc4 file> <ifc4x3 file> <title> [<ifc4x3 file with sectioned solids>]
import { readFileSync, appendFileSync } from 'node:fs';

const [pkg, ifc4Path, ifc4x3Path, title, loftPath] = process.argv.slice(2);
const missingCalls = [];
// Optional: PROBE_WATCH names a JSON file of unresolved imports per plugin (the
// --missing-out of wasm-size-table.py). A call to one of these is recorded even
// when it does not fail with "is not a function".
const watched = new Set(
  process.env.PROBE_WATCH ? Object.values(JSON.parse(readFileSync(process.env.PROBE_WATCH, 'utf8'))).flat() : [],
);
const watchedCalls = [];

const OriginalInstance = WebAssembly.Instance;
function isSideModule(module) {
  return WebAssembly.Module.customSections(module, 'dylink.0').length > 0;
}
function wrapImports(module, imports) {
  if (!isSideModule(module) || !imports?.env) return imports;
  const functions = new Set(
    WebAssembly.Module.imports(module).filter((i) => i.module === 'env' && i.kind === 'function').map((i) => i.name),
  );
  const env = imports.env;
  const cache = new Map();
  const wrappedEnv = new Proxy(env, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, receiver);
      if (typeof prop !== 'string' || !functions.has(prop) || typeof value !== 'function') return value;
      if (!cache.has(prop)) {
        cache.set(prop, function (...args) {
          if (watched.has(prop)) watchedCalls.push(prop);
          try {
            return value.apply(this, args);
          } catch (error) {
            if (error instanceof TypeError && /is not a function/.test(error.message)) {
              missingCalls.push(prop);
              throw new Error(`missing function: ${prop}`, { cause: error });
            }
            throw error;
          }
        });
      }
      return cache.get(prop);
    },
  });
  return { ...imports, env: wrappedEnv };
}
WebAssembly.Instance = new Proxy(OriginalInstance, {
  construct(target, [module, imports]) {
    return new target(module, wrapImports(module, imports));
  },
});
const originalInstantiate = WebAssembly.instantiate;
WebAssembly.instantiate = async function (source, imports) {
  if (source instanceof WebAssembly.Module) return new OriginalInstance(source, wrapImports(source, imports));
  const module = await WebAssembly.compile(source);
  if (!isSideModule(module)) return originalInstantiate(module, imports).then((instance) => ({ module, instance }));
  return { module, instance: new OriginalInstance(module, wrapImports(module, imports)) };
};

const rows = [];
function describe(error) {
  const parts = [];
  for (let e = error, depth = 0; e && depth < 6; e = e.cause, depth++) {
    parts.push(`${e.name ?? typeof e}: ${e.message ?? String(e)}`);
  }
  return parts.join(' ← ');
}
async function step(name, fn) {
  missingCalls.length = 0;
  watchedCalls.length = 0;
  try {
    const detail = await fn();
    rows.push([name, 'ok', detail ?? '', [...new Set(missingCalls)].join(', '), [...new Set(watchedCalls)].join(', ')]);
    return true;
  } catch (error) {
    rows.push([name, 'error', describe(error), [...new Set(missingCalls)].join(', '), [...new Set(watchedCalls)].join(', ')]);
    return false;
  }
}

// Packages export only the `import` condition: resolve from this file's folder.
const ifc = await import(pkg);
let runtime;
await step('init', async () => {
  runtime = await ifc.init();
});
const raw = () => runtime?.raw ?? ifc.ifcopenshell;

// As exportToBuffer in ifcopenshell 0.9.0: the preferred representation first,
// then the other one. The first error is the one reported.
function writeElement(iterator, serializer) {
  const tri = () => serializer.writeTriangulationElement(iterator.getAsTriangulationElement());
  const brep = () => serializer.writeBrepElement(iterator.getAsBrepElement());
  const [first, second] = serializer.isTesselated() ? [tri, brep] : [brep, tri];
  try {
    first();
  } catch (error) {
    try {
      second();
    } catch {
      throw error;
    }
  }
}

function iterate(file, kernel) {
  const settings = raw().geom.createSettings();
  const iterator = raw().geom.createIterator(kernel, settings, file, 1);
  if (!iterator || iterator.ptr === 0) throw new Error('createIterator returned no iterator');
  if (!iterator.initialize()) return 'initialize() returned false (no elements)';
  let count = 0;
  do {
    const element = iterator.getAsTriangulationElement();
    if (!element || element.ptr === 0) throw new Error('no triangulation element');
    count++;
  } while (iterator.next());
  return `${count} element(s)`;
}

function serialize(file, format, kernel) {
  const settings = raw().geom.createSettings();
  const path = `/probe.${format}`;
  const serializer = raw().geom.createGeometrySerializerByPath(format, path, path, settings);
  if (!serializer || serializer.ptr === 0) throw new Error(`createGeometrySerializerByPath('${format}') returned nothing`);
  // BRep serializers (SVG, STEP) need BRep elements: iterator-output NATIVE (1).
  if (!serializer.isTesselated()) settings.set('iterator-output', 1);
  serializer.setFile(file);
  serializer.writeHeader();
  const iterator = raw().geom.createIterator(kernel, settings, file, 1);
  if (!iterator.initialize()) throw new Error('initialize() returned false');
  let count = 0;
  do {
    writeElement(iterator, serializer);
    count++;
  } while (iterator.next());
  serializer.finalize();
  const fs = runtime?.fs ?? raw()?.FS;
  const size = fs ? fs.readFile(path).length : 'unknown';
  return `${count} element(s), ${size} bytes`;
}

if (runtime) {
  for (const [kind, id] of [
    ['schema', 'ifc4'], ['mapping', 'ifc4'], ['kernel', 'opencascade'],
    ['geometry_serializer', 'svg'], ['geometry_serializer', 'stp'],
    ['schema', 'ifc4x3_add2'], ['mapping', 'ifc4x3_add2'],
  ]) {
    await step(`loadPlugin('${kind}', '${id}')`, () => runtime.loadPlugin(kind, id));
  }
  let ifc4;
  await step(`open ${ifc4Path.split('/').pop()}`, () => {
    ifc4 = ifc.open(readFileSync(ifc4Path), 'probe-ifc4.ifc');
    return ifc4.schema();
  });
  if (ifc4) {
    await step('IFC4: iterate with opencascade', () => iterate(ifc4, 'opencascade'));
    await step('IFC4: write SVG with opencascade', () => serialize(ifc4, 'svg', 'opencascade'));
    await step('IFC4: write STEP with opencascade', () => serialize(ifc4, 'stp', 'opencascade'));
  }
  let ifc4x3;
  await step(`open ${ifc4x3Path.split('/').pop()}`, () => {
    ifc4x3 = ifc.open(readFileSync(ifc4x3Path), 'probe-ifc4x3.ifc');
    return ifc4x3.schema();
  });
  if (ifc4x3) await step('IFC4X3: iterate with opencascade', () => iterate(ifc4x3, 'opencascade'));
  if (loftPath) {
    let loft;
    await step(`open ${loftPath.split('/').pop()}`, () => {
      loft = ifc.open(readFileSync(loftPath), 'probe-loft.ifc');
      return loft.schema();
    });
    if (loft) await step('IFC4X3 sectioned solids: iterate with opencascade', () => iterate(loft, 'opencascade'));
  }
}

const escape = (text) => String(text).replace(/\|/g, '\\|').replace(/\n/g, ' ');
const lines = [`### ${title}`, '', `Package \`${pkg}\``, '', '| call | result | detail | missing functions called | statically unresolved functions called |', '|---|---|---|---|---|'];
const code = (text) => (text ? `\`${escape(text)}\`` : '');
for (const [name, result, detail, missing, called] of rows) {
  lines.push(`| ${escape(name)} | ${result} | ${escape(detail)} | ${code(missing)} | ${watched.size ? code(called) || 'none' : 'not checked'} |`);
}
const text = `${lines.join('\n')}\n\n`;
console.log(text);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
process.exit(0);
