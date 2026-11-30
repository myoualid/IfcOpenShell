// This file was generated with the assistance of an AI coding tool.
//
// What the family editor offers a beginner: paints (materials with a colour),
// blocks to add (box, cylinder, ball, roof, arch, plate) and things to start
// from (table, chair, door, window, wall, column, lamp, little house). Every
// thing is an ordinary IFC type with a parametric definition, so its sliders
// and sizes work at once. Values are metres, scaled to the file's units by `u`.

import { unitScale } from '../core/index.js';

export const PAINTS = [
	{ name: 'Wood', colour: [ 0.74, 0.53, 0.32 ], emoji: '🪵' },
	{ name: 'Red', colour: [ 0.91, 0.26, 0.24 ], emoji: '🍎' },
	{ name: 'Orange', colour: [ 0.98, 0.58, 0.18 ], emoji: '🍊' },
	{ name: 'Yellow', colour: [ 0.99, 0.84, 0.25 ], emoji: '🌻' },
	{ name: 'Green', colour: [ 0.36, 0.73, 0.36 ], emoji: '🌿' },
	{ name: 'Blue', colour: [ 0.24, 0.52, 0.93 ], emoji: '🫐' },
	{ name: 'Purple', colour: [ 0.6, 0.4, 0.85 ], emoji: '🍇' },
	{ name: 'Pink', colour: [ 0.97, 0.6, 0.75 ], emoji: '🌸' },
	{ name: 'White', colour: [ 0.96, 0.96, 0.94 ], emoji: '☁️' },
	{ name: 'Black', colour: [ 0.15, 0.15, 0.17 ], emoji: '🎱' },
	{ name: 'Concrete', colour: [ 0.66, 0.66, 0.64 ], emoji: '🪨' },
	{ name: 'Brick', colour: [ 0.72, 0.33, 0.24 ], emoji: '🧱' },
	{ name: 'Metal', colour: [ 0.78, 0.8, 0.84 ], emoji: '🔩' },
	{ name: 'Glass', colour: [ 0.65, 0.85, 0.97 ], transparency: 0.55, emoji: '🪟' },
];

/** The id of a paint in a document, made when it is missing. */
export async function paintId( doc, name ) {

	const existing = ( await doc.run( 'materials.list' ) ).find( ( m ) => m.name === name );
	if ( existing ) return existing.id;
	const paint = PAINTS.find( ( p ) => p.name === name ) ?? { name, colour: [ 0.8, 0.8, 0.8 ] };
	return ( await doc.run( 'material.create', { name, colour: paint.colour, transparency: paint.transparency ?? 0, category: 'paint' } ) ).id;

}

// --- Blocks -------------------------------------------------------------------------

const semicircle = ( r, n = 16 ) => Array.from( { length: n + 1 }, ( _, i ) => {

	const a = - Math.PI / 2 + Math.PI * i / n;
	return [ r * Math.cos( a ), r * Math.sin( a ) ];

} );

/** Blocks to add, sized to `s` (one "unit" in file units) and set on `top`. */
export const BLOCKS = [
	{ id: 'box', emoji: '🟦', label: 'Box', spec: ( s, [ x, y, z ] ) => ( { kind: 'box', min: [ x - s / 2, y - s / 2, z ], size: [ s, s, s ] } ) },
	{ id: 'cylinder', emoji: '🛢️', label: 'Cylinder', spec: ( s, [ x, y, z ] ) => ( { kind: 'cylinder', at: [ x, y, z ], radius: s / 2, height: s } ) },
	{ id: 'ball', emoji: '⚽', label: 'Ball', spec: ( s, [ x, y, z ] ) => ( { kind: 'revolution', profile: { points: semicircle( s / 2 ) }, angle: 360, axis: { origin: [ 0, 0, 0 ], direction: [ 0, 1, 0 ] }, position: { origin: [ x, y, z + s / 2 ] } } ) },
	{ id: 'roof', emoji: '🔺', label: 'Roof', spec: ( s, [ x, y, z ] ) => ( { kind: 'extrusion', profile: { points: [[ - s / 2, 0 ], [ s / 2, 0 ], [ 0, s * 0.6 ]] }, depth: s, position: { origin: [ x, y + s / 2, z ], axis: [ 0, - 1, 0 ], refDirection: [ 1, 0, 0 ] } } ) },
	{ id: 'arch', emoji: '🌈', label: 'Arch', spec: ( s, [ x, y, z ] ) => ( { kind: 'sweptDisk', path: Array.from( { length: 13 }, ( _, i ) => [ x + s * Math.cos( Math.PI * i / 12 ) / 2, y, z + s * Math.sin( Math.PI * i / 12 ) / 2 ] ), radius: s / 12 } ) },
	{ id: 'plate', emoji: '🟫', label: 'Plate', spec: ( s, [ x, y, z ] ) => ( { kind: 'box', min: [ x - s, y - s / 2, z ], size: [ s * 2, s, s / 10 ] } ) },
];

