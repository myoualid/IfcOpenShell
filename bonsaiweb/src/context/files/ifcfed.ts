// This file was generated with the assistance of an AI coding tool.
//
// The .ifcfed file (ifcfed/1), the format BonsaiViewer reads and writes, and
// the bag of relative paths a context zip or a dropped folder becomes. Pure
// functions: text and bytes in, plain data out.

import { basename, isContextPath, newId, normalizeRelativePath } from '../paths.js';
import { IFCFED_SCHEMA, isDefaultTransform, vec3 } from '../data.js';
import type { Camera, Federation, Group, ModelEntry, Transform, Vec3 } from '../types.js';

type Json = Record<string, unknown>;

const encoder = /* @__PURE__ */ new TextEncoder();
const decoder = /* @__PURE__ */ new TextDecoder();

export const textOf = ( bytes: Uint8Array ): string => decoder.decode( bytes );
export const bytesOf = ( text: string ): Uint8Array => encoder.encode( text );

const isObject = ( value: unknown ): value is Json => !! value && typeof value === 'object' && ! Array.isArray( value );
const objectOr = ( value: unknown ): Json => ( isObject( value ) ? value : {} );

// A text value of the file, or the fallback.
const str = ( value: unknown, fallback = '' ): string => ( typeof value === 'string' && value ? value : fallback );

/**
 * Removes the first folder when all paths start with the same folder, for
 * example `Site/` in `Site/Site.ifcfed`. That folder is the folder that was
 * zipped: the paths in the .ifcfed do not include it.
 */
export function stripSharedRoot( paths: string[] ): { root: string, paths: string[] } {

	const files = paths.filter( ( name ) => name && ! name.endsWith( '/' ) );
	if ( ! files.length || files.some( ( name ) => ! name.includes( '/' ) ) ) return { root: '', paths };
	const root = files[ 0 ]!.split( '/' )[ 0 ]!;
	if ( ! root || files.some( ( name ) => ! name.startsWith( `${ root }/` ) ) ) return { root: '', paths };
	return {
		root,
		paths: paths.map( ( name ) => ( name.startsWith( `${ root }/` ) ? name.slice( root.length + 1 ) : name ) ),
	};

}

function readGroups( value: unknown, warnings: string[], label: string ): Group[] {

	if ( ! Array.isArray( value ) ) return [];
	const groups: Group[] = [];
	value.forEach( ( entry: unknown, i ) => {

		if ( ! isObject( entry ) ) {

			warnings.push( `${ label }[${ i }] is not an object; skipping.` );
			return;

		}

		groups.push( {
			id: str( entry.id ) || newId(),
			displayName: str( entry.display_name ),
			visible: entry.visible !== false,
			children: readGroups( entry.groups, warnings, `${ label }[${ i }].groups` ),
		} );

	} );
	return groups;

}

function groupIds( groups: Group[], into = new Set<string>() ): Set<string> {

	for ( const group of groups ) {

		into.add( group.id );
		groupIds( group.children, into );

	}

	return into;

}

function readTransform( value: unknown ): Transform | null {

	if ( ! isObject( value ) ) return null;
	return {
		aFrame: value.a_frame === 'ModelLocal' ? 'ModelLocal' : 'ModelGlobal',
		a: vec3( value.a ),
		b: vec3( value.b ),
		rxyzDeg: vec3( value.rxyz_deg ),
		pivot: vec3( value.pivot ),
	};

}

function readModel( entry: Json, index: number, known: Set<string>, warnings: string[] ): ModelEntry | null {

	const source = objectOr( entry.source );
	const connector = str( source.connector, 'local' );
	const model: ModelEntry = {
		id: str( entry.id ) || newId(),
		displayName: str( entry.display_name ),
		connector,
		path: '',
		sourceData: {},
		transform: readTransform( entry.model_transformation ),
		visible: entry.visible !== false,
		groupId: str( entry.group_id ),
	};
	if ( connector === 'local' ) {

		model.path = normalizeRelativePath( source.path );
		if ( ! model.path ) {

			warnings.push( `models[${ index }]: missing source.path; skipping.` );
			return null;

		}

		if ( isContextPath( model.path ) ) {

			warnings.push( `models[${ index }]: nested .ifcfed is not a model; skipping.` );
			return null;

		}

		if ( ! model.displayName ) model.displayName = basename( model.path );

	} else {

		const { connector: _connector, ...data } = source;
		model.sourceData = data;
		if ( ! model.displayName ) model.displayName = model.id;

	}

	if ( model.groupId && ! known.has( model.groupId ) ) {

		warnings.push( `models[${ index }]: unknown group_id '${ model.groupId }'; moved to root.` );
		model.groupId = '';

	}

	return model;

}

function readHomeView( value: unknown ): Camera | null {

	if ( ! isObject( value ) ) return null;
	return {
		target: vec3( value.target ),
		distance: Number( value.distance ?? 50 ) || 50,
		yaw: Number( value.yaw ?? 45 ) || 0,
		pitch: Number( value.pitch ?? 30 ) || 0,
	};

}

/**
 * The federation a .ifcfed text holds, and what it could not read. Throws
 * when the text is not a JSON object.
 */
