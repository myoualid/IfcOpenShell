// This file was generated with the assistance of an AI coding tool.
//
// Display: every render setting of the viewer, in one dialog. Light (the
// surface, the lights, the sun, the tone map), Lines and AO, Shadows,
// Environment (background, fog, sky, ground) and Sections and faces. One
// table (FIELDS) names each setting; the controls come from it. Each change
// runs setShading (or setBackground for the background and fog), and the
// controls then show what the viewer has, so a style button resets them to
// the look of the style.

import { checkbox, colorInput, column, dropdown, field, labeled, numberInput, section, tabs } from '../gui.js';
import { whenSettled } from '../../engine/engine.js';
import { viewerOf } from '../../engine/access.js';
import { setShading } from '../../view/display.js';
import { setBackground } from '../../view/scene.js';
import { definePanel } from '../plugins.js';
import type { Context } from '../../context/types.js';

type Values = Record<string, unknown>;

/** A setting: its key in the group, its label, and its control. */
interface Field {
	key: string;
	label: string;
	/** a switch, a colour, a list of choices, or a number with its range */
	kind: 'bool' | 'color' | Record<string, string> | { min: number, max: number, step: number, empty?: string };
	tip?: string;
}

/** A group of settings: where the viewer keeps them and how they change. */
interface Group {
	title: string;
	/** the values the viewer has */
	read: ( context: Context ) => Values;
	/** the operation that changes them */
	write: ( context: Context, change: Values ) => [ typeof setShading | typeof setBackground, Values ];
	fields: Field[];
}

const num = ( min: number, max: number, step: number, empty?: string ): Field[ 'kind' ] => ( { min, max, step, empty } );
const groupOf = ( name: 'shading' | 'edges' | 'ambientOcclusion' | 'sky' | 'ground' | 'shadows' | 'sectionCapStyle', getter: ( api: ReturnType<typeof viewerOf> ) => Values ): Pick<Group, 'read' | 'write'> => ( {
	read: ( context ) => getter( viewerOf( context ) ),
	write: ( _context, change ) => [ setShading, { [ name ]: change } ],
} );

// The sun as azimuth (degrees from north, clockwise) and elevation, from and to
// the key light direction of the viewer (+Z up, +Y north).
const RAD = Math.PI / 180;
function sunOf( keyDir: unknown ): Values {

	const [ x = 0, y = 0, z = 1 ] = Array.isArray( keyDir ) ? keyDir as number[] : [];
	const length = Math.hypot( x, y, z ) || 1;
	return { azimuth: Math.round( ( ( Math.atan2( x, y ) / RAD ) + 360 ) % 360 ), elevation: Math.round( Math.asin( z / length ) / RAD ) };

}

function keyDirOf( azimuth: number, elevation: number ): number[] {

	return [ Math.sin( azimuth * RAD ) * Math.cos( elevation * RAD ), Math.cos( azimuth * RAD ) * Math.cos( elevation * RAD ), Math.sin( elevation * RAD ) ];

}

