// This file was generated with the assistance of an AI coding tool.
// SPDX-License-Identifier: LGPL-3.0-or-later

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import binaryen from 'binaryen';
import { rollup } from 'rollup';
import { parseAst } from 'rollup/parseAst';

const GLUES = ['ifcopenshell_wasm.mjs', 'ifcopenshell_wasm.node.mjs'];

/**
 * Cut the core wasm and its two glue modules in `folder` down to what the package uses.
 *
 * Plugins are linked to the core while an app runs, so Emscripten exports every C++
 * symbol, names each of them in the glue, and adds its whole JS library. In a package
 * the plugins are known. This keeps the exports that a plugin, the generated API or the
 * glue itself asks for, removes the code that only the others reached, and lets Rollup
 * drop the JS that nothing calls any more.
 *
 * A plugin of another build may miss a symbol afterwards: stage it with the others.
 */
export async function cutWasm(folder) {
  const wasmPath = join(folder, 'ifcopenshell_wasm.wasm');
  const importsOf = (bytes) => WebAssembly.Module.imports(new WebAssembly.Module(bytes)).map((entry) => entry.name);
  const manifest = JSON.parse(readFileSync(join(folder, 'ifcopenshell_plugins.json'), 'utf8'));
  const plugins = Object.values(manifest).flatMap((entries) => Object.values(entries));
  const usedByPlugins = new Set(plugins.flatMap((entry) => importsOf(readFileSync(join(folder, entry.wasm)))));
  const usedByApi = new Set(readFileSync(join(folder, 'ifcopenshell_api.mjs'), 'utf8').match(/[\w$]+/g));

  const walk = (node, visit, parent) => {
    if (visit(node, parent) === false) return;
    for (const value of Object.values(node)) {
      for (const child of Array.isArray(value) ? value : [value]) {
        if (typeof child?.type === 'string') walk(child, visit, node);
      }
    }
  };
  // `object.name` and `object["name"]`
  const memberOf = (node, object) =>
    node.type === 'MemberExpression' && node.object.name === object && (node.computed ? node.property.value : node.property.name);

  // What the glue itself uses. `assignWasmExports` holds one statement for each export:
  //   _malloc = Module["_malloc"] = wasmExports["malloc"];
  const usedByGlue = new Set();
  const glues = GLUES.map((name) => {
    const code = readFileSync(join(folder, name), 'utf8');
    const ast = parseAst(code);
    let assign, imports;
    walk(ast, (node) => {
      if (node.type === 'FunctionDeclaration' && node.id.name === 'assignWasmExports') assign = node;
      if (node.type === 'VariableDeclarator' && node.id.name === 'wasmImports' && node.init) imports = node.init;
      if (node.type === 'AssignmentExpression' && node.left.name === 'wasmImports') imports = node.right;
    });
    if (!assign || imports?.type !== 'ObjectExpression') throw new Error(`${name} is not the glue of a main module`);

    const exportOf = new Map(); // each variable of assignWasmExports -> the export it gets
    const statements = assign.body.body.map((node) => {
      const variables = [];
      let value = node.expression;
      for (; value.type === 'AssignmentExpression'; value = value.right) if (value.left.type === 'Identifier') variables.push(value.left.name);
      let wasmExport;
      walk(value, (part) => void (wasmExport ||= memberOf(part, 'wasmExports'))); // data has `.value >>> 0` behind it
      if (!wasmExport) throw new Error(`${name}: cannot read "${code.slice(node.start, node.end).slice(0, 200)}". Is it staged already?`);
      for (const variable of variables) exportOf.set(variable, wasmExport);
      return { node, wasmExport };
    });
    walk(ast, (node, parent) => {
      if (node === assign) return false;
      const direct = memberOf(node, 'wasmExports');
      if (direct) usedByGlue.add(direct);
      if (node.type !== 'Identifier' || !exportOf.has(node.name)) return;
      const isName = (parent.type === 'MemberExpression' && parent.property === node) || (parent.type === 'Property' && parent.key === node);
      if (!(parent.type === 'VariableDeclarator' && parent.id === node) && !(isName && !parent.computed)) usedByGlue.add(exportOf.get(node.name));
    });
    return { name, code, ast, assign, imports, statements };
  });

  // The wasm: remove the other exports, and all that only they reached
  const original = new WebAssembly.Module(readFileSync(wasmPath));
  const exports = WebAssembly.Module.exports(original).map((entry) => entry.name);
  // The dylink.0 section names the thread-local exports, which the threaded glue reads in each thread.
  const dylink = WebAssembly.Module.customSections(original, 'dylink.0').map((section) => Buffer.from(section).toString('latin1')).join();
  const isUsed = (name) => usedByPlugins.has(name) || usedByApi.has(`_${name}`) || usedByGlue.has(name) || dylink.includes(name);
  const module = binaryen.readBinary(readFileSync(wasmPath));
  for (const name of exports) if (!isUsed(name)) module.removeExport(name);
  // An optimized link does not record the features, and Binaryen then writes a wasm for older engines.
  const { Atomics, BulkMemory, BulkMemoryOpt, CallIndirectOverlong, ExceptionHandling, MutableGlobals } = binaryen.Features;
  const { Multivalue, NontrappingFPToInt, ReferenceTypes, SignExt } = binaryen.Features;
  module.setFeatures(
    module.getFeatures() | Atomics | BulkMemory | BulkMemoryOpt | CallIndirectOverlong | ExceptionHandling |
      MutableGlobals | Multivalue | NontrappingFPToInt | ReferenceTypes | SignExt,
  );
  module.runPasses(['remove-unused-module-elements']);
  const wasm = module.emitBinary();
  module.dispose();
  writeFileSync(wasmPath, wasm);

  // The glue: remove their names, and the JS functions that no wasm imports
  const imported = new Set([...importsOf(wasm), ...usedByPlugins]);
  for (const { name, code, ast, assign, imports, statements } of glues) {
    const cuts = [];
    for (const { node, wasmExport } of statements) if (!usedByApi.has(`_${wasmExport}`) && !usedByGlue.has(wasmExport)) cuts.push([node.start, node.end, '']);
    const properties = imports.properties.filter((property) => imported.has(property.key.name ?? property.key.value));
    cuts.push([imports.start, imports.end, `{${properties.map((property) => code.slice(property.start, property.end)).join(',')}}`]);
    // `Module["name"] = name`, which only makes a function of the JS library public
    walk(ast, (node) => {
      if (node === assign) return false;
      if (node.type !== 'ExpressionStatement' || node.expression.type !== 'AssignmentExpression') return;
      const member = memberOf(node.expression.left, 'Module');
      if (member && node.expression.right.name === member && !usedByApi.has(member)) cuts.push([node.start, node.end, '']);
    });
    let text = '';
    let position = 0;
    for (const [start, end, replacement] of cuts.sort((a, b) => a[0] - b[0])) {
      text += code.slice(position, start) + replacement;
      position = end;
    }
    text += code.slice(position);
    const bundle = await rollup({
      input: name,
      external: () => true,
      treeshake: { propertyReadSideEffects: false, tryCatchDeoptimization: false },
      onwarn() {},
      plugins: [{ name: 'glue', resolveId: (id) => (id === name ? id : null), load: (id) => (id === name ? text : null) }],
    });
    const { output } = await bundle.generate({ format: 'es' });
    writeFileSync(join(folder, name), output[0].code);
  }
  console.log(`Kept ${exports.filter(isUsed).length} of ${exports.length} exports of the core wasm`);
}
