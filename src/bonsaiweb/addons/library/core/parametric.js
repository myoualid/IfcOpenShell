// This file was generated with the assistance of an AI coding tool.
// SPDX-License-Identifier: LGPL-3.0-or-later
//
// Parameters, formulas and type catalogues: the "family types" of a type.
// The definition is JSON in the type's ACG_Parametric.Definition property;
// the values it was last built with are in ACG_Parameters. The geometry it
// builds is ordinary IFC, so any tool sees it; this module rebuilds it.
//
// {
//   "parameters": { "width": { "type": "length", "default": 0.9, "min": 0.4, "max": 2.4, "kind": "type" } },
//   "derived":    { "half": "=width / 2" },                       // in order
//   "profiles":   { "frame": { "ifcClass": "IfcRectangleProfileDef", "values": { "XDim": "=t", "YDim": "=t" } } },
//   "items":      [ { "kind": "box", "min": "=[-half, 0, 0]", "size": "=[width, t, height]", "material": "Timber" },
//                   { "kind": "extrusion", "profile": "frame", "depth": "=height", "for": { "i": "=range(2)" },
//                     "placement": [ { "translate": "=[i * width, 0, 0]" } ], "if": "=hasFrame" } ],
//   "parts":      [ { "placement": [ { "rotate": { "axis": [0, 0, 1], "angle": "=swing" } } ], "items": [ … ], "parts": [ … ] } ],
//   "layers":     [ { "material": "Concrete", "thickness": "=thickness" } ],
//   "psets":      { "Pset_DoorCommon": { "FireRating": "=fireRating" } },
//   "catalogue":  { "D900": { "width": 0.9 }, "D1000": { "width": 1.0 } }
// }
//
// Values are project length units, angles degrees. Expressions are the
// ConstructionProtocol expression language (expression.js). Items that the
// definition did not build (hand-made geometry) are kept on regeneration.

import * as ElementUtil from 'ifcopenshell/util/element';

import { resolve } from './expression.js';
import { mat } from './geometry2d.js';
import { attr, byType, need, ref } from './graph.js';
import { addItem, removeItem, describeItem, typeRepresentation } from './geometry.js';
import { addLayer, assignMaterial, createMaterial, createSet, editLayer, setMaterialColour } from './materials.js';
import { createArbitrary } from './profiles.js';
import { duplicateType, setPset } from './types.js';

export const DEFINITION_PSET = 'ACG_Parametric';
export const VALUES_PSET = 'ACG_Parameters';
const NUMERIC = new Set( [ 'number', 'length', 'angle', 'area', 'volume', 'mass', 'integer' ] );
const CONTROL = new Set( [ 'for', 'if', 'let', 'placement', 'context', 'material', 'style' ] );

// --- Storage ---------------------------------------------------------------------

export function readDefinition( type ) {

	const text = ElementUtil.getPset( type, DEFINITION_PSET, { prop: 'Definition' } );
	if ( ! text ) return null;
	return JSON.parse( text );

}

export function storedValues( entity ) {

	const values = ElementUtil.getPset( entity, VALUES_PSET ) ?? {};
	delete values.id;
	return values;

}

export function writeDefinition( file, type, definition ) {

	checkDefinition( definition );
	const generated = ElementUtil.getPset( type, DEFINITION_PSET, { prop: 'Generated' } ) ?? '[]';
	setPset( file, type, DEFINITION_PSET, { Definition: JSON.stringify( definition ), Generated: generated } );
	return definition;

}

function generatedIds( type ) {

	return JSON.parse( ElementUtil.getPset( type, DEFINITION_PSET, { prop: 'Generated' } ) ?? '[]' );

}

// --- Evaluation ------------------------------------------------------------------

export function checkDefinition( definition ) {

	if ( ! definition || typeof definition !== 'object' ) throw new Error( 'A definition is an object' );
	for ( const [ name, spec ] of Object.entries( definition.parameters ?? {} ) ) {

		if ( ! /^[A-Za-z_]\w*$/.test( name ) ) throw new Error( `Parameter name ${ name } is not an identifier` );
		if ( ! spec.type ) throw new Error( `Parameter ${ name } has no type` );

	}

	for ( const key of [ 'items', 'parts', 'layers' ] ) {

		if ( definition[ key ] !== undefined && ! Array.isArray( definition[ key ] ) ) throw new Error( `${ key } must be a list` );

	}

	return true;

}