export const GROUPS: Record<string, Group> = {
	surface: { title: 'Surface', ...groupOf( 'shading', ( api ) => api.getShading() ), fields: [
		{ key: 'surface', label: 'Surface', kind: { color: 'Model colours', technical: 'Technical', clay: 'Clay' }, tip: 'Technical and clay draw every surface in one opaque colour.' },
		{ key: 'baseColor', label: 'Surface colour', kind: 'color', tip: 'The colour of technical and clay surfaces.' },
		{ key: 'smoothNormals', label: 'Smooth normals', kind: 'bool' },
	] },
	light: { title: 'Light', ...groupOf( 'shading', ( api ) => api.getShading() ), fields: [
		{ key: 'key', label: 'Key light', kind: num( 0, 4, 0.05 ) },
		{ key: 'fill', label: 'Fill light', kind: num( 0, 4, 0.05 ) },
		{ key: 'ambient', label: 'Ambient light', kind: num( 0, 4, 0.05 ) },
		{ key: 'sky', label: 'Light from above', kind: 'color' },
		{ key: 'ground', label: 'Light from below', kind: 'color' },
		{ key: 'linear', label: 'Linear light', kind: 'bool', tip: 'Light in linear colour, with exposure and tone mapping.' },
		{ key: 'exposure', label: 'Exposure', kind: num( 0, 8, 0.05 ) },
		{ key: 'toneMap', label: 'Tone map', kind: { none: 'None', aces: 'ACES', agx: 'AgX' } },
	] },
	sun: {
		title: 'Sun',
		read: ( context ) => sunOf( viewerOf( context ).getShading().keyDir ),
		write: ( context, change ) => {

			const sun = { ...sunOf( viewerOf( context ).getShading().keyDir ), ...change } as { azimuth: number, elevation: number };
			return [ setShading, { shading: { keyDir: keyDirOf( sun.azimuth, sun.elevation ) } } ];

		},
		fields: [
			{ key: 'azimuth', label: 'Azimuth (°)', kind: num( 0, 360, 5 ), tip: 'Direction of the key light, clockwise from north (+Y).' },
			{ key: 'elevation', label: 'Elevation (°)', kind: num( - 90, 90, 5 ) },
		],
	},
	edges: { title: 'Lines', ...groupOf( 'edges', ( api ) => api.getEdges() ), fields: [
		{ key: 'enabled', label: 'Lines', kind: 'bool' },
		{ key: 'mode', label: 'Kind', kind: { depth: 'Soft depth edges', feature: 'Feature lines' } },
		{ key: 'color', label: 'Colour', kind: 'color', tip: 'Feature lines only.' },
		{ key: 'opacity', label: 'Opacity', kind: num( 0, 1, 0.05 ) },
		{ key: 'width', label: 'Width (px)', kind: num( 0.5, 8, 0.25 ) },
		{ key: 'creaseAngle', label: 'Crease angle (°)', kind: num( 0, 180, 1 ) },
		{ key: 'antialias', label: 'Smooth lines', kind: 'bool' },
	] },
	ambientOcclusion: { title: 'Ambient occlusion', ...groupOf( 'ambientOcclusion', ( api ) => api.getAmbientOcclusion() ), fields: [
		{ key: 'enabled', label: 'Ambient occlusion', kind: 'bool' },
		{ key: 'radius', label: 'Radius (m)', kind: num( 0, 10, 0.05 ), tip: '0 follows the view.' },
		{ key: 'intensity', label: 'Intensity', kind: num( 0, 4, 0.05 ) },
		{ key: 'bias', label: 'Bias', kind: num( 0, 1, 0.005 ) },
	] },
	shadows: { title: 'Shadows', ...groupOf( 'shadows', ( api ) => api.getShadows() ), fields: [
		{ key: 'enabled', label: 'Shadows', kind: 'bool' },
		{ key: 'resolution', label: 'Resolution', kind: { 512: '512', 1024: '1024', 2048: '2048', 4096: '4096', 8192: '8192' } },
		{ key: 'strength', label: 'Strength', kind: num( 0, 1, 0.05 ) },
		{ key: 'softness', label: 'Softness (texels)', kind: num( 0, 8, 0.25 ) },
		{ key: 'normalBias', label: 'Normal bias (m)', kind: num( 0, 1, 0.005 ), tip: '0 is automatic.' },
		{ key: 'viewExtent', label: 'Follow the view (× distance)', kind: num( 0, 20, 0.25 ), tip: 'Above 0, the shadow map covers this many camera distances around the target. 0 covers the whole scene.' },
		{ key: 'viewMin', label: 'Smallest area (m)', kind: num( 0, 1000, 1 ) },
		{ key: 'viewDepth', label: 'Depth (m)', kind: num( 0, 10000, 10 ), tip: '0 is automatic.' },
	] },
	background: {
		title: 'Background and fog',
		read: ( context ) => {

			const api = viewerOf( context );
			const fog = api.fog();
			return { background: typeof context.render.background === 'string' ? context.render.background.slice( 0, 7 ) : '#202329', fog: api.fogVisible(), mode: String( fog.mode ), near: fog.near, far: fog.far, density: fog.density };

		},
		write: ( _context, { background, fog, ...rest } ) => [ setBackground, background !== undefined ? { background } : { fog: fog !== undefined ? { enabled: fog } : rest.mode !== undefined ? { mode: Number( rest.mode ) } : rest } ],
		fields: [
			{ key: 'background', label: 'Background', kind: 'color' },
			{ key: 'fog', label: 'Fog', kind: 'bool' },
			{ key: 'mode', label: 'Fog kind', kind: { 1: 'Linear', 2: 'Exponential' } },
			{ key: 'near', label: 'Fog start', kind: num( 0, 100, 0.05 ), tip: 'Linear fog, as a share of the scene size.' },
			{ key: 'far', label: 'Fog end', kind: num( 0, 100, 0.05 ) },
			{ key: 'density', label: 'Fog density', kind: num( 0, 1, 0.0005 ), tip: 'Exponential fog.' },
		],
	},
	sky: { title: 'Sky', ...groupOf( 'sky', ( api ) => api.getSky() ), fields: [
		{ key: 'enabled', label: 'Sky', kind: 'bool' },
		{ key: 'zenith', label: 'Zenith', kind: 'color' },
		{ key: 'horizon', label: 'Horizon', kind: 'color' },
		{ key: 'ground', label: 'Below the horizon', kind: 'color' },
	] },
	ground: { title: 'Ground', ...groupOf( 'ground', ( api ) => api.getGround() ), fields: [
		{ key: 'enabled', label: 'Ground', kind: 'bool', tip: 'A plane that shows the shadows on it.' },
		{ key: 'height', label: 'Height (m)', kind: num( - 1000, 10000, 0.1, 'bottom of the scene' ) },
		{ key: 'extent', label: 'Extent', kind: num( 0, 100, 0.5 ) },
		{ key: 'opacity', label: 'Opacity', kind: num( 0, 1, 0.05 ) },
	] },
	faces: {
		title: 'Faces and transparency',
		read: ( context ) => {

			const api = viewerOf( context );
			return { transparency: api.orderIndependentTransparency(), backfaceCulling: api.backfaceCullingEnabled() };

		},
		write: ( _context, change ) => [ setShading, change ],
		fields: [
			{ key: 'transparency', label: 'Exact transparency', kind: 'bool', tip: 'Order-independent transparency, for translucent layers that overlap.' },
			{ key: 'backfaceCulling', label: 'Hide back faces', kind: 'bool' },
		],
	},
	sectionCaps: {
		title: 'Section caps',
		read: ( context ) => {

			const api = viewerOf( context );
			const style = api.getSectionCapStyle();
			return { sectionCaps: api.sectionCapsEnabled(), ...style, outlineColor: String( style.outlineColor ?? '#000000' ).slice( 0, 7 ) };

		},
		write: ( _context, { sectionCaps, ...style } ) => [ setShading, sectionCaps !== undefined ? { sectionCaps } : { sectionCapStyle: style } ],
		fields: [
			{ key: 'sectionCaps', label: 'Fill the cut', kind: 'bool' },
			{ key: 'hatch', label: 'Hatch', kind: { none: 'None', diagonal: 'Diagonal', cross: 'Cross' } },
			{ key: 'spacing', label: 'Hatch spacing (px)', kind: num( 2, 64, 1 ) },
			{ key: 'lineWidth', label: 'Hatch width (px)', kind: num( 0.5, 8, 0.5 ) },
			{ key: 'outlineWidth', label: 'Outline width (px)', kind: num( 0, 6, 0.5 ) },
			{ key: 'outlineColor', label: 'Outline colour', kind: 'color' },
		],
	},
};

