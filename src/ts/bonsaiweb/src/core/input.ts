// This file was generated with the assistance of an AI coding tool.

/** What an action needs, in the words of JSON Schema: Claude and MCP read the same form. */
export interface Field { type: 'string' | 'number' | 'boolean' | 'array'; description: string; optional?: true; enum?: readonly string[]; items?: { type: 'string' | 'number' }; minItems?: number; maxItems?: number }
export type Fields = Record<string, Field>;

/** A place on the storey, in metres. */
export const point = ( description: string ): Field => ( { type: 'array', items: { type: 'number' }, minItems: 2, maxItems: 2, description: `${ description }, as [ x, y ] in metres` } );
export const point3 = ( description: string ): Field => ( { type: 'array', items: { type: 'number' }, minItems: 3, maxItems: 3, description: `${ description }, as [ x, y, z ]` } );
export const points = ( description: string ): Field => ( { type: 'array', items: { type: 'number' }, minItems: 6, description: `${ description }, as [ x1, y1, x2, y2, … ] in metres` } );
export const texts = ( description: string ): Field => ( { type: 'array', items: { type: 'string' }, description } );
export const choice = ( description: string, options: readonly string[] ): Field => ( { type: 'string', enum: options, description } );
export const text = ( description: string ): Field => ( { type: 'string', description } );
export const number = ( description: string ): Field => ( { type: 'number', description } );
export const yesNo = ( description: string ): Field => ( { type: 'boolean', description } );
export const maybe = ( field: Field ): Field => ( { ...field, optional: true } );

const isA = ( type: string, value: unknown ) => type === 'number' ? Number.isFinite( value ) : typeof value === type;

/** Stops a wrong input before it reaches the file. The words are for the one who called: a person, a script or an AI. */
export function check( fields: Fields, input: Record<string, unknown> ): void {

	for ( const name of Object.keys( input ) ) if ( ! fields[ name ] ) throw new Error( `there is no "${ name }" here, only: ${ Object.keys( fields ).join( ', ' ) || 'nothing' }` );
	for ( const [ name, { type, description, optional, enum: options, items, minItems = 0, maxItems = Infinity } ] of Object.entries( fields ) ) {

		const value = input[ name ];
		if ( value === undefined && optional ) continue;
		const isRight = type === 'array' ? Array.isArray( value ) && value.length >= minItems && value.length <= maxItems && value.every( ( item ) => isA( items!.type, item ) ) : isA( type, value ) && ( ! options || options.includes( value as string ) );
		if ( ! isRight ) throw new Error( `"${ name }" is ${ JSON.stringify( value ) }, but it has to be: ${ description }${ options ? `, one of ${ options.join( ', ' ) }` : '' }` );

	}

}
