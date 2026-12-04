// This file was generated with the assistance of an AI coding tool.
//
// The arguments of an operation, written once: the runtime check, the
// TypeScript type and the agent's JSON Schema all come from them.
//
//   params: {
//       ids: p.ids().optional().describe( 'objectIds or GlobalIds; the selection by default' ),
//       color: p.color(),
//       hidden: p.boolean().default( true ),
//   }
//
// In the run function, `ids` is Ids | undefined, `color` a string and
// `hidden` a boolean.

import { bonsaiError } from '../project/errors.js';

export type ParamType = 'string' | 'number' | 'boolean' | 'color' | 'ids' | 'enum' | 'object' | 'array' | 'file' | 'unknown';

// `In` is what a caller may pass, `Out` what the run function gets.
export interface Param<In = unknown, Out = In> {
	readonly type: ParamType;
	readonly required: boolean;
	readonly fallback: Out | undefined;
	readonly description: string;
	readonly values?: readonly string[];
	readonly fields?: Params;
	readonly item?: Param;
	// the types only
	readonly __in?: In;
	readonly __out?: Out;
	optional(): Param<In | undefined, Out | undefined>;
	default( value: Out ): Param<In | undefined, Out>;
	describe( text: string ): Param<In, Out>;
}

export type Params = Record<string, Param>;

type InOf<P> = P extends Param<infer I, unknown> ? I : never;
type OutOf<P> = P extends Param<unknown, infer O> ? O : never;
type OptionalKeys<P extends Params> = { [ K in keyof P ]: undefined extends InOf<P[ K ]> ? K : never }[ keyof P ];
type RequiredKeys<P extends Params> = Exclude<keyof P, OptionalKeys<P>>;

type Flat<T> = { [ K in keyof T ]: T[ K ] } & {};

// The arguments a caller passes.
export type Input<P extends Params> = Flat<{ [ K in RequiredKeys<P> ]: InOf<P[ K ]> } & { [ K in OptionalKeys<P> ]?: InOf<P[ K ]> }>;

// The arguments the run function gets: the defaults filled in.
export type Values<P extends Params> = { [ K in keyof P ]: OutOf<P[ K ]> };

interface Data {
	type: ParamType;
	required: boolean;
	fallback: unknown;
	description: string;
	values?: readonly string[];
	fields?: Params;
	item?: Param;
}

function make<T>( data: Data ): Param<T> {

	return {
		...data,
		optional: () => make( { ...data, required: false } ),
		default: ( value ) => make( { ...data, required: false, fallback: value } ),
		describe: ( text ) => make( { ...data, description: text } ),
	} as Param<T>;

}

const base = ( type: ParamType, extra: Partial<Data> = {} ): Data => ( { type, required: true, fallback: undefined, description: '', ...extra } );

type IdList = number | string | { objectId?: number, guid?: string } | Array<number | string | { objectId?: number, guid?: string }>;

export const p = Object.freeze( {
	string: (): Param<string> => make( base( 'string' ) ),
	number: (): Param<number> => make( base( 'number' ) ),
	boolean: (): Param<boolean> => make( base( 'boolean' ) ),
	// #rrggbb
	color: (): Param<string> => make( base( 'color' ) ),
	// viewer objectIds, GlobalIds or picks; one or a list
	ids: (): Param<IdList> => make( base( 'ids' ) ),
	enum: <const V extends readonly string[]>( values: V ): Param<V[ number ]> => make( base( 'enum', { values } ) ),
	object: <F extends Params = Record<string, never>>( fields?: F ): Param<keyof F extends never ? Record<string, unknown> : Input<F>> => make( base( 'object', { fields } ) ),
	array: <T = unknown>( item?: Param<T> ): Param<T[]> => make( base( 'array', { item: item as Param | undefined } ) ),
	// a File, a Blob or a URL: no agent tool takes one
	file: (): Param<( Blob & { name: string } ) | string> => make( base( 'file' ) ),
	unknown: (): Param<unknown> => make( base( 'unknown' ) ),
} );

const isPlain = ( value: unknown ): value is Record<string, unknown> => !! value && typeof value === 'object' && ! Array.isArray( value );

const isId = ( value: unknown ): boolean => typeof value === 'number' || typeof value === 'string' || ( isPlain( value ) && ( 'objectId' in value || 'guid' in value ) );