/** Parameter values: default < stored < given; checked against types and ranges. */
export function parameterValues( definition, stored = {}, given = {} ) {

	const values = {};
	for ( const [ name, spec ] of Object.entries( definition.parameters ?? {} ) ) {

		let value = spec.default ?? null;
		if ( stored[ name ] !== undefined && stored[ name ] !== null ) value = stored[ name ];
		if ( given[ name ] !== undefined ) value = given[ name ];
		if ( NUMERIC.has( spec.type ) ) {

			value = Number( value );
			if ( Number.isNaN( value ) ) throw new TypeError( `${ name } must be a number` );
			if ( spec.min !== undefined && value < spec.min ) throw new RangeError( `${ name } = ${ value } is below ${ spec.min }` );
			if ( spec.max !== undefined && value > spec.max ) throw new RangeError( `${ name } = ${ value } is above ${ spec.max }` );
			if ( spec.type === 'integer' ) value = Math.round( value );

		} else if ( spec.type === 'boolean' ) value = value === true || value === 'true' || value === 1;
		else if ( [ 'array', 'point', 'path', 'object' ].includes( spec.type ) && typeof value === 'string' ) value = JSON.parse( value );
		else if ( spec.type === 'enum' && spec.enum && value !== null && ! spec.enum.includes( value ) ) throw new RangeError( `${ name } = ${ value } is not one of ${ spec.enum.join( ', ' ) }` );
		values[ name ] = value;

	}

	return values;

}

export function scopeOf( definition, values ) {

	// `constants` are names the definition reads but nobody sets (CP's tag, site…).
	const scope = { ...( definition.constants ?? {} ), ...values };
	for ( const [ name, expression ] of Object.entries( definition.derived ?? {} ) ) scope[ name ] = resolve( expression, scope, `derived.${ name }` );
	return scope;

}

function rotation( axis, degrees ) {

	const [ x, y, z ] = ( () => {

		const l = Math.hypot( ...axis ) || 1;
		return axis.map( ( v ) => v / l );

	} )();
	const a = degrees * Math.PI / 180, c = Math.cos( a ), s = Math.sin( a ), t = 1 - c;
	return [
		[ t * x * x + c, t * x * y - s * z, t * x * z + s * y, 0 ],
		[ t * x * y + s * z, t * y * y + c, t * y * z - s * x, 0 ],
		[ t * x * z - s * y, t * y * z + s * x, t * z * z + c, 0 ],
		[ 0, 0, 0, 1 ],
	];

}

/** Placement steps → 4x4: [{ translate: [x, y, z] }, { rotate: { axis, angle } }, { scale }]. */
function placementMatrix( steps = [] ) {

	return steps.reduce( ( m, step ) => {

		if ( step.translate ) return mat.multiply( m, mat.translate( ...step.translate ) );
		if ( step.rotate ) return mat.multiply( m, rotation( step.rotate.axis ?? [ 0, 0, 1 ], step.rotate.angle ?? 0 ) );
		return m;

	}, mat.identity() );

}

function jointMatrix( joint ) {

	if ( ! joint ) return mat.identity();
	const value = joint.value ?? 0;
	if ( joint.type === 'PRISMATIC' ) return mat.translate( ...( joint.axis ?? [ 1, 0, 0 ] ).map( ( v ) => v * value ) );
	return rotation( joint.axis ?? [ 0, 0, 1 ], value );

}

const dir = ( m, v ) => [ 0, 1, 2 ].map( ( i ) => m[ i ][ 0 ] * v[ 0 ] + m[ i ][ 1 ] * v[ 1 ] + m[ i ][ 2 ] * v[ 2 ] );

