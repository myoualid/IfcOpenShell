// This file was generated with the assistance of an AI coding tool.
//
// The context is plain data: what structuredClone copies and JSON writes
// is all of it, with no function, class instance, Map or Set inside.

import { expect } from 'vitest';

export function plainProblems( value: unknown, path = '$' ): string[] {

	if ( value === null || [ 'string', 'number', 'boolean' ].includes( typeof value ) ) return [];
	if ( typeof value !== 'object' ) return [ `${ path }: ${ typeof value }` ];
	if ( Array.isArray( value ) ) return value.flatMap( ( item, index ) => plainProblems( item, `${ path }[${ index }]` ) );
	const proto = Object.getPrototypeOf( value );
	if ( proto !== Object.prototype && proto !== null ) return [ `${ path }: ${ proto?.constructor?.name ?? 'object' }` ];
	return Object.entries( value ).flatMap( ( [ key, item ] ) => plainProblems( item, `${ path }.${ key }` ) );

}

export function expectPlain( value: unknown ): void {

	expect( plainProblems( value ) ).toEqual( [] );
	expect( structuredClone( value ) ).toEqual( value );
	expect( JSON.parse( JSON.stringify( value ) ) ).toEqual( value );

}
