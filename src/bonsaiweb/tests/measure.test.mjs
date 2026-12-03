// This file was generated with the assistance of an AI coding tool.
//
// The measure tool keeps the points in session state; the viewer picks them
// (pickSurface), makes the readout (measure) and gives the volumes
// (volumeOf). The viewer's own readout is tested in
// ifcviewer-web/tests/measure.spec.mjs.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { fakeElement, fakeViewer, installDom } from './helpers/fake.mjs';

installDom();
const { Bonsai } = await import( '../src/index.js' );

async function session() {

	const viewer = fakeViewer();
	const bonsai = new Bonsai( { container: fakeElement(), viewerApi: viewer } );
	await bonsai.start();
	return { bonsai, viewer };

}

const hit = ( point, normal = [ 0, 0, 1 ] ) => ( { objectId: 1, point, normal } );

test( 'a length measurement keeps the points the viewer picks and shows its readout', async () => {

	const { bonsai, viewer } = await session();
	await bonsai.ops.run( 'pointer.set', { mode: 'measure.length' } );
	viewer.surfaces.push( hit( [ 0, 0, 0 ] ), hit( [ 3, 4, 0 ], [ 1, 0, 0 ] ) );
	await bonsai.ops.run( 'measure.addPoint', { click: { x: 10, y: 10 } } );
	const result = await bonsai.ops.run( 'measure.addPoint', { click: { x: 20, y: 10 } } );

	assert.deepEqual( result.points, [ [ 0, 0, 0 ], [ 3, 4, 0 ] ] );
	assert.deepEqual( result.lines, [ '2 points, 2 normals' ] );
	assert.equal( result.segments.length, 1 );
	assert.deepEqual( bonsai.tool.Measure.get().normals, [ [ 0, 0, 1 ], [ 1, 0, 0 ] ] );

	const undone = await bonsai.ops.run( 'measure.undoPoint' );
	assert.deepEqual( undone.points, [ [ 0, 0, 0 ] ] );
	assert.deepEqual( ( await bonsai.ops.run( 'measure.clear' ) ).points, [] );
	bonsai.destroy();

} );

test( 'a click on nothing adds no point, and a point needs the length mode', async () => {

	const { bonsai } = await session();
	await assert.rejects( bonsai.ops.run( 'measure.addPoint', { click: { x: 1, y: 1 } } ), { code: 'NOT_ALLOWED' } );
	await bonsai.ops.run( 'pointer.set', { mode: 'measure.length' } );
	await assert.rejects( bonsai.ops.run( 'measure.addPoint', { click: { x: 1, y: 1 } } ), { code: 'NOT_FOUND' } );
	assert.deepEqual( bonsai.tool.Measure.get().points, [] );
	bonsai.destroy();

} );

test( 'the volume follows the selection', async () => {

	const { bonsai, viewer } = await session();
	viewer.setSelection( [ 4 ] );
	const result = await bonsai.ops.run( 'pointer.set', { mode: 'measure.volume' } );
	assert.deepEqual( result.lines, [ 'Volume: 2.0000 m³  (1 object)' ] );
	viewer.setSelection( [ 4, 9 ] );
	assert.deepEqual( bonsai.tool.Measure.readout().lines, [ 'Volume: 4.0000 m³  (2 objects)' ] );
	bonsai.destroy();

} );

test( 'turning a mode on again keeps the points; another mode starts blank', async () => {

	const { bonsai, viewer } = await session();
	await bonsai.ops.run( 'pointer.set', { mode: 'measure.length' } );
	viewer.surfaces.push( hit( [ 1, 2, 3 ] ) );
	await bonsai.ops.run( 'measure.addPoint', { click: { x: 0, y: 0 } } );
	await bonsai.ops.run( 'pointer.set', { mode: 'measure.length' } );
	assert.equal( bonsai.tool.Measure.get().points.length, 1 );
	await bonsai.ops.run( 'pointer.set', { mode: 'select' } );
	assert.deepEqual( bonsai.tool.Measure.get(), { mode: null, points: [], normals: [], volume: null } );
	bonsai.destroy();

} );
