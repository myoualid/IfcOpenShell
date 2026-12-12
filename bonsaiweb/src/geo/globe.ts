// This file was generated with the assistance of an AI coding tool.
//
// The globe: earth-centred tilesets of .ifcview tiles, a camera over the
// earth, pins and the colours of tile objects. The settings, tilesets, pins
// and colours are in context.geo (saved, one undo step each); the viewer
// follows. The camera is not data: flyTo() moves it, getGeoView() reads it.

import { update } from '../context/context.js';
import { bonsaiError } from '../context/errors.js';
import { defineOperation, needsViewer } from '../context/operation.js';
import type { Context, Vec3 } from '../context/types.js';
import { viewerOf } from '../engine/access.js';
import type { Geodetic } from './geodesy.js';
import type { GeoRuntime, ScreenPoint, TileProgress } from './runtime.js';
import type { Geo, GeoPin, GeoView, Sun, Tileset } from './types.js';

/** What setGlobe() changes: the keys given; the others stay. */
export interface GlobeChange {
	sun?: Sun | null;
	atmosphere?: boolean;
	sky?: boolean;
	unselectable?: string[];
}

/** A pin for setPins(): `id`, `lat` and `lon` are necessary. */
export type PinInput = Pick<GeoPin, 'id' | 'lat' | 'lon'> & Partial<GeoPin>;

const blankGeo = (): Geo => ( { sun: null, atmosphere: true, sky: true, unselectable: [], tilesets: [], pins: [], colors: {} } );

// the globe of the engine, once its module has loaded
async function runtimeOf( context: Context ): Promise<GeoRuntime> {

	viewerOf( context );
	if ( ! context.geo ) throw bonsaiError( 'NOT_ALLOWED', 'the context has no globe: call setGlobe() first' );
	const runtime = await context.engine!.geoLoading;
	if ( ! runtime ) throw bonsaiError( 'NOT_ALLOWED', 'the globe is not ready' );
	return runtime;

}

// the globe now, for the functions that answer at once
function readyRuntime( context: Context ): GeoRuntime {

	viewerOf( context );
	const runtime = context.engine!.geo;
	if ( ! runtime ) throw bonsaiError( 'NOT_ALLOWED', 'the globe is not ready: await setGlobe() first' );
	return runtime;

}

const settled = async ( context: Context ): Promise<void> => {

	if ( context.engine?.viewer && context.geo ) await runtimeOf( context );

};

function changeGeo( context: Context, change: ( geo: Geo ) => void ): void {

	update( context, ( draft ) => {

		draft.geo ??= blankGeo();
		change( draft.geo );

	} );

}

/**
 * Turns the globe on, or changes its settings; null turns it off. With the
 * globe, the viewer draws in earth-centred coordinates and its camera keeps
 * the local up at each place. Resolves when the viewer follows.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, setGlobe } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 *
 * await setGlobe( context, { sun: { azimuth: 235, elevation: 38 } } );   // a fixed afternoon sun
 * await setGlobe( context, { sun: { date: '2026-06-21T12:00:00Z' } } );  // the real sun at that time
 * await setGlobe( context, { unselectable: [ 'land', 'ocean' ] } );     // a click on the earth selects nothing
 * await setGlobe( context, null );                                       // no globe
 * ```
 *
 * @function
 */
export const setGlobe = /* @__PURE__ */ defineOperation( {
	id: 'setGlobe',
	label: 'Set Globe',
	undoable: true,
	run: async ( context: Context, change: GlobeChange | null ): Promise<void> => {

		if ( change === null ) update( context, ( draft ) => {

			draft.geo = null;

		} );
		else changeGeo( context, ( geo ) => {

			if ( change.sun !== undefined ) geo.sun = change.sun;
			if ( change.atmosphere !== undefined ) geo.atmosphere = change.atmosphere;
			if ( change.sky !== undefined ) geo.sky = change.sky;
			if ( change.unselectable !== undefined ) geo.unselectable = [ ...change.unselectable ];

		} );
		await settled( context );

	},
} );

/**
 * Streams a tileset.json: a globe and regions of .ifcview tiles. The paths in
 * it are from its URL, so the tiles can be on another server (it must allow
 * the page with CORS). Turns the globe on. A second call with the same URL
 * changes its settings.
 *
 * @example
 * ```ts
 * import { addTileset, createContext, createEngine, flyTo } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 *
 * await addTileset( context, 'https://tiles.example.com/world/tileset.json', { memoryMB: 320 } );
 * await flyTo( context, { lat: 34.02, lon: -6.84, distance: 24000, tilt: 60 } );
 * ```
 *
 * @function
 */
