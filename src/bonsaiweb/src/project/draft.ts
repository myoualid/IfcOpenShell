// This file was generated with the assistance of an AI coding tool.
//
// A draft of a JSON value: what a recipe of update() changes.
//
//   const next = produce( value, ( draft ) => { draft.render.background = '#fff'; } );
//
// The draft copies an object or an array only when the recipe changes it, so
// `next` shares each part that did not change with `value`:
//
//   next.objects === value.objects      // the recipe did not touch it
//   next === value                      // the recipe changed nothing
//
// A change costs what it touches, not the size of the project; an undo step
// keeps only the difference; a subscriber compares its part with ===.
//
// A draft is for plain JSON: objects, arrays, texts, numbers, booleans and
// null. It lives for one recipe: do not keep it.

type JsonObject = Record<PropertyKey, unknown>;
type Container = JsonObject | unknown[];

interface DraftNode {
	base: Container;
	copy: Container | null;
	parent: DraftNode | null;
	changed: boolean;
}

const NODE = /* @__PURE__ */ Symbol( 'draft' );

function isJson( value: unknown ): value is Container {

	if ( value === null || typeof value !== 'object' ) return false;
	if ( Array.isArray( value ) ) return true;
	const proto = Object.getPrototypeOf( value );
	return proto === Object.prototype || proto === null;

}

const entry = ( container: Container, key: PropertyKey ): unknown => ( container as JsonObject )[ key ];
const nodeOf = ( value: unknown ): DraftNode | null => ( isJson( value ) ? ( entry( value, NODE ) as DraftNode | undefined ) ?? null : null );
const latest = ( node: DraftNode ): Container => node.copy ?? node.base;
const has = ( container: Container, key: PropertyKey ): boolean => Object.hasOwn( container, key );

function prepare( node: DraftNode ): Container {

	node.copy ??= Array.isArray( node.base ) ? node.base.slice() : { ...node.base };
	return node.copy;

}

// The node and each node above it changed.
function touch( node: DraftNode ): void {

	for ( let current: DraftNode | null = node; current && ! current.changed; current = current.parent ) {

		current.changed = true;
		prepare( current );

	}

}

// Whether two JSON values hold the same data. Either may be a draft.
function sameJson( a: unknown, b: unknown ): boolean {

	if ( Object.is( a, b ) ) return true;
	if ( ! isJson( a ) || ! isJson( b ) ) return false;
	// A draft that did not change is its base: compare that, with no copy.
	const unwrap = ( value: Container ): Container => {

		const node = nodeOf( value );
		return node && ! node.changed ? node.base : value;

	};

	const x = unwrap( a );
	const y = unwrap( b );
	if ( x === y ) return true;
	if ( Array.isArray( x ) !== Array.isArray( y ) ) return false;
	const keys = Object.keys( x );
	if ( keys.length !== Object.keys( y ).length ) return false;
	return keys.every( ( key ) => has( y, key ) && sameJson( entry( x, key ), entry( y, key ) ) );

}

function draftOf( base: Container, parent: DraftNode | null ): Container {

	const node: DraftNode = { base, copy: null, parent, changed: false };
	const array = Array.isArray( base );
	// The target only gives the proxy its kind: Array.isArray( draft ) is
	// true for an array.
	return new Proxy<Container>( array ? [] : {}, {
		get( _target, key ) {

			if ( key === NODE ) return node;
			const container = latest( node );
			const value = entry( container, key );
			if ( typeof key === 'symbol' || ! isJson( value ) || nodeOf( value ) ) return value;
			if ( ! has( container, key ) ) return value;
			// A part is drafted when the recipe reads it.
			const child = draftOf( value, node );
			( prepare( node ) as JsonObject )[ key ] = child;
			return child;

		},
		set( _target, key, value ) {

			const current = latest( node );
			// A value with the same data is no change: a function that has
			// nothing to do leaves the project as it is.
			if ( has( current, key ) && sameJson( value, entry( current, key ) ) ) return true;
			touch( node );
			( prepare( node ) as JsonObject )[ key ] = value;
			return true;

		},
		deleteProperty( _target, key ) {

			if ( ! has( latest( node ), key ) ) return true;
			touch( node );
			delete ( prepare( node ) as JsonObject )[ key ];
			return true;

		},
		has( _target, key ) {

			return key === NODE || key in latest( node );

		},
		ownKeys() {

			return Reflect.ownKeys( latest( node ) );

		},
		getOwnPropertyDescriptor( _target, key ) {

			const descriptor = Reflect.getOwnPropertyDescriptor( latest( node ), key );
			if ( ! descriptor ) return undefined;
			return { value: descriptor.value, writable: true, enumerable: descriptor.enumerable ?? true, configurable: ! ( array && key === 'length' ) };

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
// back with the same data is the base again.
function finish( value: unknown ): unknown {

	if ( ! isJson( value ) ) return value;
	const node = nodeOf( value );
	if ( node && ! node.changed ) return node.base;
	const out = ( node ? node.copy : value ) as JsonObject;
	const base = node?.base;
	const keys = Object.keys( out );
	let same = Boolean( base ) && keys.length === Object.keys( base ?? {} ).length;
	for ( const key of keys ) {

		const item = out[ key ];
		const inBase = base !== undefined && has( base, key );
		// A part of the base that the recipe did not read: nothing to do.
		if ( inBase && item === entry( base, key ) ) continue;
		let done = finish( item );
		if ( inBase && sameJson( done, entry( base, key ) ) ) done = entry( base, key );
		else same = false;
		if ( done !== item ) out[ key ] = done;

	}

	return same ? base : out;

}

/**
 * Runs `recipe( draft )` and returns the next value. The recipe changes the
 * draft, or returns a whole new value. Returns `base` itself when nothing
 * changed.
 */
export function produce<T extends object>( base: T, recipe: ( draft: T ) => T | void ): T {

	const draft = draftOf( base as Container, null ) as T;
	const returned = recipe( draft );
	if ( returned === undefined || returned === draft ) return finish( draft ) as T;
	const next = finish( returned ) as T;
	return sameJson( next, base ) ? base : next;

}
