// This file was generated with the assistance of an AI coding tool.
//
// A project on disk is a bag of named files:
//
//   Site.ifcfed               saved.federation (ifcfed/1)
//   Site.bonsaiweb.json       the rest of the saved branch (bonsaiweb/1)
//   ARC.ifc, ARC.ifcview      the models, at the paths the .ifcfed names
//
// BonsaiViewer reads the .ifcfed and ignores the .json; it writes the
// .ifcfed from its own fields, so nothing of ours goes inside it.
//
//   readProjectFiles( entries )        → { saved, files, warnings, fedPath }
//   writeProjectFiles( saved, payload ) → { stem, files, warnings, saved }

import { basename, ifcPathFor, lookupFile, normalizeRelativePath, sidecarPath } from '../paths.js';
import { SAVED_SCHEMA, blankSaved } from '../saved.js';
import type { Federation, ObjectState, Saved, View } from '../types.js';
import { bagFromEntries, bytesOf, parseIfcfed, serializeIfcfed, textOf } from './ifcfed.js';
import type { FileEntry } from './ifcfed.js';
import type { ZipFile } from './zip.js';

type Json = Record<string, unknown>;

/** The bytes of one model: its IFC file and its .ifcview, either may be null. */
export interface ModelPayload {
	ifc: ZipFile | null;
	view: ZipFile | null;
}

const sidecarJsonPath = ( fedPath: string ): string => fedPath.replace( /\.ifcfed$/i, '.bonsaiweb.json' );
const isObject = ( value: unknown ): value is Json => !! value && typeof value === 'object' && ! Array.isArray( value );

// Migrations of the .bonsaiweb.json, by the version they upgrade from.
const MIGRATIONS: Record<number, ( root: Json ) => Json> = {};

function readExtras( text: string, warnings: string[] ): Json {

	let root: unknown;
	try {

		root = JSON.parse( text );

	} catch ( error ) {

		warnings.push( `Ignoring malformed .bonsaiweb.json: ${ ( error as Error ).message }` );
		return {};

	}

	if ( ! isObject( root ) ) return {};
	let json = root;
	if ( json.schema !== SAVED_SCHEMA ) {

		let version = Number( String( json.schema ?? '' ).split( '/' )[ 1 ] );
		for ( let migrate = MIGRATIONS[ version ]; migrate; migrate = MIGRATIONS[ ++ version ] ) json = migrate( json );
		if ( json.schema !== SAVED_SCHEMA ) warnings.push( `Unknown schema '${ String( json.schema ?? '' ) }' in .bonsaiweb.json (expected '${ SAVED_SCHEMA }'); loading what is known.` );

	}

	return json;

}

function readObjects( value: unknown, ids: Set<string> ): Record<string, ObjectState> {

	const objects: Record<string, ObjectState> = {};
	if ( ! isObject( value ) ) return objects;
	for ( const [ modelId, entry ] of Object.entries( value ) ) {

		if ( ! ids.has( modelId ) || ! isObject( entry ) ) continue;
		objects[ modelId ] = {
			base: entry.base === 'hidden' ? 'hidden' : 'shown',
			except: Array.isArray( entry.except ) ? entry.except.filter( ( guid ): guid is string => typeof guid === 'string' ) : [],
			colors: isObject( entry.colors ) ? entry.colors as Record<string, string[]> : {},
		};

	}

	return objects;

}

/**
 * The saved branch and the model files of a bag. Throws when the bag has no
 * .ifcfed, or more than one.
 */
export function readProjectFiles( entries: Iterable<FileEntry>, label = 'project' ): { saved: Saved, files: Map<string, Uint8Array>, warnings: string[], fedPath: string } {

	const bag = bagFromEntries( entries );
	if ( bag.projects.length === 0 ) throw new Error( `${ label } has no .ifcfed` );
	if ( bag.projects.length > 1 ) throw new Error( `${ label } has more than one .ifcfed: ${ bag.projects.join( ', ' ) }` );

	const fedPath = bag.projects[ 0 ]!;
	const parsed = parseIfcfed( textOf( bag.files.get( fedPath )! ) );
	const warnings = [ ...parsed.warnings ];
	const federation = parsed.federation;
	if ( ! federation.name ) federation.name = basename( fedPath ).replace( /\.ifcfed$/i, '' );

	const saved: Saved = { ...blankSaved(), federation };
	const extras = lookupFile( bag.files, sidecarJsonPath( fedPath ) );
	if ( extras ) {

		const root = readExtras( textOf( extras.bytes ), warnings );
		const ids = new Set( federation.models.map( ( model ) => model.id ) );
		if ( Array.isArray( root.views ) ) saved.views = root.views.filter( ( view ): view is View => isObject( view ) && !! view.id && isObject( view.camera ) );
		saved.objects = readObjects( root.objects, ids );
		if ( isObject( root.render ) ) saved.render = { ...saved.render, ...root.render };
		if ( root.sections ) saved.sections = root.sections;
		if ( isObject( root.plugins ) ) saved.plugins = root.plugins;

	}

	return { saved, files: bag.files, warnings, fedPath };

}