export function parseIfcfed( text: string ): { federation: Federation, warnings: string[] } {

	let root: unknown;
	try {

		root = JSON.parse( text );

	} catch ( error ) {

		throw new Error( `Parse error in .ifcfed: ${ ( error as Error ).message }`, { cause: error } );

	}

	if ( ! isObject( root ) ) throw new Error( 'Parse error in .ifcfed: root is not an object' );

	const warnings: string[] = [];
	if ( root.schema !== IFCFED_SCHEMA ) {

		warnings.push( `Unknown schema '${ String( root.schema ?? '' ) }' (expected '${ IFCFED_SCHEMA }'); attempting to load anyway.` );

	}

	const unit = objectOr( objectOr( root.config ).unit );
	const groups = readGroups( root.groups, warnings, 'groups' );
	const known = groupIds( groups );
	const models: ModelEntry[] = [];
	const listed: unknown[] = Array.isArray( root.models ) ? root.models : [];
	listed.forEach( ( entry, index ) => {

		if ( ! isObject( entry ) ) {

			warnings.push( `models[${ index }] is not an object; skipping.` );
			return;

		}

		const model = readModel( entry, index, known, warnings );
		if ( model ) models.push( model );

	} );

	const origin = isObject( root.federated_false_origin ) ? root.federated_false_origin : null;
	return {
		warnings,
		federation: {
			schema: IFCFED_SCHEMA,
			name: str( root.name ),
			created: str( root.created ),
			modified: str( root.modified ),
			unit: { name: str( unit.name, 'METRE' ), prefix: str( unit.prefix ) },
			origin: origin ? { xyz: vec3( origin.xyz ), rzDeg: Number( origin.rz_deg ) || 0 } : null,
			groups,
			models,
			homeView: readHomeView( root.home_view ),
		},
	};

}

const writeVec = ( value: Vec3 ): Vec3 => [ value[ 0 ], value[ 1 ], value[ 2 ] ];

function writeGroups( groups: Group[] ): Json[] {

	return groups.map( ( group ) => {

		const entry: Json = { id: group.id, display_name: group.displayName };
		if ( ! group.visible ) entry.visible = false;
		if ( group.children.length ) entry.groups = writeGroups( group.children );
		return entry;

	} );

}

function writeModel( model: ModelEntry ): Json {

	const connector = model.connector || 'local';
	const source: Json = connector === 'local' ? { connector, path: model.path } : { connector, ...model.sourceData };
	const entry: Json = { id: model.id, display_name: model.displayName, source };
	const xf = model.transform;
	if ( xf && ! isDefaultTransform( xf ) ) {

		entry.model_transformation = {
			a_frame: xf.aFrame === 'ModelLocal' ? 'ModelLocal' : 'ModelGlobal',
			a: writeVec( xf.a ),
			b: writeVec( xf.b ),
			rxyz_deg: writeVec( xf.rxyzDeg ),
			pivot: writeVec( xf.pivot ),
		};

	}

	if ( ! model.visible ) entry.visible = false;
	if ( model.groupId ) entry.group_id = model.groupId;
	return entry;

}

/** The .ifcfed text of a federation. `now` is the modified time. */
export function serializeIfcfed( federation: Federation, now = new Date().toISOString() ): string {

	const origin = federation.origin;
	const root: Json = {
		schema: IFCFED_SCHEMA,
		created: federation.created || now,
		modified: now,
		config: { unit: { name: federation.unit.name || 'METRE', prefix: federation.unit.prefix || '' } },
		federated_false_origin: { xyz: writeVec( origin?.xyz ?? [ 0, 0, 0 ] ), rz_deg: origin?.rzDeg ?? 0 },
	};
	if ( federation.name ) root.name = federation.name;
	if ( federation.groups.length ) root.groups = writeGroups( federation.groups );
	root.models = federation.models.map( writeModel );
	const home = federation.homeView;
	root.home_view = home ? { target: writeVec( home.target ), distance: home.distance, yaw: home.yaw, pitch: home.pitch } : null;
	return JSON.stringify( root, null, 2 );

}

/**
 * A file of a context folder or zip: its path, relative to the .ifcfed, and
 * its bytes.
 */
export interface FileEntry {
	path: string;
	bytes: Uint8Array;
}

export interface Bag {
	/** the bytes of each file, by its path without the shared first folder */
	files: Map<string, Uint8Array>;
	/** the paths of the .ifcfed files in the bag */
	projects: string[];
	root: string;
}

const ignoredPath = ( path: string ): boolean => {

	const name = path.replace( /\\/g, '/' );
	return name.includes( '__MACOSX/' ) || name.endsWith( '.DS_Store' );

};

/**
 * Sorts the entries of a zip, or the files of a dropped folder, into a bag: the
 * files by path, and the paths of the .ifcfed files.
 */
export function bagFromEntries( entries: Iterable<FileEntry> ): Bag {

	const raw: FileEntry[] = [];
	for ( const entry of entries ) {

		const path = normalizeRelativePath( entry.path );
		if ( path && ! ignoredPath( entry.path ) ) raw.push( { path, bytes: entry.bytes } );

	}

	const stripped = stripSharedRoot( raw.map( ( entry ) => entry.path ) );
	const files = new Map<string, Uint8Array>();
	raw.forEach( ( entry, index ) => {

		const path = stripped.paths[ index ];
		if ( path ) files.set( path, entry.bytes );

	} );
	const projects = [ ...files.keys() ].filter( ( path ) => isContextPath( path ) );
	return { files, projects, root: stripped.root };

}
