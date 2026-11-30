// This file was generated with the assistance of an AI coding tool.
// SPDX-License-Identifier: LGPL-3.0-or-later
//
// The expression language of parametric definitions (ported unchanged from
// ConstructionProtocol lib/equipment/expression.mjs). A JSON string that starts
// with "=" is an expression; everything else is a literal. Expressions are
// parsed by a small Pratt parser and evaluated against a scope: no eval, no
// access to anything but the scope and the functions below.
//
//   "=jibLength * 0.7"
//   "=luffing ? hookHeight - 2.5 : hookHeight + 0.5"
//   "=[ sx * (bx / 2 - 0.4), sy * (by / 2 - 0.4), 0 ]"
//   "=loadChart.loads[len(loadChart.loads) - 1]"
//   "=jibType == 'LUFFING'"
//
// Operators, loosest first: ?:  ||  &&  == != < <= > >=  + -  * / %  ^  unary - !
// Literals: numbers, 'strings', true, false, null, [arrays]. Member access a.b,
// indexing a[i], calls f(x).

import { bufferPolyline, offsetPolyline, polygonArea } from './geometry2d.js';

const sub2 = ( a, b ) => [ a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ] ];
const dist2 = ( a, b ) => Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] );
const headingOf = ( a, b ) => Math.atan2( b[ 1 ] - a[ 1 ], b[ 0 ] - a[ 0 ] ) * 180 / Math.PI;
const segmentsOf = ( path, closed = false ) => Array.from( { length: closed ? path.length : path.length - 1 }, ( _, i ) => [ path[ i ], path[ ( i + 1 ) % path.length ] ] );

// Positions every `step` metres along a 2D polyline, from `start` (default
// half a step) to the end less `end`: [ { at: [x, y], heading, s } ]. For
// arrows, posts and markings along routes and fences.
function stations( path, step, start = step / 2, end = 0 ) {

	const out = [];
	const total = segmentsOf( path ).reduce( ( s, [ a, b ] ) => s + dist2( a, b ), 0 );
	let walked = 0;
	let s = start;
	for ( const [ a, b ] of segmentsOf( path ) ) {

		const length = dist2( a, b );
		while ( s <= walked + length + 1e-9 && s <= total - end + 1e-9 ) {

			const t = length ? ( s - walked ) / length : 0;
			out.push( { at: [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t ], heading: headingOf( a, b ), s: Math.round( s * 1000 ) / 1000 } );
			s += step;

		}

		walked += length;

	}

	return out;

}