// The .bonsaiweb.json text: the saved branch without its federation.
function serializeExtras( saved: Saved ): string {

	const objects: Record<string, ObjectState> = {};
	for ( const [ modelId, entry ] of Object.entries( saved.objects ) ) {

		if ( entry.base === 'shown' && ! entry.except.length && ! Object.keys( entry.colors ).length ) continue;
		objects[ modelId ] = entry;

	}

	return JSON.stringify( {
		schema: SAVED_SCHEMA,
		views: saved.views,
		objects,
		render: saved.render,
		sections: saved.sections,
		plugins: saved.plugins,
	}, null, 2 );

}

// A free path: the same name in a folder named after the model when taken.
function uniquePath( path: string, id: string, used: Set<string> ): string {

	const name = normalizeRelativePath( path ) || 'model.ifc';
	if ( ! used.has( name.toLowerCase() ) ) {

		used.add( name.toLowerCase() );
		return name;

	}

	const cut = name.lastIndexOf( '/' );
	const next = `${ name.slice( 0, cut + 1 ) }${ id }/${ name.slice( cut + 1 ) }`;
	used.add( next.toLowerCase() );
	return next;

}

function projectStem( federation: Federation ): string {

	const name = federation.name.trim() || 'project';
	return basename( name ).replace( /\.(ifcfed|zip)$/i, '' ) || 'project';

}

// The model files, and a copy of the federation whose paths are their names.
// A model with no bytes stays in the .ifcfed and has no file.
function modelFiles( input: Federation, payload: Map<string, ModelPayload> ): { federation: Federation, files: ZipFile[], warnings: string[] } {

	const federation = structuredClone( input );
	const warnings: string[] = [];
	const used = new Set<string>();
	const files: ZipFile[] = [];
	for ( const model of federation.models ) {

		if ( model.connector !== 'local' ) continue;
		const row = payload.get( model.id );
		const ifc = row?.ifc?.data ? row.ifc : null;
		const view = row?.view?.data ? row.view : null;
		if ( ! ifc && ! view ) {

			warnings.push( `${ model.displayName || model.path }: no bytes; kept in the project only.` );
			continue;

		}

		let path = model.path;
		if ( ifc && ( /\.ifcview$/i.test( path ) || ! /\.ifc$/i.test( path ) ) ) path = ifcPathFor( ifc.name || path );
		else if ( ! ifc && view ) path = sidecarPath( path ) || view.name || path;
		path = uniquePath( path, model.id, used );
		if ( model.displayName === basename( model.path ) && path !== model.path ) model.displayName = basename( path );
		model.path = path;

		if ( ifc ) files.push( { name: path, data: ifc.data } );
		if ( ! view ) continue;
		if ( ! ifc ) {

			files.push( { name: path, data: view.data } );
			continue;

		}

		let viewName = sidecarPath( path ) || view.name;
		if ( used.has( viewName.toLowerCase() ) ) viewName = uniquePath( viewName, model.id, used );
		else used.add( viewName.toLowerCase() );
		files.push( { name: viewName, data: view.data } );

	}

	return { federation, files, warnings };

}

/**
 * The files of a project. The returned `saved` has the model paths the
 * written .ifcfed uses; the given one is not changed.
 */
export function writeProjectFiles( input: Saved, payload: Map<string, ModelPayload>, now = new Date().toISOString() ): { stem: string, files: ZipFile[], warnings: string[], saved: Saved } {

	const models = modelFiles( input.federation, payload );
	const stem = projectStem( models.federation );
	if ( ! models.federation.name ) models.federation.name = stem;
	const saved: Saved = { ...input, federation: models.federation };
	const fedPath = `${ stem }.ifcfed`;
	return {
		stem,
		warnings: models.warnings,
		saved,
		files: [
			{ name: fedPath, data: bytesOf( serializeIfcfed( saved.federation, now ) ) },
			{ name: sidecarJsonPath( fedPath ), data: bytesOf( serializeExtras( saved ) ) },
			...models.files,
		],
	};

}
