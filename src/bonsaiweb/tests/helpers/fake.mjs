// This file was generated with the assistance of an AI coding tool.

// A fake page and a fake IfcViewer, so a whole session runs in Node.
//
//   installDom();
//   const viewer = fakeViewer();
//   const bonsai = new Bonsai( { container: fakeElement(), viewerApi: viewer } );
//   await bonsai.start();
//   const sourceId = await viewer.loadObjects( 'house.ifcview', [ 'g1', 'g2' ] );
//
// The fake keeps what the real one would draw: which objects are hidden,
// their colours, the unit, the origin, transforms, render settings.

export function fakeElement( tag = 'div' ) {

	const listeners = {};
	const el = {
		tagName: tag.toUpperCase(),
		children: [],
		style: {},
		dataset: {},
		listeners,
		classList: { toggle() {}, add() {}, remove() {}, contains: () => false },
		appendChild( child ) {

			el.children.push( child );
			child.parentNode = el;
			return child;

		},
		remove() {

			if ( el.parentNode ) el.parentNode.children = el.parentNode.children.filter( ( child ) => child !== el );
			el.parentNode = null;

		},
		addEventListener( name, fn ) {

			( listeners[ name ] ??= new Set() ).add( fn );

		},
		removeEventListener( name, fn ) {

			listeners[ name ]?.delete( fn );

		},
	};
	return el;

}

export function installDom() {

	globalThis.document ??= {
		createElement: ( tag ) => fakeElement( tag ),
		body: fakeElement( 'body' ),
		head: fakeElement( 'head' ),
		addEventListener() {},
		removeEventListener() {},
	};

}

export function fakeViewer() {

	let nextSource = 0;
	const objects = [];
	const hidden = new Set();
	const colors = new Map();
	const listeners = { select: [], selection: [], loaded: [] };
	let selection = [];
	let camera = { target: [ 0, 0, 0 ], distance: 50, yaw: 45, pitch: 30, eye: [ 1, 1, 1 ], ortho: false };
	const calls = [];
	const resolve = ( ids ) => ( Array.isArray( ids ) ? ids : [ ids ] ).flatMap( ( id ) => ( typeof id === 'string'
		? objects.filter( ( row ) => row.guid === id ).map( ( row ) => row.objectId )
		: [ id ] ) );

	const api = {
		calls,
		objects,
		hidden,
		colors,
		unit: null,
		origin: { xyz: [ 0, 0, 0 ], rzDeg: 0 },
		transforms: new Map(),
		render: {},
		module: {},
		state: () => ( { hidden: [ ...hidden ].sort( ( a, b ) => a - b ), colors: Object.fromEntries( colors ) } ),

		// A source whose element table holds these GlobalIds. Fires onModelLoaded.
		async loadObjects( name, guids ) {

			const sourceId = await api.addFile( { name, size: 1 } );
			api.arrive( sourceId, guids );
			return sourceId;

		},

		// The element table of a source fills in, and onModelLoaded fires.
		arrive( sourceId, guids ) {

			for ( const guid of guids ) objects.push( { objectId: objects.length + 1, guid, name: guid, type: 'IfcWall', sourceId } );
			for ( const fn of listeners.loaded ) fn( { sourceId } );

		},

		// onAdd( file, sourceId ) runs for every addFile, as a reader would.
		onAdd: null,

		async addFile( file, options = {} ) {

			calls.push( [ 'addFile', file?.name, options ] );
			if ( options.replace ) api.clearScene();
			const sourceId = nextSource ++;
			api.onAdd?.( file, sourceId );
			return sourceId;

		},
		registerFileSource: () => nextSource ++,
		clearScene() {

			objects.length = 0;
			hidden.clear();
			colors.clear();

		},
		async getObjects() {

			return objects.map( ( row ) => ( { ...row } ) );

		},
		getSelectedObjects: () => objects.filter( ( row ) => selection.includes( row.objectId ) ),
		getSelection: () => [ ...selection ],
		getActiveObject: () => selection[ 0 ] ?? 0,
		setSelection( ids ) {

			selection = resolve( ids );
			for ( const fn of listeners.selection ) fn( [ ...selection ] );

		},
		addToSelection( ids ) {

			api.setSelection( [ ...selection, ...resolve( ids ) ] );

		},
		removeFromSelection( ids ) {

			const out = new Set( resolve( ids ) );
			api.setSelection( selection.filter( ( id ) => ! out.has( id ) ) );

		},
		clearSelection() {

			api.setSelection( [] );

		},
		setVisible( ids, on ) {

			for ( const id of resolve( ids ) ) on ? hidden.delete( id ) : hidden.add( id );

		},
		hide: ( ids ) => api.setVisible( ids, false ),
		show: ( ids ) => api.setVisible( ids, true ),
		showAll: () => hidden.clear(),
		hideAll: () => objects.forEach( ( row ) => hidden.add( row.objectId ) ),
		getHidden: () => [ ...hidden ],
		setColor( ids, color ) {

			for ( const id of resolve( ids ) ) colors.set( id, color );

		},
		clearColors: () => colors.clear(),
		setFederationUnit( unit ) {

			api.unit = unit;

		},
		setFalseOrigin( origin ) {

			api.origin = origin;

		},
		getFalseOrigin: () => api.origin,
		setModelTransform( sourceId, xf ) {

			api.transforms.set( sourceId, xf );

		},
		clearModelTransform( sourceId ) {

			api.transforms.delete( sourceId );

		},
		getCamera: () => ( { ...camera } ),
		setCamera( next ) {

			camera = { ...camera, ...next };

		},
		setBackground( color ) {

			api.render.background = color;

		},
		setRenderMode( mode ) {

			api.render.mode = mode;

		},
		getRenderMode: () => api.render.mode ?? 'shaded',
		setFog( fog ) {

			api.render.fog = fog;
			return fog;

		},
		fog: () => api.render.fog ?? { enabled: false, mode: 'linear', near: 10, far: 100, density: 0.01 },
		fogVisible: () => Boolean( api.render.fog?.enabled ),
		setShading( settings ) {

			api.render.shading = settings;

		},
		getShading: () => api.render.shading ?? { keyDir: [ 0, 0, 1 ] },
		sectionActive: () => false,
		getSectionPlanes: () => [],
		setSectionPlanes( planes ) {

			api.render.sections = planes;

		},
		gridVisible: () => true,
		setGridVisible() {},
		requestRedraw() {},
		viewAll() {},
		frameSelection() {},
		setStandardView() {},
		setNavPreset() {},
		navPreset: () => 'blender',
		onSelect: ( fn ) => listeners.select.push( fn ),
		onSelectionChange: ( fn ) => listeners.selection.push( fn ),
		onModelLoaded: ( fn ) => listeners.loaded.push( fn ),
		// What a click does: a pick, then the selection.
		click( objectId ) {

			const row = objects.find( ( item ) => item.objectId === objectId );
			for ( const fn of listeners.select ) fn( { objectId, guid: row?.guid, sourceId: row?.sourceId } );
			api.setSelection( [ objectId ] );

		},
	};

	return api;

}
