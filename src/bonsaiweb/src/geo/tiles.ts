// This file was generated with the assistance of an AI coding tool.
//
// The streaming of one tileset.json: a globe in earth-centred metres (levels
// by eye height) and regions of z/x/y tiles in a local east-north-up frame
// (`enu_to_ecef`). A tile of zoom z replaces its parent when the eye is nearer
// to the tile box than switch_distance_m[z]. A finer tile loads hidden and
// replaces its parent only when it and all its siblings are complete; tiles
// that no view needs are removed, the oldest first, above the memory limit.
// Tiles that replace each other cross-fade.

import type { Vec3 } from '../context/types.js';
import { ecefToGeodetic, geodeticToEcef, rigidInverse, transformPoint } from './geodesy.js';
import type { Matrix4 } from './geodesy.js';
import type { Tileset } from './types.js';
import type { GeoViewerApi } from './viewer.js';

/** One tile of a tileset. */
export interface Tile {
	/** 'globe/<level>' or '<region>/<z>/<x>/<y>' */
	key: string;
	z: number;
	x: number;
	y: number;
	/** the .ifcview URL */
	url: string;
	bytes: number;
	matrix: Matrix4 | null;
	frameInv: Matrix4 | null;
	metric: 'height' | 'box';
	box: [ number, number, number, number, number, number ];
	state: 'none' | 'loading' | 'loaded' | 'failed';
	/** the viewer source, or -1 */
	sid: number;
	shown: boolean;
	prefetch: boolean;
	ready: boolean;
	used: number;
	children: Tile[];
	parent: Tile | null;
	fadeDir: number;
	fadeU: number;
	fadeOther: boolean;
	fadeLast: number;
}

/** The tileset.json fields the streamer reads. */
interface TilesetJson {
	switch_distance_m?: Record<string, number>;
	globe?: { levels?: Record<string, { file: string, bytes?: number }> } | null;
	regions?: Record<string, {
		frame: { enu_to_ecef: number[] },
		tiles: Array<{ z: number, x: number, y: number, south: number, west: number, north: number, east: number, file: string, bytes?: number }>,
	}>;
}

/** A tileset that streams. */
export interface Streamer {
	tiles: Tile[];
	bySid: Map<number, Tile>;
	settings: Tileset;
	/** a tile of this tileset loaded: the runtime colours its objects */
	onTileLoaded: ( tile: Tile ) => void;
	update(): void;
	/** a source the viewer loaded; true when it is a tile of this tileset */
	loaded( sourceId: number ): boolean;
	stop(): void;
}

const MAX_LOADS = 6;
const INTERVAL_MS = 200;

const smooth = ( u: number ): number => u * u * ( 3 - 2 * u );

function asMatrix( values: number[] ): Matrix4 {

	if ( values.length !== 16 || values.some( ( v ) => typeof v !== 'number' ) ) throw new Error( 'enu_to_ecef is not 16 numbers' );
	return values as Matrix4;

}