/** Apply a frame to a resolved item spec: its position (or origin/at/min) moves with it. */
function framed( spec, m ) {

	if ( spec.kind === 'box' ) {

		const [ x, y, z ] = spec.size ?? [ 1, 1, 1 ];
		const [ ox, oy, oz ] = spec.min ?? [ 0, 0, 0 ];
		return framed( { ...spec, kind: 'extrusion', profile: { ifcClass: 'IfcRectangleProfileDef', values: { XDim: x, YDim: y } }, depth: z, position: { origin: [ ox + x / 2, oy + y / 2, oz ] }, size: undefined, min: undefined }, m );

	}

	if ( spec.kind === 'block' ) {

		const [ x, y, z ] = spec.size ?? [ 1, 1, 1 ];
		return framed( { ...spec, kind: 'box', min: [ ( spec.at?.[ 0 ] ?? 0 ) - x / 2, ( spec.at?.[ 1 ] ?? 0 ) - y / 2, spec.at?.[ 2 ] ?? 0 ], size: [ x, y, z ], at: undefined }, m );

	}

	if ( spec.kind === 'cylinder' ) {

		// Vertical from `at`; with an axis, centred on `at` (wheels, drums), as in ConstructionProtocol.
		const at = spec.at ?? [ 0, 0, 0 ];
		const length = spec.axis ? Math.hypot( ...spec.axis ) || 1 : 1;
		const axis = spec.axis ? spec.axis.map( ( v ) => v / length ) : null;
		const origin = axis ? at.map( ( v, i ) => v - axis[ i ] * spec.height / 2 ) : at;
		const refDirection = axis ? ( Math.abs( axis[ 2 ] ) > 0.99 ? [ 1, 0, 0 ] : [ - axis[ 1 ], axis[ 0 ], 0 ] ) : null;
		return framed( { kind: 'extrusion', profile: { ifcClass: 'IfcCircleProfileDef', values: { Radius: spec.radius } }, depth: spec.height, position: { origin, axis, refDirection }, material: spec.material, style: spec.style, context: spec.context }, m );

	}

	if ( spec.kind === 'annulus' ) {

		return framed( { kind: 'extrusion', profile: { ifcClass: 'IfcCircleHollowProfileDef', values: { Radius: spec.outer, WallThickness: spec.outer - spec.inner } }, depth: spec.height, position: { origin: spec.at ?? [ 0, 0, 0 ] }, material: spec.material, style: spec.style, context: spec.context }, m );

	}

	if ( spec.kind === 'prism' ) {

		return framed( { kind: 'extrusion', profile: { points: spec.points }, depth: spec.height, position: { origin: [ 0, 0, spec.z ?? 0 ] }, material: spec.material, style: spec.style, context: spec.context }, m );

	}

	if ( spec.kind === 'member' ) {

		// A profile swept from one point to another.
		const from = spec.from, to = spec.to;
		const d = [ to[ 0 ] - from[ 0 ], to[ 1 ] - from[ 1 ], to[ 2 ] - from[ 2 ] ];
		const length = Math.hypot( ...d );
		const axis = d.map( ( v ) => v / length );
		const refDirection = Math.abs( axis[ 2 ] ) > 0.99 ? [ 1, 0, 0 ] : [ - axis[ 1 ], axis[ 0 ], 0 ];
		return framed( { kind: 'extrusion', profile: spec.profile, depth: length, position: { origin: from, axis, refDirection }, material: spec.material, style: spec.style, context: spec.context }, m );

	}

	const out = { ...spec };
	if ( spec.position || [ 'extrusion', 'revolution', 'sweep' ].includes( spec.kind ) ) {

		const p = spec.position ?? {};
		out.position = {
			origin: mat.apply( m, p.origin ?? [ 0, 0, 0 ] ),
			axis: dir( m, p.axis ?? [ 0, 0, 1 ] ),
			refDirection: dir( m, p.refDirection ?? [ 1, 0, 0 ] ),
		};

	}

	if ( spec.path ) out.path = spec.path.map( ( pt ) => mat.apply( m, pt ) );
	if ( spec.kind === 'mapped' && spec.origin ) out.origin = mat.apply( m, spec.origin );
	return out;

}

function* loops( node, scope, where ) {

	const vars = Object.entries( node.for ?? {} );
	if ( ! vars.length ) {

		yield scope;
		return;

	}

	const [[ name, expression ], ...rest ] = vars;
	const list = resolve( expression, scope, `${ where }.for.${ name }` );
	for ( const value of Array.isArray( list ) ? list : [] ) yield* loops( { for: Object.fromEntries( rest ) }, { ...scope, [ name ]: value }, where );

}

