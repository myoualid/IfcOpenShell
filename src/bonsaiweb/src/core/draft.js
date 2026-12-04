// This file was generated with the assistance of an AI coding tool.

// A draft of a JSON value: what a recipe of bonsai.state.update() changes.
//
//   const next = produce( value, ( draft ) => { draft.render.background = '#fff'; } );
//
// The draft copies an object or an array only when the recipe changes it, so
// `next` shares each part that did not change with `value`:
//
//   next.objects === value.objects      // the recipe did not touch it
//   next === value                      // the recipe changed nothing
//
// Thus a change costs what it touches, not the size of the state, an undo
// step that keeps the state before and after keeps only the difference, and
// a subscriber compares its part with ===.
//
// A draft is for plain JSON: objects, arrays, texts, numbers, booleans and
// null. It lives for one recipe: do not keep it. structuredClone() does not
// take a draft: clone the value before it goes in the state, or build a new
// object from the draft's keys.

const NODE = Symbol( 'draft' );

function isJson( value ) {

	if ( value === null || typeof value !== 'object' ) return false;
	if ( Array.isArray( value ) ) return true;
	const proto = Object.getPrototypeOf( value );
	return proto === Object.prototype || proto === null;

}

const nodeOf = ( value ) => ( isJson( value ) ? value[ NODE ] ?? null : null );
const latest = ( node ) => node.copy ?? node.base;

function prepare( node ) {

	node.copy ??= Array.isArray( node.base ) ? node.base.slice() : { ...node.base };
	return node.copy;

}

// The node and each node above it changed.
function touch( node ) {

	for ( let current = node; current && ! current.changed; current = current.parent ) {

		current.changed = true;
		prepare( current );

	}

}

// Whether two JSON values hold the same data. Either may be a draft.
function sameJson( a, b ) {

	if ( Object.is( a, b ) ) return true;
	if ( ! isJson( a ) || ! isJson( b ) ) return false;
	// A draft that did not change is its base: compare that, with no copy.
	const [ x, y ] = [ a, b ].map( ( value ) => {

		const node = nodeOf( value );
		return node && ! node.changed ? node.base : value;

	} );
	if ( x === y ) return true;
	if ( Array.isArray( x ) !== Array.isArray( y ) ) return false;
	const keys = Object.keys( x );
	if ( keys.length !== Object.keys( y ).length ) return false;
	return keys.every( ( key ) => Object.hasOwn( y, key ) && sameJson( x[ key ], y[ key ] ) );

}

function draftOf( base, parent ) {

	const node = { base, copy: null, parent, changed: false };
	const array = Array.isArray( base );
	// The target only gives the proxy its kind: Array.isArray( draft ) is
	// true for an array.
	return new Proxy( array ? [] : {}, {
		get( target, key ) {

			if ( key === NODE ) return node;
			const value = latest( node )[ key ];
			if ( typeof key === 'symbol' || ! isJson( value ) || nodeOf( value ) ) return value;
			if ( ! Object.hasOwn( latest( node ), key ) ) return value;
			// A part is drafted when the recipe reads it.
			const child = draftOf( value, node );
			prepare( node )[ key ] = child;
			return child;

		},
		set( target, key, value ) {

			const current = latest( node );
			// A value with the same data is no change: an operation that has
			// nothing to do leaves the state as it is.
			if ( Object.hasOwn( current, key ) && sameJson( value, current[ key ] ) ) return true;
			touch( node );
			node.copy[ key ] = value;
			return true;

		},
		deleteProperty( target, key ) {

			if ( ! Object.hasOwn( latest( node ), key ) ) return true;
			touch( node );
			delete node.copy[ key ];
			return true;

		},
		has( target, key ) {

			return key === NODE || key in latest( node );

		},
		ownKeys() {

			return Reflect.ownKeys( latest( node ) );

		},
		getOwnPropertyDescriptor( target, key ) {

			const descriptor = Reflect.getOwnPropertyDescriptor( latest( node ), key );
			if ( ! descriptor ) return undefined;
			return { value: descriptor.value, writable: true, enumerable: descriptor.enumerable, configurable: ! ( array && key === 'length' ) };

		},
		defineProperty() {

			throw new TypeError( 'a draft takes plain assignments only' );

		},
		setPrototypeOf() {

			throw new TypeError( 'a draft takes plain assignments only' );

		},
	} );

}

// The value of a draft: its base when it did not change, else its copy with
// each draft inside replaced by its value. A plain value that the recipe
// put in is searched for drafts too. A part that the recipe changed and put
// back (a key removed and added again with the same data) is the base again.
function finish( value ) {

	if ( ! isJson( value ) ) return value;
	const node = nodeOf( value );
	if ( node && ! node.changed ) return node.base;
	const out = node ? node.copy : value;
	const base = node?.base;
	const keys = Object.keys( out );
	let same = Boolean( node ) && keys.length === Object.keys( base ).length;
	for ( const key of keys ) {

		const item = out[ key ];
		const inBase = Boolean( node ) && Object.hasOwn( base, key );
		// A part of the base that the recipe did not read: nothing to do.
		if ( inBase && item === base[ key ] ) continue;
		let done = finish( item );
		if ( inBase && sameJson( done, base[ key ] ) ) done = base[ key ];
		else same = false;
		if ( done !== item ) out[ key ] = done;

	}

	return same ? base : out;

}

// Runs `recipe( draft )` and returns the next value. The recipe changes the
// draft, or returns a whole new value. Returns `base` itself when nothing
// changed.
export function produce( base, recipe ) {

	const draft = draftOf( base, null );
	const returned = recipe( draft );
	if ( returned === undefined || returned === draft ) return finish( draft );
	const next = finish( returned );
	return sameJson( next, base ) ? base : next;

}
