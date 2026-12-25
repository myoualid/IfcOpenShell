// This file was generated with the assistance of an AI coding tool.

import type { Camera, Point3 } from './point-at.js';

/** One mesh in one place. `mesh` is the same for shapes that share their triangles. */
export interface Shape { id: string; name: string; type: string; mesh: string; verts: Float64Array; faces: Int32Array; edges: Int32Array; materialIds: Int32Array; materials: Float32Array; placement: Float64Array }

/** Where someone looks from, and to, in metres. */
export interface Eye { from: Point3; to: Point3 }

export type Style = 'shaded' | 'technical';

/** What the view needs from an engine. Another engine has to fit this, and no other file changes. Ids that are not drawn change nothing. */
export interface Viewer {
	camera(): Camera;
	/** The directions of x, y and z on the screen, y down. */
	axes(): Array<readonly [ x: number, y: number ]>;
	look( eye: Eye ): void;
	project( point: readonly number[] ): { x: number, y: number } | null;
	/** What is at a place of the canvas, in pixels. */
	pick( x: number, y: number ): Promise<{ id: string, point: Point3 } | null>;
	/** Turns the camera to all that is drawn, or to what is selected. */
	frame( selected: boolean ): void;
	/** Looks straight down on a cut at this height, or at everything in 3D again. */
	lookDown( height: number | null ): void;
	select( ids: readonly string[] ): void;
	/** Shows these only, or everything again. */
	only( ids: readonly string[] | null ): Promise<void>;
	hide( ids: readonly string[] ): Promise<void>;
	/** Gives things a colour of their own, and all others the one of the model. */
	paint( colours: ReadonlyMap<string, string> ): Promise<void>;
	style: Style;
	readonly xray: boolean;
	readonly section: boolean;
	readonly fly: boolean;
	toggle( what: 'xray' | 'section' | 'fly' ): void;
	picture( width: number, height: number ): Promise<Uint8Array>;
	onFrame( run: () => void ): void;
	onSelect( run: ( ids: string[] ) => void ): void;
	drawn(): Promise<Set<string>>;
	/** Takes the old shapes of these ids out, or of all, and puts the new ones in. */
	draw( ids: readonly string[] | null, shapes: readonly Shape[] ): Promise<void>;
}

const DIST = 'https://cdn.jsdelivr.net/npm/@aeco-dev/viewer@0.0.0-alpha.20261212/dist/';
const HAZE = '#e4e9ed'; // the background, which is what the fog ends in
const GRID = [ 0.45, 0.5, 0.56 ];
const DEGREES = 180 / Math.PI;
let scripts: Promise<unknown> | null = null;
const addScript = ( name: string ) => new Promise( ( done, failed ) => document.head.append( Object.assign( document.createElement( 'script' ), { src: DIST + name, crossOrigin: '', async: false, onload: done, onerror: () => failed( new Error( `The 3D view needs ${ DIST }${ name }, which did not load` ) ) } ) ) );