/** Reads the tiles of a tileset.json, from its URL `base`. */
export function readTiles( json: TilesetJson, base: URL ): Tile[] {

	const tiles: Tile[] = [];
	const tile = ( fields: Pick<Tile, 'key' | 'z' | 'url' | 'bytes' | 'matrix' | 'metric'> & Partial<Tile> ): Tile => {

		const t: Tile = {
			x: 0, y: 0, frameInv: null, box: [ 0, 0, 0, 0, 0, 0 ],
			state: 'none', sid: - 1, shown: false, prefetch: false, ready: false, used: 0,
			children: [], parent: null, fadeDir: 0, fadeU: 0, fadeOther: false, fadeLast: 0,
			...fields,
		};
		tiles.push( t );
		return t;

	};

	// the globe: one chain of levels, each replacing the coarser one
	const levels = json.globe?.levels ?? {};
	let previous: Tile | null = null;
	for ( const level of Object.keys( levels ).sort( ( a, b ) => Number( a ) - Number( b ) ) ) {

		const entry = levels[ level ]!;
		const t = tile( { key: `globe/${ level }`, z: Number( level ), url: new URL( entry.file, base ).href, bytes: entry.bytes ?? 0, matrix: null, metric: 'height' } );
		if ( previous ) {

			t.parent = previous;
			previous.children.push( t );

		}

		previous = t;

	}

	// the regions: tile boxes in the region frame, parents by z/x/y
	for ( const [ name, region ] of Object.entries( json.regions ?? {} ) ) {

		const matrix = asMatrix( region.frame.enu_to_ecef );
		const inverse = rigidInverse( matrix );
		const zs = [ ...new Set( region.tiles.map( ( r ) => r.z ) ) ].sort( ( a, b ) => a - b );
		const byKey = new Map<string, Tile>();
		for ( const r of region.tiles ) {

			const corners = [[ r.south, r.west ], [ r.south, r.east ], [ r.north, r.west ], [ r.north, r.east ]]
				.map( ( [ lat, lon ] ) => transformPoint( inverse, geodeticToEcef( lat!, lon!, 0 ) ) );
			const xs = corners.map( ( c ) => c[ 0 ] );
			const ys = corners.map( ( c ) => c[ 1 ] );
			const sag = Math.min( ...corners.map( ( c ) => c[ 2 ] ) );
			const t = tile( {
				key: `${ name }/${ r.z }/${ r.x }/${ r.y }`, z: r.z, x: r.x, y: r.y,
				url: new URL( r.file, base ).href, bytes: r.bytes ?? 0, matrix, frameInv: inverse, metric: 'box',
				box: [ Math.min( ...xs ), Math.min( ...ys ), Math.min( sag, 0 ) - 50, Math.max( ...xs ), Math.max( ...ys ), 400 ],
			} );
			byKey.set( `${ r.z }/${ r.x }/${ r.y }`, t );

		}

		for ( const t of byKey.values() ) {

			const i = zs.indexOf( t.z );
			for ( let k = i - 1; k >= 0 && ! t.parent; k -- ) {

				const s = t.z - zs[ k ]!;
				const parent = byKey.get( `${ zs[ k ] }/${ t.x >> s }/${ t.y >> s }` );
				if ( parent ) {

					t.parent = parent;
					parent.children.push( t );

				}

			}

		}

	}

	return tiles;

}

/** The distance that decides a tile: the eye height for the globe, else the distance to the tile box. */
export function tileMetric( t: Tile, eye: Vec3 ): number {

	if ( t.metric === 'height' ) return ecefToGeodetic( eye ).h;
	const p = transformPoint( t.frameInv!, eye );
	const b = t.box;
	return Math.hypot( Math.max( b[ 0 ] - p[ 0 ], 0, p[ 0 ] - b[ 3 ] ), Math.max( b[ 1 ] - p[ 1 ], 0, p[ 1 ] - b[ 4 ] ), Math.max( b[ 2 ] - p[ 2 ], 0, p[ 2 ] - b[ 5 ] ) );

}

/**
 * Streams a tileset. `eye` gives the eye in earth-centred metres. Resolves
 * when the tileset.json is read; the tiles then load as the camera moves.
 */
