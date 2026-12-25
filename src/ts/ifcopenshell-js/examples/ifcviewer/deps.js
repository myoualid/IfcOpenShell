// This file was generated with the assistance of an AI coding tool.

// Where index.html and its worker find the packages that they import by name: here in
// vendor/, which scripts/link-ifcviewer.mjs fills. examples/ifcviewer-npm has the same
// page and another deps.js, with the packages of npm.
// That script also writes BUILD: a name made from the files, so that a browser that kept
// the files of another build does not use them.
const BUILD = './vendor/build-c0b9ea4b';
const DEPS = {
	imports: {
		'@aeco-dev/viewer/': `${ BUILD }/viewer/`,
		'@aeco-dev/ifcopenshell/': `${ BUILD }/ifcopenshell/`,
		'@aeco-dev/ifcopenshell/wasm': `${ BUILD }/ifcopenshell/wasm/browser.js`,
		'@aeco-dev/ifcopenshell/wasm/api': `${ BUILD }/ifcopenshell/wasm/wasm/ifcopenshell_api.js`,
		'@aeco-dev/ifcopenshell/wasm-threads/thread': `${ BUILD }/ifcopenshell/wasm-threads/wasm/ifcopenshell_wasm.js`,
		'es-module-shims': './vendor/es-module-shims/es-module-shims.js',
		'temporal-polyfill': `${ BUILD }/temporal-polyfill/index.js`,
		'temporal-utils': `${ BUILD }/temporal-utils/dist/index.js`,
		'temporal-utils/protected': `${ BUILD }/temporal-utils/dist/protected.js`,
		'temporal-utils/protected-error-messages': `${ BUILD }/temporal-utils/dist/protected-error-messages.js`,
	},
	styles: [ './vendor/fonts/fonts.css' ],
};
