import js from '@eslint/js';
import globals from 'globals';
import mdcs from 'eslint-config-mdcs';
import tseslint from 'typescript-eslint';

// The layout rules of three.js (eslint-config-mdcs), for the TypeScript of
// the library and the JavaScript that is left.
const layout = {
	...mdcs.rules,
	'no-throw-literal': 'error',
	'quotes': [ 'error', 'single' ],
	'prefer-const': [ 'error', {
		destructuring: 'any',
		ignoreReadBeforeAssign: false
	} ],
	'no-irregular-whitespace': 'error',
	'no-duplicate-imports': 'error',
	'prefer-spread': 'error',

	'no-useless-escape': 'off',
	'no-case-declarations': 'off',
	'no-cond-assign': 'off',
	'getter-return': 'off',
	'no-async-promise-executor': 'off',
	'no-empty': 'off',
	'no-fallthrough': 'off',
	'no-prototype-builtins': 'off',
	'no-loss-of-precision': 'off',
};

export default tseslint.config(
	// files to ignore
	{
		name: 'files to ignore',
		ignores: [
			'**/node_modules/**',
			'dist/**',
			'**/vendor/**',
			// wasm-bindgen output of ifcview-rs
			'**/wasm/ifcview_wasm*',
			// written by npm run params from the JSDoc typedefs
			'**/params.js',
			// the code the rewrite replaces, frozen until it is deleted
			'legacy/**',
		]
	},

	// recommended
	js.configs.recommended,

	// The library: TypeScript, pure data and functions.
	{
		name: 'typescript',
		files: [ '**/*.ts' ],
		extends: [ ...tseslint.configs.recommended ],
		languageOptions: {
			ecmaVersion: 2022,
			sourceType: 'module',
			globals: { ...globals.browser, ...globals.node },
		},
		rules: {
			...layout,
			// TypeScript checks the names; `import type` is a line of its own
			'no-undef': 'off',
			'no-duplicate-imports': [ 'error', { allowSeparateTypeImports: true } ],
			'no-unused-vars': 'off',
			'@typescript-eslint/no-unused-vars': [ 'error', { caughtErrors: 'none', argsIgnorePattern: '^_', ignoreRestSiblings: true } ],
			'@typescript-eslint/no-explicit-any': 'error',
			'@typescript-eslint/consistent-type-imports': 'error',
			'no-restricted-syntax': [ 'error',
				{ selector: 'ClassDeclaration', message: 'No classes: plain data and functions.' },
				{ selector: 'ClassExpression', message: 'No classes: plain data and functions.' },
				{ selector: 'ThisExpression', message: 'No this: a function takes what it works on.' },
			],
		},
	},

	// Tests: a recipe or a callback may be one line.
	{
		name: 'tests',
		files: [ 'tests/**/*.ts' ],
		rules: {
			'padded-blocks': 'off',
			'semi': [ 'error', 'always' ],
		},
	},

	// The JavaScript that is left: the example app and the legacy code.
	{
		name: 'base rules',
		files: [ '**/*.js' ],
		languageOptions: {
			ecmaVersion: 2022,
			sourceType: 'module',
			globals: {
				...globals.browser,
				...globals.node,
				...globals.es2017,
			},
		},
		rules: {
			...layout,
			'no-unused-vars': [ 'error', {
				caughtErrors: 'none',
			} ],
		}
	},

	// Node scripts and tests: the globals only
	{
		name: 'node scripts',
		files: [ '**/*.mjs' ],
		languageOptions: { globals: { ...globals.node } },
	},

	// Browser tests: their callbacks run in the page.
	{
		name: 'browser tests',
		files: [ 'tests/ui/**/*.mjs', 'tests/cdn/**/*.mjs' ],
		languageOptions: { globals: { ...globals.node, ...globals.browser } },
	},
);
