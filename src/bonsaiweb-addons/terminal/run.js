// This file was generated with the assistance of an AI coding tool.

// Runs a terminal line against a session: a command line or JavaScript.

import { toExpression } from './commands.js';

const AsyncFunction = Object.getPrototypeOf( async function () {} ).constructor;

// `walls = …` or `let walls = …` at the top level of a terminal line.
const ASSIGNMENT = /^\s*(?:(?:let|const|var)\s+)?([A-Za-z_][\w$]*)\s*=(?![=>])\s*([\s\S]+)$/;

// Case-insensitive, so `view.setoverlay()` finds view.setOverlay.
function categoryProxy( category ) {

	return new Proxy( category, {
		get( target, key, receiver ) {

			if ( typeof key !== 'string' || key in target ) return Reflect.get( target, key, receiver );
			const lower = key.toLowerCase();
			const match = Object.keys( target ).find( ( name ) => name.toLowerCase() === lower );
			return match ? target[ match ] : undefined;

		},
	} );

}

// Positional arguments in parameter order, or one object of named ones.
function namedArgs( params, args ) {

	const [ first ] = args;
	const plain = args.length === 1 && first && typeof first === 'object' && ! Array.isArray( first ) && Object.getPrototypeOf( first ) === Object.prototype;
	if ( plain && Object.keys( first ).every( ( key ) => params.some( ( param ) => param.name === key ) ) ) return first;
	return Object.fromEntries( params.map( ( param, index ) => [ param.name, args[ index ] ] ).filter( ( [ , value ] ) => value !== undefined ) );

}

/**
 * The command domains by name, for the terminal: `viewer.setColor( $sel, '#f00' )`
 * and `viewer.setColor( { ids: $sel, color: '#f00' } )` both run object.setColor.
 * @param {object} bonsai
 */
export function commandCategories( bonsai ) {

	const categories = {};
	for ( const { id, params } of bonsai.ops.describe() ) {

		const [ category, verb ] = id.split( '.' );
		categories[ category ] ??= {};
		categories[ category ][ verb ] = ( ...args ) => bonsai.ops.run( id, namedArgs( params, args ) );

	}

	for ( const name of Object.keys( categories ) ) categories[ name ] = categoryProxy( categories[ name ] );
	return categories;

}

/**
 * Everything a terminal line sees: `bonsai`, the command domains, the
 * session's own variables, and `$sel` (selected ids), `$entity`, `$model`,
 * `$last` (the previous result).
 * @param {object} bonsai
 * @param {object} [vars] - the terminal session's variables
 */
export function commandScope( bonsai, vars = {} ) {

	return {
		...vars,
		bonsai,
		...commandCategories( bonsai ),
		$sel: bonsai.state.get().session.selection,
		$entity: bonsai.tool.Ifc.entity(),
		// The live file of the active object's model, or of the only model.
		$model: bonsai.tool.Ifc.get( bonsai.tool.Ifc.activePick()?.modelId ?? bonsai.tool.Ifc.only() ),
		$last: vars.$last,
	};

}

// A live ifcopenshell File or EntityInstance has no enumerable fields, so
// JSON.stringify would print `{}` and the terminal would look empty.
function describeIfcFile( value ) {

	if ( ! value || typeof value.schema !== 'function' || typeof value.byGuid !== 'function' ) return null;
	try {

		const schema = typeof value.schemaIdentifier === 'function' ? value.schemaIdentifier() : value.schema();
		return `IfcFile ${ schema }`;

	} catch {

		return 'IfcFile';

	}

}

function isIfcEntity( value ) {

	return !! value
		&& typeof value === 'object'
		&& typeof value.isA === 'function'
		&& typeof value.id === 'function'
		&& typeof value.get === 'function';

}

function entityLabel( entity ) {

	try {

		return `#${ entity.id() }=${ entity.isA() }`;

	} catch {

		return 'IfcEntity';

	}

}

// One level of attributes. Nested entities stay labels so a placement
// chain or an inverse cycle cannot blow the serializer.
function entitySnapshot( entity ) {

	const info = {};
	try {

		info.id = entity.id();
		info.type = entity.isA();

	} catch {

		return 'IfcEntity';

	}

	let names;
	try {

		names = entity.attributes?.() ?? [];

	} catch {

		return info;

	}

	for ( const name of names ) {

		try {

			info[ name ] = previewValue( entity.get( name ) );

		} catch {

			info[ name ] = null;

		}

	}

	return info;

}

function previewValue( value ) {

	if ( isIfcEntity( value ) ) return entityLabel( value );
	if ( Array.isArray( value ) ) return value.map( previewValue );
	if ( typeof value === 'bigint' ) return value.toString();
	return value;

}

function describeIfcValue( value ) {

	const fileLabel = describeIfcFile( value );
	if ( fileLabel ) return fileLabel;
	if ( typeof value === 'bigint' ) return value.toString();
	if ( isIfcEntity( value ) ) return entitySnapshot( value );
	return value;

}

/**
 * Run user-supplied JavaScript with commandScope in scope. As an expression,
 * a command line (`setStandardView TOP`) runs as its command. With
 * `vars`, a top-level `name = …` is kept there, and so is the last result.
 * @param {object} bonsai - the session
 * @param {string} code
 * @param {{ asExpression?: boolean, vars?: object }} [options]
 */
export async function runUserCode( bonsai, code, { asExpression = false, vars = null } = {} ) {

	const scope = commandScope( bonsai, vars ?? {} );
	let source = code;
	let target = null;

	if ( asExpression ) {

		const assignment = vars ? ASSIGNMENT.exec( code ) : null;
		const reserved = assignment && ( assignment[ 1 ] === 'bonsai' || Object.hasOwn( commandCategories( bonsai ), assignment[ 1 ] ) );
		if ( reserved ) return { success: false, error: `${ assignment[ 1 ] } is reserved and cannot be assigned`, value: undefined };
		if ( assignment ) {

			target = assignment[ 1 ];
			source = assignment[ 2 ];

		}

		const isVariable = ( name ) => Object.hasOwn( scope, name );
		source = toExpression( source, bonsai.ops.describe(), isVariable ) ?? source;

	}

	const body = asExpression ? `return (${ source })` : source;
	const names = Object.keys( scope );

	try {

		const fn = new AsyncFunction( ...names, body );
		const value = await fn( ...names.map( ( name ) => scope[ name ] ) );
		if ( vars ) {

			if ( target ) vars[ target ] = value;
			if ( value !== undefined ) vars.$last = value;

		}

		return { success: true, value };

	} catch ( err ) {

		// A failed command reads as `CODE: message`, the terminal's edge for a BonsaiError.
		const error = err?.code ? `${ err.code }: ${ err.message }` : err?.message ?? String( err );
		return { success: false, error, value: undefined };

	}

}

/**
 * Format the result of runUserCode as a display string.
 * @param {{ success: boolean, value?: any, error?: string }} result
 */
export function formatRunOutput( result ) {

	if ( ! result.success ) return result.error ?? 'Error';
	if ( result.value === undefined ) return '';

	const fileLabel = describeIfcFile( result.value );
	if ( fileLabel ) return fileLabel;

	try {

		return JSON.stringify( result.value, ( _key, value ) => describeIfcValue( value ), 2 );

	} catch {

		return String( result.value );

	}

}
