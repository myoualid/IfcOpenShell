// This file was generated with the assistance of an AI coding tool.

// The architecture of the library, checked from the source. The add-ons
// have their own rules: ../bonsaiweb-addons/tests/rules.test.mjs.
//
//   1. The headless entry and every plugin entry reach no gui code; a
//      plugin's ui is a lazy import that only a shell makes.
//   2. Operations touch no DOM, no browser storage and no shell.
//   3. The core, the tools, the viewer and the formats never import a
//      panel, the shell or a plugin. There is no services/, geometry/ or
//      storage/ folder, and no service on the session: bonsai has state,
//      ops, tool, plugins and the signal methods.
//   4. Session state lives on the instance: no module-level `let` in the
//      core, the tools or the operations, and no global API object. Its
//      keys are those of blankContext() (src/core/state.js).
//   5. The library does not act like an application: no keyboard, no URL,
//      no global error handler, no patched fetch outside the shell.
//   6. The UI follows the state. No panel listens to a signal, no state
//      lives in a mutable plugin object, and no signal announces a change of
//      state (a name ending in Changed).
//   7. An operation is a function of its arguments and its tools: an
//      operation file imports only Operation, BonsaiError and
//      src/core/viewer-operation.js, and no operation reads this.bonsai or
//      keeps arguments on this. The folder of src/modules/<domain>/ops.js is
//      the domain of its operations. No module imports another module, and
//      no ops.js imports a ui.js.
//   8. One name for each operation: bonsai.ops and the ids of
//      docs/architecture.md. No old id, no bonsai.run, bonsai.cmd or
//      bonsai.commands, in the code or the docs. The arguments of an
//      operation are a JSDoc typedef, and params.js is made from it.
//   9. One copy of each panel helper: the form pieces are in
//      src/shell/form.js, the dialog wiring in DialogPanel.

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';

import { GUI, code, isUi, rel, root, sources, specifiers, texts, walk } from './helpers/scan.mjs';

describe( 'entries', () => {

	it( 'the headless entry reaches no gui, no panel and no shell', () => {

		const { files, bare } = walk( 'src/index.js' );
		for ( const marker of GUI ) assert.equal( bare.has( marker ), false, marker );
		assert.deepEqual( files.filter( isUi ), [] );

	} );

	it( 'the shell reaches every built-in panel and the gui packages', () => {

		const { files, bare } = walk( 'src/shell/index.js' );
		for ( const module of [ 'model', 'preferences', 'georeferencing', 'properties', 'spatial', 'pointer', 'view' ] ) {

			assert.ok( files.includes( `src/modules/${ module }/ui.js` ), module );

		}

		for ( const marker of GUI ) assert.ok( bare.has( marker ), marker );

	} );

} );

