// This file was generated with the assistance of an AI coding tool.

import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { build, type Rollup } from 'vite';
import { describeOrSkip } from './_helper';

async function bundle(entry: string) {
  const result = await build({
    configFile: false,
    logLevel: 'silent',
    root: fileURLToPath(new URL('..', import.meta.url)),
    build: {
      write: false,
      rollupOptions: { input: fileURLToPath(new URL(`./bundle/${entry}`, import.meta.url)) },
    },
  }) as Rollup.RollupOutput;
  return {
    wasm: result.output.filter((file) => file.fileName.endsWith('.wasm')).map((file) => file.name ?? file.fileName).sort(),
    jsBytes: result.output.reduce((sum, file) => sum + (file.type === 'chunk' ? file.code.length : 0), 0),
  };
}

describeOrSkip('bundled apps', () => {
  it('ship only the plugins that the ifcopenshell/core entry imports', async () => {
    expect((await bundle('core.js')).wasm).toEqual([
      'ifcopenshell_parse_schema_ifc4.wasm',
      'ifcopenshell_wasm.wasm',
    ]);
  });

  it('ship no glue for C++ symbols that no plugin uses', async () => {
    expect((await bundle('core.js')).jsBytes).toBeLessThan(1_000_000); // with them it is over 6 MB
  });

  it('ship no other plugin when they use ifcopenshell/api and ifcopenshell/util', async () => {
    expect((await bundle('api.js')).wasm).toEqual([
      'ifcopenshell_parse_schema_ifc4.wasm',
      'ifcopenshell_wasm.wasm',
    ]);
  });

  it('ship every packaged plugin with the zero-config ifcopenshell entry', async () => {
    expect((await bundle('default.js')).wasm.length).toBeGreaterThan(20);
  });
});
