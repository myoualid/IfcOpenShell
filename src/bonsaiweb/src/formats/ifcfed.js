// The `.ifcfed` file (schema ifcfed/1), the format BonsaiViewer reads and
// writes, and the relative-path bag a project zip or a dropped folder turns
// into. Pure functions: no session, no viewer. The project model it reads
// into is core/document.js; the path helpers are core/paths.js.

import { IFCFED_SCHEMA as SCHEMA, isDefaultTransform, vec3 } from '../core/document.js';
import { basename, ifcPathFor, isProjectPath, newId, normalizeRelativePath, sidecarPath } from '../core/paths.js';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

// A text value of the file, or the fallback.
function str( value, fallback = '' ) {

	return typeof value === 'string' && value ? value : fallback;

}

// One shared first folder (`Site/Site.ifcfed`) is the folder someone zipped.
// Paths inside the `.ifcfed` do not include it.
export function stripSharedRoot( paths ) {

	const files = paths.filter( ( name ) => name && ! name.endsWith( '/' ) );
	if ( ! files.length || files.some( ( name ) => ! name.includes( '/' ) ) ) {

		return { root: '', paths };

	}

	const root = files[ 0 ].split( '/' )[ 0 ];
	if ( ! root || files.some( ( name ) => ! name.startsWith( `${ root }/` ) ) ) {

		return { root: '', paths };

	}

	return {
		root,
		paths: paths.map( ( name ) => ( name.startsWith( `${ root }/` ) ? name.slice( root.length + 1 ) : name ) ),
	};

}

function ignoredZipPath( path ) {

	const name = String( path ).replace( /\\/g, '/' );
	return name.includes( '__MACOSX/' ) || name.endsWith( '.DS_Store' );

}

function readGroups( value, warnings, label ) {

	if ( ! Array.isArray( value ) ) return [];
	const groups = [];
	for ( let i = 0; i < value.length; i ++ ) {

		const entry = value[ i ];
		if ( ! entry || typeof entry !== 'object' ) {

			warnings.push( `${ label }[${ i }] is not an object; skipping.` );
			continue;

		}

		const group = {
			id: str( entry.id ) || newId(),
			displayName: str( entry.display_name ),
			visible: entry.visible !== false,
			children: readGroups( entry.groups, warnings, `${ label }[${ i }].groups` ),
		};
		groups.push( group );

	}

	return groups;

}

function indexGroups( groups, into = new Map() ) {

	for ( const group of groups ) {

		into.set( group.id, group );
		indexGroups( group.children, into );

	}

	return into;

}

function readTransform( value ) {

	if ( ! value || typeof value !== 'object' ) return null;
	return {
		aFrame: value.a_frame === 'ModelLocal' ? 'ModelLocal' : 'ModelGlobal',
		a: vec3( value.a ),
		b: vec3( value.b ),
		rxyzDeg: vec3( value.rxyz_deg ),
		pivot: vec3( value.pivot ),
	};

}

export function parseIfcfed( text ) {

	const warnings = [];
	let root;
	try {

		root = JSON.parse( text );

	} catch ( err ) {

		throw new Error( `Parse error in .ifcfed: ${ err.message }`, { cause: err } );

	}

	if ( ! root || typeof root !== 'object' || Array.isArray( root ) ) {

		throw new Error( 'Parse error in .ifcfed: root is not an object' );

	}

	if ( root.schema !== SCHEMA ) {

		warnings.push( `Unknown schema '${ root.schema ?? '' }' (expected '${ SCHEMA }'); attempting to load anyway.` );

	}

	const unit = root.config?.unit ?? {};
	const origin = root.federated_false_origin ?? {};
	const groups = readGroups( root.groups, warnings, 'groups' );
	const knownGroups = indexGroups( groups );
	const models = [];
	const listed = Array.isArray( root.models ) ? root.models : [];
	for ( let i = 0; i < listed.length; i ++ ) {

		const entry = listed[ i ];
		if ( ! entry || typeof entry !== 'object' ) {

			warnings.push( `models[${ i }] is not an object; skipping.` );
			continue;

		}

		const source = entry.source ?? {};
		const connector = str( source.connector, 'local' );
		const model = {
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

				warnings.push( `models[${ i }]: missing source.path; skipping.` );
				continue;

			}

			if ( isProjectPath( model.path ) ) {

				warnings.push( `models[${ i }]: nested .ifcfed is not a model; skipping.` );
				continue;

			}

			if ( ! model.displayName ) model.displayName = basename( model.path );

		} else {

			const data = { ...source };
			delete data.connector;
			model.sourceData = data;
			if ( ! model.displayName ) model.displayName = model.id;

		}

		if ( model.groupId && ! knownGroups.has( model.groupId ) ) {

			warnings.push( `models[${ i }]: unknown group_id '${ model.groupId }'; moved to root.` );
			model.groupId = '';

		}

		models.push( model );

	}

	let homeView = null;
	if ( root.home_view && typeof root.home_view === 'object' ) {

		const target = vec3( root.home_view.target );
		homeView = {
			target,
			distance: Number( root.home_view.distance ?? 50 ) || 50,
			yaw: Number( root.home_view.yaw ?? 45 ) || 0,
			pitch: Number( root.home_view.pitch ?? 30 ) || 0,
		};

	}

	return {
		warnings,
		doc: {
			schema: SCHEMA,
			name: str( root.name ),
			created: str( root.created ),
			modified: str( root.modified ),
			unit: {
				name: str( unit.name, 'METRE' ),
				prefix: str( unit.prefix ),
			},
			origin: {
				xyz: vec3( origin.xyz ),
				rzDeg: Number( origin.rz_deg ) || 0,
			},
			groups,
			models,
			homeView,
		},
	};

}

