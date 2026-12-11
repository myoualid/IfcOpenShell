// This file was generated with the assistance of an AI coding tool.
//
// The globe of an engine: the viewer follows context.geo. The engine loads
// this module the first time a context has a globe, so a page with no globe
// does not load it.
//
// The viewer draws in the east-north-up frame of the place under the camera
// target (setFalseOriginMatrix), so up is the local up at every place and the
// coordinates near the camera stay small. The frame moves with the target.
// Far out, the target stays on the ground and the camera looks down.

import { emit } from '../context/signals.js';
import type { Context, Vec3 } from '../context/types.js';
import { setOrigin } from '../engine/reconcile.js';
import type { Engine } from '../engine/types.js';
import { WGS84_A, ecefToGeodetic, enuToEcef, geodeticToEcef, rayEllipsoid, rigidInverse, rotateDirection, transformPoint } from './geodesy.js';
import type { Geodetic, Matrix4 } from './geodesy.js';
import { streamTileset } from './tiles.js';
import type { Streamer, Tile } from './tiles.js';
import type { Geo, GeoPin, GeoView, Sun } from './types.js';
import { geoViewer } from './viewer.js';
import type { GeoViewerApi } from './viewer.js';

/** Where a place is on the canvas, in CSS pixels. */
export interface ScreenPoint {
	x: number;
	y: number;
	/** in front of the camera, inside the canvas, and not behind the earth */
	visible: boolean;
	behindEarth: boolean;
	/** from the eye, in metres */
	distance: number;
}

/** The loading of the tiles now. */
export interface TileProgress {
	/** tiles load, or loaded tiles are not complete on the GPU yet */
	busy: boolean;
	/** the share of the bytes of the current batch that is in, 0 to 1 */
	ratio: number;
	/** the bytes of the current batch, and those that are in */
	total: number;
	done: number;
	loaded: number;
	/** tiles that cross-fade now */
	fading: number;
	/** the tiles shown, by '<tileset name> <zoom>' ('globe 0', 'site 13') */
	shown: Record<string, number>;
}

/** @internal the globe of one engine */
export interface GeoRuntime {
	apply( geo: Geo ): void;
	dispose(): void;
	view(): Required<GeoView>;
	place( view: GeoView ): void;
	fly( to: GeoView, seconds?: number ): Promise<boolean>;
	project( lat: number, lon: number, h?: number ): ScreenPoint;
	geodeticOf( point: Vec3 ): Geodetic;
	tileOf( sourceId: number ): Tile | null;
	progress(): TileProgress;
	info( tile: Tile ): Promise<Record<string, Record<string, unknown>>>;
}

const DEG = Math.PI / 180;
// the camera rules: the target stays on the ground above GROUND_FROM; the
// pitch is free below TILT_FREE and straight down above TOP_DOWN
const GROUND_FROM = 20000;
const TILT_FREE = 200000;
const TOP_DOWN = 4000000;
const ZOOM_STEP = 0.1;
const ZOOM_EASE = 0.12;
const MIN_DISTANCE = 2;
const MAX_DISTANCE = 5e7;
const SHADOW_EXTENT = 1.5;
const AFTERNOON: Sun = { azimuth: 215, elevation: 40 };

const add = ( a: Vec3, b: Vec3 ): Vec3 => [ a[ 0 ] + b[ 0 ], a[ 1 ] + b[ 1 ], a[ 2 ] + b[ 2 ] ];
const scale = ( a: Vec3, k: number ): Vec3 => [ a[ 0 ] * k, a[ 1 ] * k, a[ 2 ] * k ];
const dot = ( a: Vec3, b: Vec3 ): number => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ];
const cross = ( a: Vec3, b: Vec3 ): Vec3 => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];
const unit = ( a: Vec3 ): Vec3 => scale( a, 1 / ( Math.hypot( a[ 0 ], a[ 1 ], a[ 2 ] ) || 1 ) );
const mix = ( a: number[], b: number[], t: number ): number[] => a.map( ( v, i ) => Math.round( v + ( b[ i ]! - v ) * t ) );
const hex = ( c: number[] ): string => `#${ c.map( ( v ) => v.toString( 16 ).padStart( 2, '0' ) ).join( '' ) }`;
const camKey = ( c: { eye?: unknown, target: Vec3 } ): string => [ ...( c.eye as Vec3 ), ...c.target ].map( ( v ) => v.toFixed( 2 ) ).join();
const categoryOf = ( guid: string ): string => guid.slice( 0, Math.max( 0, guid.indexOf( ':' ) ) );

