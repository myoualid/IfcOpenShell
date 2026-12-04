// This file was generated with the assistance of an AI coding tool.
//
// The catalog: operations by id, their arguments checked and their
// defaults filled, undo steps, and the agent tools.

import { describe, expect, expectTypeOf, it } from 'vitest';
import { addOperations, agentTools, callTool, defineOperation, describeOperations, findOperation, p, run } from '../../src/catalog/index.js';
import { checkArguments, objectSchema } from '../../src/catalog/params.js';
import { listOperations } from '../../src/catalog/catalog.js';
import type { Values } from '../../src/catalog/index.js';
import { createEngine } from '../../src/engine/index.js';
import { createProject, isBonsaiError } from '../../src/project/index.js';
import { attachUndo } from '../../src/undo/index.js';
import { liveScene, scene } from '../helpers/scene.js';

const code = async ( promise: Promise<unknown> ): Promise<string> => promise.then( () => 'resolved', ( error ) => ( isBonsaiError( error ) ? error.code : String( error ) ) );

describe( 'arguments', () => {

	const params = {
		ids: p.ids().optional(),
		color: p.color(),
		hidden: p.boolean().default( true ),
		mode: p.enum( [ 'set', 'add' ] ).default( 'set' ),
		click: p.object( { x: p.number(), y: p.number() } ).optional(),
	};

	it( 'gives the run function its values with the defaults, typed from the params', () => {

		const values = checkArguments( params, { color: '#ff0000' } );
		expect( values ).toEqual( { ids: undefined, color: '#ff0000', hidden: true, mode: 'set', click: undefined } );
		expectTypeOf( values.hidden ).toEqualTypeOf<boolean>();
		expectTypeOf( values.mode ).toEqualTypeOf<'set' | 'add'>();
		expectTypeOf<Values<typeof params>[ 'click' ]>().toEqualTypeOf<{ x: number, y: number } | undefined>();

	} );

	it( 'rejects an unknown, a missing or a wrong argument, with every reason', () => {

		const reason = ( args: unknown ): string => {

			try {

				checkArguments( params, args, 'test.op' );
				return '';

			} catch ( error ) {

				expect( error ).toMatchObject( { code: 'INVALID_ARGUMENT', operation: 'test.op' } );
				return ( error as Error ).message;

			}

		};

		expect( reason( { color: 'red', size: 1 } ) ).toBe( 'unknown argument: size; color is a colour, #rrggbb' );
		expect( reason( {} ) ).toBe( 'missing argument: color' );
		expect( reason( { color: '#000000', mode: 'remove', click: { x: 1 } } ) ).toBe( 'mode is one of set, add; missing argument: click.y' );
		expect( reason( [ 1 ] ) ).toMatch( /^takes named arguments/ );

	} );

	it( 'gives JSON Schema', () => {

		expect( objectSchema( { color: p.color().describe( '#rrggbb' ), hidden: p.boolean().default( true ) } ) ).toEqual( {
			type: 'object',
			properties: { color: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$', description: '#rrggbb' }, hidden: { type: 'boolean', default: true } },
			required: [ 'color' ],
		} );

	} );

} );

describe( 'run', () => {

	it( 'runs an operation by id and resolves with its result', async () => {

		const { project, modelId } = await scene();
		await run( project, 'object.setColor', { ids: [ 'a' ], color: '#ff0000' } );
		expect( project.saved.objects[ modelId ]!.colors ).toEqual( { '#ff0000': [ 'a' ] } );
		expect( await run( project, 'model.list' ) ).toMatchObject( [ { modelId } ] );

	} );

	it( 'rejects an unknown operation, a wrong argument, what cannot run now, and a cancel', async () => {

		const { project } = await scene();
		expect( await code( run( project, 'object.paint' ) ) ).toBe( 'UNKNOWN_OPERATION' );
		expect( await code( run( project, 'object.setColor', { color: 'red' } ) ) ).toBe( 'INVALID_ARGUMENT' );
		const headless = createProject( await createEngine( null ) );
		expect( await code( run( headless, 'view.fitAll' ) ) ).toBe( 'NOT_ALLOWED' );
		const controller = new AbortController();
		controller.abort();
		expect( await code( run( project, 'view.fitAll', {}, { signal: controller.signal } ) ) ).toBe( 'ABORTED' );
		expect( await code( run( project, 'object.reveal', { guid: 'nope' } ) ) ).toBe( 'NOT_FOUND' );

	} );

	it( 'makes an undoable operation one undo step, and undoes it by name', async () => {

		const { project, viewer } = await scene();
		await run( project, 'history.undo' ).catch( ( error ) => expect( error.code ).toBe( 'NOT_ALLOWED' ) );
		attachUndo( project );
		await run( project, 'object.isolate', { ids: [ 'b' ] } );
		expect( project.current.undo.undo ).toBe( 1 );
		expect( await run( project, 'history.undo' ) ).toEqual( { label: 'Isolate' } );
		await run( project, 'view.fitAll' );
		expect( project.current.undo ).toEqual( { undo: 0, redo: 1 } );
		expect( await code( run( project, 'history.undo' ) ) ).toBe( 'NOT_ALLOWED' );
		expect( viewer.calls ).toContainEqual( [ 'viewAll' ] );

	} );

	it( 'runs the operations a plugin adds, until it takes them out', async () => {

		const { project } = await scene();
		const remove = addOperations( project, [ defineOperation( { id: 'counts.total', label: 'Count', kind: 'query', run: ( p ) => p.current.models.length } ) ] );
		expect( await run( project, 'counts.total' ) ).toBe( 1 );
		expect( ( await listOperations( project ) ).some( ( operation ) => operation.id === 'counts.total' ) ).toBe( true );
		remove();
		expect( await findOperation( project, 'counts.total' ) ).toBe( null );
		expect( () => defineOperation( { id: 'Counts-total', label: 'x', run: () => 0 } ) ).toThrow( 'domain.verb' );

	} );

} );

describe( 'the operations', () => {

	it( 'each has a label of its own and a description', async () => {

		const project = createProject();
		const all = await describeOperations( project );
		expect( all.length ).toBe( 49 );
		expect( all.filter( ( operation ) => ! operation.description ) ).toEqual( [] );
		const labels = all.map( ( operation ) => operation.label );
		expect( labels.filter( ( label, index ) => labels.indexOf( label ) !== index ) ).toEqual( [] );

	} );

	// Required arguments for the operations that have some.
	const SAMPLES: Record<string, Record<string, unknown>> = {
		'object.select': { ids: [ 1 ] },
		'object.selectByClass': { ifcClass: 'IfcWall' },
		'object.reveal': { guid: '0WALL00000000000000001' },
		'object.setActive': { pick: { objectId: 1 } },
		'object.setColor': { color: '#00ff00' },
		'model.load': { source: 'data:,' },
		'model.setHidden': { modelId: '' },
		'model.rename': { modelId: '', name: 'Architecture' },
		'model.remove': { modelId: '' },
		'model.export': { modelId: '', format: 'ifc' },
		'model.setTransform': { modelId: '' },
		'project.open': { entries: [] },
		'scene.setUnits': { length: { name: 'METRE' } },
		'scene.setGeoreference': { origin: { xyz: [ 1, 2, 3 ] } },
		'view.look': { side: 'TOP' },
		'viewpoint.restore': { id: 'home' },
		'viewpoint.remove': { id: 'none' },
		'measure.addPoint': { click: { x: 1, y: 1 } },
		'pointer.set': { mode: 'select' },
	};

	// What a run may refuse with on a fresh scene; anything else is a bug.
	const REFUSALS = [ 'resolved', 'NOT_FOUND', 'NOT_ALLOWED', 'INVALID_ARGUMENT' ];

	it( 'every operation runs on a fake viewer, or refuses with a reason', async () => {

		const skip = new Set( [ 'model.loadSample', 'project.open', 'model.load' ] );
		const outcomes: Record<string, string> = {};
		for ( const operation of await listOperations( createProject() ) ) {

			if ( skip.has( operation.id ) ) continue;
			const { project, modelId, viewer } = await liveScene();
			viewer.setSelection( [ 1 ] );
			const args = Object.fromEntries( Object.entries( SAMPLES[ operation.id ] ?? {} ).map( ( [ key, value ] ) => [ key, key === 'modelId' ? modelId : value ] ) );
			outcomes[ operation.id ] = await code( run( project, operation.id, args ) );

		}

		expect( Object.entries( outcomes ).filter( ( [ , outcome ] ) => ! REFUSALS.includes( outcome ) ) ).toEqual( [] );
		expect( Object.values( outcomes ).filter( ( outcome ) => outcome === 'resolved' ).length ).toBeGreaterThan( 30 );

	} );

} );

describe( 'agent tools', () => {

	it( 'gives each operation as a tool with a JSON Schema, except those that take a File', async () => {

		const tools = await agentTools( createProject() );
		const color = tools.find( ( tool ) => tool.name === 'object_setColor' )!;
		expect( color ).toMatchObject( { operation: 'object.setColor', inputSchema: { type: 'object', required: [ 'color' ] } } );
		expect( tools.some( ( tool ) => tool.operation === 'model.load' ) ).toBe( false );
		expect( tools.every( ( tool ) => ! tool.name.includes( '.' ) ) ).toBe( true );

	} );

	it( 'runs a tool for an agent and gives JSON, never a throw', async () => {

		const { project } = await scene();
		expect( await callTool( project, 'object_setColor', { ids: [ 'a' ], color: '#123456' } ) ).toEqual( { ok: true, result: undefined } );
		expect( await callTool( project, 'object_paint', {} ) ).toEqual( { ok: false, error: { code: 'UNKNOWN_OPERATION', message: 'no operation "object.paint"', operation: 'object.paint' } } );

	} );

} );
