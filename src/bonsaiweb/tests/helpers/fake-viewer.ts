// This file was generated with the assistance of an AI coding tool.
//
// A fake IfcViewer, so an engine runs in Node. It keeps what the real one
// would draw: the hidden objects, their colours, the unit, the origin, the
// transforms and the render settings.
//
//   const viewer = fakeViewer();
//   const engine = await createEngine( null, { viewerApi: viewer } );
//   const sourceId = await viewer.loadObjects( 'house.ifcview', [ 'g1', 'g2' ] );

import type { ObjectRow, Shape, ViewerApi, ViewerPick } from '../../src/engine/index.js';

type Id = number | string;

export interface FakeViewer extends ViewerApi {
	calls: unknown[][];
	objects: ObjectRow[];
	hidden: Set<number>;
	colors: Map<number, string>;
	unit: unknown;
	origin: unknown;
	transforms: Map<number, unknown>;
	render: Record<string, unknown>;
	state(): { hidden: number[], colors: Record<number, string> };
	loadObjects( name: string, guids: string[] ): Promise<number>;
	arrive( sourceId: number, guids: string[] ): void;
	click( objectId: number ): void;
}

export function fakeViewer(): FakeViewer {

	let nextSource = 0;
	let nextModel = 1;
	// never used twice, as in the viewer
	let nextObject = 1;
	let selection: number[] = [];
	let camera: Record<string, unknown> = { target: [ 0, 0, 0 ], distance: 50, yaw: 45, pitch: 30 };
	const listeners = {
		select: [] as Array<( pick: ViewerPick ) => void>,
		selection: [] as Array<( ids: number[] ) => void>,
		loaded: [] as Array<( payload: { sourceId: number } ) => void>,
	};
	const streams = new Map<number, { sourceId: number, shapes: Shape[] }>();
	const resolve = ( ids: Id | Id[] ): number[] => ( Array.isArray( ids ) ? ids : [ ids ] ).flatMap( ( id ) => ( typeof id === 'string'
		? api.objects.filter( ( row ) => row.guid === id ).map( ( row ) => row.objectId )
		: [ id ] ) );
	const loaded = ( sourceId: number ): void => {

		for ( const fn of listeners.loaded ) fn( { sourceId } );

	};

	const api: FakeViewer = {
		calls: [],
		objects: [],
		hidden: new Set(),
		colors: new Map(),
		unit: null,
		origin: { xyz: [ 0, 0, 0 ], rzDeg: 0 },
		transforms: new Map(),
		render: {},
		state: () => ( { hidden: [ ...api.hidden ].sort( ( a, b ) => a - b ), colors: Object.fromEntries( api.colors ) } ),

		async loadObjects( name, guids ) {

			const sourceId = await api.addFile( { name, size: 1 } as unknown as File );
			api.arrive( sourceId, guids );
			return sourceId;

		},
		arrive( sourceId, guids ) {

			for ( const guid of guids ) api.objects.push( { objectId: nextObject ++, guid, name: guid, type: 'IfcWall', sourceId } );
			loaded( sourceId );

		},
		click( objectId ) {

			const row = api.objects.find( ( item ) => item.objectId === objectId );
			for ( const fn of listeners.select ) fn( { objectId, guid: row?.guid, sourceId: row?.sourceId } );
			api.setSelection( [ objectId ] );

		},

		async addFile( file, options = {} ) {

			api.calls.push( [ 'addFile', file.name, options ] );
			if ( options.replace ) api.clearScene();
			return nextSource ++;

		},
		streamBegin( { name, sourceId } = {} ) {

			api.calls.push( [ 'streamBegin', name ?? sourceId ] );
			const source = sourceId ?? nextSource ++;
			const sessionModelId = nextModel ++;
			streams.set( sessionModelId, { sourceId: source, shapes: [] } );
			return { sourceId: source, sessionModelId };

		},
		streamShapes( sessionModelId, shapes ) {

			streams.get( sessionModelId )?.shapes.push( ...shapes );

		},
		async streamEnd( sessionModelId, options = {} ) {

			const stream = streams.get( sessionModelId );
			streams.delete( sessionModelId );
			if ( ! stream ) return null;
			for ( const shape of stream.shapes ) api.objects.push( { objectId: nextObject ++, guid: shape.guid, name: shape.name || shape.guid, type: shape.type || 'IfcWall', sourceId: stream.sourceId } );
			loaded( stream.sourceId );
			// "IFVW": enough of an .ifcview for the caller to keep
			return options.sidecar ? new Uint8Array( [ 0x57, 0x56, 0x46, 0x49 ] ) : null;

		},
		streamCancel( sessionModelId ) {

			streams.delete( sessionModelId );

		},
		removeObjects( ids ) {

			const gone = new Set( resolve( ids ) );
			api.calls.push( [ 'removeObjects', [ ...gone ]] );
			api.objects = api.objects.filter( ( row ) => ! gone.has( row.objectId ) );
			for ( const id of gone ) api.hidden.delete( id );
			if ( selection.some( ( id ) => gone.has( id ) ) ) api.setSelection( selection.filter( ( id ) => ! gone.has( id ) ) );

		},
		clearScene() {

			api.objects = [];
			api.hidden.clear();
			api.colors.clear();

		},
		async getObjects() {

			return api.objects.map( ( row ) => ( { ...row } ) );

		},
		getSelectedObjects: () => api.objects.filter( ( row ) => selection.includes( row.objectId ) ),
		getActiveObject: () => selection[ 0 ] ?? 0,
		setSelection( ids ) {

			selection = resolve( ids );
			for ( const fn of listeners.selection ) fn( [ ...selection ] );

		},
		addToSelection( ids ) {

			api.setSelection( [ ...selection, ...resolve( ids ) ] );

		},
		setVisible( ids, on ) {

			for ( const id of resolve( ids ) ) {

				if ( on ) api.hidden.delete( id );
				else api.hidden.add( id );

			}

		},
		showAll: () => api.hidden.clear(),
		clearAssemblies() {},
		setColor( ids, color ) {

			for ( const id of resolve( ids ) ) {

				if ( color === null ) api.colors.delete( id );
				else api.colors.set( id, color );

			}

		},
		setFederationUnit( unit ) {

			api.unit = unit;

		},
		setFalseOrigin( origin ) {

			api.origin = { ...origin, explicit: true };

		},
		clearFalseOrigin() {

			api.origin = { xyz: [ 0, 0, 0 ], rzDeg: 0, explicit: false };

		},
		getFalseOrigin: () => api.origin as ReturnType<ViewerApi[ 'getFalseOrigin' ]>,
		setModelTransform( sourceId, xf ) {

			api.transforms.set( sourceId, xf );

		},
		clearModelTransform( sourceId ) {

			api.transforms.delete( sourceId );

		},
		getCamera: () => ( { ...camera } ) as ReturnType<ViewerApi[ 'getCamera' ]>,
		setCamera( next ) {

			camera = { ...camera, ...next };

		},
		setBackground( color ) {

			api.render.background = color;

		},
		setRenderMode( mode ) {

			api.render.mode = mode;

		},
		setFog( fog ) {

			api.render.fog = fog;

		},
		setShading( settings ) {

			api.render.shading = settings;

		},
		setEdges( settings ) {

			api.render.edges = settings;

		},
		setAmbientOcclusion( settings ) {

			api.render.ambientOcclusion = settings;

		},
		sectionActive: () => false,
		getSectionPlanes: () => [],
		setSectionPlanes( planes ) {

			api.render.sections = planes;

		},
		requestRedraw() {},
		navPreset: () => 'blender',
		destroy() {

			api.calls.push( [ 'destroy' ] );

		},
		onSelect: ( fn ) => {

			listeners.select.push( fn );

		},
		onSelectionChange: ( fn ) => {

			listeners.selection.push( fn );

		},
		onModelLoaded: ( fn ) => {

			listeners.loaded.push( fn );

		},
	};

	return api;

}
