// This file was generated with the assistance of an AI coding tool.
//
// Bonsai Web World: tilesets of .ifcview tiles on a globe. The page streams
// the tileset of ?tileset=<address>; the tiles can be on another server that
// allows this page (CORS). A click on an object shows the values of its tile
// sidecar. The page requests no file of ifcopenshell and starts no worker.
//
//   ?tileset=https://tiles.example.com/world/tileset.json
//   ?lat=34.02&lon=-6.84&distance=24000   the first view

import * as lib from '@aeco-dev/bonsaiweb';
import { addTileset, createContext, createEngine, flyTo, getGeoView, setBackground, setGlobe, setOverlay, setPreferences, setShading, subscribe, tileInfo, tileProgress } from '@aeco-dev/bonsaiweb';

declare global {

	interface Window { bonsai: Record<string, unknown> }

}

const query = new URLSearchParams( location.search );
const number = ( key: string, fallback: number ): number => ( query.has( key ) ? Number( query.get( key ) ) : fallback );
const tileset = query.get( 'tileset' ) ?? new URL( '../../tests/fixtures/world/tileset.json', location.href ).href;
const $ = ( id: string ): HTMLElement => document.getElementById( id )!;

const engine = await createEngine( $( 'viewer' ) );
const context = createContext( engine );
setPreferences( context, { navPreset: 'map' } );
// the look: smooth normals, no edges, soft occlusion and shadows, on black
await setShading( context, {
	shading: { smoothNormals: true, ambient: 0.40, key: 0.72, fill: 0.20, sky: '#dfeaf5', ground: '#b9b2a6' },
	edges: { enabled: false },
	ambientOcclusion: { enabled: true, radius: 0, intensity: 1.15 },
	shadows: { enabled: true, strength: 0.6, softness: 2 },
} );
await setBackground( context, { background: '#000000', fog: { enabled: false } } );
setOverlay( context, { grid: false, originAxes: false } );
// a fixed afternoon sun; a click on the land, the ocean or the ground selects nothing
await setGlobe( context, { sun: { azimuth: 235, elevation: 38 }, unselectable: [ 'land', 'ocean', 'ground' ] } );
await addTileset( context, tileset, { memoryMB: number( 'memory', 320 ) } );
const first = { lat: number( 'lat', 34.02 ), lon: number( 'lon', - 6.84 ), distance: number( 'distance', 24000 ), tilt: 60, heading: 15 };
await flyTo( context, { ...first, distance: 1.6e7, tilt: 89.5, heading: 0 }, 0 );
void flyTo( context, first );

// the eye height, the place and the loading of the tiles
const metres = ( m: number ): string => ( m >= 1e5 ? `${ Math.round( m / 1000 ).toLocaleString( 'en' ) } km` : m >= 1000 ? `${ ( m / 1000 ).toFixed( 1 ) } km` : `${ Math.round( m ) } m` );
setInterval( () => {

	const view = getGeoView( context );
	const eye = view.distance * Math.sin( view.tilt * Math.PI / 180 ) + view.height;
	$( 'height' ).textContent = metres( eye );
	$( 'place' ).textContent = `${ view.lat.toFixed( 4 ) }°, ${ view.lon.toFixed( 4 ) }°`;
	const { busy, ratio } = tileProgress( context );
	$( 'bar' ).style.opacity = busy ? '1' : '0';
	$( 'bar' ).style.width = `${ busy ? Math.max( 4, ratio * 100 ) : 100 }%`;

}, 200 );

// a click: the values of the object from its tile sidecar
const escape = ( value: unknown ): string => String( value ?? '' ).replace( /[&<>"]/g, ( c ) => `&#${ c.charCodeAt( 0 ) };` );
subscribe( context, ( data ) => data.active, async ( active ) => {

	const card = $( 'card' );
	const values = active ? await tileInfo( context, active.guid ) : null;
	if ( context.active !== active ) return;
	card.hidden = ! values;
	if ( ! values ) return;
	const rows = Object.entries( values ).filter( ( [ key ] ) => ! [ 'name', 'cls', 'cat', 'osm' ].includes( key ) );
	card.innerHTML = `<h3>${ escape( values.name ?? active!.guid ) }</h3><table>${ rows.map( ( [ key, value ] ) => `<tr><td>${ escape( key ) }</td><td>${ escape( value ) }</td></tr>` ).join( '' ) }</table>`;

} );

window.bonsai = { engine, context, lib, ready: true };
