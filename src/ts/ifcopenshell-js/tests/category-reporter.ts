import type { Reporter, TestCase, TestModule, TestSequencer, TestSpecification } from 'vitest/node';

const categoryOrder = ['browser', 'geom', 'docs', 'file', 'init', 'io', 'color'];

const green = '\x1b[32m';
const red = '\x1b[31m';
const yellow = '\x1b[33m';
const dim = '\x1b[2m';
const bold = '\x1b[1m';
const reset = '\x1b[0m';

export function categoryOf(moduleId: string): string {
  const parts = moduleId.split(/[/\\]/);
  const testsIndex = parts.lastIndexOf('tests');
  const rest = testsIndex >= 0 ? parts.slice(testsIndex + 1) : parts;
  return rest.length >= 2 ? (rest[0] ?? 'other') : 'other';
}

function fileName(moduleId: string): string {
  const parts = moduleId.split(/[/\\]/);
  return parts[parts.length - 1] ?? moduleId;
}

function rank(category: string): number {
  const index = categoryOrder.indexOf(category);
  return index === -1 ? categoryOrder.length : index;
}

export class CategorySequencer implements TestSequencer {
  public shard(files: TestSpecification[]): TestSpecification[] {
    return files;
  }

  public sort(files: TestSpecification[]): TestSpecification[] {
    return [...files].sort((a, b) => {
      const byCategory = rank(categoryOf(a.moduleId)) - rank(categoryOf(b.moduleId));
      return byCategory || a.moduleId.localeCompare(b.moduleId);
    });
  }
}

function label(name: string): string {
  const quoted = name.match(/^'(.*)'$/);
  return quoted?.[1] ?? name;
}

function errorText(error: { message?: string; stack?: string }): string {
  return error.message?.trim() || error.stack?.split('\n')[0] || 'failed';
}

export default class CategoryReporter implements Reporter {
  private category = '';
  private fileTotal = 0;
  private fileDone = 0;
  private passed = 0;
  private failed = 0;
  private skipped = 0;
  private activeName = '';
  private announced = false;

  onTestModuleStart(module: TestModule): void {
    const category = categoryOf(module.relativeModuleId);
    if (category !== this.category) {
      if (this.category) {
        console.log('');
      }
      this.category = category;
      console.log(`${bold}${category}${reset}`);
    }
    this.fileTotal = [...module.children.allTests()].length;
    this.fileDone = 0;
    console.log(`  ${fileName(module.relativeModuleId)}  ${dim}0/${this.fileTotal}${reset}`);
  }

  onTestCaseReady(testCase: TestCase): void {
    this.activeName = testCase.name;
    this.announced = false;
    if (testCase.options.mode === 'skip' || testCase.options.mode === 'todo') {
      return;
    }
    console.log(`    ${dim}·${reset} ${label(testCase.name)}`);
    this.announced = true;
  }

  onUserConsoleLog(log: { content: string }): void {
    const text = log.content.replace(/\s+$/, '');
    if (!text) {
      return;
    }
    if (!this.announced && this.activeName) {
      console.log(`    ${dim}·${reset} ${label(this.activeName)}`);
      this.announced = true;
    }
    for (const line of text.split('\n')) {
      console.log(`      ${line}`);
    }
  }

  onTestCaseResult(testCase: TestCase): void {
    const result = testCase.result();
    this.fileDone += 1;
    const count = `${this.fileDone}/${this.fileTotal}`;
    const name = label(testCase.name);
    if (result.state === 'passed') {
      this.passed += 1;
      console.log(`    ${green}✓${reset} ${name}  ${dim}${count}${reset}`);
    } else if (result.state === 'failed') {
      this.failed += 1;
      console.log(`    ${red}✗${reset} ${name}  ${count}`);
      for (const error of result.errors) {
        console.log(`      ${red}${errorText(error)}${reset}`);
      }
    } else if (result.state === 'skipped') {
      this.skipped += 1;
      console.log(`    ${yellow}-${reset} ${name}  ${count}`);
    }
    this.activeName = '';
    this.announced = false;
  }

  onTestModuleEnd(module: TestModule): void {
    const name = fileName(module.relativeModuleId);
    const state = module.state();
    if (state === 'failed') {
      console.log(`  ${red}✗${reset} ${name}`);
      for (const error of module.errors()) {
        console.log(`    ${red}${errorText(error)}${reset}`);
      }
    } else if (state === 'passed') {
      console.log(`  ${green}✓${reset} ${name}`);
    } else if (state === 'skipped') {
      console.log(`  ${yellow}-${reset} ${name}`);
    }
  }

  onTestRunEnd(): void {
    const summary = [
      this.failed > 0 ? `${red}${this.failed} failed${reset}` : '',
      `${green}${this.passed} passed${reset}`,
      this.skipped > 0 ? `${yellow}${this.skipped} skipped${reset}` : '',
    ].filter(Boolean).join(', ');
    console.log(`\n${summary}`);
  }
}