/** Every item the definition builds, resolved: [{ kind, …, context, material }]. */
export function evaluateDefinition( definition, values ) {

	const scope = scopeOf( definition, values );
	const profiles = definition.profiles ?? {};
	const out = [];
	const walk = ( node, parentScope, parentMatrix, where, parentProfiles = profiles ) => {

		for ( const local of loops( node, parentScope, where ) ) {

			// `let` first, so `if` can read it (as ConstructionProtocol does).
			let s = { ...local };
			for ( const [ name, expression ] of Object.entries( node.let ?? {} ) ) s[ name ] = resolve( expression, s, `${ where }.let.${ name }` );
			if ( node.if !== undefined && ! resolve( node.if, s, `${ where }.if` ) ) continue;
			const joint = node.joint ? resolve( node.joint, s, `${ where }.joint` ) : null;
			const m = mat.multiply( parentMatrix, placementMatrix( resolve( node.placement ?? [], s, `${ where }.placement` ) ), jointMatrix( joint ) );
			let profiles = parentProfiles;
			let body = node;
			if ( node.component ) {

				// A component sees only its own parameters, set by `with` from the caller.
				const c = node.component;
				const given = resolve( node.with ?? {}, s, `${ where }.with` );
				const values = Object.fromEntries( Object.entries( c.parameters ?? {} ).map( ( [ name, spec ] ) => [ name, name in given ? given[ name ] : spec.default ?? null ] ) );
				s = scopeOf( c, values );
				profiles = { ...parentProfiles, ...( c.profiles ?? {} ) };
				body = { items: c.items ?? [], parts: c.parts ?? [], material: node.material };

			}

			( body.items ?? [] ).forEach( ( item, i ) => {

				if ( item.component ) {

					walk( { ...item, material: item.material ?? body.material ?? node.material }, s, m, `${ where }.items[${ i }]`, profiles );
					return;

				}

				for ( const itemScope of loops( item, s, `${ where }.items[${ i }]` ) ) {

					const is = { ...itemScope };
					for ( const [ name, expression ] of Object.entries( item.let ?? {} ) ) is[ name ] = resolve( expression, is, `${ where }.items[${ i }].let.${ name }` );
					if ( item.if !== undefined && ! resolve( item.if, is, `${ where }.items[${ i }].if` ) ) continue;
					const raw = Object.fromEntries( Object.entries( item ).filter( ( [ k ] ) => ! [ 'for', 'if', 'let', 'placement' ].includes( k ) ) );
					const spec = resolve( raw, is, `${ where }.items[${ i }]` );
					if ( typeof spec.profile === 'string' && profiles[ spec.profile ] ) spec.profile = resolve( profiles[ spec.profile ], is, `profiles.${ spec.profile }` );
					const im = mat.multiply( m, placementMatrix( resolve( item.placement ?? [], is, `${ where }.items[${ i }].placement` ) ) );
					spec.material ??= body.material ?? node.material ?? null;
					if ( spec.kind === 'cone' ) {

						// A frustum as stacked cylinders, as ConstructionProtocol draws it.
						const steps = Math.max( 1, spec.steps ?? 4 ), [ x, y, z ] = spec.at ?? [ 0, 0, 0 ];
						for ( let k = 0; k < steps; k ++ ) {

							const t = ( k + 0.5 ) / steps;
							out.push( framed( { kind: 'cylinder', at: [ x, y, z + spec.height * k / steps ], radius: spec.bottom + ( spec.top - spec.bottom ) * t, height: spec.height / steps, material: spec.material, context: spec.context }, im ) );

						}

					} else out.push( framed( spec, im ) );

				}

			} );
			( body.parts ?? [] ).forEach( ( part, i ) => walk( { ...part, material: part.material ?? body.material ?? node.material }, s, m, `${ where }.parts[${ i }]`, profiles ) );

		}

	};

	walk( { items: definition.items ?? [], parts: definition.parts ?? [] }, scope, mat.identity(), 'definition' );
	const layers = ( definition.layers ?? [] ).map( ( layer, i ) => resolve( layer, scope, `layers[${ i }]` ) );
	const psets = resolve( definition.psets ?? {}, scope, 'psets' );
	return { scope, items: out, layers, psets };

}

/** Problems of a resolved item: non-positive sizes, missing profiles. */
function itemProblems( spec ) {

	const problems = [];
	const positive = ( value, label ) => {

		if ( ! ( Number( value ) > 0 ) ) problems.push( `${ label } = ${ value } must be positive` );

	};

	if ( spec.kind === 'extrusion' ) {

		positive( spec.depth, 'depth' );
		for ( const [ k, v ] of Object.entries( spec.profile?.values ?? {} ) ) {

			if ( k !== 'TopXOffset' && typeof v === 'number' ) positive( v, k );

		}

	}

	if ( spec.kind === 'sweptDisk' ) positive( spec.radius, 'radius' );
	if ( spec.kind === 'revolution' && ! ( spec.angle > 0 && spec.angle <= 360 ) ) problems.push( `angle = ${ spec.angle } must be in (0, 360]` );
	return problems;

}

// --- Building -------------------------------------------------------------------

function materialByName( file, name, cache ) {

	if ( ! name ) return null;
	if ( typeof name === 'number' ) return need( file, name, 'IfcMaterial' );
	if ( cache.has( name ) ) return cache.get( name );
	let found = byType( file, 'IfcMaterial' ).find( ( m ) => m.Name === name );
	if ( ! found ) {

		// A file copied without the material may still hold its look as a named style.
		found = createMaterial( file, { name } );
		const style = byType( file, 'IfcSurfaceStyle' ).find( ( s ) => s.Name === name );
		const shading = ( style?.Styles ?? [] ).find( ( s ) => s.isA( 'IfcSurfaceStyleShading' ) );
		if ( shading ) setMaterialColour( file, found, { colour: [ shading.SurfaceColour.Red, shading.SurfaceColour.Green, shading.SurfaceColour.Blue ], transparency: shading.Transparency ?? 0 } );

	}

	cache.set( name, found );
	return found;

}

