// This file was generated with the assistance of an AI coding tool.
//
// A context on disk is a bag of named files:
//
//   Site.ifcfed               the federation (ifcfed/1)
//   Site.bonsaiweb.json       the rest of the data, but the page facts (bonsaiweb/1)
//   ARC.ifc, ARC.ifcview      the models, at the paths the .ifcfed names
//
// BonsaiViewer reads the .ifcfed and ignores the .json; it writes the
// .ifcfed from its own fields, so nothing of ours goes inside it.

import { basename, ifcPathFor, lookupFile, normalizeRelativePath, sidecarPath } from '../paths.js';
import { PAGE_FACTS } from '../context.js';
import { DATA_SCHEMA, blankData } from '../data.js';
import type { ContextData, Federation, ObjectState, PageFact, View } from '../types.js';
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
	if ( json.schema !== DATA_SCHEMA ) {

		let version = Number( String( json.schema ?? '' ).split( '/' )[ 1 ] );
		for ( let migrate = MIGRATIONS[ version ]; migrate; migrate = MIGRATIONS[ ++ version ] ) json = migrate( json );
		if ( json.schema !== DATA_SCHEMA ) warnings.push( `Unknown schema '${ String( json.schema ?? '' ) }' in .bonsaiweb.json (expected '${ DATA_SCHEMA }'); loading what is known.` );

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
 * The data and the model files of a bag. Throws when the bag has no
 * .ifcfed, or more than one.
 */
export function readContextFiles( entries: Iterable<FileEntry>, label = 'the files' ): { data: ContextData, files: Map<string, Uint8Array>, warnings: string[], fedPath: string } {

	const bag = bagFromEntries( entries );
	if ( bag.projects.length === 0 ) throw new Error( `${ label } has no .ifcfed` );
	if ( bag.projects.length > 1 ) throw new Error( `${ label } has more than one .ifcfed: ${ bag.projects.join( ', ' ) }` );

	const fedPath = bag.projects[ 0 ]!;
	const parsed = parseIfcfed( textOf( bag.files.get( fedPath )! ) );
	const warnings = [ ...parsed.warnings ];
	const federation = parsed.federation;
	if ( ! federation.name ) federation.name = basename( fedPath ).replace( /\.ifcfed$/i, '' );

	const data: ContextData = { ...blankData(), federation };
	const extras = lookupFile( bag.files, sidecarJsonPath( fedPath ) );
	if ( extras ) {

		const root = readExtras( textOf( extras.bytes ), warnings );
		const ids = new Set( federation.models.map( ( model ) => model.id ) );
		const known = data as unknown as Json;
		for ( const key of WRITTEN ) if ( root[ key ] !== undefined ) known[ key ] = root[ key ];
		data.views = Array.isArray( root.views ) ? root.views.filter( ( view ): view is View => isObject( view ) && !! view.id && isObject( view.camera ) ) : [];
		data.objects = readObjects( root.objects, ids );
		if ( isObject( root.render ) ) data.render = { ...blankData().render, ...root.render };

	}

	return { data, files: bag.files, warnings, fedPath };

}

// The keys of the .bonsaiweb.json: the data but the federation and the page facts.
const WRITTEN = /* @__PURE__ */ Object.keys( blankData() ).filter( ( key ) => key !== 'federation' && ! PAGE_FACTS.includes( key as PageFact ) );

// The .bonsaiweb.json text.
function serializeExtras( data: ContextData ): string {

	const objects: Record<string, ObjectState> = {};
	for ( const [ modelId, entry ] of Object.entries( data.objects ) ) {

		if ( entry.base === 'shown' && ! entry.except.length && ! Object.keys( entry.colors ).length ) continue;
		objects[ modelId ] = entry;

	}

	const written = Object.fromEntries( WRITTEN.map( ( key ) => [ key, ( data as unknown as Json )[ key ] ] ) );
	return JSON.stringify( { schema: DATA_SCHEMA, ...written, objects }, null, 2 );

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

function contextStem( federation: Federation ): string {

	const name = federation.name.trim() || 'federation';
	return basename( name ).replace( /\.(ifcfed|zip)$/i, '' ) || 'federation';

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

			warnings.push( `${ model.displayName || model.path }: no bytes; kept in the context only.` );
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
 * The files of a context. The returned `data` has the model paths the
 * written .ifcfed uses; the given one is not changed.
 */
export function writeContextFiles( input: ContextData, payload: Map<string, ModelPayload>, now = new Date().toISOString() ): { stem: string, files: ZipFile[], warnings: string[], data: ContextData } {

	const models = modelFiles( input.federation, payload );
	const stem = contextStem( models.federation );
	if ( ! models.federation.name ) models.federation.name = stem;
	const data: ContextData = { ...input, federation: models.federation };
	const fedPath = `${ stem }.ifcfed`;
	return {
		stem,
		warnings: models.warnings,
		data,
		files: [
			{ name: fedPath, data: bytesOf( serializeIfcfed( data.federation, now ) ) },
			{ name: sidecarJsonPath( fedPath ), data: bytesOf( serializeExtras( data ) ) },
			...models.files,
		],
	};

}