export async function streamTileset( api: GeoViewerApi, settings: Tileset, eye: () => Vec3, onTileLoaded: ( tile: Tile ) => void ): Promise<Streamer> {

	const base = new URL( settings.url, globalThis.location?.href );
	const response = await fetch( base.href );
	if ( ! response.ok ) throw new Error( `the tileset ${ base.href } answered ${ response.status }` );
	const json = await response.json() as TilesetJson;
	const switches = json.switch_distance_m ?? {};
	const tiles = readTiles( json, base );
	const roots = tiles.filter( ( t ) => ! t.parent );
	const bySid = new Map<number, Tile>();
	let stopped = false;
	let clock = 0;
	let inFlight = 0;
	let fadeRaf = 0;

	const switchAt = ( z: number ): number => Number( switches[ String( z ) ] ?? 0 );

	// All chunks on the GPU. Checked again while the tile is hidden: the viewer
	// can evict the chunks of a hidden tile for memory.
	function isReady( t: Tile ): boolean {

		if ( t.state !== 'loaded' ) return false;
		if ( ! t.ready || ! t.shown ) {

			const chunks = api.modelChunks( t.sid );
			t.ready = chunks.total > 0 && chunks.resident >= chunks.total;

		}

		return t.ready;

	}

	function startLoad( t: Tile ): void {

		if ( t.state !== 'none' || inFlight >= MAX_LOADS || stopped ) return;
		t.state = 'loading';
		inFlight ++;
		api.addUrl( t.url ).then( ( sid ) => {

			t.sid = sid;
			bySid.set( sid, t );
			if ( t.matrix ) api.setModelMatrix( sid, t.matrix );
			// hidden from the start: update() shows it when it is complete
			api.setModelHidden( sid, true );

		}, ( error: unknown ) => {

			inFlight --;
			t.state = 'failed';
			console.error( `tileset: ${ t.url }`, error );

		} );

	}

	function applyFade( t: Tile ): void {

		api.setModelFade( t.sid, smooth( t.fadeU ), t.fadeOther );

	}

	function endFadeOut( t: Tile ): void {

		t.fadeDir = 0;
		t.shown = false;
		api.setModelHidden( t.sid, true );
		api.setModelFade( t.sid, null );

	}

	// fadeDir: 1 coming in (the normal half of the dither pattern), -1 going out
	// (the other half, then hidden), 0 steady. A pair that turns round together
	// keeps its halves, so each pixel stays split between the two.
	function stepFades( now: number ): void {

		fadeRaf = 0;
		if ( stopped ) return;
		let active = false;
		for ( const t of tiles ) {

			if ( t.state !== 'loaded' || ! t.fadeDir ) continue;
			const dt = Math.max( 0, now - t.fadeLast );
			t.fadeLast = now;
			t.fadeU = Math.min( 1, Math.max( 0, t.fadeU + t.fadeDir * dt / settings.fadeMs ) );
			if ( t.fadeDir > 0 && t.fadeU >= 1 ) {

				t.fadeDir = 0;
				api.setModelFade( t.sid, null );
				continue;

			}

			if ( t.fadeDir < 0 && t.fadeU <= 0 ) {

				endFadeOut( t );
				continue;

			}

			active = true;
			applyFade( t );

		}

		if ( active ) runFades();

	}

	function runFades(): void {

		if ( ! fadeRaf && ! stopped ) fadeRaf = requestAnimationFrame( stepFades );

	}

	function fadeIn( t: Tile, now: number ): void {

		if ( ! t.shown ) {

			t.shown = true;
			api.setModelHidden( t.sid, false );

		}

		if ( settings.fadeMs <= 0 ) {

			t.fadeDir = 0;
			api.setModelFade( t.sid, null );
			return;

		}

		if ( ! t.fadeDir ) {

			t.fadeU = 0;
			t.fadeOther = false;

		}

		t.fadeDir = 1;
		t.fadeLast = now;
		applyFade( t );
		runFades();

	}

	function fadeOut( t: Tile, now: number ): void {

		if ( settings.fadeMs <= 0 ) {

			endFadeOut( t );
			return;

		}

		if ( ! t.fadeDir ) {

			t.fadeU = 1;
			t.fadeOther = true;

		}

		t.fadeDir = - 1;
		t.fadeLast = now;
		applyFade( t );
		runFades();

	}

	function update(): void {

		if ( stopped ) return;
		if ( ! api.isLive() ) {

			stop();
			return;

		}

		clock ++;
		const at = eye();
		// draw: shown. need: shown, or loading to replace a shown tile; never
		// removed. keep: replaced by its children, kept for a zoom out while the
		// memory allows.
		const draw = new Set<Tile>();
		const need = new Set<Tile>();
		const keep = new Set<Tile>();
		const want: Array<[ number, Tile ]> = [];
		const request = ( t: Tile, m: number ): void => {

			need.add( t );
			t.used = clock;
			if ( t.state === 'none' ) want.push( [ m, t ] );

		};

		const refines = ( t: Tile ): boolean => t.children.length > 0 && tileMetric( t, at ) < switchAt( t.children[ 0 ]!.z );
		// ready, or replaced in full by ready tiles below it
		const covered = ( t: Tile ): boolean => isReady( t ) || ( refines( t ) && t.children.every( covered ) );
		const coversFully = ( t: Tile ): boolean => isReady( t ) || ( t.children.length > 0 && t.children.every( coversFully ) );
		// draw t, or the ready tiles below it that cover it in full
		const fallback = ( t: Tile ): void => {

			if ( isReady( t ) ) {

				draw.add( t );
				need.add( t );
				t.used = clock;
				return;

			}

			t.children.forEach( fallback );

		};

		const visit = ( t: Tile ): void => {

			if ( refines( t ) ) {

				for ( const c of t.children ) if ( isReady( c ) || ! covered( c ) ) request( c, tileMetric( c, at ) );
				if ( t.children.every( covered ) ) {

					need.delete( t );
					keep.add( t );
					t.used = clock;
					t.children.forEach( visit );
					return;

				}

			}

			request( t, tileMetric( t, at ) );
			if ( isReady( t ) ) {

				draw.add( t );
				return;

			}

			if ( t.children.length && t.children.every( coversFully ) ) t.children.forEach( fallback );

		};

		for ( const root of roots ) {

			if ( root.metric === 'box' && tileMetric( root, at ) >= switchAt( root.z ) ) continue;
			visit( root );

		}

		want.sort( ( a, b ) => a[ 0 ] - b[ 0 ] );
		for ( const [ , t ] of want ) startLoad( t );

		let bytes = 0;
		const now = performance.now();
		for ( const t of tiles ) {

			if ( t.state !== 'loaded' ) continue;
			const show = draw.has( t );
			// a tile that comes in and the tiles it replaces change in the same
			// update, so their fades start together
			if ( show && ( ! t.shown || t.fadeDir < 0 ) ) fadeIn( t, now );
			else if ( ! show && t.shown && t.fadeDir >= 0 ) fadeOut( t, now );
			const prefetch = ! show && ( need.has( t ) || keep.has( t ) );
			if ( prefetch !== t.prefetch ) {

				t.prefetch = prefetch;
				api.setModelPrefetch( t.sid, prefetch );

			}

			bytes += t.bytes;

		}

		const budget = settings.memoryMB * 1048576;
		if ( bytes <= budget ) return;
		const spare = tiles.filter( ( t ) => t.state === 'loaded' && ! need.has( t ) && ! t.shown )
			.sort( ( a, b ) => ( Number( keep.has( a ) ) - Number( keep.has( b ) ) ) || a.used - b.used );
		for ( const t of spare ) {

			if ( bytes <= budget ) break;
			if ( ! api.removeModel( t.sid ) ) continue;
			bySid.delete( t.sid );
			bytes -= t.bytes;
			Object.assign( t, { state: 'none', sid: - 1, shown: false, prefetch: false, ready: false } );

		}

	}

	function loaded( sourceId: number ): boolean {

		const t = bySid.get( sourceId );
		if ( ! t || t.state !== 'loading' ) return false;
		inFlight --;
		if ( stopped ) {

			// loaded after stop(): take it out again
			if ( api.isLive() ) api.removeModel( t.sid );
			bySid.delete( t.sid );
			Object.assign( t, { state: 'none', sid: - 1 } );
			return true;

		}

		Object.assign( t, { state: 'loaded', shown: false, prefetch: true, ready: false, fadeDir: 0 } );
		api.setModelHidden( t.sid, true );
		api.setModelPrefetch( t.sid, true );
		streamer.onTileLoaded( t );
		update();
		return true;

	}

	const timer = setInterval( update, INTERVAL_MS );
	function stop(): void {

		if ( stopped ) return;
		stopped = true;
		clearInterval( timer );
		if ( fadeRaf ) cancelAnimationFrame( fadeRaf );
		fadeRaf = 0;
		const live = api.isLive();
		for ( const t of tiles ) {

			if ( t.state !== 'loaded' ) continue;
			if ( live ) api.removeModel( t.sid );
			bySid.delete( t.sid );
			Object.assign( t, { state: 'none', sid: - 1, shown: false, prefetch: false, ready: false, fadeDir: 0 } );

		}

	}

	const streamer: Streamer = { tiles, bySid, settings, onTileLoaded, update, loaded, stop };
	update();
	return streamer;

}
