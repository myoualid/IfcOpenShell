// This file was generated with the assistance of an AI coding tool.

import { describe, expect, it } from 'vitest';
import { lineTool } from '../src/tools/line.js';
import { outlineTool } from '../src/tools/outline.js';
import { batch, effect, signal } from '../src/core/signal.js';
import { pointAt } from '../../ui-kit/src/view/point-at.js';

const { next, start } = lineTool( 'wall', () => {} );
describe( 'lineTool', () => {

	it( 'makes a wall on the second click, and starts the next one there', () => {

		const first = next( start, { type: 'click', at: [ 0, 0 ] } );
		expect( first.done ).toBeUndefined();
		const second = next( first.state, { type: 'click', at: [ 5, 0 ] } );
		expect( second.done ).toEqual( { from: [ 0, 0 ], to: [ 5, 0 ] } );
		expect( second.state.from ).toEqual( [ 5, 0 ] );

	} );
	it( 'follows the mouse after the first click only', () => {

		expect( next( start, { type: 'move', at: [ 1, 1 ] } ).state ).toBe( start );
		expect( next( { from: [ 0, 0 ], to: [ 0, 0 ] }, { type: 'move', at: [ 1, 1 ] } ).state.to ).toEqual( [ 1, 1 ] );

	} );

} );
describe( 'outlineTool', () => {

	it( 'closes with a click on the first corner', () => {

		const { start, next } = outlineTool( 'slab', () => {} );
		let state = start;
		for ( const at of [ [ 0, 0 ], [ 5, 0 ], [ 5, 4 ] ] as const ) state = next( state, { type: 'click', at } ).state;
		expect( next( state, { type: 'click', at: [ 0.1, 0 ] } ).done ).toEqual( [ [ 0, 0 ], [ 5, 0 ], [ 5, 4 ] ] );

	} );

} );
describe( 'signal', () => {

	it( 'runs an effect again when what it read changes, and only then', () => {

		const [ read, other ] = [ signal( 1 ), signal( 1 ) ];
		const seen: number[] = [];
		effect( () => { seen.push( read.value ); } );
		other.value = 2;
		read.value = 2;
		read.value = 2;
		expect( seen ).toEqual( [ 1, 2 ] );

	} );
	it( 'runs an effect once for a batch', () => {

		const [ a, b ] = [ signal( 1 ), signal( 1 ) ];
		const seen: number[] = [];
		effect( () => { seen.push( a.value + b.value ); } );
		batch( () => { a.value = 10; b.value = 10; } );
		expect( seen ).toEqual( [ 2, 20 ] );

	} );

} );
describe( 'pointAt', () => {

	const camera = { eye: [ 0, - 10, 10 ], target: [ 0, 0, 0 ], fov: 45 } as const;
	it( 'gives the target for the middle of the view', () => {

		const [ x, y ] = pointAt( camera, [ 0.5, 0.5 ], 1.5, 0 )!;
		expect( x ).toBeCloseTo( 0 );
		expect( y ).toBeCloseTo( 0 );

	} );
	it( 'gives nothing in the sky', () => expect( pointAt( { ...camera, target: [ 0, 0, 10 ] }, [ 0.5, 0.2 ], 1.5, 0 ) ).toBeNull() );

} );