function itemSpec( file, spec, cache ) {

	const out = { ...spec };
	if ( out.profile && typeof out.profile === 'object' && Array.isArray( out.profile.points ) ) out.profile = createArbitrary( file, { points: out.profile.points, voids: out.profile.voids ?? [] } ).id();
	const material = materialByName( file, spec.material, cache );
	out.material = material ? material.id() : null;
	return out;

}

/** Rebuild a type from its definition with new parameter values. */
export function regenerate( file, type, { values: given = {}, definition = null, fromDefaults = false } = {} ) {

	const def = definition ?? readDefinition( type );
	if ( ! def ) throw new Error( `${ type.Name } has no parametric definition` );
	if ( definition ) writeDefinition( file, type, definition );
	const values = parameterValues( def, fromDefaults ? {} : storedValues( type ), given );
	const { items, layers, psets } = evaluateDefinition( def, values );
	const problems = items.flatMap( ( spec, i ) => itemProblems( spec ).map( ( p ) => `item ${ i }: ${ p }` ) );
	if ( problems.length ) throw new Error( problems.join( '; ' ) );

	// Drop what the last regeneration built; keep hand-made items.
	for ( const id of generatedIds( type ) ) {

		let item;
		try {

			item = file.byId( id );

		} catch {

			item = null;

		}

		if ( item ) {

			try {

				removeItem( file, type, item );

			} catch {

				// Already gone with its representation.
			}

		}

	}

	const cache = new Map();
	const built = items.map( ( spec ) => addItem( file, type, itemSpec( file, spec, cache ) ) );
	if ( layers.length ) applyLayers( file, type, layers, cache );
	for ( const [ name, properties ] of Object.entries( psets ) ) setPset( file, type, name, properties );
	setPset( file, type, DEFINITION_PSET, { Definition: JSON.stringify( def ), Generated: JSON.stringify( built.map( ( i ) => i.id() ) ) } );
	setPset( file, type, VALUES_PSET, values );
	return { values, items: built.map( ( i ) => i.id() ) };

}

function applyLayers( file, type, layers, cache ) {

	const current = ElementUtil.getMaterial( type, { shouldSkipUsage: true } );
	let set = current?.isA( 'IfcMaterialLayerSet' ) ? current : null;
	if ( set && set.MaterialLayers.length !== layers.length ) set = null;
	if ( ! set ) {

		set = createSet( file, { setType: 'IfcMaterialLayerSet', name: `${ type.Name } layers` } );
		for ( const layer of layers ) addLayer( file, set, { material: materialByName( file, layer.material, cache ).id(), thickness: layer.thickness, name: layer.name ?? null } );
		assignMaterial( file, [ type ], set );
		return set;

	}

	set.MaterialLayers.forEach( ( l, i ) => editLayer( file, l, { material: materialByName( file, layers[ i ].material, cache ).id(), thickness: layers[ i ].thickness, name: layers[ i ].name } ) );
	return set;

}

/** Give a type a definition (and build it). */
export function makeParametric( file, type, definition, values = {} ) {

	writeDefinition( file, type, definition );
	return regenerate( file, type, { values } );

}

export function setParameter( file, type, name, spec ) {

	const def = readDefinition( type ) ?? { parameters: {}, items: [] };
	def.parameters ??= {};
	if ( spec === null ) delete def.parameters[ name ];
	else def.parameters[ name ] = spec;
	writeDefinition( file, type, def );
	return def;

}

// --- Instance parameters ----------------------------------------------------------

/** Occurrence-level values: the occurrence gets its own Body built with them. */
export function applyInstanceValues( file, occurrence, values = {} ) {

	const type = ElementUtil.getType( occurrence );
	const def = type && readDefinition( type );
	if ( ! def ) throw new Error( 'The occurrence has no parametric type' );
	const instance = Object.entries( def.parameters ?? {} ).filter( ( [ , spec ] ) => spec.kind === 'instance' ).map( ( [ name ] ) => name );
	const unknown = Object.keys( values ).filter( ( name ) => ! instance.includes( name ) );
	if ( unknown.length ) throw new Error( `Not instance parameters: ${ unknown.join( ', ' ) }` );
	const merged = parameterValues( def, { ...storedValues( type ), ...storedValues( occurrence ) }, values );
	setPset( file, occurrence, VALUES_PSET, Object.fromEntries( instance.map( ( name ) => [ name, merged[ name ] ] ) ) );
	return { values: merged };

}

// --- Catalogue -------------------------------------------------------------------

