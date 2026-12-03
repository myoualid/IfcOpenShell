// This file was generated with the assistance of an AI coding tool.
// SPDX-License-Identifier: LGPL-3.0-or-later
//
// The constraints of a parametric type, read and added. A recipe's formulas
// are its constraints: `size: '=[width, 1, h]'` ties a part's size to the
// width slider and to `h`, which may be a derived value of other sliders.
//
//   constraintsOf( type, { part } )   what holds a part: each formula, the
//                                     names it reads, the sliders behind them,
//                                     and the parts that share those sliders
//   linkParameter( … )                a slider follows a formula of others
//   unlinkParameter( … )              …and is a free slider again

import { resolve } from './expression.js';
import { parameterValues, readDefinition, regenerate, storedValues } from './parametric.js';

const STRUCTURE = new Set( [ 'items', 'parts', 'component' ] );

// The names an expression reads, among the names the recipe knows.
function namesIn( expression, known ) {

	if ( typeof expression !== 'string' || ! expression.startsWith( '=' ) ) return [];
	const text = expression.slice( 1 ).replace( /"[^"]*"|'[^']*'/g, '' );
	return [ ...new Set( ( text.match( /[A-Za-z_]\w*/g ) ?? [] ).filter( ( n ) => known.has( n ) ) ) ];

}

// Every formula in a value: [ field path, expression ].
function formulasIn( value, field ) {

	if ( typeof value === 'string' ) return value.startsWith( '=' ) ? [[ field, value ]] : [];
	if ( Array.isArray( value ) ) return value.flatMap( ( v, i ) => formulasIn( v, `${ field }[${ i }]` ) );
	if ( value && typeof value === 'object' ) return Object.entries( value ).flatMap( ( [ k, v ] ) => formulasIn( v, field ? `${ field }.${ k }` : k ) );
	return [];

}

// A node's own formulas, and its items' (a part holds its items; nested parts are parts of their own).
function nodeFormulas( node, prefix = '' ) {

	const own = Object.entries( node ).filter( ( [ k ] ) => ! STRUCTURE.has( k ) ).flatMap( ( [ k, v ] ) => formulasIn( v, prefix + k ) );
	const items = ( node.items ?? [] ).flatMap( ( item, i ) => nodeFormulas( item, `${ prefix }items[${ i }].` ) );
	return [ ...own, ...items ];

}

// Every part a hand can pick: nested parts, and items outside any part. [{ path, node, scopes }]
function partsOfDefinition( definition ) {

	const out = [];
	const walk = ( node, path, scopes ) => {

		const here = [ ...scopes, node ];
		( node.items ?? [] ).forEach( ( item, i ) => {

			if ( path === 'definition' || item.component ) out.push( { path: `${ path }.items[${ i }]`, node: item, scopes: here } );

		} );
		( node.parts ?? [] ).forEach( ( part, i ) => {

			out.push( { path: `${ path }.parts[${ i }]`, node: part, scopes: here } );
			walk( part, `${ path }.parts[${ i }]`, here );

		} );

	};

	walk( { items: definition.items ?? [], parts: definition.parts ?? [] }, 'definition', [] );
	return out;

}

// What a name finally depends on: sliders, through derived values and the
// `let` / `for` names of the part and the parts around it.
function slidersBehind( definition, names, scopes ) {

	const parameters = new Set( Object.keys( definition.parameters ?? {} ) );
	const locals = {};
	for ( const node of scopes ) {

		Object.assign( locals, node.for ?? {}, node.let ?? {} );

	}

	const known = new Set( [ ...parameters, ...Object.keys( definition.derived ?? {} ), ...Object.keys( locals ) ] );
	const out = new Set();
	const seen = new Set();
	const visit = ( name ) => {

		if ( seen.has( name ) ) return;
		seen.add( name );
		if ( parameters.has( name ) ) out.add( name );
		const expression = locals[ name ] ?? definition.derived?.[ name ];
		for ( const n of namesIn( expression, known ) ) visit( n );

	};

	names.forEach( visit );
	return [ ...out ];

}

function knownNames( definition, scopes ) {

	const names = new Set( [ ...Object.keys( definition.parameters ?? {} ), ...Object.keys( definition.derived ?? {} ), ...Object.keys( definition.constants ?? {} ) ] );
	for ( const node of scopes ) for ( const n of [ ...Object.keys( node.for ?? {} ), ...Object.keys( node.let ?? {} ) ] ) names.add( n );
	return names;

}

// What a formula field is about, in the words the editor shows.
function kindOf( field ) {

	const last = field.replace( /\[\d+\]/g, '' ).split( '.' ).pop();
	if ( /^(placement|offset|min|at|from|to|origin|translate|rotate|axis|angle|joint|z|position)$/.test( last ) || /placement|joint/.test( field ) ) return 'where';
	if ( last === 'if' ) return 'when';
	if ( /^for$/.test( field.split( '.' ).pop() ) || /(^|\.)for\./.test( field ) || /count/.test( last ) ) return 'howMany';
	if ( /material|style|colour/.test( last ) ) return 'look';
	if ( /^(let)$/.test( field.split( '.' )[ 0 ] ) || /(^|\.)let\./.test( field ) ) return 'helper';
	return 'size';

}

