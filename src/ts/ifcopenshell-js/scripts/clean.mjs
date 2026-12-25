
import { rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));

rmSync(join(root, 'dist'), { recursive: true, force: true });
// it says that dist/ is up to date, and then tsc writes nothing
rmSync(join(root, 'tsconfig.python.tsbuildinfo'), { force: true });
