// This file was generated with the assistance of an AI coding tool.

// Where index.html and its worker find the packages that they import by name: here in
// vendor/build, which has a link to each folder where a build is made, so they are always
// the last builds. scripts/link-ifcviewer.mjs makes the links, once. examples/ifcviewer-npm
// has the same page and another deps.js, with the packages of npm.
// For a web host that script makes a copy, and names the build there.
const BUILD = './vendor/build';
const DEPS = {
	imports: {
		'@aeco-dev/viewer/': `${ BUILD }/viewer/`,
		'@aeco-dev/ifcopenshell/': `${ BUILD }/ifcopenshell/`,
		'@aeco-dev/ifcopenshell/core': `${ BUILD }/ifcopenshell/dist/core.js`,
		'@aeco-dev/ifcopenshell/wasm': `${ BUILD }/ifcopenshell/wasm/browser.js`,
		'@aeco-dev/ifcopenshell/wasm/api': `${ BUILD }/ifcopenshell/wasm/wasm/ifcopenshell_api.js`,
		'@aeco-dev/ifcopenshell/wasm-threads/thread': `${ BUILD }/ifcopenshell/wasm-threads/wasm/ifcopenshell_wasm.js`,
		'ifcview/': `${ BUILD }/ifcview/`,
		'@aeco-dev/bloody-ifc/': `${ BUILD }/bloody-ifc/`,
		'es-module-shims': './vendor/es-module-shims/es-module-shims.js',
		'temporal-polyfill': `${ BUILD }/temporal-polyfill/index.js`,
		'temporal-utils': `${ BUILD }/temporal-utils/dist/index.js`,
		'temporal-utils/protected': `${ BUILD }/temporal-utils/dist/protected.js`,
		'temporal-utils/protected-error-messages': `${ BUILD }/temporal-utils/dist/protected-error-messages.js`,

		// a .bcf is a zip with XML in it
		'fast-xml-parser': `${ BUILD }/fast-xml-parser/src/fxp.js`,
		'@nodable/entities': `${ BUILD }/@nodable/entities/src/index.js`,
		'fast-xml-builder': `${ BUILD }/fast-xml-builder/src/fxb.js`,
		'is-unsafe': `${ BUILD }/is-unsafe/src/index.js`,
		'path-expression-matcher': `${ BUILD }/path-expression-matcher/src/index.js`,
		strnum: `${ BUILD }/strnum/strnum.js`,
		anynum: `${ BUILD }/anynum/anynum.js`,
		'xml-naming': `${ BUILD }/xml-naming/src/index.js`,
		fflate: `${ BUILD }/fflate/esm/browser.js`,
	},
	styles: [ './vendor/fonts/fonts.css' ],
};
