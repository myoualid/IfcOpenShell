// This file was generated with the assistance of an AI coding tool.
//
// Brings the models of a project up to date with each other. A file of costs,
// tasks or structural members has stand-ins for the elements that it takes from
// other models (see ifcopenshell/toolkit/sync). This script goes through all
// files of an .ifcfed project, says what was added, changed and deleted in the
// models that they link, and writes the new quantities when you ask for it.
//
//   npm run sync -- house.ifcfed                      only says what changed
//   npm run sync -- house.ifcfed --write              also updates the files
//   npm run sync -- house.ifcfed --measure            calculates the quantities of the linked models first, from their shapes
//   npm run sync -- house.ifcfed --since last-month   also finds new shapes, properties and types, against the older files in that folder
//
// Without --write it ends with code 1 when a file is behind, so a check in
// GitHub Actions can stop there.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { init, open } from 'ifcopenshell';
import { listCostItems, scheduleTotal } from 'ifcopenshell/toolkit/cost';
import { readIfcfed } from 'ifcopenshell/toolkit/federation';
import { editQtos, IFC4QtoBaseQuantities, IFC4X3QtoBaseQuantities, quantify } from 'ifcopenshell/toolkit/quantify';
import { compareLinks, listLinks, syncLinks } from 'ifcopenshell/toolkit/sync';

const { values: { write, measure, since }, positionals: [ path ] } = parseArgs( { allowPositionals: true, options: { write: { type: 'boolean' }, measure: { type: 'boolean' }, since: { type: 'string' } } } );
if ( ! path ) throw new Error( 'Give the .ifcfed file: npm run sync -- house.ifcfed' );

const runtime = await init();
const files = new Map(); // path → file, each one opened once
/** Opens an IFC file, with the plugins that its schema needs. */
async function read( path ) {

	if ( files.has( path ) ) return files.get( path );
	const bytes = readFileSync( path );
	const name = bytes.subarray( 0, 4096 ).toString().match( /FILE_SCHEMA\s*\(\s*\(\s*'(\w+)'/i )[ 1 ].toLowerCase();
	const schema = name.startsWith( 'ifc4x3' ) ? 'ifc4x3_add2' : name;
	const wanted = [ [ 'schema', schema ], [ 'mapping', schema ], ...measure || since ? [ [ 'kernel', 'manifold' ] ] : [] ];
	for ( const [ kind, id ] of wanted ) if ( ! runtime.loadedPlugins().includes( `${ kind }:${ id }` ) ) await runtime.loadPlugin( kind, id );
	files.set( path, open( bytes, basename( path ) ) );
	return files.get( path );

}

const folder = dirname( resolve( path ) );
const { federation, warnings } = readIfcfed( readFileSync( path, 'utf8' ) );
for ( const warning of warnings ) console.warn( warning );
const models = federation.models.filter( ( { source } ) => source.connector === 'local' ).map( ( { id, display_name: name, source } ) => ( { id, name, path: resolve( folder, source.path ) } ) );
const measured = new Set();
let behind = 0;
for ( const model of models ) {

	if ( ! existsSync( model.path ) ) {

		console.warn( `${ model.name }: ${ model.path } is not there` );
		continue;

	}

	const file = await read( model.path );
	const totals = () => file.byType( 'IfcCostSchedule' ).filter( ( schedule ) => listCostItems( schedule ).length ).map( ( schedule ) => [ schedule.Name, scheduleTotal( schedule ) ] );
	const before = new Map( totals() );
	let count = 0;
	for ( const link of listLinks( file ) ) {

		// the id is that of the project; a link that Bonsai made has only the path
		const from = models.find( ( { id } ) => id === link.id )?.path ?? resolve( dirname( model.path ), link.path );
		if ( ! existsSync( from ) ) {

			console.warn( `${ model.name }: ${ from } is not there, so its elements stay as they are` );
			continue;

		}

		const source = await read( from );
		if ( measure && ! measured.has( source ) ) {

			// in memory only: the file of the other model does not change
			editQtos( source, quantify( source, source.byType( 'IfcElement' ), source.schemaIdentifier().startsWith( 'IFC4X3' ) ? IFC4X3QtoBaseQuantities : IFC4QtoBaseQuantities ) );
			measured.add( source );

		}

		const older = since && join( since, basename( from ) );
		const { changes, unlinked } = compareLinks( file, link, source, { since: older && existsSync( older ) ? await read( resolve( older ) ) : undefined } );
		console.log( `\n${ model.name } ← ${ link.name }: ${ changes.length } changes, ${ link.elements.length } elements used, ${ unlinked.length } not used` );
		for ( const { change, name, ifcClass, quantities, attributes, moved, since: news, usedBy, joins, leaves } of changes ) {

			const what = [
				...[ ...Object.entries( quantities ), ...Object.entries( attributes ) ].map( ( [ key, [ old, now ] ] ) => `${ key } ${ [ old, now ].map( ( value ) => typeof value === 'number' ? Number( value.toFixed( 3 ) ) : value ).join( ' → ' ) }` ),
				...moved === undefined ? [] : [ moved ? `moved ${ moved.toFixed( 3 ) } m` : 'turned' ], ...Object.keys( news ?? {} ).map( ( key ) => key.replace( '_', ' ' ) ),
				...joins.map( ( user ) => `joins ${ user.name }` ), ...leaves.map( ( user ) => `leaves ${ user.name }` ),
			];
			console.log( `  ${ { added: '+', changed: '~', deleted: '-' }[ change ] } ${ name || ifcClass }${ usedBy.length ? ` (${ usedBy.map( ( user ) => user.name || user.ifcClass ).join( ', ' ) })` : '' }${ change === 'deleted' ? '' : `: ${ what.join( ', ' ) }` }` );

		}

		if ( write && changes.length ) syncLinks( file, link, source, changes );
		count += changes.length;

	}

	behind += count;
	if ( ! write || ! count ) continue;
	writeFileSync( model.path, file.toString() );
	console.log( `${ model.path } is up to date` );
	for ( const [ name, total ] of totals() ) if ( total !== before.get( name ) ) console.log( `${ name }: ${ before.get( name )?.toFixed( 2 ) } → ${ total.toFixed( 2 ) }` );

}

if ( ! behind ) console.log( 'Everything is up to date' );
else if ( ! write ) process.exitCode = 1;