function writeGroups( groups ) {

	return groups.map( ( group ) => {

		const entry = {
			id: group.id,
			display_name: group.displayName,
		};
		if ( ! group.visible ) entry.visible = false;
		if ( group.children?.length ) entry.groups = writeGroups( group.children );
		return entry;

	} );

}

function writeVec( value ) {

	return [ value[ 0 ], value[ 1 ], value[ 2 ] ];

}

export function serializeIfcfed( project, now = new Date().toISOString() ) {

	const created = project.created || now;
	const root = {
		schema: SCHEMA,
		created,
		modified: now,
		config: {
			unit: {
				name: project.unit?.name || 'METRE',
				prefix: project.unit?.prefix || '',
			},
		},
		federated_false_origin: {
			xyz: writeVec( project.origin?.xyz ?? [ 0, 0, 0 ] ),
			rz_deg: project.origin?.rzDeg ?? 0,
		},
	};
	if ( project.name ) root.name = project.name;
	if ( project.groups?.length ) root.groups = writeGroups( project.groups );

	root.models = ( project.models ?? [] ).map( ( model ) => {

		const entry = {
			id: model.id,
			display_name: model.displayName,
			source: { connector: model.connector || 'local' },
		};
		if ( ( model.connector || 'local' ) === 'local' ) {

			entry.source.path = model.path;

		} else {

			Object.assign( entry.source, model.sourceData ?? {} );

		}

		if ( ! isDefaultTransform( model.transform ) ) {

			const xf = model.transform;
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

	} );

	if ( project.homeView ) {

		const home = project.homeView;
		root.home_view = {
			target: writeVec( home.target ),
			distance: home.distance,
			yaw: home.yaw,
			pitch: home.pitch,
		};

	} else {

		root.home_view = null;

	}

	return JSON.stringify( root, null, 2 );

}

function uniquePath( path, id, used ) {

	const name = normalizeRelativePath( path ) || 'model.ifc';
	if ( ! used.has( name.toLowerCase() ) ) {

		used.add( name.toLowerCase() );
		return name;

	}

	const cut = name.lastIndexOf( '/' );
	const file = cut === - 1 ? name : name.slice( cut + 1 );
	const dir = cut === - 1 ? '' : name.slice( 0, cut + 1 );
	const next = `${ dir }${ id }/${ file }`;
	used.add( next.toLowerCase() );
	return next;

}

function projectStem( project ) {

	const name = ( project.name || 'project' ).trim() || 'project';
	return basename( name ).replace( /\.(ifcfed|zip)$/i, '' ) || 'project';

}

export function textOf( bytes ) {

	return decoder.decode( bytes );

}

export function bytesOf( text ) {

	return encoder.encode( text );

}

export function bagFromEntries( entries ) {

	const warnings = [];
	const raw = [];
	for ( const entry of entries ) {

		const name = normalizeRelativePath( entry.path );
		if ( ! name || ignoredZipPath( entry.path ) ) continue;
		raw.push( { path: name, bytes: entry.bytes } );

	}

	const stripped = stripSharedRoot( raw.map( ( entry ) => entry.path ) );
	const files = new Map();
	raw.forEach( ( entry, index ) => {

		const path = stripped.paths[ index ];
		if ( path ) files.set( path, entry.bytes );

	} );

	const projects = [ ...files.keys() ].filter( ( path ) => isProjectPath( path ) );
	return { files, projects, root: stripped.root, warnings };

}

// The archive entries of a project. `payload` maps a model id to
// { ifc, view }, each { name, data: Uint8Array } or null. Returns the
// entries, the warnings, and a copy of the project whose model paths are the
// entry names (what the written `.ifcfed` says). Models with no bytes stay in
// the JSON and are left out of the archive.
export function archiveProject( input, payload ) {

	const project = structuredClone( input );
	const warnings = [];
	const used = new Set();
	const files = [];
	for ( const model of project.models ) {

		if ( model.connector !== 'local' ) continue;
		const row = payload.get( model.id );
		const ifc = row?.ifc?.data ? row.ifc : null;
		const view = row?.view?.data ? row.view : null;
		if ( ! ifc && ! view ) {

			warnings.push( `${ model.displayName || model.path }: no bytes; kept in the project only.` );
			continue;

		}

		let path = model.path;
		if ( ifc && ( /\.ifcview$/i.test( path ) || ! /\.ifc$/i.test( path ) ) ) {

			path = ifcPathFor( ifc.name || path );

		} else if ( ! ifc && view ) {

			path = sidecarPath( path ) || view.name || path;

		}

		path = uniquePath( path, model.id, used );
		if ( model.displayName === basename( model.path ) && path !== model.path ) {

			model.displayName = basename( path );

		}

		model.path = path;
		if ( ifc ) files.push( { name: path, data: ifc.data } );
		if ( view ) {

			let viewName = ifc ? ( sidecarPath( path ) || view.name ) : path;
			if ( viewName !== path ) {

				if ( used.has( viewName.toLowerCase() ) ) viewName = uniquePath( viewName, model.id, used );
				else used.add( viewName.toLowerCase() );
				files.push( { name: viewName, data: view.data } );

			} else if ( ! ifc ) {

				files.push( { name: path, data: view.data } );

			}

		}

	}

	const stem = projectStem( project );
	if ( ! project.name ) project.name = stem;
	return { stem, files, warnings, project };

}

export { SCHEMA };