export const FUNCTIONS = {
	min: Math.min, max: Math.max, abs: Math.abs, sqrt: Math.sqrt, hypot: Math.hypot,
	floor: Math.floor, ceil: Math.ceil, round: Math.round, sign: Math.sign,
	sin: ( d ) => Math.sin( d * Math.PI / 180 ), cos: ( d ) => Math.cos( d * Math.PI / 180 ), tan: ( d ) => Math.tan( d * Math.PI / 180 ),
	asin: ( v ) => Math.asin( v ) * 180 / Math.PI, acos: ( v ) => Math.acos( v ) * 180 / Math.PI,
	atan: ( v ) => Math.atan( v ) * 180 / Math.PI, atan2: ( y, x ) => Math.atan2( y, x ) * 180 / Math.PI,
	clamp: ( v, lo, hi ) => Math.min( hi, Math.max( lo, v ) ),
	lerp: ( a, b, t ) => a + ( b - a ) * t,
	range: ( a, b, step = 1 ) => {

		const [ from, to ] = b === undefined ? [ 0, a ] : [ a, b ];
		const out = [];
		for ( let v = from; step > 0 ? v < to - 1e-9 : v > to + 1e-9; v += step ) out.push( Math.round( v * 1e9 ) / 1e9 );
		return out;

	},
	// n values from a to b inclusive.
	linspace: ( a, b, n ) => n <= 1 ? [ a ] : Array.from( { length: n }, ( _, i ) => a + ( b - a ) * i / ( n - 1 ) ),
	len: ( a ) => a?.length ?? 0,
	last: ( a ) => a[ a.length - 1 ],
	sum: ( a ) => a.reduce( ( s, v ) => s + v, 0 ),
	concat: ( ...arrays ) => arrays.flat( 1 ),
	// Points of a regular polygon of radius r (circles are polygons, see Geometry.segments).
	circle: ( r, n = 16 ) => Array.from( { length: n }, ( _, i ) => [ r * Math.cos( 2 * Math.PI * i / n ), r * Math.sin( 2 * Math.PI * i / n ) ] ),
	round2: ( v, digits = 2 ) => Math.round( v * 10 ** digits ) / 10 ** digits,
	str: ( v ) => String( v ),
	fill: ( n, v ) => Array.from( { length: Math.max( 0, n ) }, () => v ),
	lower: ( v ) => String( v ).toLowerCase(),
	upper: ( v ) => String( v ).toUpperCase(),
	defined: ( v ) => v !== undefined && v !== null,
	reverse: ( a ) => [ ...a ].reverse(),
	slice: ( a, i, j ) => a.slice( i, j ),
	keys: ( o ) => Object.keys( o ?? {} ),
	// 2D points and paths (plan coordinates, metres; a path is [[x, y]…]).
	add: ( a, b ) => a.map( ( v, i ) => v + ( b[ i ] ?? 0 ) ),
	sub: ( a, b ) => a.map( ( v, i ) => v - ( b[ i ] ?? 0 ) ),
	mul: ( a, k ) => a.map( ( v ) => v * k ),
	mix: ( a, b, t ) => a.map( ( v, i ) => v + ( b[ i ] - v ) * t ),
	dist: dist2,
	heading: headingOf,
	// Rotate a point by degrees about the origin.
	rot: ( p, d ) => {

		const c = Math.cos( d * Math.PI / 180 ), s = Math.sin( d * Math.PI / 180 );
		return [ p[ 0 ] * c - p[ 1 ] * s, p[ 0 ] * s + p[ 1 ] * c, ...p.slice( 2 ) ];

	},
	xyz: ( p, z = 0 ) => [ p[ 0 ], p[ 1 ], z ],
	// Every point of a path at height z: a 3D polyline.
	lift: ( path, z = 0 ) => path.map( ( p ) => [ p[ 0 ], p[ 1 ], z ] ),
	// Path relative to an origin point (world plan coordinates → local).
	local: ( path, origin ) => path.map( ( p ) => sub2( p, origin ) ),
	centroid: ( points ) => [ 0, 1 ].map( ( i ) => points.reduce( ( s, p ) => s + p[ i ], 0 ) / points.length ),
	area: ( points ) => Math.abs( polygonArea( points ) ),
	pathLength: ( path, closed = false ) => segmentsOf( path, closed ).reduce( ( s, [ a, b ] ) => s + dist2( a, b ), 0 ),
	// [[a, b]…] consecutive pairs of a path; `closed` adds the closing pair.
	segments: segmentsOf,
	// Parallel path `d` metres to the right of travel (negative: left).
	offset: ( path, d, closed = false ) => offsetPolyline( path, d, closed ),
	// Ring polygon of a path with a width (a route strip).
	buffer: ( path, width ) => bufferPolyline( path, width ),
	stations,
	// Points moved as one rigid shape: rotated by `heading` degrees, then put at `at`.
	place: ( points, at, heading = 0 ) => {

		const c = Math.cos( heading * Math.PI / 180 ), s = Math.sin( heading * Math.PI / 180 );
		return points.map( ( p ) => [ at[ 0 ] + p[ 0 ] * c - p[ 1 ] * s, at[ 1 ] + p[ 0 ] * s + p[ 1 ] * c ] );

	},
	// [width, depth] of the bounding box of points.
	extent: ( points ) => [ 0, 1 ].map( ( i ) => Math.max( ...points.map( ( p ) => p[ i ] ) ) - Math.min( ...points.map( ( p ) => p[ i ] ) ) ),
	// A key of an object, or a fallback when it has none (lookups in tables).
	get: ( o, key, fallback = null ) => ( o && Object.hasOwn( o, key ) && o[ key ] != null ? o[ key ] : fallback ),
};