/** Downloads the engine once, and starts it on a canvas. */
export async function loadViewer( canvas: HTMLCanvasElement, marquee: HTMLElement ): Promise<Viewer> {

	await ( scripts ??= Promise.all( [ 'IfcViewerWeb.js', 'ifcviewer.js' ].map( addScript ) ) );
	const { sidecarFormatVersion } = await ( await fetch( `${ DIST }build.json` ) ).json();
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const engine = await ( globalThis as any ).IfcViewer.create( { canvas, marquee, sidecarFormatVersion, navPreset: 'map', grid: true, originAxes: true, cornerAxis: false, fog: { enabled: true, mode: 'linear', near: 0.3, far: 2.4 } } );
	await engine.ready;
	engine.setBackground( HAZE );
	engine.upsertGrid( { id: 'base', plane: 'xy', spacing: 1, divisions: 500, colorU: GRID, colorV: GRID, opacity: 0.4 } );
	engine.setCamera( { yaw: 40, pitch: 14 } );
	const objects = (): Promise<{ guid: string, objectId: number }[]> => engine.getObjects();
	const drawn = async () => new Set( ( await objects() ).map( ( { guid } ) => guid ) );
	let source: number | null = null; // the engine's name for our model
	let count = 0;
	let frames = 0; // still to draw: the engine sends new shapes to the graphics card over a few of them
	engine.onFrame( () => frames -- > 0 && engine.requestRedraw() );
	let drawing = false; // the engine drops shapes from its selection then, and no person did that
	/** The engine draws around an origin of its own, near the first model. To that origin with 1, and back with -1. */
	const move = ( [ x, y, z ]: readonly number[], way: 1 | - 1 ): [ number, number, number ] => {

		const { xyz: [ a, b, c ], rzDeg } = engine.getFalseOrigin();
		const [ cos, sin ] = [ Math.cos( rzDeg / DEGREES ), way * Math.sin( rzDeg / DEGREES ) ];
		const [ p, q ] = way === 1 ? [ x - a, y - b ] : [ x, y ];
		const [ r, s ] = [ cos * p - sin * q, sin * p + cos * q ];
		return way === 1 ? [ r, s, z - c ] : [ r + a, s + b, z + c ];

	};
	return {
		camera() {

			const { eye, target, ...lens } = engine.getCamera();
			return { ...lens, eye: move( eye, - 1 ), target: move( target, - 1 ) };

		},
		axes() {

			const { yaw, pitch } = engine.getCamera();
			const [ sinYaw, cosYaw, sinPitch, cosPitch ] = [ Math.sin( yaw / DEGREES ), Math.cos( yaw / DEGREES ), Math.sin( pitch / DEGREES ), Math.cos( pitch / DEGREES ) ];
			return [ [ - sinYaw, cosYaw * sinPitch ], [ cosYaw, sinYaw * sinPitch ], [ 0, - cosPitch ] ];

		},
		look( { from, to } ) {

			const [ eye, target ] = [ move( from, 1 ), move( to, 1 ) ];
			const [ x, y, z ] = eye.map( ( value, i ) => value - target[ i ] );
			const distance = Math.hypot( x, y, z );
			engine.setCamera( { target, distance, yaw: Math.atan2( y, x ) * DEGREES, pitch: Math.asin( z / distance ) * DEGREES } );

		},
		project: ( point ) => engine.projectWorld( move( point, 1 ) ),
		async pick( x, y ) {

			const hit = await engine.pickSurface( x, y );
			const id = hit && ( await objects() ).find( ( { objectId } ) => objectId === hit.objectId )?.guid;
			return id ? { id, point: move( hit.point, - 1 ) } : null;

		},
		frame: ( selected ) => selected ? engine.frameSelection() : engine.viewAll(),
		lookDown( height ) {

			engine.setSectionPlanes( height === null ? [] : [ { normal: [ 0, 0, 1 ], point: move( [ 0, 0, height ], 1 ) } ] );
			engine.setCamera( height === null ? { ortho: false, yaw: 40, pitch: 30 } : { ortho: true, yaw: - 90, pitch: 89.9 } );

		},
		select: ( ids ) => engine.setSelection( [ ...ids ] ),
		async only( ids ) {

			if ( ! ids ) return engine.showAll();
			const known = await drawn();
			engine.hideAll();
			engine.show( ids.filter( ( id ) => known.has( id ) ) );

		},
		async hide( ids ) {

			const known = await drawn();
			engine.hide( ids.filter( ( id ) => known.has( id ) ) );

		},
		async paint( colours ) {

			const known = await drawn(); // the engine throws for an id that it does not have
			engine.clearColors();
			for ( const [ colour, pairs ] of Map.groupBy( [ ...colours ].filter( ( [ id ] ) => known.has( id ) ), ( [ , colour ] ) => colour ) ) engine.setColor( pairs.map( ( [ id ] ) => id ), colour );

		},
		get style() { return engine.getRenderMode(); },
		set style( name ) { engine.setRenderMode( name ); },
		get xray() { return engine.xrayActive(); },
		get section() { return engine.sectionActive(); },
		get fly() { return engine.flyActive(); },
		toggle( what ) {

			if ( what === 'xray' ) engine.toggleXray();
			else if ( what === 'section' ) engine.toggleSection();
			else engine.toggleFly();

		},
		picture: async ( width, height ) => new Uint8Array( await ( await engine.snapshot( { width, height } ) ).arrayBuffer() ),
		onFrame: ( run ) => engine.onFrame( run ),
		onSelect: ( run ) => engine.onSelectionChange( () => drawing || run( engine.getSelectedObjects().map( ( { guid }: { guid: string } ) => guid ).filter( Boolean ) ) ),
		drawn,
		async draw( ids, shapes ) {

			drawing = true;
			const { eye: _, target, ...lens } = engine.getCamera();
			const at = move( target, - 1 );
			const gone = ids && new Set( ids );
			const old = ( await objects() ).filter( ( { guid } ) => ! gone || gone.has( guid ) ).map( ( { objectId } ) => objectId );
			if ( shapes.length ) {

				const { sourceId, sessionModelId } = engine.streamBegin( { sourceId: source } );
				source = sourceId;
				engine.streamShapes( sessionModelId, shapes.map( ( { id, mesh, ...shape } ) => ( { ...shape, guid: id, geometryId: mesh, id: ++ count } ) ) );
				await engine.streamEnd( sessionModelId );

			}

			engine.removeObjects( old );
			if ( ! ( await objects() ).length ) source = null; // the engine lets an empty model go
			engine.setCamera( { ...lens, target: move( at, 1 ) } ); // the engine turns to its first model, and its origin goes there
			frames = 5;
			engine.requestRedraw();
			drawing = false;

		},
	};

}
