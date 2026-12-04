// This file was generated with the assistance of an AI coding tool.
//
// `import href from 'pkg/file.css?url'`: the build gives the file's URL
// (../ts/build/browser-imports.mjs).

declare module '*?url' {
	const href: string;
	export default href;
}

// `import css from './file.css?inline'`: the build gives the file's text,
// its @imports bundled in (scripts/build.mjs).
declare module '*?inline' {
	const text: string;
	export default text;
}
