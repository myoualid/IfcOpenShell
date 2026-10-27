import { defineConfig } from 'vitest/config';
import { CategorySequencer } from './tests/category-reporter.ts';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    exclude: ['tests/browser/**/*.test.ts'],
    reporters: ['./tests/category-reporter.ts'],
    fileParallelism: false,
    sequence: {
      sequencer: CategorySequencer,
    },
    testTimeout: 60_000,
    hookTimeout: 60_000,
  },
  server: {
    deps: {
      inline: [/ifcopenshell/],
    },
  },
});