/** The tabs of the dialog, as lists of groups. */
const PAGES: Array<[ string, string, string[] ]> = [
	[ 'display-light', 'Light', [ 'surface', 'light', 'sun' ]],
	[ 'display-lines', 'Lines', [ 'edges', 'ambientOcclusion' ]],
	[ 'display-shadows', 'Shadows', [ 'shadows', 'ground' ]],
	[ 'display-environment', 'Environment', [ 'background', 'sky' ]],
	[ 'display-sections', 'Faces', [ 'faces', 'sectionCaps' ]],
];

/** A control of a field: `set` shows a value, `onChange` gets the new one. */
function control( f: Field, onChange: ( value: unknown ) => void ): { element: HTMLElement, set: ( value: unknown ) => void } {

	if ( f.kind === 'bool' ) {

		const input = checkbox( false, ( on ) => onChange( on ) );
		input.dataset.key = f.key;
		return { element: labeled( input, f.label ), set: ( value ) => {

			input.checked = Boolean( value );

		} };

	}

	if ( f.kind === 'color' ) {

		const input = colorInput( '#000000', ( value ) => onChange( value ) );
		input.dataset.key = f.key;
		input.style.width = '100%';
		return { element: field( f.label, input, f.tip ), set: ( value ) => {

			if ( typeof value === 'string' && /^#[0-9a-f]{6}/i.test( value ) && ! input.matches( ':focus' ) ) input.value = value.slice( 0, 7 );

		} };

	}

	if ( 'min' in f.kind ) {

		const { min, max, step, empty } = f.kind as { min: number, max: number, step: number, empty?: string };
		const input = numberInput( 0, step );
		Object.assign( input, { min: String( min ), max: String( max ) } );
		input.dataset.key = f.key;
		if ( empty ) input.placeholder = empty;
		input.addEventListener( 'change', () => {

			if ( input.value === '' && empty ) onChange( null );
			else if ( ! Number.isNaN( input.valueAsNumber ) ) onChange( Math.min( max, Math.max( min, input.valueAsNumber ) ) );

		} );
		return { element: field( f.label, input, f.tip ), set: ( value ) => {

			if ( input.matches( ':focus' ) ) return;
			input.value = typeof value === 'number' && Number.isFinite( value ) ? String( Math.round( value * 10000 ) / 10000 ) : '';

		} };

	}

	const input = dropdown( f.kind as Record<string, string>, undefined, ( value ) => onChange( /^\d+$/.test( value ) && f.key === 'resolution' ? Number( value ) : value ) );
	input.dataset.key = f.key;
	return { element: field( f.label, input, f.tip ), set: ( value ) => {

		input.value = String( value );

	} };

}

function page( ...children: HTMLElement[] ): HTMLElement {

	const root = column( ...children );
	Object.assign( root.style, { gap: '0.5rem', padding: '0.75rem 0.15rem 0.15rem' } );
	return root;

}

export default definePanel( {
	id: 'display',
	dialog: { title: 'Display', icon: 'tune', width: 'min(24rem, calc(100% - 1rem))', maxHeight: 'min(36rem, calc(100% - 2rem))' },
	mount( { context, run, watch } ) {

		const refreshers: Array<() => void> = [];
		const sectionOf = ( name: string ): HTMLElement => {

			const group = GROUPS[ name ]!;
			const controls = group.fields.map( ( f ) => ( { f, ...control( f, ( value ) => {

				const [ operation, args ] = group.write( context, { [ f.key ]: value } );
				void run( operation as typeof setShading, args );

			} ) } ) );
			refreshers.push( () => {

				const values = group.read( context );
				for ( const { f, set } of controls ) set( values[ f.key ] );

			} );
			const box = section( { title: group.title }, ...controls.map( ( c ) => c.element ) );
			box.dataset.group = name;
			return box;

		};

		const root = tabs( PAGES.map( ( [ id, label, names ] ) => ( { id, label, content: page( ...names.map( sectionOf ) ) } ) ) );

		// The viewer applies a change once the engine is settled: show its values then.
		let serial = 0;
		const refresh = async (): Promise<void> => {

			const mine = ++ serial;
			if ( context.engine ) await whenSettled( context.engine );
			if ( mine !== serial || ! context.engine?.viewer ) return;
			for ( const fill of refreshers ) fill();

		};

		watch( ( p ) => p.render, () => void refresh(), { immediate: true } );
		watch( ( p ) => p.viewerFlags, () => void refresh() );
		return { root };

	},
} );