describe( 'rules', () => {

	const commandFiles = [
		...sources( 'src/modules', ( file ) => file.endsWith( '/ops.js' ) ),
	];

	it( 'operations touch no DOM, no browser storage and no shell', () => {

		assert.ok( commandFiles.length >= 10 );
		const problems = [];
		for ( const file of commandFiles ) {

			const text = code( readFileSync( file, 'utf8' ) );
			for ( const pattern of [ /(?<![\w/])document\.(?!js\b)/, /\bwindow\./, /localStorage/, /\bpickFile\(/, /from '(?:[^']*\/)?shell\//, /from '@aeco-dev\/(gui|layout)'/ ] ) {

				if ( pattern.test( text ) ) problems.push( `${ rel( file ) }: ${ pattern }` );

			}

		}

		assert.deepEqual( problems, [] );

	} );

	it( 'the core, the tools, the viewer and the formats import no panel, shell or plugin', () => {

		const problems = [];
		for ( const file of sources( 'src', ( path ) => /^src\/(core|tools|viewer|formats)\//.test( path ) || path === 'src/session.js' || path === 'src/convert-worker.js' ) ) {

			for ( const spec of specifiers( readFileSync( file, 'utf8' ) ) ) {

				if ( /\/(shell|panels|plugins)\/|\/ui\.js$|^@aeco-dev\/(gui|layout)/.test( spec ) ) problems.push( `${ rel( file ) } → ${ spec }` );

			}

		}

		assert.deepEqual( problems, [] );

	} );

	// modules → tools → viewer, formats → core. A lower folder imports only
	// core and formats (bytes in, objects out); core imports nothing above
	// it. Above the lower layer only the tools and the package entries reach
	// into it.
	it( 'the lower layer has one way in and one way out', () => {

		const LOWER = /^src\/(viewer|formats)\//;
		const ABOVE = /^src\/(tools|modules|shell|viewer|formats)\/|^src\/session\.js$/;
		const problems = [];
		for ( const file of sources( 'src' ) ) {

			const from = rel( file );
			for ( const spec of specifiers( readFileSync( file, 'utf8' ) ) ) {

				if ( ! spec.startsWith( '.' ) ) continue;
				const to = rel( resolve( file, '..', spec ) );
				if ( from.startsWith( 'src/core/' ) && ABOVE.test( to ) ) problems.push( `${ from } → ${ to }: core imports nothing above it` );
				if ( LOWER.test( from ) && ! /^src\/(core|formats)\//.test( to ) && from.split( '/' )[ 1 ] !== to.split( '/' )[ 1 ] && to !== 'src/runtime.js' ) problems.push( `${ from } → ${ to }` );
				const allowed = /^src\/(tools\/|index\.js$)/.test( from ) || LOWER.test( from );
				if ( LOWER.test( to ) && ! allowed ) problems.push( `${ from } → ${ to }: go through a tool` );

			}

		}

		assert.deepEqual( problems, [] );

	} );

	it( 'a module imports no other module, and no tool imports a module', () => {

		// src/modules/<domain>/ is one domain: its operations (ops.js) and its
		// panel (ui.js). Shared code is in core/, tools/ or shell/; only the
		// lists (modules/index.js, modules/panels.js) gather the modules.
		const problems = [];
		for ( const file of sources( 'src' ) ) {

			const from = rel( file );
			const fromModule = from.match( /^src\/modules\/([^/]+)\// )?.[ 1 ];
			for ( const spec of specifiers( readFileSync( file, 'utf8' ) ) ) {

				if ( ! spec.startsWith( '.' ) ) continue;
				const to = rel( resolve( file, '..', spec ) );
				const toModule = to.match( /^src\/modules\/([^/]+)\// )?.[ 1 ];
				if ( ! toModule ) continue;
				if ( fromModule && fromModule !== toModule ) problems.push( `${ from } → ${ to }: one module does not import another` );
				if ( fromModule && from.endsWith( '/ops.js' ) && to.endsWith( '/ui.js' ) ) problems.push( `${ from } → ${ to }: operations do not import a panel` );
				if ( from.startsWith( 'src/tools/' ) || from.startsWith( 'src/core/' ) ) problems.push( `${ from } → ${ to }: a tool does not import a module` );

			}

		}

		assert.deepEqual( problems, [] );

	} );

	it( 'tools keep no module state and touch no browser storage', () => {

		// A tool keeps its resources on its bound class (src/core/tool.js). State
		// that a panel shows is in bonsai.state.
		const problems = [];
		for ( const file of sources( 'src', ( path ) => path.startsWith( 'src/tools/' ) ) ) {

			const text = code( readFileSync( file, 'utf8' ) );
			for ( const spec of specifiers( text ) ) {

				if ( /\/(shell|panels)\/|session\.js$|^@aeco-dev\//.test( spec ) ) problems.push( `${ rel( file ) } → ${ spec }` );

			}

			for ( const pattern of [ /localStorage/, /^let \w+/m ] ) {

				if ( pattern.test( text ) ) problems.push( `${ rel( file ) }: ${ pattern }` );

			}

		}

		assert.deepEqual( problems, [] );

	} );

	it( 'session state lives on the instance', () => {

		// A page holds one set of viewer scripts; that is page state, not session state.
		const allowed = new Set( [ 'src/viewer/load.js:scriptsLoading' ] );
		const problems = [];
		for ( const file of [ ...sources( 'src', ( path ) => /^src\/(core|tools|viewer|files)\//.test( path ) || path === 'src/session.js' ), ...commandFiles ] ) {

			for ( const match of readFileSync( file, 'utf8' ).matchAll( /^let (\w+)/gm ) ) {

				if ( ! allowed.has( `${ rel( file ) }:${ match[ 1 ] }` ) ) problems.push( `${ rel( file ) }: let ${ match[ 1 ] }` );

			}

		}

		for ( const file of sources( 'src' ) ) {

			if ( /globalThis\.bonsaiweb/.test( readFileSync( file, 'utf8' ) ) ) problems.push( `${ rel( file ) }: globalThis.bonsaiweb` );

		}

		assert.deepEqual( problems, [] );

	} );

	it( 'the UI follows the state, and signals are not state', async () => {

		const problems = [];
		const panels = sources( 'src/modules', ( path ) => path.endsWith( '/ui.js' ) );
		for ( const file of panels ) {

			const text = code( readFileSync( file, 'utf8' ) );
			if ( /\.listen\(|\.signals\.on\(/.test( text ) ) problems.push( `${ rel( file ) }: a panel listens to a signal; watch the state` );

		}

		for ( const file of [ ...sources( 'src' ) ] ) {

			if ( /plugins\.runtime\(/.test( code( readFileSync( file, 'utf8' ) ) ) ) problems.push( `${ rel( file ) }: plugins.runtime; use plugins.context` );

		}

		const { SIGNALS } = await import( '../src/core/signals.js' );
		for ( const name of Object.keys( SIGNALS ) ) if ( /Changed$/.test( name ) ) problems.push( `signal ${ name }: a change of state is state` );
		assert.deepEqual( problems, [] );

	} );

	it( 'the library leaves the page to the page', () => {

		const problems = [];
		// The worker has its own global scope; the Dropbox file browser is a panel.
		const pageCode = ( path ) => path.startsWith( 'src/shell/' ) || path === 'src/modules/panels.js' || /\/ui\.js$|explorer\.js$|^src\/convert-worker\.js$/.test( path );
		for ( const file of sources( 'src', ( path ) => ! pageCode( path ) ) ) {

			const text = code( readFileSync( file, 'utf8' ) );
			for ( const pattern of [ /addEventListener\( 'keydown'/, /\blocation\.(search|hash|href)/, /'unhandledrejection'/, /globalThis\.fetch\s*=/, /addEventListener\( 'beforeunload'/ ] ) {

				if ( pattern.test( text ) ) problems.push( `${ rel( file ) }: ${ pattern }` );

			}

		}

		assert.deepEqual( problems, [] );

	} );

} );

describe( 'one place for each thing', () => {

	it( 'each module keeps its styles, and no stylesheet overrides the gui', () => {

		// A fault of the gui is fixed in the gui (@aeco-dev/gui, @aeco-dev/layout),
		// not overridden here: no !important and no rule on a region of the
		// gui's page (#RibbonBar, #WorkspaceLeft, #Footer, …). The styles of a
		// module are its ui.css, and src/bonsai.css imports every stylesheet.
		const css = [];
		const find = ( dir ) => {

			for ( const entry of readdirSync( resolve( root, dir ), { withFileTypes: true } ) ) {

				const path = `${ dir }/${ entry.name }`;
				if ( entry.isDirectory() ) find( path );
				else if ( entry.name.endsWith( '.css' ) ) css.push( path );

			}

		};

		find( 'src' );
		find( 'app/css' );
		const imported = [ ...readFileSync( resolve( root, 'src/bonsai.css' ), 'utf8' ).matchAll( /@import "\.\/([^"]+)"/g ) ].map( ( m ) => `src/${ m[ 1 ] }` );
		const problems = [];
		for ( const file of css ) {

			const text = readFileSync( resolve( root, file ), 'utf8' ).replace( /\/\*[\s\S]*?\*\//g, '' );
			if ( /!important/.test( text ) ) problems.push( `${ file }: !important` );
			const region = text.match( /#(World|RibbonMenu|RibbonBar|HeaderBar|Workspace\w+|Viewport|Footer|Windows)\b/ );
			if ( region ) problems.push( `${ file }: ${ region[ 0 ] }` );
			if ( file.startsWith( 'src/' ) && file !== 'src/bonsai.css' && ! imported.includes( file ) ) problems.push( `${ file }: not imported by src/bonsai.css` );
			if ( file.startsWith( 'src/modules/' ) && ! file.endsWith( '/ui.css' ) ) problems.push( `${ file }: a module's styles are its ui.css` );

		}

		assert.ok( css.length >= 6 );
		assert.deepEqual( problems, [] );

	} );

	it( 'there is no services/ folder, and no ops/ or panels/ beside the modules', () => {

		for ( const dir of [ 'src/services', 'src/pipeline', 'src/persistence', 'src/ops', 'src/panels' ] ) {

			assert.equal( existsSync( resolve( root, dir ) ), false, `${ dir }: a session part is a tool, an operation and its panel are in src/modules/<domain>/` );

		}

	} );

	it( 'IFC to shapes is tool.Ifc, the browser side of files is core/storage.js, the state is core/state.js', () => {

		for ( const path of [ 'src/geometry', 'src/storage', 'src/core/store.js' ] ) {

			assert.equal( existsSync( resolve( root, path ) ), false, path );

		}

	} );

	it( 'every key of the context is in blankContext(), and the state has no session part', async () => {

		const { blankContext } = await import( '../src/core/context.js' );
		const keys = new Set( Object.keys( blankContext() ) );
		const problems = [];
		for ( const file of sources( 'src' ) ) {

			const text = code( readFileSync( file, 'utf8' ) );
			for ( const match of text.matchAll( /\bcontext\??\.([a-zA-Z]+)\b(?!['(])/g ) ) {

				if ( ! keys.has( match[ 1 ] ) ) problems.push( `${ rel( file ) }: context.${ match[ 1 ] }` );

			}

			for ( const match of text.matchAll( /\bcontext\.set\( \{ ([a-zA-Z]+)\b/g ) ) {

				if ( ! keys.has( match[ 1 ] ) ) problems.push( `${ rel( file ) }: context.set( { ${ match[ 1 ] } } )` );

			}

			// "The session" is the Bonsai. bonsai.state is what a project saves
			// and bonsai.context is the rest: no other name for either.
			const old = text.match( /(\bstate|\bs|get\(\))\??\.(session|doc|context)\b|\b(set|blank)Session\b|\bplugins\.(session|doc|setDoc)\(|\b(updateDoc|replaceDoc|blankDoc|setContext\( \{)|\bbonsai\.history\b/ );
			if ( old ) problems.push( `${ rel( file ) }: ${ old[ 0 ] }` );

		}

		// The comments too: a comment with an old name teaches it again.
		for ( const file of texts().filter( ( path ) => /\.m?js$/.test( path ) && ! rel( path ).startsWith( 'tests/' ) ) ) {

			const text = readFileSync( file, 'utf8' );
			const old = text.match( /state\.(session|doc|context)|src\/(ops|panels|services)|bonsai\.(history|events|commands|cmd)|(blankDoc|updateDoc|replaceDoc)/ );
			if ( old ) problems.push( `${ rel( file ) }: ${ old[ 0 ] } (in a comment)` );

		}

		assert.deepEqual( problems, [] );

	} );

	it( 'the session has no services: the work is in bonsai.tool', () => {

		const pattern = /\bbonsai\??\.(models|viewer|loader|converter|project|drop|measure|terminal|modules)\b(?!\s*:)/g;
		const problems = [];
		for ( const file of texts() ) {

			const text = readFileSync( file, 'utf8' );
			for ( const match of ( /\.m?js$/.test( file ) ? code( text ) : text ).matchAll( pattern ) ) problems.push( `${ rel( file ) }: ${ match[ 0 ] }` );

		}

		assert.deepEqual( problems, [] );

	} );

	it( 'the name of an operation file is the domain of its operations', () => {

		const camel = ( name ) => name.replace( /-(\w)/g, ( _, c ) => c.toUpperCase() );
		const problems = [];
		const files = sources( 'src/modules', ( path ) => path.endsWith( '/ops.js' ) );
		assert.ok( files.length >= 8 );
		for ( const file of files ) {

			const domain = camel( rel( file ).split( '/' )[ 2 ] );
			for ( const match of readFileSync( file, 'utf8' ).matchAll( /static id = '([\w]+)\./g ) ) {

				if ( match[ 1 ] !== domain ) problems.push( `${ rel( file ) }: ${ match[ 1 ] }; the file of domain ${ match[ 1 ] }` );

			}

		}

		assert.deepEqual( problems, [] );

	} );

	it( 'a panel reads the viewer through bonsai.tool.Viewer, not src/viewer/', () => {

		const problems = [];
		for ( const file of sources( 'src/modules', ( path ) => path.endsWith( '/ui.js' ) ) ) {

			for ( const spec of specifiers( readFileSync( file, 'utf8' ) ) ) if ( /\/viewer\//.test( spec ) ) problems.push( `${ rel( file ) } → ${ spec }` );

		}

		assert.deepEqual( problems, [] );

	} );

} );

describe( 'errors', () => {

	// One way to fail: a run resolves with its result or rejects with a
	// BonsaiError (docs/architecture.md, Errors). No result objects, no
	// cancelled() helper, no status checks on what a run gives.
	it( 'no operation returns a status object, and no caller checks one', () => {

		const problems = [];
		const patterns = [
			/status:\s*'(FINISHED|CANCELLED|ERROR)'/,
			/\.status\s*[!=]==?\s*'(FINISHED|CANCELLED|ERROR)'/,
			/\bcancelled\(/,
			/\brun\([^;]*\)\s*\)?\.result\b/,
			/\{\s*(status|result)\b[^}]*\}\s*=\s*await\s+[\w.]*\brun\(/,
		];
		for ( const file of sources( 'src' ) ) {

			const text = code( readFileSync( file, 'utf8' ) );
			for ( const pattern of patterns ) if ( pattern.test( text ) ) problems.push( `${ rel( file ) }: ${ pattern }` );

		}

		assert.deepEqual( problems, [] );

	} );

} );

describe( 'operations', () => {

	const ALLOWED = {
		'@aeco-dev/bonsaiweb': [ 'BonsaiError', 'Operation' ],
		'../../core/operations.js': [ 'Operation' ],
		'../../core/errors.js': [ 'BonsaiError' ],
		'../../core/viewer-operation.js': [ 'asList', 'setFlag', 'viewerReady', 'ViewerOperation' ],
		// The recipes that change a draft of the state.
		'../../core/state.js': [ 'addView', 'clearColors', 'isolateObjects', 'setAllObjectsVisible', 'setObjectsColor', 'setObjectsVisible' ],
	};
	const operationFiles = () => [ ...sources( 'src' ) ]
		.filter( ( file ) => rel( file ) !== 'src/core/operations.js' && /extends (Operation|\w+(Operation|Operator|Base))\b/.test( code( readFileSync( file, 'utf8' ) ) ) );

	it( 'an operation file imports only Operation, BonsaiError and the operation helpers', () => {

		const problems = [];
		const files = operationFiles().filter( ( file ) => file.endsWith( 'commands.js' ) || rel( file ).startsWith( 'src/modules/' ) );
		assert.ok( files.length >= 10, `${ files.length } operation files` );
		for ( const file of files ) {

			const text = code( readFileSync( file, 'utf8' ) );
			for ( const match of text.matchAll( /^import\s*(?:\{([^}]*)\}\s*from\s*)?['"]([^'"]+)['"]/gm ) ) {

				const names = ( match[ 1 ] ?? '' ).split( ',' ).map( ( name ) => name.trim() ).filter( Boolean );
				const allowed = ALLOWED[ match[ 2 ] ];
				if ( ! allowed || names.some( ( name ) => ! allowed.includes( name ) ) ) problems.push( `${ rel( file ) }: imports ${ names.join( ', ' ) || '*' } from ${ match[ 2 ] }; use the tools` );

			}

			if ( /^import\s+[^{'"]|\bimport\s*\(/m.test( text ) ) problems.push( `${ rel( file ) }: a dynamic import; use the tools` );

		}

		assert.deepEqual( problems, [] );

	} );

	it( 'no operation reads this.bonsai, and none keeps its arguments on this', () => {

		const problems = [];
		for ( const file of operationFiles() ) {

			const text = code( readFileSync( file, 'utf8' ) );
			if ( /this\.bonsai\b/.test( text ) ) problems.push( `${ rel( file ) }: this.bonsai; the session is the second argument of execute()` );
			if ( /^\t\t?constructor\(/m.test( text ) ) problems.push( `${ rel( file ) }: a constructor; an operation keeps nothing` );
			if ( /^\t\t?get \w+\(\)/m.test( text ) ) problems.push( `${ rel( file ) }: a getter; read the arguments and the tools` );

		}

		assert.deepEqual( problems, [] );

	} );

	it( 'the live files are read through tool.Ifc: there is no bonsai.ifc', () => {

		const problems = [];
		for ( const file of [ ...sources( 'src' ) ] ) {

			if ( /\bbonsai\??\.ifc\b/.test( code( readFileSync( file, 'utf8' ) ) ) ) problems.push( `${ rel( file ) }: bonsai.ifc; use bonsai.tool.Ifc` );

		}

		assert.deepEqual( problems, [] );

	} );

} );

describe( 'operation ids', () => {

	// The ids before the first API. The design notes that
	// tell the history of the rename keep them.
	const OLD = [
		'element.describe', 'element.summarize', 'hello.greet',
		'project.addBlankModel', 'project.benchmark', 'project.exportModel', 'project.listModels',
		'project.load', 'project.loadSample', 'project.loadUrl', 'project.openBag', 'project.setModelVisible',
		'scene.clearModelTransform', 'scene.setBackground', 'scene.setFalseOrigin', 'scene.setFederationUnit', 'scene.setFog', 'scene.setModelTransform', 'scene.toggleFog',
		'settings.setGeometry', 'settings.setSnapshot',
		'view.remove', 'view.restore', 'view.save', 'view.setHome',
		'viewer.addMeasurePoint', 'viewer.addToSelection', 'viewer.clearColors', 'viewer.clearMeasure', 'viewer.clearSection', 'viewer.clearSelection',
		'viewer.frameSelection', 'viewer.getCamera', 'viewer.hideAll', 'viewer.isolate', 'viewer.listHidden', 'viewer.listObjects', 'viewer.measure', 'viewer.pick',
		'viewer.removeFromSelection', 'viewer.select', 'viewer.selectByClass', 'viewer.selectGlobalId', 'viewer.setAmbientOcclusion', 'viewer.setCamera',
		'viewer.setColor', 'viewer.setEdges', 'viewer.setNavPreset', 'viewer.setRenderMode', 'viewer.setShading', 'viewer.setStandardView', 'viewer.setVisible',
		'viewer.showAll', 'viewer.snapshot', 'viewer.toggleAxes', 'viewer.toggleFly', 'viewer.toggleGrid', 'viewer.toggleProjection', 'viewer.toggleSection',
		'viewer.toggleSelectionOutline', 'viewer.toggleXray', 'viewer.undoMeasurePoint', 'viewer.viewAll',
	];

	it( 'no old operation id or agent tool name is left in the code or the docs', () => {

		// 'viewer.select' as an id, or viewer_select as a tool name, or
		// element.summarize() as a terminal call; not a call on the viewer
		// api such as viewer.getCamera().
		const name = ( id ) => id.replace( '.', '[._]' ) + ( id.startsWith( 'viewer.' ) ? '(?![\\w(])' : '(?!\\w)' );
		const pattern = new RegExp( `(?<![\\w.$/])(${ OLD.map( name ).join( '|' ) })`, 'g' );
		const problems = [];
		for ( const file of texts() ) {

			for ( const match of readFileSync( file, 'utf8' ).matchAll( pattern ) ) problems.push( `${ rel( file ) }: ${ match[ 1 ] }` );

		}

		assert.deepEqual( problems, [] );

	} );

	it( 'operations run through bonsai.ops: no bonsai.run, bonsai.cmd or bonsai.commands', () => {

		const problems = [];
		for ( const file of texts() ) {

			for ( const match of readFileSync( file, 'utf8' ).matchAll( /\bbonsai\.(run|cmd|operations|undo|redo)\b/g ) ) problems.push( `${ rel( file ) }: bonsai.${ match[ 1 ] }` );

		}

		assert.deepEqual( problems, [] );

	} );

	it( 'the arguments are a JSDoc typedef: no static params, and every params.js is up to date', () => {

		const problems = [];
		for ( const file of texts().filter( ( path ) => /\.(m?js|ts|md)$/.test( path ) && ! rel( path ).startsWith( 'scripts/' ) ) ) {

			if ( /static params\s*=\s*\[/.test( readFileSync( file, 'utf8' ) ) ) problems.push( rel( file ) );

		}

		assert.deepEqual( problems, [] );
		execFileSync( process.execPath, [ 'scripts/params.mjs', '--check' ], { cwd: root, stdio: 'pipe' } );

	} );

} );

describe( 'one name for each thing', () => {

	const live = () => texts().filter( ( file ) => rel( file ) !== 'tests/layers.test.mjs' );

	it( 'each part of the session is an object, and has one way in', () => {

		// Signals are bonsai.signals, the undo steps are in bonsai.ops (undo,
		// redo, addUndo, clearUndo). The project domain (project.open) has the
		// tool Federation: no file.* id and no tool.Files. The session has no method that forwards
		// to a part, and no shell. An operation takes the parts it needs,
		// never the whole session.
		const problems = [];
		const gone = /\bbonsai\??\.(on|once|off|emit|listens|addTool|shell|history|events)\b|\bops\.(reversible|clearHistory)\(|\bhistory\.(add|clear|begin)\(|\btool\.Files\b|\bFiles[T]ool\b|\bEVENT[S]\b|\b(execute|poll)\(.*\bevents \}|['"`]file\.(open|save|clear|describe)\b|(core\/events|tools\/files|modules\/file\/ops)\.js|^\t+(async )?(poll|execute)\(.*, bonsai \) \{$/m;
		for ( const file of texts() ) {

			const match = readFileSync( file, 'utf8' ).match( gone );
			if ( match ) problems.push( `${ rel( file ) }: ${ match[ 0 ] }` );

		}

		assert.deepEqual( problems, [] );
		for ( const file of [ 'src/core/events.js', 'src/tools/files.js', 'src/modules/file', 'docs/reference/events.md', 'docs/reference/file.md' ] ) assert.equal( existsSync( resolve( root, file ) ), false, file );
		const session = readFileSync( resolve( root, 'src/session.js' ), 'utf8' );
		for ( const part of [ 'state', 'context', 'signals', 'ops', 'tool', 'plugins' ] ) assert.ok( session.includes( `this.${ part } = ` ), `bonsai.${ part }` );
		assert.ok( ! /^\t(on|once|off|emit|listens|events|signals|addTool)\(/m.test( session ), 'the session forwards to a part again' );

	} );

	it( 'a step of a tool (_name) is called only by the tool itself', () => {

		const pattern = /(\b[A-Z][A-Za-z]*|\btool\.[A-Za-z]+)\._[a-z][A-Za-z]*\s*\(/g;
		const problems = [];
		for ( const file of live().filter( ( path ) => /\.m?js$/.test( path ) ) ) {

			for ( const match of code( readFileSync( file, 'utf8' ) ).matchAll( pattern ) ) problems.push( `${ rel( file ) }: ${ match[ 0 ] }` );

		}

		assert.deepEqual( problems, [] );

	} );

	it( 'the operation registry is a plain object: no Proxy', () => {

		assert.equal( /new Proxy/.test( code( readFileSync( resolve( root, 'src/core/operations.js' ), 'utf8' ) ) ), false );

	} );

	it( 'there is one kind of tool: each is in src/tools/index.js, extends Tool, and is bound by the session', async () => {

		for ( const file of [ 'src/tools/pure.js', 'src/tools/create.js', 'src/core/session-tool.js' ] ) assert.equal( existsSync( resolve( root, file ) ), false, file );
		const { Tool } = await import( '../src/core/tool.js' );
		const tools = await import( '../src/tools/index.js' );
		const files = sources( 'src', ( path ) => /^src\/tools\/(?!index\.js$)/.test( path ) ).map( ( file ) => rel( file ) );
		assert.equal( Object.keys( tools ).length, files.length, 'a file of src/tools/ is one tool of index.js' );
		for ( const [ name, ToolClass ] of Object.entries( tools ) ) assert.ok( ToolClass.prototype instanceof Tool, `${ name } extends Tool` );
		assert.match( readFileSync( resolve( root, 'src/session.js' ), 'utf8' ), /this\.tool = bindTools\( this, tools \);/ );
		const words = /\b(pure|session) tools?\b|\bSessionTool\b/i;
		for ( const file of [ ...sources( 'src' ), ...[ 'types/index.d.ts', 'types/tool.d.ts', 'docs/architecture.md', 'docs/explorer.html', 'scripts/docs.mjs', 'README.md' ].map( ( file ) => resolve( root, file ) ) ] ) assert.equal( words.test( readFileSync( file, 'utf8' ) ), false, `${ rel( file ) } names a kind of tool` );

	} );

} );

describe( 'helpers', () => {

	it( 'no panel writes its own form helper or dialog wiring', () => {

		const problems = [];
		for ( const file of sources( 'src/modules', ( path ) => path.endsWith( '/ui.js' ) ) ) {

			const text = code( readFileSync( file, 'utf8' ) );
			const own = text.match( /^function (row|hint|labeled|originFields|readLive|coordInput|angleInput)\b/m );
			if ( own ) problems.push( `${ rel( file ) }: ${ own[ 1 ] }(); import it from src/shell/form.js` );
			if ( /^\tsyncRibbon\(\) \{/m.test( text ) ) problems.push( `${ rel( file ) }: syncRibbon(); extend DialogPanel` );

		}

		assert.deepEqual( problems, [] );

	} );

	// The viewer and the panels are this project's own code, at a version the
	// package states: a missing function is an error, not a case to handle.
	it( 'no code asks the viewer or a panel if it has a function', () => {

		const problems = [];
		for ( const file of sources( 'src' ) ) {

			const text = code( readFileSync( file, 'utf8' ) );
			const asked = text.match( /typeof (api|this\.adapter|panel|instance)(\.\w+|\[[^\]]+\]) [!=]== 'function'|\b(api|this\.adapter|tool\.Viewer\.api\(\)|panel|instance)\.\w+\?\.\(/ );
			if ( asked ) problems.push( `${ rel( file ) }: ${ asked[ 0 ] }` );

		}

		assert.deepEqual( problems, [] );

	} );

} );