/**
 * What holds a part: { part, formulas: [{ field, kind, expression, reads,
 * sliders }], sliders, related: [{ part, name, shared }] }. `related` are the
 * other parts that follow at least one of the same sliders: they move or
 * grow together.
 */
export function constraintsOf( type, { part } ) {

	const def = readDefinition( type );
	if ( ! def ) return null;
	const parts = partsOfDefinition( def );
	const describe = ( { path, node, scopes } ) => {

		const known = knownNames( def, [ ...scopes, node ] );
		const formulas = nodeFormulas( node ).map( ( [ field, expression ] ) => {

			const reads = namesIn( expression, known );
			return { field, kind: kindOf( field ), expression, reads, sliders: slidersBehind( def, reads, [ ...scopes, node ] ) };

		} );
		return { part: path, name: node.name ?? null, formulas, sliders: [ ...new Set( formulas.flatMap( ( f ) => f.sliders ) ) ] };

	};

	const found = parts.find( ( p ) => p.path === part );
	if ( ! found ) {

		// An item inside a part answers for its part.
		const owner = parts.filter( ( p ) => part.startsWith( `${ p.path }.` ) ).sort( ( a, b ) => b.path.length - a.path.length )[ 0 ];
		if ( ! owner ) throw new Error( `${ part } is not a part of the recipe` );
		return constraintsOf( type, { part: owner.path } );

	}

	const mine = describe( found );
	const related = parts.filter( ( p ) => p.path !== part ).map( describe ).map( ( other ) => ( { part: other.part, name: other.name, shared: other.sliders.filter( ( s ) => mine.sliders.includes( s ) ) } ) ).filter( ( r ) => r.shared.length );
	const links = Object.keys( def.linked ?? {} ).filter( ( name ) => mine.sliders.includes( name ) || slidersBehind( def, [ name ], [] ).some( ( s ) => mine.sliders.includes( s ) ) );
	return { ...mine, related, links };

}

/**
 * A slider follows a formula of other sliders from now on: it becomes a
 * derived value (kept in order, after the names it reads and before the ones
 * that read it), and its slider spec is kept in `linked` for unlinking.
 */
export function linkParameter( file, type, { parameter, formula } ) {

	const def = readDefinition( type );
	if ( ! def?.parameters?.[ parameter ] ) throw new Error( `${ parameter } is not a slider` );
	const expression = String( formula ).startsWith( '=' ) ? String( formula ) : `=${ formula }`;
	const known = new Set( [ ...Object.keys( def.parameters ), ...Object.keys( def.derived ?? {} ), ...Object.keys( def.constants ?? {} ) ] );
	const reads = namesIn( expression, known );
	if ( reads.includes( parameter ) ) throw new Error( `${ parameter } cannot follow itself` );
	const derived = Object.entries( def.derived ?? {} );
	const after = Math.max( - 1, ...reads.map( ( n ) => derived.findIndex( ( [ d ] ) => d === n ) ) );
	const before = derived.findIndex( ( [ , e ] ) => namesIn( e, new Set( [ parameter ] ) ).length );
	if ( before >= 0 && before <= after ) throw new Error( `${ parameter } and the values it reads depend on each other` );
	const at = before >= 0 ? before : after + 1;
	derived.splice( at, 0, [ parameter, expression ] );
	const spec = def.parameters[ parameter ];
	delete def.parameters[ parameter ];
	def.derived = Object.fromEntries( derived );
	def.linked = { ...( def.linked ?? {} ), [ parameter ]: spec };
	return { ...regenerate( file, type, { definition: def } ), parameter, formula: expression };

}

/** A followed slider is free again, at the value its formula gave. */
export function unlinkParameter( file, type, { parameter } ) {

	const def = readDefinition( type );
	const spec = def?.linked?.[ parameter ];
	if ( ! spec ) throw new Error( `${ parameter } does not follow a formula` );
	const current = derivedValue( def, type, parameter );
	delete def.derived[ parameter ];
	delete def.linked[ parameter ];
	if ( ! Object.keys( def.linked ).length ) delete def.linked;
	def.parameters = { ...def.parameters, [ parameter ]: spec };
	const value = Number.isFinite( current ) ? Math.min( spec.max ?? Infinity, Math.max( spec.min ?? - Infinity, current ) ) : spec.default;
	return { ...regenerate( file, type, { definition: def, values: { [ parameter ]: value } } ), parameter, value };

}

// The value a derived name has with the stored sliders (null if it cannot be worked out).
function derivedValue( def, type, name ) {

	const values = parameterValues( def, storedValues( type ) );
	const scope = { ...( def.constants ?? {} ), ...values };
	try {

		for ( const [ n, expression ] of Object.entries( def.derived ?? {} ) ) {

			scope[ n ] = resolve( expression, scope );
			if ( n === name ) return scope[ n ];

		}

	} catch {

		return null;

	}

	return null;

}