const PRECEDENCE = { '?': 1, '||': 2, '&&': 3, '==': 4, '!=': 4, '<': 5, '<=': 5, '>': 5, '>=': 5, '+': 6, '-': 6, '*': 7, '/': 7, '%': 7, '^': 8 };
const TOKEN = /\s*(?:(\d+\.?\d*(?:e[+-]?\d+)?|\.\d+(?:e[+-]?\d+)?)|('(?:[^'\\]|\\.)*')|([A-Za-z_$][\w$]*)|(==|!=|<=|>=|&&|\|\||[-+*/%^()[\],.?:!<>]))/gy;

function tokenize( source ) {

	const tokens = [];
	TOKEN.lastIndex = 0;
	let match;
	while ( TOKEN.lastIndex < source.length && ( match = TOKEN.exec( source ) ) ) {

		if ( match[ 1 ] !== undefined ) tokens.push( { type: 'num', value: Number( match[ 1 ] ) } );
		else if ( match[ 2 ] !== undefined ) tokens.push( { type: 'str', value: match[ 2 ].slice( 1, - 1 ).replace( /\\(.)/g, '$1' ) } );
		else if ( match[ 3 ] !== undefined ) tokens.push( { type: 'id', value: match[ 3 ] } );
		else tokens.push( { type: 'op', value: match[ 4 ] } );

	}

	if ( source.slice( TOKEN.lastIndex ).trim() ) throw new SyntaxError( `Unexpected "${ source.slice( TOKEN.lastIndex ).trim()[ 0 ] }" in ${ source }` );
	return tokens;

}

// Parse to a tree of nodes: [ 'num', v ] [ 'id', name ] [ 'bin', op, a, b ] …
export function parse( source ) {

	const tokens = tokenize( source );
	let i = 0;
	const peek = () => tokens[ i ];
	const isOp = ( value ) => peek()?.type === 'op' && peek().value === value;
	const expect = ( value ) => {

		if ( ! isOp( value ) ) throw new SyntaxError( `Expected "${ value }" in ${ source }` );
		i ++;

	};

	const list = ( close ) => {

		const items = [];
		if ( ! isOp( close ) ) do items.push( expression( 0 ) ); while ( isOp( ',' ) && ++ i );
		expect( close );
		return items;

	};

	const primary = () => {

		const t = tokens[ i ++ ];
		if ( ! t ) throw new SyntaxError( `Unexpected end of ${ source }` );
		let node;
		if ( t.type === 'num' || t.type === 'str' ) node = [ 'lit', t.value ];
		else if ( t.type === 'id' ) node = t.value === 'true' ? [ 'lit', true ] : t.value === 'false' ? [ 'lit', false ] : t.value === 'null' ? [ 'lit', null ] : [ 'id', t.value ];
		else if ( t.value === '(' ) {

			node = expression( 0 );
			expect( ')' );

		} else if ( t.value === '[' ) node = [ 'arr', list( ']' ) ];
		else if ( t.value === '-' || t.value === '!' ) node = [ 'un', t.value, unaryOperand() ];
		else throw new SyntaxError( `Unexpected "${ t.value }" in ${ source }` );

		return postfix( node );

	};

	// Unary binds tighter than every binary operator but ^ (so -a^2 = -(a^2)).
	const unaryOperand = () => {

		const node = primary();
		if ( isOp( '^' ) ) {

			i ++;
			return [ 'bin', '^', node, expression( PRECEDENCE[ '^' ] ) ];

		}

		return node;

	};

	const postfix = ( node ) => {

		for ( ;; ) {

			if ( isOp( '.' ) ) {

				i ++;
				const name = tokens[ i ++ ];
				if ( name?.type !== 'id' ) throw new SyntaxError( `Expected a name after "." in ${ source }` );
				node = [ 'get', node, [ 'lit', name.value ]];

			} else if ( isOp( '[' ) ) {

				i ++;
				node = [ 'get', node, expression( 0 ) ];
				expect( ']' );

			} else if ( isOp( '(' ) ) {

				i ++;
				if ( node[ 0 ] !== 'id' ) throw new SyntaxError( `Only named functions can be called in ${ source }` );
				node = [ 'call', node[ 1 ], list( ')' ) ];

			} else return node;

		}

	};

	const expression = ( minPrecedence ) => {

		let left = primary();
		for ( ;; ) {

			const t = peek();
			const precedence = t?.type === 'op' ? PRECEDENCE[ t.value ] : undefined;
			if ( precedence === undefined || precedence <= minPrecedence && ! ( t.value === '^' && precedence === minPrecedence ) ) return left;
			i ++;
			if ( t.value === '?' ) {

				const yes = expression( 0 );
				expect( ':' );
				left = [ 'if', left, yes, expression( PRECEDENCE[ '?' ] - 1 ) ];

			} else left = [ 'bin', t.value, left, expression( t.value === '^' ? precedence - 1 : precedence ) ];

		}

	};

	const tree = expression( 0 );
	if ( i < tokens.length ) throw new SyntaxError( `Unexpected "${ tokens[ i ].value }" in ${ source }` );
	return tree;

}

