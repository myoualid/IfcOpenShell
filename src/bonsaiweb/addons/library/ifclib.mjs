#!/usr/bin/env node
// This file was generated with the assistance of an AI coding tool.
//
// ifclib: the IFC Library Editor from the command line, on the same core as
// Bonsai Web's Library work mode (addons/library/core). Every command of the library
// is available; mutating ones need -o to write the result.
//
//   ifclib commands                                   list the commands and their arguments
//   ifclib new -o lib.ifc [--units MILLIMETERS]       an empty library
//   ifclib run lib.ifc overview                       any command; prints JSON
//   ifclib run lib.ifc type.create '{"ifcClass":"IfcWallType","name":"W200"}' -o lib.ifc
//   ifclib batch lib.ifc script.json -o out.ifc      [{ "command": "...", "args": {...}, "as": "$wall" }, …]
//   ifclib validate lib.ifc                           exit code 1 when there are errors
//   ifclib import project.ifc lib.ifc -o out.ifc [--guids a,b]
//   ifclib diff ours.ifc theirs.ifc
//   ifclib equipment lib.ifc skip.equipment.json -o lib.ifc [--catalogue]
//   ifclib catalogue lib.ifc <type id> -o lib.ifc     build the catalogue types of a parametric type
//
// In a batch, "as" names a result and "$name" (or "$name.id") in later args
// refers to it, so a script can create a material and then use it.

/* global process */

import { readFile, writeFile } from 'node:fs/promises';

import { COMMANDS, LibraryDocument } from './core/index.js';

function usage( code = 0 ) {

	process.stdout.write( [
		'ifclib — IFC Library Editor (headless)',
		'',
		'  ifclib commands',
		'  ifclib new -o lib.ifc [--units METERS|MILLIMETERS] [--schema IFC4|IFC2X3|IFC4X3] [--name Library]',
		'  ifclib run <file.ifc> <command> [json args] [-o out.ifc]',
		'  ifclib batch <file.ifc> <script.json> [-o out.ifc]',
		'  ifclib validate <file.ifc>',
		'  ifclib import <target.ifc> <library.ifc> -o out.ifc [--guids a,b,c]',
		'  ifclib diff <ours.ifc> <theirs.ifc>',
		'  ifclib equipment <file.ifc> <x.equipment.json> -o out.ifc [--catalogue]',
		'  ifclib catalogue <file.ifc> <type id> -o out.ifc',
		'',
	].join( '\n' ) );
	process.exit( code );

}

function options( argv ) {

	const positional = [], flags = {};
	for ( let i = 0; i < argv.length; i ++ ) {

		const arg = argv[ i ];
		if ( arg === '-o' || arg === '--out' ) flags.out = argv[ ++ i ];
		else if ( arg.startsWith( '--' ) ) {

			const key = arg.slice( 2 );
			const next = argv[ i + 1 ];
			if ( next === undefined || next.startsWith( '-' ) ) flags[ key ] = true;
			else flags[ key ] = argv[ ++ i ];

		} else positional.push( arg );

	}

	return { positional, flags };

}

const print = ( value ) => process.stdout.write( ( typeof value === 'string' ? value : JSON.stringify( value, null, 2 ) ) + '\n' );

async function open( path ) {

	return LibraryDocument.open( await readFile( path, 'utf8' ), path.split( /[\\/]/ ).pop() );

}

async function save( doc, out ) {

	if ( ! out ) return;
	await writeFile( out, doc.toString() );
	process.stderr.write( `wrote ${ out }\n` );

}

function substitute( value, names ) {

	if ( typeof value === 'string' && value.startsWith( '$' ) ) {

		const [ name, ...path ] = value.slice( 1 ).split( '.' );
		if ( name in names ) return path.reduce( ( v, k ) => v?.[ k ], names[ name ] );

	}

	if ( Array.isArray( value ) ) return value.map( ( v ) => substitute( v, names ) );
	if ( value && typeof value === 'object' ) return Object.fromEntries( Object.entries( value ).map( ( [ k, v ] ) => [ k, substitute( v, names ) ] ) );
	return value;

}

async function main() {

	const [ verb, ...rest ] = process.argv.slice( 2 );
	const { positional, flags } = options( rest );
	switch ( verb ) {

		case undefined:
		case 'help':
		case '--help':
			return usage( 0 );
		case 'commands':
			return print( Object.entries( COMMANDS ).map( ( [ name, c ] ) => `${ c.mutates ? '*' : ' ' } ${ name.padEnd( 24 ) } ${ c.label }${ c.args ? '  ' + c.args : '' }` ).join( '\n' ) + '\n\n* changes the file (use -o)' );
		case 'new': {

			const doc = await LibraryDocument.create( { name: flags.name ?? 'Library', schema: flags.schema ?? 'IFC4', units: flags.units ?? 'METERS' } );
			return save( doc, flags.out ?? 'library.ifc' );

		}

		case 'run': {

			const [ file, command, json ] = positional;
			const doc = await open( file );
			print( await doc.run( command, json ? JSON.parse( json ) : {} ) );
			return save( doc, flags.out );

		}

		case 'batch': {

			const [ file, script ] = positional;
			const doc = await open( file );
			const steps = JSON.parse( await readFile( script, 'utf8' ) );
			const names = {};
			for ( const [ i, step ] of steps.entries() ) {

				const result = await doc.run( step.command, substitute( step.args ?? {}, names ) );
				if ( step.as ) names[ step.as.replace( /^\$/, '' ) ] = result;
				process.stderr.write( `${ i + 1 }/${ steps.length } ${ step.command }\n` );
				if ( step.print ) print( result );

			}

			return save( doc, flags.out );

		}

		case 'validate': {

			const doc = await open( positional[ 0 ] );
			const report = await doc.run( 'validate' );
			for ( const issue of report.issues ) print( `${ issue.severity.padEnd( 7 ) } ${ issue.code.padEnd( 22 ) } ${ issue.message }` );
			print( `${ report.counts.error } error(s), ${ report.counts.warning } warning(s), ${ report.counts.info } note(s)` );
			process.exitCode = report.ok ? 0 : 1;
			return;

		}

		case 'import': {

			const [ target, library ] = positional;
			const doc = await open( target );
			const guids = typeof flags.guids === 'string' ? flags.guids.split( ',' ) : null;
			print( await doc.run( 'assets.import', { library: await readFile( library, 'utf8' ), ...( guids ? { guids } : { all: true } ) } ) );
			return save( doc, flags.out );

		}

		case 'diff': {

			const [ ours, theirs ] = positional;
			const doc = await open( ours );
			return print( await doc.run( 'library.diff', { library: await readFile( theirs, 'utf8' ) } ) );

		}

		case 'equipment': {

			const [ file, json ] = positional;
			const doc = await open( file );
			print( await doc.run( 'equipment.import', { equipment: JSON.parse( await readFile( json, 'utf8' ) ), catalogue: Boolean( flags.catalogue ) } ) );
			return save( doc, flags.out );

		}

		case 'catalogue': {

			const [ file, type ] = positional;
			const doc = await open( file );
			print( await doc.run( 'catalogue.apply', { type: Number( type ) } ) );
			return save( doc, flags.out );

		}

		default:
			process.stderr.write( `Unknown command ${ verb }\n\n` );
			return usage( 2 );

	}

}

main().catch( ( error ) => {

	process.stderr.write( `ifclib: ${ error.message }\n` );
	process.exit( 1 );

} );