// What is wrong with a value, or null.
function problemOf( param: Param, value: unknown, path: string ): string | null {

	switch ( param.type ) {

		case 'string': return typeof value === 'string' ? null : `${ path } is a string`;
		case 'number': return typeof value === 'number' && Number.isFinite( value ) ? null : `${ path } is a number`;
		case 'boolean': return typeof value === 'boolean' ? null : `${ path } is true or false`;
		case 'color': return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test( value ) ? null : `${ path } is a colour, #rrggbb`;
		case 'ids': return isId( value ) || ( Array.isArray( value ) && value.every( isId ) ) ? null : `${ path } is objectIds or GlobalIds`;
		case 'enum': return param.values!.includes( value as string ) ? null : `${ path } is one of ${ param.values!.join( ', ' ) }`;
		case 'file': return ( typeof Blob !== 'undefined' && value instanceof Blob ) || ( typeof value === 'string' && !! value ) ? null : `${ path } is a File or a URL`;
		case 'array': {

			if ( ! Array.isArray( value ) ) return `${ path } is a list`;
			if ( ! param.item ) return null;
			for ( const [ index, item ] of value.entries() ) {

				const problem = problemOf( param.item, item, `${ path }[${ index }]` );
				if ( problem ) return problem;

			}

			return null;

		}

		case 'object': {

			if ( ! isPlain( value ) ) return `${ path } is an object`;
			return param.fields ? problemsOf( param.fields, value, `${ path }.` )[ 0 ] ?? null : null;

		}

		default: return null;

	}

}

function problemsOf( params: Params, args: Record<string, unknown>, prefix = '' ): string[] {

	const problems: string[] = [];
	for ( const [ name, param ] of Object.entries( params ) ) {

		const value = args[ name ];
		if ( value === undefined || ( value === null && ! param.required ) ) {

			if ( param.required ) problems.push( `missing argument: ${ prefix }${ name }` );
			continue;

		}

		const problem = problemOf( param, value, `${ prefix }${ name }` );
		if ( problem ) problems.push( problem );

	}

	return problems;

}

// The arguments checked, with the defaults filled in. Throws
// INVALID_ARGUMENT with every problem found.
export function checkArguments<P extends Params>( params: P, args: unknown, operation: string | null = null ): Values<P> {

	const names = Object.keys( params );
	if ( ! isPlain( args ) ) throw bonsaiError( 'INVALID_ARGUMENT', `takes named arguments: { ${ names.join( ', ' ) } }`, { operation } );
	const unknown = Object.keys( args ).filter( ( key ) => args[ key ] !== undefined && ! names.includes( key ) );
	const problems = [ ...( unknown.length ? [ `unknown argument: ${ unknown.join( ', ' ) }` ] : [] ), ...problemsOf( params, args ) ];
	if ( problems.length ) throw bonsaiError( 'INVALID_ARGUMENT', problems.join( '; ' ), { operation } );
	const values: Record<string, unknown> = {};
	for ( const [ name, param ] of Object.entries( params ) ) values[ name ] = args[ name ] ?? structuredClone( param.fallback );
	return values as Values<P>;

}

export type JsonSchema = Record<string, unknown>;

export function schemaOf( param: Param ): JsonSchema {

	const schema: JsonSchema = {};
	switch ( param.type ) {

		case 'string': schema.type = 'string'; break;
		case 'number': schema.type = 'number'; break;
		case 'boolean': schema.type = 'boolean'; break;
		case 'color': Object.assign( schema, { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' } ); break;
		case 'ids': Object.assign( schema, { type: 'array', items: { type: [ 'number', 'string' ] } } ); break;
		case 'enum': Object.assign( schema, { type: 'string', enum: [ ...param.values! ] } ); break;
		case 'array': Object.assign( schema, { type: 'array' }, param.item ? { items: schemaOf( param.item ) } : {} ); break;
		case 'object': Object.assign( schema, param.fields ? objectSchema( param.fields ) : { type: 'object' } ); break;
		case 'file': Object.assign( schema, { type: 'string', description: 'a URL' } ); break;
		default: break;

	}

	if ( param.description ) schema.description = param.description;
	if ( param.fallback !== undefined ) schema.default = param.fallback;
	return schema;

}

// The JSON Schema of named arguments.
export function objectSchema( params: Params ): JsonSchema {

	const entries = Object.entries( params );
	return {
		type: 'object',
		properties: Object.fromEntries( entries.map( ( [ name, param ] ) => [ name, schemaOf( param ) ] ) ),
		required: entries.filter( ( [ , param ] ) => param.required ).map( ( [ name ] ) => name ),
	};

}
