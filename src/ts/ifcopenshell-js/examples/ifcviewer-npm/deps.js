// This file was generated with the assistance of an AI coding tool.

// Where index.html and its worker find the packages that they import by name: here on
// npm, by way of jsDelivr. examples/ifcviewer has the same page and another deps.js,
// with the builds of this computer.
const NPM = 'https://cdn.jsdelivr.net/npm';
const IFCOPENSHELL = `${ NPM }/@aeco-dev/ifcopenshell@0.0.3-horsepower`;
const DEPS = {
	imports: {
		'@aeco-dev/viewer/': `${ NPM }/@aeco-dev/viewer@0.0.3-horsepower/`,
		'@aeco-dev/ifcopenshell/': `${ IFCOPENSHELL }/`,
		'@aeco-dev/ifcopenshell/core': `${ IFCOPENSHELL }/dist/core.js`,
		'@aeco-dev/ifcopenshell/wasm': `${ IFCOPENSHELL }/wasm/browser.js`,
		'@aeco-dev/ifcopenshell/wasm/api': `${ IFCOPENSHELL }/wasm/wasm/ifcopenshell_api.js`,
		'@aeco-dev/ifcopenshell/wasm-threads/thread': `${ IFCOPENSHELL }/wasm-threads/wasm/ifcopenshell_wasm.js`,
		'@aeco-dev/bloody-ifc/': `${ NPM }/@aeco-dev/bloody-ifc@0.0.5/`,
		'ifcview/': './vendor/ifcview/', // ifcview-rs is not on npm: scripts/link-ifcviewer.mjs makes a link to its build here
		'es-module-shims': `${ NPM }/es-module-shims@2.8.4/dist/es-module-shims.js`,
		'temporal-polyfill': `${ NPM }/temporal-polyfill@1.0.8/+esm`,
		'fast-xml-parser': `${ NPM }/fast-xml-parser@5.12.2/+esm`, // a .bcf is a zip with XML in it
		fflate: `${ NPM }/fflate@0.8.4/esm/browser.js`,
	},
	styles: [
		'https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@24,300,0,0&icon_names=account_tree,add,add_circle,architecture,arrow_back,arrow_downward,arrow_forward,arrow_selector_tool,arrow_upward,category,center_focus_strong,chevron_left,chevron_right,close,close_fullscreen,content_cut,delete,deployed_code,desktop_windows,download,edit,fit_screen,flight,flip,floor,folder_copy,folder_open,frame_inspect,fullscreen,home,layers,map,memory,mouse,note_add,opacity,open_in_full,redo,remove,save,settings,speed,straighten,undo,visibility,visibility_off&display=block',
		'https://fonts.googleapis.com/css2?family=Inter:opsz,wght@14..32,400..600&display=swap',
	],
};
