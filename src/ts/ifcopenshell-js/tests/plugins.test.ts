// This file was generated with the assistance of an AI coding tool.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { init } from 'ifcopenshell';
import type { PluginKind } from 'ifcopenshell';
import { describeOrSkip, wasmAvailable } from './_helper.js';

// Dependencies first, so each load also checks the order the manifest gives.
const ORDER = ['schema', 'kernel', 'mapping', 'tree', 'document', 'geometry_serializer'];

function pluginKeys(): [string, string][] {
  if (!wasmAvailable) return [];
  const manifest = JSON.parse(
    readFileSync(resolve(process.env.IFCOPENSHELL_WASM_DIR!, 'ifcopenshell_plugins.json'), 'utf8'),
  ) as Record<string, Record<string, unknown>>;
  const kinds = Object.keys(manifest).sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
  return kinds.flatMap((kind) => Object.keys(manifest[kind]).map((id): [string, string] => [kind, id]));
}

describeOrSkip('plugins', () => {
  it.each(pluginKeys())('loads %s:%s', async (kind, id) => {
    const runtime = await init();
    await runtime.loadPlugin(kind as PluginKind, id);
    expect(await runtime.loadedPlugins()).toContain(`${kind}:${id}`);
  });
});
