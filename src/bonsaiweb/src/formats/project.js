// This file was generated with the assistance of an AI coding tool.

// A project on disk is a bag of named files:
//
//   Site.ifcfed               models, groups, transforms, unit, origin, home view (ifcfed/1)
//   Site.bonsaiweb.json       the rest of the state (bonsaiweb/1)
//   ARC.ifc, ARC.ifcview      the models, at the paths the .ifcfed names
//
// BonsaiViewer reads the .ifcfed and ignores the .json. It writes a new
// .ifcfed from its own fields on save, so nothing of ours goes inside it.
//
// unpack( entries ) → { state, files, warnings }
// pack( state, payload ) → { stem, files: [ { name, data } ], warnings, state }
// Pure functions: the session hands them bytes and takes bytes back.

import { blankState, STATE_SCHEMA } from '../core/state.js';
import {
	archiveProject, bagFromEntries, bytesOf, parseIfcfed, serializeIfcfed, textOf,
} from './ifcfed.js';
import { basename, lookupFile } from '../core/paths.js';

const sidecarJsonPath = ( fedPath ) => fedPath.replace( /\.ifcfed$/i, '.bonsaiweb.json' );

// Migrations of the .bonsaiweb.json, by the version they upgrade from.
const MIGRATIONS = {};

function readExtras( text, warnings ) {

	let root;
	try {

		root = JSON.parse( text );

	} catch ( error ) {

		warnings.push( `Ignoring malformed .bonsaiweb.json: ${ error.message }` );
		return {};

	}

	if ( ! root || typeof root !== 'object' ) return {};
	let version = Number( String( root.schema ?? '' ).split( '/' )[ 1 ] );
	if ( root.schema !== STATE_SCHEMA ) {

		while ( MIGRATIONS[ version ] ) root = MIGRATIONS[ version ++ ]( root );
		if ( root.schema !== STATE_SCHEMA ) warnings.push( `Unknown schema '${ root.schema ?? '' }' in .bonsaiweb.json (expected '${ STATE_SCHEMA }'); loading what is known.` );

	}

	return root;

}

// The state and the model files of a bag. Throws when the bag has no
// `.ifcfed`, or more than one.
export function unpack( entries, label = 'project' ) {

	const bag = bagFromEntries( entries );
	if ( bag.projects.length === 0 ) throw new Error( `${ label } has no .ifcfed` );
	if ( bag.projects.length > 1 ) throw new Error( `${ label } has more than one .ifcfed: ${ bag.projects.join( ', ' ) }` );

	const fedPath = bag.projects[ 0 ];
	const parsed = parseIfcfed( textOf( bag.files.get( fedPath ) ) );
	const warnings = [ ...parsed.warnings ];
	const project = parsed.project;
	if ( ! project.name ) project.name = basename( fedPath ).replace( /\.ifcfed$/i, '' );

	const state = blankState();
	state.project = project;
	const extras = lookupFile( bag.files, sidecarJsonPath( fedPath ) );
	if ( extras ) {

		const root = readExtras( textOf( extras.bytes ), warnings );
		const ids = new Set( project.models.map( ( model ) => model.id ) );
		if ( Array.isArray( root.views ) ) state.views = root.views.filter( ( view ) => view?.id && view.camera );
		if ( root.objects && typeof root.objects === 'object' ) {

			for ( const [ modelId, entry ] of Object.entries( root.objects ) ) {

				if ( ! ids.has( modelId ) || ! entry ) continue;
				state.objects[ modelId ] = {
					base: entry.base === 'hidden' ? 'hidden' : 'shown',
					except: Array.isArray( entry.except ) ? entry.except.filter( ( guid ) => typeof guid === 'string' ) : [],
					colors: entry.colors && typeof entry.colors === 'object' ? entry.colors : {},
				};

			}

		}

		if ( root.render && typeof root.render === 'object' ) state.render = { ...state.render, ...root.render };
		if ( root.sections ) state.sections = root.sections;
		if ( root.plugins && typeof root.plugins === 'object' ) state.plugins = root.plugins;

	}

	return { state, files: bag.files, warnings, fedPath };

}

// The `.bonsaiweb.json` text: the state without its `.ifcfed` part.
function serializeExtras( state ) {

	const objects = {};
	for ( const [ modelId, entry ] of Object.entries( state.objects ) ) {

		if ( entry.base === 'shown' && ! entry.except.length && ! Object.keys( entry.colors ).length ) continue;
		objects[ modelId ] = entry;

	}

	return JSON.stringify( {
		schema: STATE_SCHEMA,
		views: state.views,
		objects,
		render: state.render,
		sections: state.sections,
		plugins: state.plugins,
	}, null, 2 );

}

// The archive entries for a state. `payload` maps a model id to
// { ifc, view }, each { name, data } or null. The returned `state` has the
// model paths that the written `.ifcfed` uses.
export function pack( state, payload, now = new Date().toISOString() ) {

	const archive = archiveProject( state.project, payload );
	const next = { ...state, project: archive.project };
	const fedPath = `${ archive.stem }.ifcfed`;
	return {
		stem: archive.stem,
		warnings: archive.warnings,
		state: next,
		files: [
			{ name: fedPath, data: bytesOf( serializeIfcfed( archive.project, now ) ) },
			{ name: sidecarJsonPath( fedPath ), data: bytesOf( serializeExtras( next ) ) },
			...archive.files,
		],
	};

}