export const addTileset = /* @__PURE__ */ defineOperation( {
	id: 'addTileset',
	label: 'Add Tileset',
	undoable: true,
	run: async ( context: Context, url: string, options: Partial<Omit<Tileset, 'url'>> = {} ): Promise<void> => {

		if ( typeof url !== 'string' || ! url ) throw bonsaiError( 'INVALID_ARGUMENT', 'addTileset needs the URL of a tileset.json' );
		const entry: Tileset = { url, memoryMB: options.memoryMB ?? 256, fadeMs: options.fadeMs ?? 400 };
		changeGeo( context, ( geo ) => {

			geo.tilesets = [ ...geo.tilesets.filter( ( item ) => item.url !== url ), entry ];

		} );
		await settled( context );

	},
} );

/**
 * Stops a tileset and takes its tiles out of the viewer.
 *
 * @example
 * ```ts
 * import { addTileset, createContext, createEngine, removeTileset } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 *
 * await addTileset( context, '/tiles/tileset.json' );
 * await removeTileset( context, '/tiles/tileset.json' );
 * ```
 *
 * @function
 */
export const removeTileset = /* @__PURE__ */ defineOperation( {
	id: 'removeTileset',
	label: 'Remove Tileset',
	undoable: true,
	run: async ( context: Context, url: string ): Promise<void> => {

		if ( ! context.geo?.tilesets.some( ( item ) => item.url === url ) ) throw bonsaiError( 'NOT_FOUND', `no tileset has the URL ${ url }` );
		changeGeo( context, ( geo ) => {

			geo.tilesets = geo.tilesets.filter( ( item ) => item.url !== url );

		} );
		await settled( context );

	},
} );

/**
 * Replaces the pins: labels on the screen at places. A click on a pin emits
 * the signal 'pinClicked' with its id.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, flyTo, on, setPins } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 *
 * const places = { rabat: { lat: 34.02, lon: -6.84 }, casa: { lat: 33.57, lon: -7.59 } };
 * await setPins( context, [
 * 	{ id: 'rabat', ...places.rabat, label: 'Rabat', priority: 2 },
 * 	{ id: 'casa', ...places.casa, label: 'Casablanca', maxHeight: 2e6 },   // hidden above 2,000 km
 * ] );
 * on( context, 'pinClicked', ( { id } ) => void flyTo( context, { ...places[ id as keyof typeof places ], distance: 9000, tilt: 55 } ) );
 * ```
 *
 * @function
 */
export const setPins = /* @__PURE__ */ defineOperation( {
	id: 'setPins',
	label: 'Set Pins',
	undoable: true,
	run: async ( context: Context, pins: readonly PinInput[] ): Promise<void> => {

		const ids = new Set<string>();
		const list = pins.map( ( pin ): GeoPin => {

			if ( ! pin.id || ! Number.isFinite( pin.lat ) || ! Number.isFinite( pin.lon ) ) throw bonsaiError( 'INVALID_ARGUMENT', 'a pin needs an id, lat and lon' );
			if ( ids.has( pin.id ) ) throw bonsaiError( 'INVALID_ARGUMENT', `two pins have the id ${ pin.id }` );
			ids.add( pin.id );
			return { height: 0, label: '', color: '#ffc440', className: '', minHeight: 0, maxHeight: 1e9, priority: 0, occlude: true, ...pin };

		} );
		changeGeo( context, ( geo ) => {

			geo.pins = list;

		} );
		await settled( context );

	},
} );

/**
 * Replaces the colours of tile objects. A key is a GlobalId, or the category
 * of a GlobalId (the text before its first ':'). A GlobalId key wins. An
 * empty object gives the colours of the tiles back.
 *
 * @example
 * ```ts
 * import { addTileset, createContext, createEngine, setTileColors } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await addTileset( context, '/tiles/tileset.json' );
 *
 * // a night map: each object of the category 'road.motorway' and one building
 * await setTileColors( context, { 'road.motorway': '#f0f0f0', 'building.height:osm/way/123': '#ff4040' } );
 * await setTileColors( context, {} );   // the colours of the tiles
 * ```
 *
 * @function
 */
export const setTileColors = /* @__PURE__ */ defineOperation( {
	id: 'setTileColors',
	label: 'Set Tile Colours',
	undoable: true,
	run: async ( context: Context, colors: Readonly<Record<string, string>> ): Promise<void> => {

		changeGeo( context, ( geo ) => {

			geo.colors = { ...colors };

		} );
		await settled( context );

	},
} );

