// This file was generated with the assistance of an AI coding tool.
//
// Compile-only checks of the package types (npm run typecheck). Every line
// marked to expect an error must fail to type-check.

import { Bonsai, BonsaiError, Operation, createBonsai, definePlugin, tool, typed, type ToolResult } from '@aeco-dev/bonsaiweb';
import { anything, fakeTools, testOperation } from '@aeco-dev/bonsaiweb/testing';

export async function check(): Promise<void> {

	const bonsai: Bonsai = await createBonsai( { viewport: false } );

	try {

		await bonsai.ops.run( 'object.setColor', { ids: [ 'GUID' ], color: '#ff0000' } );

	} catch ( error ) {

		if ( error instanceof BonsaiError && error.code === 'NOT_ALLOWED' ) void error.operation;

	}

	const answer: ToolResult = await bonsai.ops.callTool( 'view_fit' );
	if ( answer.ok === false ) void answer.error.code;
	await bonsai.ops.run( 'view.fit' );
	// @ts-expect-error: a tool name is for callTool only
	await bonsai.ops.run( 'view_fit' );
	// A run resolves with the @returns of the operation.
	const opened = await bonsai.ops.run( 'model.load', { source: new File( [], 'a.ifc' ) } );
	const modelIds: string[] = opened.modelIds;
	void modelIds;
	const undone: string | null = await bonsai.ops.history.undo();
	void undone;
	const camera = await bonsai.ops.view.getCamera();
	const distance: number = camera.distance;
	void distance;
	const nothing: void = await bonsai.ops.view.fit();
	void nothing;
	// @ts-expect-error: model.list gives a list, not a text
	const wrong: string = await bonsai.ops.model.list();
	void wrong;
	try {

		await bonsai.start();

	} catch ( error ) {

		if ( error instanceof BonsaiError && error.code === 'NOT_SUPPORTED' ) void BonsaiError.from( error ).message;

	}
	await bonsai.ops.run( 'view.look', { side: 'FRONT' } );
	await bonsai.ops.object.setColor( { ids: [ 'GUID' ], color: '#ff0000' } );
	await bonsai.ops.view.fit();
	await bonsai.ops.history.undo();
	const tools: string[] = bonsai.ops.agentTools().map( ( entry ) => entry.operation );
	void tools;
	// @ts-expect-error: wrong argument type
	await bonsai.ops.view.look( { side: 3 } );

	// @ts-expect-error: no such operation
	await bonsai.ops.run( 'object.setColour', { color: '#fff' } );
	// @ts-expect-error: wrong argument type
	await bonsai.ops.run( 'view.look', { side: 3 } );
	// @ts-expect-error: no toggle operations
	await bonsai.ops.run( 'view.toggleGrid' );
	// @ts-expect-error: unknown argument
	await bonsai.ops.run( 'view.fit', { zoom: 2 } );

	const off: () => void = bonsai.signals.on( 'modelLoaded', ( payload ) => void payload );
	off();
	// @ts-expect-error: no such signal
	bonsai.signals.on( 'modelLoad', () => {} );

	const steps: number = bonsai.context.get().history.undo;
	void steps;
	bonsai.state.update( ( draft ) => { draft.render.background = '#ffffff'; } );

	class Hello extends Operation {

		static id = 'hello.say';
		execute( { name }: { name: string }, { tool, context, plugins } ) {

			plugins.setContext( 'hello', { name } );
			const entity = tool.Ifc.entity();
			return entity ? tool.Element.displayName( entity ) : context.get().ready;

		}

	}

	class Greeter {

		static bonsai: Bonsai;
		static hello(): string {

			return `hello ${ this.bonsai.tool.Models.list().length }`;

		}

	}

	definePlugin( { id: 'hello', operations: typed( [ Hello ], { 'hello.say': [ { name: 'name', type: 'string', default: 'world' } ] } ), tools: { Greeter }, setup: ( b ) => b.signals.on( 'ready', () => {} ) } );
	const blank = tool.Project.blank( 'A' );
	void tool.Aggregate.tree( blank );
	// @ts-expect-error: Assembly is now Aggregate
	void bonsai.tool.Assembly;
	await bonsai.ops.run( 'view.fit' );

	const fake = fakeTools( { Viewer: { api: () => null } } );
	await testOperation( Hello, { name: 'you' }, { tool: fake } ).catch( ( error: BonsaiError ) => error.code );
	void fake.calls.length;
	void fakeTools( {}, { fallback: anything } );

}

// The UI follows the state: plugin working state and typed signals.
declare const live: Bonsai;
live.plugins.setContext<{ active: number }>( 'mine', ( { active } ) => ( { active: active + 1 } ) );
const models: number = live.context.get().models.length;
live.signals.on( 'modelLoaded', ( { modelId } ) => modelId.toUpperCase() );
// @ts-expect-error: the session has no services; the work is in bonsai.tool
void live.models;
const opened: string[] = ( await live.tool.Federation.open( 'a.ifc' ) ).modelIds;
void opened;
// @ts-expect-error: a state change is not a signal
live.signals.on( 'objectPicked', () => {} );
void models;