const BINARY = {
	'+': ( a, b ) => a + b, '-': ( a, b ) => a - b, '*': ( a, b ) => a * b, '/': ( a, b ) => a / b, '%': ( a, b ) => a % b, '^': ( a, b ) => a ** b,
	'==': ( a, b ) => a === b, '!=': ( a, b ) => a !== b, '<': ( a, b ) => a < b, '<=': ( a, b ) => a <= b, '>': ( a, b ) => a > b, '>=': ( a, b ) => a >= b,
};

function run( node, scope ) {

	switch ( node[ 0 ] ) {

		case 'lit': return node[ 1 ];
		case 'id': {

			if ( ! Object.hasOwn( scope, node[ 1 ] ) ) throw new ReferenceError( `Unknown name "${ node[ 1 ] }"` );
			return scope[ node[ 1 ] ];

		}

		case 'arr': return node[ 1 ].map( ( n ) => run( n, scope ) );
		case 'get': {

			const target = run( node[ 1 ], scope );
			const key = run( node[ 2 ], scope );
			if ( target == null ) throw new TypeError( `Cannot read "${ key }" of ${ target }` );
			if ( typeof key === 'string' && ! Object.hasOwn( target, key ) && key !== 'length' ) throw new ReferenceError( `No "${ key }"` );
			return target[ key ];

		}

		case 'call': {

			const fn = FUNCTIONS[ node[ 1 ] ];
			if ( ! fn ) throw new ReferenceError( `Unknown function ${ node[ 1 ] }()` );
			return fn( ...node[ 2 ].map( ( n ) => run( n, scope ) ) );

		}

		case 'un': {

			const v = run( node[ 2 ], scope );
			return node[ 1 ] === '-' ? - v : ! v;

		}

		case 'bin': {

			if ( node[ 1 ] === '&&' ) return run( node[ 2 ], scope ) && run( node[ 3 ], scope );
			if ( node[ 1 ] === '||' ) return run( node[ 2 ], scope ) || run( node[ 3 ], scope );
			return BINARY[ node[ 1 ] ]( run( node[ 2 ], scope ), run( node[ 3 ], scope ) );

		}

		case 'if': return run( node[ 1 ], scope ) ? run( node[ 2 ], scope ) : run( node[ 3 ], scope );
		default: throw new Error( `Bad node ${ node[ 0 ] }` );

	}

}

const cache = new Map();

export const isExpression = ( value ) => typeof value === 'string' && value.startsWith( '=' );

export function evaluate( source, scope ) {

	let tree = cache.get( source );
	if ( ! tree ) {

		tree = parse( source );
		cache.set( source, tree );

	}

	return run( tree, scope );

}

// Resolve a JSON value: expressions are evaluated, arrays and plain objects
// resolved recursively, other literals returned as they are.
export function resolve( value, scope, where = '' ) {

	if ( isExpression( value ) ) {

		try {

			return evaluate( value.slice( 1 ), scope );

		} catch ( error ) {

			error.message = `${ where ? where + ': ' : '' }${ value }: ${ error.message }`;
			throw error;

		}

	}

	if ( Array.isArray( value ) ) return value.map( ( v, i ) => resolve( v, scope, `${ where }[${ i }]` ) );
	if ( value && typeof value === 'object' ) return Object.fromEntries( Object.entries( value ).map( ( [ k, v ] ) => [ k, resolve( v, scope, where ? `${ where }.${ k }` : k ) ] ) );
	return value;

}
