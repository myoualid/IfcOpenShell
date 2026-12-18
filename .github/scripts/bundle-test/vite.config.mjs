// This file was generated with the assistance of an AI coding tool.
// The glue and the API glue go into chunks of their own, so their size can be read.
import { defineConfig } from 'vite';

export default defineConfig({
  logLevel: 'info',
  build: {
    outDir: 'dist-vite',
    target: 'es2022',
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (/ifcopenshell_wasm(\.node)?\.mjs$/.test(id)) return 'glue';
          if (id.endsWith('ifcopenshell_api.mjs')) return 'api';
          return undefined;
        },
      },
    },
  },
});