/** Build or update one type per catalogue row, sharing the definition. */
export function applyCatalogue( file, type, { catalogue = null } = {} ) {

	const def = readDefinition( type );
	if ( ! def ) throw new Error( `${ type.Name } has no parametric definition` );
	const rows = catalogue ?? def.catalogue ?? {};
	const siblings = byType( file, type.isA() );
	const result = [];
	for ( const [ name, values ] of Object.entries( rows ) ) {

		let target = siblings.find( ( t ) => t.Name === name );
		const created = ! target;
		if ( created ) {

			target = duplicateType( file, type, { name } );
			// The copy points at the source's generated items; rebuild from nothing.
			setPset( file, target, DEFINITION_PSET, { Definition: JSON.stringify( def ), Generated: '[]' } );
			for ( const map of [ ...( attr( target, 'RepresentationMaps' ) ?? [] ) ] ) for ( const item of [ ...map.MappedRepresentation.Items ] ) removeItem( file, target, item );

		}

		writeDefinition( file, target, def );
		// A row is relative to the definition's defaults, not to the source type's values.
		regenerate( file, target, { values, fromDefaults: true } );
		result.push( { ...ref( target ), created } );

	}

	return result;

}

const csvCell = ( v ) => ( /[",\n]/.test( String( v ) ) ? `"${ String( v ).replace( /"/g, '""' ) }"` : String( v ?? '' ) );

export function catalogueToCsv( definition ) {

	const names = Object.keys( definition.parameters ?? {} );
	const rows = Object.entries( definition.catalogue ?? {} ).map( ( [ type, values ] ) => [ type, ...names.map( ( n ) => values[ n ] ?? '' ) ] );
	return [[ 'Type', ...names ], ...rows ].map( ( r ) => r.map( csvCell ).join( ',' ) ).join( '\n' );

}

function splitCsv( line ) {

	const cells = [];
	let cell = '', quoted = false;
	for ( let i = 0; i < line.length; i ++ ) {

		const ch = line[ i ];
		if ( quoted ) {

			if ( ch === '"' && line[ i + 1 ] === '"' ) {

				cell += '"';
				i ++;

			} else if ( ch === '"' ) quoted = false;
			else cell += ch;

		} else if ( ch === '"' ) quoted = true;
		else if ( ch === ',' || ch === ';' ) {

			cells.push( cell );
			cell = '';

		} else cell += ch;

	}

	cells.push( cell );
	return cells.map( ( c ) => c.trim() );

}

/** CSV (Type, param, param…) → catalogue object, values typed by the definition. */
export function csvToCatalogue( text, definition ) {

	const lines = String( text ).split( /\r?\n/ ).filter( ( l ) => l.trim() );
	const [ header, ...rows ] = lines.map( splitCsv );
	const params = definition.parameters ?? {};
	const catalogue = {};
	for ( const row of rows ) {

		const values = {};
		header.slice( 1 ).forEach( ( name, i ) => {

			const raw = row[ i + 1 ];
			if ( raw === undefined || raw === '' ) return;
			const type = params[ name ]?.type;
			values[ name ] = NUMERIC.has( type ) ? Number( raw ) : type === 'boolean' ? /^(true|1|yes)$/i.test( raw ) : raw;

		} );
		catalogue[ row[ 0 ] ] = values;

	}

	return catalogue;

}

// --- Flex test --------------------------------------------------------------------

/** Evaluate the definition across each numeric parameter's range; report failures. */
export function flexTest( definition, { steps = 3, stored = {} } = {} ) {

	const base = parameterValues( definition, stored );
	const runs = [];
	for ( const [ name, spec ] of Object.entries( definition.parameters ?? {} ) ) {

		if ( ! NUMERIC.has( spec.type ) ) continue;
		const lo = spec.min ?? ( base[ name ] * 0.5 ), hi = spec.max ?? ( base[ name ] * 2 );
		for ( let i = 0; i < steps; i ++ ) {

			const value = steps === 1 ? base[ name ] : lo + ( hi - lo ) * i / ( steps - 1 );
			const values = { ...base, [ name ]: spec.type === 'integer' ? Math.round( value ) : value };
			try {

				const { items } = evaluateDefinition( definition, values );
				const problems = items.flatMap( ( s, j ) => itemProblems( s ).map( ( p ) => `item ${ j }: ${ p }` ) );
				runs.push( { parameter: name, value: values[ name ], ok: ! problems.length, items: items.length, problems } );

			} catch ( error ) {

				runs.push( { parameter: name, value: values[ name ], ok: false, items: 0, problems: [ error.message ] } );

			}

		}

	}

	return { ok: runs.every( ( r ) => r.ok ), runs };

}

// --- Lifting existing geometry -----------------------------------------------------

/**
 * Make an existing (hand-made or imported) type parametric: each extrusion with
 * a parameterized profile becomes an item whose depth and profile dimensions
 * are parameters; layer thicknesses of its layer set become parameters too.
 * Other items stay as they are.
 */
export function liftType( file, type ) {

	const definition = { parameters: {}, items: [], layers: [] };
	const values = {};
	const generated = [];
	const representation = typeRepresentation( file, type, 'Body' );
	( representation?.Items ?? [] ).forEach( ( item, i ) => {

		const d = describeItem( item );
		if ( d.kind !== 'extrusion' ) return;
		const profile = item.SweptArea;
		const dims = Object.fromEntries( ( profile.getAttributeNames?.() ?? [] ).filter( ( n ) => /Dim|Width|Depth|Thickness|Radius|Girth|SemiAxis|Offset/.test( n ) && typeof attr( profile, n ) === 'number' ).map( ( n ) => [ n, attr( profile, n ) ] ) );
		if ( ! Object.keys( dims ).length ) return;
		const prefix = `i${ i }`;
		definition.parameters[ `${ prefix }_depth` ] = { type: 'length', default: d.depth, min: 0 };
		values[ `${ prefix }_depth` ] = d.depth;
		const profileValues = {};
		for ( const [ n, v ] of Object.entries( dims ) ) {

			const name = `${ prefix }_${ n }`;
			definition.parameters[ name ] = { type: 'length', default: v };
			profileValues[ n ] = `=${ name }`;
			values[ name ] = v;

		}

		definition.items.push( {
			kind: 'extrusion',
			profile: { ifcClass: profile.isA(), name: attr( profile, 'ProfileName' ) ?? null, values: profileValues },
			depth: `=${ prefix }_depth`,
			direction: d.direction,
			position: d.position,
			style: d.style?.id ?? undefined,
		} );
		generated.push( item.id() );

	} );
	const set = ElementUtil.getMaterial( type, { shouldSkipUsage: true } );
	if ( set?.isA( 'IfcMaterialLayerSet' ) ) {

		set.MaterialLayers.forEach( ( layer, i ) => {

			const name = `layer${ i }`;
			definition.parameters[ name ] = { type: 'length', default: layer.LayerThickness, min: 0 };
			values[ name ] = layer.LayerThickness;
			definition.layers.push( { material: layer.Material?.Name ?? null, thickness: `=${ name }`, name: attr( layer, 'Name' ) ?? null } );

		} );

	}

	if ( ! definition.layers.length ) delete definition.layers;
	if ( ! Object.keys( definition.parameters ).length ) throw new Error( `${ type.Name } has nothing to make parametric (no extrusions of parameterized profiles, no layers)` );
	setPset( file, type, DEFINITION_PSET, { Definition: JSON.stringify( definition ), Generated: JSON.stringify( generated ) } );
	setPset( file, type, VALUES_PSET, values );
	return { definition, values };

}

// --- ConstructionProtocol equipment -------------------------------------------------

/**
 * A ConstructionProtocol equipment definition (equipment/<group>/<id>.equipment.json)
 * as a library definition. Parameters, variants (→ catalogue), derived values,
 * parts with placements and joints, and the box / block / cylinder / prism /
 * member / extrude items map directly. Components (`use`), lattices, cones and
 * arrays are reported as skipped. CP values are metres; pass the project's
 * metres-per-unit `unitScale` to convert lengths when the project is not in metres.
 */
export function fromEquipment( equipment, components = {} ) {

	const skipped = [];
	const componentOf = ( id, where ) => {

		const c = components[ id ];
		if ( ! c ) {

			skipped.push( `${ where } (component ${ id }: not given)` );
			return null;

		}

		return {
			parameters: c.parameters ?? {}, derived: c.derived ?? {},
			profiles: Object.fromEntries( Object.entries( c.profiles ?? {} ).map( ( [ k, v ] ) => [ k, profileFromEquipment( v ) ] ) ),
			items: mapItems( c.items, id ), parts: mapParts( c.parts, id ),
		};

	};

	const mapItems = ( items = [], where ) => items.flatMap( ( item, i ) => {

		const base = Object.fromEntries( Object.entries( item ).filter( ( [ k ] ) => [ 'for', 'let', 'if' ].includes( k ) ) );
		// A CP style (steel_dark, glass…) becomes a material of that name.
		if ( item.style ) base.material = item.style;
		if ( item.use ) {

			const component = componentOf( item.use, `${ where }.items[${ i }]` );
			return component ? [ { ...base, component, with: item.with ?? {}, placement: item.placement ?? [] } ] : [];

		}

		for ( const kind of [ 'box', 'block', 'cylinder', 'prism', 'member', 'cone', 'annulus' ] ) {

			if ( item[ kind ] ) {

				const spec = { ...base, kind, ...item[ kind ] };
				if ( kind === 'member' && typeof spec.profile === 'object' ) spec.profile = profileFromEquipment( spec.profile );
				return [ spec ];

			}

		}

		if ( item.extrude ) {

			const e = item.extrude;
			return [ { ...base, kind: 'extrusion', profile: profileFromEquipment( e.profile ), depth: e.depth, position: { origin: e.origin ?? [ 0, 0, 0 ], axis: e.z ?? null, refDirection: e.x ?? null } } ];

		}

		skipped.push( `${ where }.items[${ i }] (${ Object.keys( item ).filter( ( k ) => ! CONTROL.has( k ) ).join( ', ' ) })` );
		return [];

	} );
	const mapParts = ( parts = [], where ) => parts.flatMap( ( part, i ) => {

		if ( part.use ) {

			const component = componentOf( part.use, `${ where }.parts[${ i }]` );
			return component ? [ { placement: part.placement ?? [], component, with: part.with ?? {}, material: part.style ?? undefined } ] : [];

		}

		return [ {
			...Object.fromEntries( Object.entries( part ).filter( ( [ k ] ) => [ 'for', 'let', 'if' ].includes( k ) ) ),
			material: part.style ?? undefined,
			placement: part.placement ?? [],
			joint: part.joint ? { type: part.joint.type, axis: part.joint.axis, value: part.joint.value ?? 0 } : undefined,
			items: mapItems( part.items, `${ where }.parts[${ i }]` ),
			parts: mapParts( part.parts, `${ where }.parts[${ i }]` ),
		} ];

	} );
	const parameters = {};
	for ( const [ name, spec ] of Object.entries( equipment.parameters ?? {} ) ) {

		// Lists, points and paths keep their default; they are not shown as inputs.
		parameters[ name ] = { ...spec, kind: 'type' };

	}

	const catalogue = Object.fromEntries( Object.entries( equipment.variants ?? {} ).map( ( [ key, v ] ) => [ v.name ?? key, v.values ?? {} ] ) );
	const definition = {
		source: `ConstructionProtocol/${ equipment.group ?? '' }/${ equipment.id }`,
		parameters,
		// What CP's engine puts in scope besides the parameters.
		constants: { tag: null, name: equipment.name ?? equipment.id, variant: null, site: { windAlert: false }, classBehaviours: {}, classInfo: {}, origin: [ 0, 0, 0 ] },
		derived: equipment.derived ?? {},
		profiles: Object.fromEntries( Object.entries( equipment.profiles ?? {} ).map( ( [ k, v ] ) => [ k, profileFromEquipment( v ) ] ) ),
		items: mapItems( equipment.body ?? [], 'body' ),
		parts: mapParts( equipment.parts, 'definition' ),
		catalogue,
	};
	return { definition, skipped, name: equipment.name ?? equipment.id };

}

function profileFromEquipment( profile ) {

	if ( ! profile ) return null;
	// "=[a, b]": one expression for the whole list; take its parts by index.
	const part = ( list, i ) => ( typeof list === 'string' && list.startsWith( '=' ) ? `=(${ list.slice( 1 ) })[${ i }]` : list[ i ] );
	if ( typeof profile.rect === 'string' ) return { ifcClass: 'IfcRectangleProfileDef', values: { XDim: part( profile.rect, 0 ), YDim: part( profile.rect, 1 ) } };
	if ( typeof profile.ring === 'string' ) return { ifcClass: 'IfcCircleHollowProfileDef', values: { Radius: part( profile.ring, 1 ), WallThickness: `=(${ profile.ring.slice( 1 ) })[1] - (${ profile.ring.slice( 1 ) })[0]` } };
	if ( typeof profile.polygon === 'string' ) return { points: profile.polygon };
	if ( profile.rect ) return { ifcClass: 'IfcRectangleProfileDef', values: { XDim: profile.rect[ 0 ], YDim: profile.rect[ 1 ] } };
	if ( profile.circle !== undefined ) return { ifcClass: 'IfcCircleProfileDef', values: { Radius: profile.circle } };
	if ( profile.ring ) {

		const [ ri, ro ] = profile.ring;
		const term = ( v ) => ( typeof v === 'string' && v.startsWith( '=' ) ? `(${ v.slice( 1 ) })` : String( v ) );
		const wall = typeof ri === 'number' && typeof ro === 'number' ? ro - ri : `=${ term( ro ) } - ${ term( ri ) }`;
		return { ifcClass: 'IfcCircleHollowProfileDef', values: { Radius: ro, WallThickness: wall } };

	}

	if ( profile.polygon ) return { points: profile.polygon };
	return profile;

}