interface PinState {
	pin: GeoPin;
	element: HTMLElement;
	shown: boolean;
	width: number;
	occluded: boolean;
	screen: ScreenPoint | null;
}

/** Makes the globe of an engine with a viewer. @internal */
export function createGeoRuntime( engine: Engine ): GeoRuntime {

	const api: GeoViewerApi = geoViewer( engine.viewer! );
	const context = (): Context | null => engine.context;
	let geo: Geo | null = null;
	let frame: Matrix4 = enuToEcef( 0, 0 );
	let frameInv: Matrix4 = rigidInverse( frame );
	let ticking = false;
	let lastLook = '';
	let skyT = - 1;
	let wanted: GeoView | null = null;
	let framed = false;
	const savedShading = api.getShading();
	const savedShadowExtent = api.getShadows().viewExtent;

	function setFrame( lat: number, lon: number ): void {

		frame = enuToEcef( lat, lon );
		frameInv = rigidInverse( frame );
		api.setFalseOriginMatrix( frameInv );

	}

	setFrame( 0, 0 );

	const camera = (): { target: Vec3, eye: Vec3, distance: number, yaw: number, pitch: number, ortho?: boolean } => api.getCamera() as never;
	const eyeEcef = (): Vec3 => transformPoint( frame, camera().eye );

	function setEyeTarget( eye: Vec3, target: Vec3 ): void {

		const d = Math.hypot( eye[ 0 ] - target[ 0 ], eye[ 1 ] - target[ 1 ], eye[ 2 ] - target[ 2 ] );
		if ( ! ( d > 0 ) ) return;
		api.setCamera( { target, distance: d, yaw: Math.atan2( eye[ 1 ] - target[ 1 ], eye[ 0 ] - target[ 0 ] ) / DEG, pitch: Math.asin( Math.max( - 1, Math.min( 1, ( eye[ 2 ] - target[ 2 ] ) / d ) ) ) / DEG } );

	}

	// the lowest pitch at distance d: free near the ground, then straight down
	function minPitch( d: number ): number {

		if ( d <= TILT_FREE ) return - 90;
		const s = Math.min( 1, Math.log( d / TILT_FREE ) / Math.log( TOP_DOWN / TILT_FREE ) );
		return - 90 + s * s * ( 3 - 2 * s ) * ( 89.5 + 90 );

	}

	// THE CAMERA

	function tick(): void {

		if ( ticking ) return;
		ticking = true;
		try {

			const c = camera();
			if ( c.ortho ) return;
			let { target, distance } = c;
			const pitch = c.pitch;
			let changed = false;
			// far out, keep the target on the ground: put it back where the view
			// ray meets the ellipsoid; the eye and the direction stay
			if ( distance > GROUND_FROM ) {

				const te = transformPoint( frame, target );
				const ee = transformPoint( frame, c.eye );
				if ( Math.abs( ecefToGeodetic( te ).h ) > 1 + 0.01 * distance ) {

					const dir: Vec3 = [ te[ 0 ] - ee[ 0 ], te[ 1 ] - ee[ 1 ], te[ 2 ] - ee[ 2 ] ];
					const hit = rayEllipsoid( ee, dir );
					if ( hit !== null ) {

						target = transformPoint( frameInv, add( ee, scale( dir, hit ) ) );
						distance = Math.hypot( c.eye[ 0 ] - target[ 0 ], c.eye[ 1 ] - target[ 1 ], c.eye[ 2 ] - target[ 2 ] );
						changed = true;

					}

				}

			}

			// the frame follows the target, so the coordinates near it stay small
			if ( Math.hypot( target[ 0 ], target[ 1 ] ) > 0.02 * distance + 100 ) {

				const cp = Math.cos( pitch * DEG );
				const eye: Vec3 = [ target[ 0 ] + distance * cp * Math.cos( c.yaw * DEG ), target[ 1 ] + distance * cp * Math.sin( c.yaw * DEG ), target[ 2 ] + distance * Math.sin( pitch * DEG ) ];
				const te = transformPoint( frame, target );
				const ee = transformPoint( frame, eye );
				const g = ecefToGeodetic( te );
				setFrame( g.lat, g.lon );
				setEyeTarget( transformPoint( frameInv, ee ), transformPoint( frameInv, te ) );

			} else if ( changed ) {

				api.setCamera( { target, distance, yaw: c.yaw, pitch } );

			}

		} finally {

			ticking = false;

		}

		look();

	}

	// The key light: the sun, from local east, north and up at the target; with
	// no sun and no shadows, a light above and behind the camera.
	function look(): void {

		if ( ! geo ) return;
		const c = camera();
		const g = ecefToGeodetic( transformPoint( frame, c.target ) );
		const sl = Math.sin( g.lat * DEG );
		const cl = Math.cos( g.lat * DEG );
		const so = Math.sin( g.lon * DEG );
		const co = Math.cos( g.lon * DEG );
		const up = unit( rotateDirection( frameInv, [ cl * co, cl * so, sl ] ) );
		let back: Vec3 = [ Math.cos( c.yaw * DEG ), Math.sin( c.yaw * DEG ), 0 ];
		back = unit( add( back, scale( up, - dot( back, up ) ) ) );
		const side = cross( up, back );
		let key = unit( add( add( scale( up, 0.8 ), scale( back, 0.45 ) ), scale( side, 0.35 ) ) );
		const sun = geo.sun ?? ( api.getShadows().enabled ? AFTERNOON : null );
		if ( sun ) {

			const at = 'date' in sun ? sunPosition( sun.date, g.lat, g.lon ) : sun;
			const az = ( Number( at.azimuth ) || 0 ) * DEG;
			// below the horizon the sun would light the ground from beneath
			const el = Math.max( Number( at.elevation ?? 45 ), 2 ) * DEG;
			const east = rotateDirection( frameInv, [ - so, co, 0 ] );
			const north = rotateDirection( frameInv, [ - sl * co, - sl * so, cl ] );
			key = unit( add( add( scale( east, Math.cos( el ) * Math.sin( az ) ), scale( north, Math.cos( el ) * Math.cos( az ) ) ), scale( up, Math.sin( el ) ) ) );

		}

		const fill = unit( add( add( scale( up, 0.35 ), scale( back, - 0.6 ) ), scale( side, - 0.45 ) ) );
		const centre = transformPoint( frameInv, [ 0, 0, 0 ] );
		const signature = [ ...key, ...fill ].map( ( v ) => v.toFixed( 4 ) ).join() + ( geo.atmosphere ? centre.map( ( v ) => v.toFixed( 0 ) ).join() : '' );
		if ( signature === lastLook ) return;
		lastLook = signature;
		api.setShading( { keyDir: key, fillDir: fill } );
		api.setAtmosphere( geo.atmosphere ? { center: centre, radius: WGS84_A, thickness: 60000, strength: 0.9, color: '#8db8ff' } : { radius: 0 } );

	}

	// day sky near the ground, space above approximately 300 km
	function sky( eyeHeight: number ): void {

		if ( ! geo?.sky ) return;
		const t = Math.min( 1, Math.max( 0, ( Math.log10( Math.max( eyeHeight, 1 ) ) - 3.6 ) / 1.9 ) );
		if ( Math.abs( t - skyT ) < 0.01 ) return;
		skyT = t;
		api.setSky( { enabled: true, zenith: hex( mix( [ 96, 158, 222 ], [ 0, 0, 0 ], t ) ), horizon: hex( mix( [ 222, 236, 246 ], [ 8, 10, 14 ], t ) ), ground: hex( mix( [ 200, 196, 188 ], [ 0, 0, 0 ], t ) ) } );

	}

	// THE WHEEL: each notch moves a goal distance by 10 %; the camera eases to it

	let zoomGoal: number | null = null;
	let zoomRaf = 0;
	let zoomLast = 0;
	function zoomFrame( now: number ): void {

		zoomRaf = 0;
		if ( zoomGoal === null || ! api.isLive() ) return;
		const dt = Math.min( 0.1, Math.max( 0, ( now - zoomLast ) / 1000 ) );
		zoomLast = now;
		const lg = Math.log( zoomGoal );
		const l0 = Math.log( camera().distance );
		if ( Math.abs( lg - l0 ) < 2e-3 ) {

			api.setCamera( { distance: zoomGoal, pitch: Math.max( camera().pitch, minPitch( zoomGoal ) ) } );
			zoomGoal = null;
			return;

		}

		const distance = Math.exp( l0 + ( lg - l0 ) * ( 1 - Math.exp( - dt / ZOOM_EASE ) ) );
		// a zoom out ends straight down over the target, with the globe centred
		api.setCamera( { distance, pitch: Math.max( camera().pitch, minPitch( distance ) ) } );
		zoomRaf = requestAnimationFrame( zoomFrame );

	}

	function stopZoom(): void {

		zoomGoal = null;
		if ( zoomRaf ) cancelAnimationFrame( zoomRaf );
		zoomRaf = 0;

	}

	function onWheel( event: WheelEvent ): void {

		if ( event.target !== api.canvas() ) return;
		event.preventDefault();
		event.stopImmediatePropagation();
		stopFly();
		let dy = event.deltaY;
		if ( event.deltaMode === 1 ) dy *= 16;
		else if ( event.deltaMode === 2 ) dy *= 800;
		const from = zoomGoal ?? camera().distance;
		zoomGoal = Math.min( MAX_DISTANCE, Math.max( MIN_DISTANCE, from * Math.pow( 1 - ZOOM_STEP, - dy / 100 ) ) );
		if ( ! zoomRaf ) {

			zoomLast = performance.now();
			zoomRaf = requestAnimationFrame( zoomFrame );

		}

	}

	// THE VIEW

	function view(): Required<GeoView> {

		const c = camera();
		const g = ecefToGeodetic( transformPoint( frame, c.target ) );
		const yaw = c.yaw * DEG;
		return { lat: g.lat, lon: g.lon, height: g.h, distance: c.distance, tilt: c.pitch, heading: Math.atan2( - Math.cos( yaw ), - Math.sin( yaw ) ) / DEG };

	}

	function place( to: GeoView ): void {

		stopZoom();
		const heading = ( to.heading ?? 0 ) * DEG;
		setFrame( Number( to.lat ), Number( to.lon ) );
		wanted = to;
		api.setCamera( { target: [ 0, 0, to.height ?? 0 ], distance: to.distance || 2e7, yaw: Math.atan2( - Math.cos( heading ), - Math.sin( heading ) ) / DEG, pitch: to.tilt ?? 89.5 } );

	}

	// One continuous flight: the distance moves on a log scale, and rises in an
	// arc between two far places.
	let flight: { raf: number, done: ( reached: boolean ) => void } | null = null;
	function stopFly(): void {

		if ( ! flight ) return;
		cancelAnimationFrame( flight.raf );
		const { done } = flight;
		flight = null;
		done( false );

	}

	function fly( to: GeoView, seconds?: number ): Promise<boolean> {

		stopFly();
		if ( seconds === 0 ) {

			place( to );
			return Promise.resolve( true );

		}

		return new Promise( ( done ) => {

			const from = view();
			const t0 = performance.now();
			let dLon = to.lon - from.lon;
			if ( dLon > 180 ) dLon -= 360;
			if ( dLon < - 180 ) dLon += 360;
			let dHeading = ( to.heading ?? 0 ) - from.heading;
			if ( dHeading > 180 ) dHeading -= 360;
			if ( dHeading < - 180 ) dHeading += 360;
			const far = Math.hypot( dLon * Math.cos( from.lat * DEG ), to.lat - from.lat ) * 111000;
			const top = Math.max( from.distance, to.distance, Math.min( 1.6e7, far * 1.6 ) );
			const ms = ( seconds ?? Math.min( 5, 1.6 + Math.abs( Math.log( from.distance / to.distance ) ) * 0.35 + ( far > 50000 ? 1 : 0 ) ) ) * 1000;
			const step = ( now: number ): void => {

				const s = Math.min( 1, ( now - t0 ) / ms );
				const k = s * s * s * ( s * ( s * 6 - 15 ) + 10 );
				const d = Math.exp( Math.log( from.distance ) + ( Math.log( to.distance ) - Math.log( from.distance ) ) * k ) + ( top - Math.max( from.distance, to.distance ) ) * Math.sin( Math.PI * k );
				const m = far > 2000 ? Math.min( 1, k * 1.25 ) : k;
				const mm = m * m * ( 3 - 2 * m );
				place( { lat: from.lat + ( to.lat - from.lat ) * mm, lon: from.lon + dLon * mm, height: from.height + ( ( to.height ?? 0 ) - from.height ) * k, distance: d, tilt: from.tilt + ( ( to.tilt ?? 89.5 ) - from.tilt ) * k, heading: from.heading + dHeading * k } );
				if ( s < 1 ) flight!.raf = requestAnimationFrame( step );
				else {

					flight = null;
					done( true );

				}

			};

			flight = { raf: requestAnimationFrame( step ), done };

		} );

	}

	// the place of a point on the canvas
	function project( lat: number, lon: number, h = 0 ): ScreenPoint {

		const pe = geodeticToEcef( lat, lon, h );
		const ee = eyeEcef();
		const dir: Vec3 = [ pe[ 0 ] - ee[ 0 ], pe[ 1 ] - ee[ 1 ], pe[ 2 ] - ee[ 2 ] ];
		const distance = Math.hypot( ...dir );
		const s = api.projectWorld( transformPoint( frameInv, pe ) );
		if ( ! s ) return { x: NaN, y: NaN, visible: false, behindEarth: false, distance };
		const canvas = api.canvas();
		// behind the earth: the line from the eye meets the ellipsoid first
		const hit = rayEllipsoid( ee, dir );
		const behindEarth = hit !== null && hit * distance < distance - Math.max( 2, 1e-5 * distance );
		const inside = s.x >= 0 && s.y >= 0 && s.x <= canvas.clientWidth && s.y <= canvas.clientHeight;
		return { x: s.x, y: s.y, visible: inside && ! behindEarth, behindEarth, distance };

	}

	// THE PINS: HTML labels over the canvas; overlapping labels of a lower
	// priority hide, and a surface pick at each pin in turn hides those behind
	// buildings

	const pins = new Map<string, PinState>();
	let layer: HTMLElement | null = null;
	let pinQueue: PinState[] = [];
	let pinPick = 0;
	let pinKey = '';

	function pinLayer(): HTMLElement {

		if ( layer ) return layer;
		const host = api.canvas().parentElement ?? document.body;
		if ( getComputedStyle( host ).position === 'static' ) host.style.position = 'relative';
		layer = document.createElement( 'div' );
		layer.className = 'bonsai-pins';
		layer.style.cssText = 'position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:1';
		host.appendChild( layer );
		return layer;

	}

	function pinElement( pin: GeoPin ): HTMLElement {

		const element = document.createElement( 'div' );
		element.className = `bonsai-pin ${ pin.className }`.trim();
		element.dataset.pin = pin.id;
		element.style.cssText = 'position:absolute;left:0;top:0;display:flex;align-items:center;gap:6px;white-space:nowrap;cursor:pointer;opacity:0;pointer-events:none;transition:opacity .3s;font:500 12px/1.3 system-ui,sans-serif;color:#f2f2f2;text-shadow:0 1px 2px #000';
		const dot = document.createElement( 'i' );
		dot.style.cssText = `width:7px;height:7px;border-radius:50%;flex:none;box-shadow:0 0 0 1px #000;background:${ pin.color }`;
		const label = document.createElement( 'span' );
		label.textContent = pin.label;
		element.append( dot, label );
		element.addEventListener( 'click', () => {

			const c = context();
			if ( c ) emit( c, 'pinClicked', { id: pin.id } );

		} );
		return element;

	}

	function setPins( list: GeoPin[] ): void {

		const keep = new Set( list.map( ( pin ) => pin.id ) );
		for ( const [ id, state ] of pins ) if ( ! keep.has( id ) ) {

			state.element.remove();
			pins.delete( id );

		}

		for ( const pin of list ) {

			const state = pins.get( pin.id );
			if ( state?.pin === pin ) continue;
			state?.element.remove();
			pins.set( pin.id, { pin, element: pinLayer().appendChild( pinElement( pin ) ), shown: false, width: 0, occluded: false, screen: null } );

		}

		pinKey = '';
		api.requestRedraw();

	}

	function drawPins( eyeHeight: number ): void {

		const taken: Array<[ number, number, number, number ]> = [];
		const order = [ ...pins.values() ].sort( ( a, b ) => b.pin.priority - a.pin.priority );
		const result: Array<[ PinState, boolean ]> = [];
		for ( const state of order ) {

			const { pin } = state;
			let show = eyeHeight >= pin.minHeight && eyeHeight < pin.maxHeight;
			state.screen = show ? project( pin.lat, pin.lon, pin.height ) : null;
			show = show && !! state.screen?.visible && ! ( pin.occlude && state.occluded );
			if ( show ) {

				const { x, y } = state.screen!;
				if ( ! state.width ) state.width = state.element.offsetWidth + 6;
				const box: [ number, number, number, number ] = [ x - 8, y - 9, x + state.width, y + 9 ];
				show = ! taken.some( ( t ) => box[ 0 ] < t[ 2 ] && box[ 2 ] > t[ 0 ] && box[ 1 ] < t[ 3 ] && box[ 3 ] > t[ 1 ] );
				if ( show ) taken.push( box );

			}

			result.push( [ state, show ] );

		}

		// all reads above, all writes here
		for ( const [ state, show ] of result ) {

			if ( show ) state.element.style.transform = `translate(${ ( state.screen!.x - 5 ).toFixed( 1 ) }px,${ ( state.screen!.y - 8 ).toFixed( 1 ) }px)`;
			if ( show === state.shown ) continue;
			state.shown = show;
			state.element.style.opacity = show ? '1' : '0';
			state.element.style.pointerEvents = show ? 'auto' : 'none';

		}

	}

	// one surface pick at a time, at the pixel of the next pin on screen
	function checkOcclusion(): void {

		const now = performance.now();
		if ( pinPick && now - pinPick < 1000 ) return;
		let state: PinState | null = null;
		while ( pinQueue.length && ! state ) {

			const next = pinQueue.shift()!;
			if ( pins.get( next.pin.id ) === next && next.pin.occlude && next.screen?.visible ) state = next;

		}

		if ( ! state ) return;
		const at = state.screen!;
		const picked = state;
		pinPick = now;
		// asked outside the frame callback: a pick queued while a frame draws can be dropped
		setTimeout( () => void api.pickSurface( at.x, at.y ).then( ( hit ) => {

			pinPick = 0;
			if ( pins.get( picked.pin.id ) !== picked ) return;
			let occluded = false;
			if ( hit?.point ) {

				const e = camera().eye;
				occluded = Math.hypot( hit.point[ 0 ] - e[ 0 ], hit.point[ 1 ] - e[ 1 ], hit.point[ 2 ] - e[ 2 ] ) < at.distance - Math.max( 3, 0.01 * at.distance );

			}

			if ( occluded !== picked.occluded ) {

				picked.occluded = occluded;
				pinKey = '';

			}

			if ( pinQueue.length ) api.requestRedraw();

		}, () => {

			pinPick = 0;

		} ), 0 );

	}

	// THE TILESETS

	const streamers = new Map<string, Streamer>();
	const starting = new Map<string, Promise<Streamer | null>>();
	const infos = new Map<string, Promise<Record<string, Record<string, unknown>>>>();

	function setTilesets( list: Geo[ 'tilesets' ] ): void {

		const keep = new Map( list.map( ( entry ) => [ entry.url, entry ] ) );
		for ( const [ url, streamer ] of streamers ) {

			const entry = keep.get( url );
			if ( entry && entry.memoryMB === streamer.settings.memoryMB && entry.fadeMs === streamer.settings.fadeMs ) continue;
			streamer.stop();
			streamers.delete( url );

		}

		for ( const entry of list ) {

			if ( streamers.has( entry.url ) || starting.has( entry.url ) ) continue;
			const start = streamTileset( api, entry, eyeEcef, colorTile ).then( ( streamer ) => {

				starting.delete( entry.url );
				// the tileset was taken away while its tileset.json loaded
				if ( disposed || ! geo?.tilesets.includes( entry ) ) {

					streamer.stop();
					return null;

				}

				streamers.set( entry.url, streamer );
				return streamer;

			}, ( error: unknown ) => {

				starting.delete( entry.url );
				const c = context();
				if ( c ) emit( c, 'error', { source: 'tileset', message: error instanceof Error ? error.message : String( error ) } );
				return null;

			} );
			starting.set( entry.url, start );

		}

	}

	function tileOf( sourceId: number ): Tile | null {

		for ( const streamer of streamers.values() ) {

			const tile = streamer.bySid.get( sourceId );
			if ( tile ) return tile;

		}

		return null;

	}

	const offLoaded = ( api.onModelLoaded as unknown as ( fn: ( payload: { sourceId: number } ) => void ) => ( () => void ) | void )( ( { sourceId } ) => {

		for ( const streamer of streamers.values() ) {

			if ( ! streamer.loaded( sourceId ) ) continue;
			// a tile is no model of the context
			engine.early.delete( sourceId );
			// the viewer frames the first model of a scene: keep the view the page asked for
			if ( wanted && ! framed ) {

				framed = true;
				place( wanted );

			}

			return;

		}

	} );

	// THE COLOURS of tile objects, by GlobalId or by category

	const painted = new Map<number, number[]>();
	let paintRun: Promise<void> = Promise.resolve();
	function colorTile( tile: Tile ): void {

		paintRun = paintRun.then( () => paint( [ tile.sid ] ) ).catch( () => undefined );

	}

	async function paint( sources: number[] ): Promise<void> {

		const colors = geo?.colors ?? {};
		const want = new Set( sources );
		const groups = new Map<string, number[]>();
		const rows = await api.getObjects();
		for ( const row of rows ) {

			if ( ! want.has( row.sourceId ) || ! row.guid ) continue;
			const color = colors[ row.guid ] ?? colors[ categoryOf( row.guid ) ];
			if ( ! color ) continue;
			if ( ! groups.has( color ) ) groups.set( color, [] );
			groups.get( color )!.push( row.objectId );
			if ( ! painted.has( row.sourceId ) ) painted.set( row.sourceId, [] );
			painted.get( row.sourceId )!.push( row.objectId );

		}

		for ( const [ color, ids ] of groups ) api.setColor( ids, color );
		api.requestRedraw();

	}

	function repaint(): void {

		paintRun = paintRun.then( async () => {

			const ids = [ ...painted.values() ].flat();
			painted.clear();
			if ( ids.length ) api.setColor( ids, null );
			const loaded = [ ...streamers.values() ].flatMap( ( streamer ) => streamer.tiles.filter( ( t ) => t.state === 'loaded' ).map( ( t ) => t.sid ) );
			if ( loaded.length ) await paint( loaded );

		} ).catch( () => undefined );

	}

	// THE FRAME: after each drawn frame

	let lastKey = '';
	let lastRender: unknown = null;
	const offFrame = api.onFrame( () => {

		if ( ! geo ) return;
		if ( engine.context?.render !== lastRender ) {

			lastRender = engine.context?.render;
			lastLook = '';
			// the shadow map covers the view around the target, at each height
			api.setShadows( { viewExtent: SHADOW_EXTENT } );

		}

		tick();
		const c = camera();
		const key = camKey( c );
		if ( key === lastKey && pinKey === key ) {

			if ( pinQueue.length ) checkOcclusion();
			return;

		}

		if ( key !== lastKey ) pinQueue = [ ...pins.values() ];
		lastKey = key;
		pinKey = key;
		const eyeHeight = ecefToGeodetic( eyeEcef() ).h;
		sky( eyeHeight );
		if ( pins.size ) {

			drawPins( eyeHeight );
			checkOcclusion();

		}

	} );

	// THE DRAG: far out, a left drag turns the earth under the cursor; near
	// the ground the viewer orbits

	const canvas = api.canvas();
	let drag: { x: number, y: number } | null = null;
	const onPointer = ( event: PointerEvent ): void => {

		if ( event.target !== canvas ) return;
		stopFly();
		if ( event.button !== 0 || camera().distance <= TILT_FREE ) return;
		event.preventDefault();
		event.stopImmediatePropagation();
		canvas.setPointerCapture( event.pointerId );
		drag = { x: event.clientX, y: event.clientY };

	};

	const onMove = ( event: PointerEvent ): void => {

		if ( ! drag ) return;
		const dx = event.clientX - drag.x;
		const dy = event.clientY - drag.y;
		drag = { x: event.clientX, y: event.clientY };
		const v = view();
		// degrees of the earth for one pixel at the target
		const k = 0.83 * v.distance / Math.max( canvas.clientHeight, 1 ) / WGS84_A / DEG;
		const h = v.heading * DEG;
		const lat = Math.max( - 89, Math.min( 89, v.lat + ( Math.sin( h ) * dx + Math.cos( h ) * dy ) * k ) );
		const lon = v.lon + ( - Math.cos( h ) * dx + Math.sin( h ) * dy ) * k / Math.cos( lat * DEG );
		place( { ...v, lat, lon: ( ( lon + 540 ) % 360 ) - 180 } );

	};

	const onUp = (): void => {

		drag = null;

	};

	addEventListener( 'pointerdown', onPointer, { capture: true, passive: false } );
	addEventListener( 'pointermove', onMove );
	addEventListener( 'pointerup', onUp );
	addEventListener( 'wheel', onWheel, { capture: true, passive: false } );
	// the viewer draws only on a change: keep it drawing while tiles load or fade
	const pulse = setInterval( () => {

		const p = progress();
		if ( p.busy || p.fading ) api.requestRedraw();

	}, 250 );

	// THE LOADING: the bytes of the tiles of the current batch

	let batch: Set<Tile> | null = null;
	let idleSince = 0;
	function progress(): TileProgress {

		// the tiles of this view: a streamer looks at the camera only each 200 ms
		for ( const streamer of streamers.values() ) streamer.update();
		const all = [ ...streamers.values() ].flatMap( ( streamer ) => streamer.tiles );
		// the share of the chunks of a loaded tile that is on the GPU
		const resident = ( t: Tile ): number => {

			const chunks = api.modelChunks( t.sid );
			return chunks.total ? chunks.resident / chunks.total : 0;

		};

		const busy = all.filter( ( t ) => t.state === 'loading' || ( t.state === 'loaded' && ( t.prefetch || t.shown ) && resident( t ) < 1 ) );
		const now = performance.now();
		if ( busy.length ) {

			batch ??= new Set();
			for ( const t of busy ) batch.add( t );
			idleSince = 0;

		} else if ( batch ) {

			idleSince ||= now;
			if ( now - idleSince > 600 ) batch = null;

		}

		const shown: Record<string, number> = {};
		let loaded = 0;
		let fading = 0;
		for ( const t of all ) {

			if ( t.state === 'loaded' ) loaded ++;
			if ( t.state === 'loaded' && t.fadeDir ) fading ++;
			if ( t.shown ) {

				const name = `${ t.key.split( '/' )[ 0 ] } ${ t.z }`;
				shown[ name ] = ( shown[ name ] ?? 0 ) + 1;

			}

		}

		let total = 0;
		let done = 0;
		for ( const t of batch ?? [] ) {

			const bytes = t.bytes || 1;
			total += bytes;
			if ( t.state === 'loaded' ) done += bytes * resident( t );
			else if ( t.state === 'failed' ) done += bytes;

		}

		return { busy: busy.length > 0, ratio: total ? done / total : 1, total, done, loaded, fading, shown };

	}

	// the sidecar of a tile: GlobalId to its values; loaded once, kept while the tile is
	function info( tile: Tile ): Promise<Record<string, Record<string, unknown>>> {

		const url = tile.url.replace( /\.ifcview(\?|#|$)/, '.info.json$1' );
		if ( ! infos.has( url ) ) {

			if ( infos.size >= 40 ) {

				const keep = new Set( [ ...streamers.values() ].flatMap( ( streamer ) => streamer.tiles.filter( ( t ) => t.state === 'loaded' ).map( ( t ) => t.url.replace( /\.ifcview(\?|#|$)/, '.info.json$1' ) ) ) );
				for ( const key of [ ...infos.keys() ] ) if ( ! keep.has( key ) ) infos.delete( key );

			}

			infos.set( url, fetch( url ).then( async ( response ) => {

				if ( ! response.ok ) throw new Error( String( response.status ) );
				return await response.json() as Record<string, Record<string, unknown>>;

			} ).catch( () => {

				infos.delete( url );
				return {};

			} ) );

		}

		return infos.get( url )!;

	}

	let disposed = false;
	function apply( next: Geo ): void {

		const previous = geo;
		geo = next;
		if ( ! previous ) {

			api.setShadows( { viewExtent: SHADOW_EXTENT } );
			setFrame( 0, 0 );

		}

		if ( previous?.sun !== next.sun || previous?.atmosphere !== next.atmosphere ) lastLook = '';
		if ( previous?.sky !== next.sky ) skyT = - 1;
		if ( previous?.unselectable !== next.unselectable ) {

			const refused = new Set( next.unselectable );
			engine.selectable = refused.size ? ( guid ) => ! refused.has( guid ) && ! refused.has( categoryOf( guid ) ) : null;

		}

		if ( previous?.tilesets !== next.tilesets ) setTilesets( next.tilesets );
		if ( previous?.pins !== next.pins ) setPins( next.pins );
		if ( previous && previous.colors !== next.colors ) repaint();
		lastKey = '';
		api.requestRedraw();

	}

	function dispose(): void {

		if ( disposed ) return;
		disposed = true;
		geo = null;
		engine.selectable = null;
		stopFly();
		stopZoom();
		offFrame();
		offLoaded?.();
		clearInterval( pulse );
		removeEventListener( 'pointerdown', onPointer, { capture: true } );
		removeEventListener( 'pointermove', onMove );
		removeEventListener( 'pointerup', onUp );
		removeEventListener( 'wheel', onWheel, { capture: true } );
		for ( const streamer of streamers.values() ) streamer.stop();
		streamers.clear();
		layer?.remove();
		pins.clear();
		if ( ! api.isLive() ) return;
		api.setAtmosphere( { radius: 0 } );
		api.setShading( { keyDir: savedShading.keyDir, fillDir: savedShading.fillDir } );
		api.setShadows( { viewExtent: savedShadowExtent } );
		setOrigin( api, engine.context?.federation.origin ?? null );
		api.requestRedraw();

	}

	return { apply, dispose, view, place, fly, project, geodeticOf: ( point ) => ecefToGeodetic( transformPoint( frame, point ) ), tileOf, progress, info };

}

// the sun of the viewer scripts, at a time and a place
function sunPosition( date: string, lat: number, lon: number ): { azimuth: number, elevation: number } {

	const viewer = ( globalThis as { IfcViewer?: { sunPosition?: ( date: Date, lat: number, lon: number ) => { azimuth: number, elevation: number } } } ).IfcViewer;
	return viewer?.sunPosition?.( new Date( date ), lat, lon ) ?? AFTERNOON as { azimuth: number, elevation: number };

}