// --- Things ----------------------------------------------------------------------------

const range = ( d, lo, hi, extra = {} ) => ( { type: 'length', default: d, min: lo, max: hi, ...extra } );

function scaled( definition, u ) {

	// Lengths in the definition are metres: scale defaults and ranges to the file.
	const parameters = Object.fromEntries( Object.entries( definition.parameters ?? {} ).map( ( [ name, spec ] ) => [ name, spec.type === 'length'
		? { ...spec, default: spec.default * u, min: spec.min === undefined ? undefined : spec.min * u, max: spec.max === undefined ? undefined : spec.max * u }
		: spec ] ) );
	const catalogue = Object.fromEntries( Object.entries( definition.catalogue ?? {} ).map( ( [ row, values ] ) => [ row, Object.fromEntries( Object.entries( values ).map( ( [ k, v ] ) => [ k, parameters[ k ]?.type === 'length' ? v * u : v ] ) ) ] ) );
	return { ...definition, parameters, catalogue, constants: { ...( definition.constants ?? {} ), u } };

}

export const THINGS = [
	{
		id: 'box', emoji: '📦', label: 'Box', ifcClass: 'IfcBuildingElementProxyType', name: 'My box',
		definition: {
			parameters: { width: range( 1, 0.1, 5, { label: 'Width' } ), depth: range( 1, 0.1, 5, { label: 'Depth' } ), height: range( 1, 0.1, 5, { label: 'Height' } ) },
			items: [ { kind: 'box', min: '=[-width / 2, -depth / 2, 0]', size: '=[width, depth, height]', material: 'Orange' } ],
			catalogue: { Small: { width: 0.5, depth: 0.5, height: 0.5 }, Tall: { height: 2.5 } },
		},
	},
	{
		id: 'table', emoji: '🍽️', label: 'Table', ifcClass: 'IfcFurnitureType', name: 'Table',
		definition: {
			parameters: {
				width: range( 1.2, 0.6, 2.4, { label: 'Long' } ), depth: range( 0.7, 0.4, 1.2, { label: 'Wide' } ), height: range( 0.75, 0.4, 1.1, { label: 'Tall' } ),
				top: range( 0.04, 0.02, 0.1, { label: 'Top' } ), leg: range( 0.05, 0.03, 0.12, { label: 'Legs' } ),
			},
			derived: { hw: '=width / 2 - leg', hd: '=depth / 2 - leg' },
			items: [
				{ kind: 'box', min: '=[-width / 2, -depth / 2, height - top]', size: '=[width, depth, top]', material: 'Wood' },
				{ kind: 'box', for: { sx: [ - 1, 1 ], sy: [ - 1, 1 ] }, min: '=[sx * hw - leg / 2, sy * hd - leg / 2, 0]', size: '=[leg, leg, height - top]', material: 'Wood' },
			],
			catalogue: { 'Small table': { width: 0.8, depth: 0.6 }, 'Big table': { width: 2.0, depth: 1.0 }, 'Kids table': { height: 0.5 } },
		},
	},
	{
		id: 'chair', emoji: '🪑', label: 'Chair', ifcClass: 'IfcFurnitureType', name: 'Chair',
		definition: {
			parameters: { width: range( 0.45, 0.3, 0.8, { label: 'Wide' } ), seat: range( 0.45, 0.25, 0.7, { label: 'Seat height' } ), back: range( 0.45, 0.1, 0.8, { label: 'Back' } ), leg: range( 0.04, 0.02, 0.08, { label: 'Legs' } ) },
			derived: { h: '=width / 2 - leg / 2' },
			items: [
				{ kind: 'box', min: '=[-width / 2, -width / 2, seat - 0.04 * u]', size: '=[width, width, 0.04 * u]', material: 'Red' },
				{ kind: 'box', for: { sx: [ - 1, 1 ], sy: [ - 1, 1 ] }, min: '=[sx * h - leg / 2, sy * h - leg / 2, 0]', size: '=[leg, leg, seat - 0.04 * u]', material: 'Wood' },
				{ kind: 'box', min: '=[-width / 2, width / 2 - 0.04 * u, seat]', size: '=[width, 0.04 * u, back]', material: 'Red' },
			],
			catalogue: { Stool: { back: 0.1 }, 'Big chair': { width: 0.6, back: 0.7 } },
		},
	},
	{
		id: 'door', emoji: '🚪', label: 'Door', ifcClass: 'IfcDoorType', predefinedType: 'DOOR', name: 'Door',
		definition: {
			parameters: {
				width: range( 0.9, 0.6, 1.8, { label: 'Wide' } ), height: range( 2.1, 1.8, 2.6, { label: 'Tall' } ), frame: range( 0.05, 0.03, 0.1, { label: 'Frame' } ),
				leaves: { type: 'integer', default: 1, min: 1, max: 2, label: 'Doors' }, glazed: { type: 'boolean', default: false, label: 'Window in it' },
			},
			derived: { leafWidth: '=(width - 2 * frame) / leaves' },
			items: [
				{ kind: 'box', for: { side: [ - 1, 1 ] }, min: '=[side * (width / 2 - frame / 2) - frame / 2, -0.05 * u, 0]', size: '=[frame, 0.1 * u, height]', material: 'White' },
				{ kind: 'box', min: '=[-width / 2, -0.05 * u, height - frame]', size: '=[width, 0.1 * u, frame]', material: 'White' },
				{ kind: 'box', for: { i: '=range(leaves)' }, min: '=[-width / 2 + frame + i * leafWidth, -0.02 * u, 0]', size: '=[leafWidth, 0.04 * u, height - frame]', material: 'Blue' },
				{ kind: 'box', if: '=glazed', min: '=[-0.15 * u, -0.025 * u, 1.3 * u]', size: '=[0.3 * u, 0.05 * u, 0.5 * u]', material: 'Glass' },
			],
			psets: { Pset_DoorCommon: { IsExternal: false } },
			catalogue: { 'Door 800': { width: 0.8 }, 'Double door': { width: 1.6, leaves: 2 }, 'Glass door': { glazed: true } },
		},
	},
	{
		id: 'window', emoji: '🪟', label: 'Window', ifcClass: 'IfcWindowType', predefinedType: 'WINDOW', name: 'Window',
		definition: {
			parameters: { width: range( 1.2, 0.4, 3, { label: 'Wide' } ), height: range( 1.2, 0.4, 2.4, { label: 'Tall' } ), frame: range( 0.06, 0.03, 0.12, { label: 'Frame' } ), sill: range( 0.9, 0, 1.5, { label: 'Up from floor' } ) },
			items: [
				{ kind: 'box', for: { side: [ - 1, 1 ] }, min: '=[side * (width - frame) / 2 - frame / 2, -0.04 * u, sill]', size: '=[frame, 0.08 * u, height]', material: 'White' },
				{ kind: 'box', for: { k: [ 0, 1 ] }, min: '=[-width / 2, -0.04 * u, sill + k * (height - frame)]', size: '=[width, 0.08 * u, frame]', material: 'White' },
				{ kind: 'box', min: '=[-width / 2 + frame, -0.01 * u, sill + frame]', size: '=[width - 2 * frame, 0.02 * u, height - 2 * frame]', material: 'Glass' },
			],
			catalogue: { 'Small window': { width: 0.6, height: 0.6, sill: 1.2 }, 'Big window': { width: 2.4, height: 1.8, sill: 0.4 } },
		},
	},
	{
		id: 'wall', emoji: '🧱', label: 'Wall', ifcClass: 'IfcWallType', predefinedType: 'STANDARD', name: 'Wall',
		definition: {
			parameters: { brick: range( 0.1, 0.05, 0.3, { label: 'Brick' } ), insulation: range( 0.1, 0, 0.3, { label: 'Warm layer' } ), block: range( 0.15, 0.05, 0.3, { label: 'Block' } ), plaster: range( 0.015, 0.005, 0.05, { label: 'Plaster' } ) },
			layers: [
				{ material: 'Brick', thickness: '=brick', name: 'Outside' },
				{ material: 'Yellow', thickness: '=max(insulation, 0.001 * u)', name: 'Warm layer' },
				{ material: 'Concrete', thickness: '=block', name: 'Inside' },
				{ material: 'White', thickness: '=plaster', name: 'Plaster' },
			],
			catalogue: { 'Thin wall': { insulation: 0, brick: 0.1, block: 0.1 }, 'Super warm wall': { insulation: 0.25 } },
		},
	},
	{
		id: 'column', emoji: '🏛️', label: 'Column', ifcClass: 'IfcColumnType', predefinedType: 'COLUMN', name: 'Column',
		definition: {
			parameters: { radius: range( 0.2, 0.05, 0.6, { label: 'Fat' } ), height: range( 3, 1, 8, { label: 'Tall' } ), round: { type: 'boolean', default: true, label: 'Round' } },
			items: [
				{ kind: 'cylinder', if: '=round', at: [ 0, 0, 0 ], radius: '=radius', height: '=height', material: 'Concrete' },
				{ kind: 'box', if: '=!round', min: '=[-radius, -radius, 0]', size: '=[2 * radius, 2 * radius, height]', material: 'Concrete' },
				{ kind: 'box', min: '=[-radius * 1.4, -radius * 1.4, 0]', size: '=[radius * 2.8, radius * 2.8, radius / 2]', material: 'Concrete' },
				{ kind: 'box', min: '=[-radius * 1.4, -radius * 1.4, height - radius / 2]', size: '=[radius * 2.8, radius * 2.8, radius / 2]', material: 'Concrete' },
			],
			catalogue: { 'Square column': { round: false }, 'Tall column': { height: 6 } },
		},
	},
	{
		id: 'lamp', emoji: '💡', label: 'Lamp', ifcClass: 'IfcLightFixtureType', name: 'Lamp',
		definition: {
			parameters: { height: range( 1.6, 0.3, 2.5, { label: 'Tall' } ), bulb: range( 0.18, 0.05, 0.4, { label: 'Bulb' } ) },
			items: [
				{ kind: 'cylinder', at: [ 0, 0, 0 ], radius: '=0.18 * u', height: '=0.03 * u', material: 'Black' },
				{ kind: 'cylinder', at: [ 0, 0, 0 ], radius: '=0.015 * u', height: '=height', material: 'Metal' },
				{ kind: 'revolution', profile: { points: '=[[0, -bulb], [bulb * 0.7, -bulb * 0.7], [bulb, 0], [bulb * 0.7, bulb * 0.7], [0, bulb]]' }, angle: 360, axis: { origin: [ 0, 0, 0 ], direction: [ 0, 1, 0 ] }, position: { origin: '=[0, 0, height + bulb * 0.8]' }, material: 'Yellow' },
			],
			catalogue: { 'Desk lamp': { height: 0.45, bulb: 0.1 } },
		},
	},
	{
		id: 'house', emoji: '🏠', label: 'Little house', ifcClass: 'IfcBuildingElementProxyType', name: 'Little house',
		definition: {
			parameters: { width: range( 4, 2, 12, { label: 'Wide' } ), depth: range( 3, 2, 10, { label: 'Deep' } ), height: range( 2.6, 2, 6, { label: 'Walls' } ), roof: range( 1.6, 0.5, 4, { label: 'Roof' } ), chimney: { type: 'boolean', default: true, label: 'Chimney' } },
			items: [
				{ kind: 'box', min: '=[-width / 2, -depth / 2, 0]', size: '=[width, depth, height]', material: 'White' },
				{ kind: 'extrusion', profile: { points: '=[[-width / 2 - 0.2 * u, 0], [width / 2 + 0.2 * u, 0], [0, roof]]' }, depth: '=depth + 0.4 * u', position: { origin: '=[0, depth / 2 + 0.2 * u, height]', axis: [ 0, - 1, 0 ], refDirection: [ 1, 0, 0 ] }, material: 'Red' },
				{ kind: 'box', min: '=[-0.45 * u, -depth / 2 - 0.02 * u, 0]', size: '=[0.9 * u, 0.04 * u, 2 * u]', material: 'Wood' },
				{ kind: 'box', for: { side: [ - 1, 1 ] }, min: '=[side * width / 4 - 0.4 * u, -depth / 2 - 0.02 * u, 1 * u]', size: '=[0.8 * u, 0.04 * u, 0.8 * u]', material: 'Glass' },
				{ kind: 'box', if: '=chimney', min: '=[width / 4 - 0.2 * u, -0.2 * u, height]', size: '=[0.4 * u, 0.4 * u, roof]', material: 'Brick' },
			],
			catalogue: { 'Big house': { width: 8, depth: 6, height: 5.5 }, 'Tiny house': { width: 2.5, depth: 2.2 } },
		},
	},
];

/** Make a thing from a template in `doc`; returns its type id. */
export async function makeThing( doc, template, { name = null } = {} ) {

	const u = 1 / unitScale( doc.file );
	const type = await doc.run( 'type.create', { ifcClass: template.ifcClass, name: name ?? template.name, predefinedType: template.predefinedType } );
	const definition = scaled( template.definition, u );
	for ( const name of new Set( JSON.stringify( definition ).match( /"material":"([^"]+)"/g )?.map( ( m ) => m.slice( 12, - 1 ) ) ?? [] ) ) await paintId( doc, name );
	await doc.run( 'parametric.set', { type: type.id, definition } );
	return type.id;

}

/** A small library to play with: one of each thing. */
export async function makeStarterLibrary( LibraryDocument ) {

	const doc = await LibraryDocument.create( { name: 'My things', libraryName: 'My things' } );
	for ( const template of THINGS ) await makeThing( doc, template );
	doc.undos.length = 0;
	doc.dirty = false;
	return doc;

}
