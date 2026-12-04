// This file was generated with the assistance of an AI coding tool.
//
// The catalog: every operation, by id. A domain's entries load the first
// time one of them is asked for, with the domain.
//
//   await run( project, 'object.setColor', { color: '#ff0000' } );
//   const tools = await agentTools( project );       // JSON Schema for an agent
//   await callTool( project, 'object_setColor', { color: '#ff0000' } );
//
// A plugin adds its own with addOperations( project, operations ).

import { bonsaiError, errorData, toBonsaiError } from '../project/errors.js';
import type { ErrorData } from '../project/errors.js';
import type { Project, UndoHooks } from '../project/types.js';
import history from './history.js';
import type { Operation, RunContext } from './operation.js';
import { checkArguments, objectSchema } from './params.js';
import type { JsonSchema } from './params.js';

type Entries = { default: readonly Operation[] };

const model = (): Promise<Entries> => import( '../model/operations.js' );
const object = (): Promise<Entries> => import( '../object/operations.js' );
const view = (): Promise<Entries> => import( '../view/operations.js' );

// The operations of each id prefix, loaded on first use. Three domains
// hold them: model (model.*, project.*), object, and view (view.*,
// viewpoint.*, scene.*, pointer.*, measure.*, preferences.*).
export const DOMAIN_CATALOGS: Readonly<Record<string, () => Promise<Entries>>> = Object.freeze( {
	measure: view,
	model,
	object,
	pointer: view,
	preferences: view,
	project: model,
	scene: view,
	view,
	viewpoint: view,
} );

const KEY = 'catalog';

// The operations a plugin added to this project, by id.
function extrasOf( project: Project ): Map<string, Operation> {

	let extras = project.attached.get( KEY ) as Map<string, Operation> | undefined;
	if ( ! extras ) project.attached.set( KEY, extras = new Map() );
	return extras;

}

// Adds operations to the catalog of a project. Returns the function that
// takes them out.
export function addOperations( project: Project, operations: readonly Operation[] ): () => void {

	const extras = extrasOf( project );
	for ( const operation of operations ) {

		if ( extras.has( operation.id ) ) throw new Error( `addOperations: "${ operation.id }" is added twice` );
		extras.set( operation.id, operation );

	}

	return () => {

		for ( const operation of operations ) if ( extras.get( operation.id ) === operation ) extras.delete( operation.id );

	};

}

// Every operation, sorted by id. Loads every domain.
export async function listOperations( project: Project ): Promise<Operation[]> {

	const loaded = await Promise.all( [ ...new Set( Object.values( DOMAIN_CATALOGS ) ) ].map( ( load ) => load() ) );
	const all = new Map<string, Operation>();
	for ( const operation of [ ...history, ...loaded.flatMap( ( entries ) => entries.default ), ...extrasOf( project ).values() ] ) all.set( operation.id, operation );
	return [ ...all.values() ].sort( ( a, b ) => a.id.localeCompare( b.id ) );

}

// The operation with this id, or null. Loads its domain only.
export async function findOperation( project: Project, id: string ): Promise<Operation | null> {

	const extra = extrasOf( project ).get( id );
	if ( extra ) return extra;
	const domain = String( id ).split( '.' )[ 0 ]!;
	const entries = domain === 'history' ? history : ( await DOMAIN_CATALOGS[ domain ]?.() )?.default ?? [];
	return entries.find( ( operation ) => operation.id === id ) ?? null;

}

// Runs an operation: checks the arguments and fills their defaults, asks
// whether it can run, and runs it. An undoable one is one undo step when
// undo is attached, unless `step` is false.
export async function runOperation( project: Project, operation: Operation, args: Record<string, unknown> = {}, { signal, step = true }: RunContext & { step?: boolean } = {} ): Promise<unknown> {

	try {

		const values = checkArguments( operation.params, args, operation.id );
		const available = operation.available( project );
		if ( available !== true ) throw bonsaiError( 'NOT_ALLOWED', available || 'not available now' );
		if ( signal?.aborted ) throw bonsaiError( 'ABORTED', `${ operation.id } was cancelled` );
		const undo = project.attached.get( 'undo' ) as UndoHooks | undefined;
		const go = () => operation.run( project, values, { signal } );
		return await ( step && operation.undoable && undo ? undo.step( operation.label, go ) : go() );

	} catch ( error ) {

		throw toBonsaiError( error, operation.id );

	}

}

// Runs an operation by id. Rejects with a BonsaiError: UNKNOWN_OPERATION,
// INVALID_ARGUMENT, NOT_ALLOWED, or what the operation threw.
export async function run( project: Project, id: string, args: Record<string, unknown> = {}, context: RunContext = {} ): Promise<unknown> {

	const operation = await findOperation( project, id ).catch( ( error: unknown ) => {

		throw toBonsaiError( error, id );

	} );
	if ( ! operation ) throw bonsaiError( 'UNKNOWN_OPERATION', `no operation "${ id }"`, { operation: id } );
	return runOperation( project, operation, args, context );

}

export interface OperationInfo {
	id: string;
	label: string;
	description: string;
	kind: 'action' | 'query';
	undoable: boolean;
	params: JsonSchema;
}

// What each operation is, in plain data: for a reference, a terminal, a log.
export async function describeOperations( project: Project ): Promise<OperationInfo[]> {

	return ( await listOperations( project ) ).map( ( { id, label, description, kind, undoable, params } ) => ( { id, label, description, kind, undoable, params: objectSchema( params ) } ) );

}

export interface AgentTool {
	// domain_verb: an agent tool name cannot have a dot
	name: string;
	operation: string;
	description: string;
	inputSchema: JsonSchema;
}

// The operations as tools for an agent. Those that take a File are left out.
export async function agentTools( project: Project ): Promise<AgentTool[]> {

	return ( await listOperations( project ) )
		.filter( ( operation ) => ! Object.values( operation.params ).some( ( param ) => param.type === 'file' ) )
		.map( ( operation ) => ( {
			name: operation.id.replace( '.', '_' ),
			operation: operation.id,
			description: operation.description || operation.label,
			inputSchema: objectSchema( operation.params ),
		} ) );

}

export type ToolResult = { ok: true, result: unknown } | { ok: false, error: ErrorData };

// Runs a tool for an agent, which reads JSON and cannot catch: never throws.
export async function callTool( project: Project, name: string, args: Record<string, unknown> = {} ): Promise<ToolResult> {

	try {

		return { ok: true, result: await run( project, String( name ).replace( '_', '.' ), args ) };

	} catch ( error ) {

		return { ok: false, error: errorData( toBonsaiError( error, String( name ) ) ) };

	}

}
