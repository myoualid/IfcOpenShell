// This file was generated with the assistance of an AI coding tool.
// Browser page: load the package, load one plugin and open a small IFC4 file.
import { resolveWasmAssets } from '@ifcopenshell/wasm';

try {
  const assets = await resolveWasmAssets();
  const raw = await assets.createIfcOpenshellModule((options) => assets.initModule(options), assets.wasmUrl, {
    pluginBaseUrl: assets.pluginBaseUrl,
    pluginManifest: assets.manifest,
  });
  await raw.loadPlugin('schema', 'ifc4');
  const bytes = new Uint8Array(await (await fetch(new URL('./probe.ifc', document.baseURI))).arrayBuffer());
  const handle = raw.parse.openBytes(bytes, 'probe.ifc', false, { lazy: false });
  if (!handle || handle.ptr === 0) throw new Error('openBytes returned no file');
  window.__result = { entities: handle.entityNames().length, plugins: raw.loadedPlugins() };
} catch (error) {
  window.__error = String(error?.stack ?? error);
}