/**
 * Moves the camera over a place in one continuous flight. Resolves true at
 * the end, or false when a click, the wheel or a later flight stopped it.
 * With seconds 0 the camera jumps.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, flyTo, setGlobe } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await setGlobe( context, {} );
 *
 * await flyTo( context, { lat: 34.02, lon: -6.84, distance: 1.6e7 }, 0 );                 // the earth, at once
 * const reached = await flyTo( context, { lat: 34.02, lon: -6.84, distance: 1100, tilt: 38, heading: 25 } );
 * ```
 *
 * @function
 */
export const flyTo = /* @__PURE__ */ defineOperation( {
	id: 'flyTo',
	label: 'Fly To',
	available: needsViewer,
	run: async ( context: Context, view: GeoView, seconds?: number ): Promise<boolean> => ( await runtimeOf( context ) ).fly( view, seconds ),
} );

/**
 * The camera now, over the earth: the place it looks at, its distance,
 * tilt and heading.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, flyTo, getGeoView, setGlobe } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await setGlobe( context, {} );
 *
 * const view = getGeoView( context );
 * await flyTo( context, { ...view, distance: view.distance / 2 } );   // two times nearer
 * ```
 */
export function getGeoView( context: Context ): Required<GeoView> {

	return readyRuntime( context ).view();

}

/**
 * Where a place is on the canvas, in CSS pixels, and if it is visible: in
 * front of the camera, inside the canvas and not behind the earth.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, projectGeodetic, setGlobe } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await setGlobe( context, {} );
 *
 * const { x, y, visible } = projectGeodetic( context, 34.02, -6.84 );
 * if ( visible ) console.log( `Rabat is at ${ x }, ${ y }` );
 * ```
 */
export function projectGeodetic( context: Context, lat: number, lon: number, h = 0 ): ScreenPoint {

	return readyRuntime( context ).project( lat, lon, h );

}

/**
 * The place under a point of the canvas (pixels from its top-left corner),
 * or null when no surface is there.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, flyTo, geodeticAt, setGlobe } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await setGlobe( context, {} );
 *
 * const place = await geodeticAt( context, 300, 200 );
 * if ( place ) await flyTo( context, { lat: place.lat, lon: place.lon, distance: 500, tilt: 45 } );
 * ```
 *
 * @function
 */
export const geodeticAt = /* @__PURE__ */ defineOperation( {
	id: 'geodeticAt',
	label: 'Place At',
	available: needsViewer,
	run: async ( context: Context, x: number, y: number ): Promise<Geodetic | null> => {

		const runtime = await runtimeOf( context );
		const hit = await viewerOf( context ).pickSurface( x, y );
		return hit?.point ? runtime.geodeticOf( hit.point as Vec3 ) : null;

	},
} );

/**
 * The values of a tile object from the sidecar of its tile (the .info.json
 * beside the .ifcview), or null when it is no tile object or has none.
 *
 * @example
 * ```ts
 * import { addTileset, createContext, createEngine, subscribe, tileInfo } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await addTileset( context, '/tiles/tileset.json' );
 *
 * // the values of the object a click picks
 * subscribe( context, ( data ) => data.active, async ( active ) => {
 *
 * 	if ( active ) console.log( await tileInfo( context, active.guid ) );   // { name: 'Tour Mohammed VI', Height: '250 m', … }
 *
 * } );
 * ```
 *
 * @function
 */
export const tileInfo = /* @__PURE__ */ defineOperation( {
	id: 'tileInfo',
	label: 'Tile Info',
	available: needsViewer,
	run: async ( context: Context, guid: string ): Promise<Record<string, unknown> | null> => {

		const runtime = await runtimeOf( context );
		const rows = await viewerOf( context ).getObjects();
		for ( const row of rows ) {

			if ( row.guid !== guid ) continue;
			const tile = runtime.tileOf( row.sourceId );
			if ( tile ) return ( await runtime.info( tile ) )[ guid ] ?? null;

		}

		return null;

	},
} );

/**
 * The loading of the tiles now: if tiles load, the share of the bytes that
 * is in, and the tiles shown by tileset and zoom.
 *
 * @example
 * ```ts
 * import { addTileset, createContext, createEngine, tileProgress } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await addTileset( context, '/tiles/tileset.json' );
 *
 * setInterval( () => {
 *
 * 	const { busy, ratio, shown } = tileProgress( context );
 * 	console.log( busy ? `${ Math.round( ratio * 100 ) } %` : 'ready', shown );   // { 'globe 0': 1, 'rabat 14': 12 }
 *
 * }, 500 );
 * ```
 */
export function tileProgress( context: Context ): TileProgress {

	return readyRuntime( context ).progress();

}
