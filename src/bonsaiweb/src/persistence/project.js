// This file was generated with the assistance of an AI coding tool.

// A project on disk is a bag of named files:
//
//   Site.ifcfed               models, groups, transforms, unit, origin, home view (ifcfed/1)
//   Site.bonsaiweb.json       the rest of the document (bonsaiweb/1)
//   ARC.ifc, ARC.ifcview      the models, at the paths the .ifcfed names
//
// BonsaiViewer reads the .ifcfed and ignores the .json. It writes a new
// .ifcfed from its own fields on save, so nothing of ours goes inside it.
//
// readProject( entries ) → { doc, files, warnings }
// writeProject( doc, payload ) → { stem, files: [ { name, data } ], warnings, doc }
// Pure functions: the session hands them bytes and takes bytes back.

import { blankDoc, DOC_SCHEMA } from '../core/document.js';
import {
	archiveProject, bagFromEntries, basename, bytesOf, lookupFile, parseIfcfed, serializeIfcfed, textOf,
} from './ifcfed.js';

export const sidecarJsonPath = ( fedPath ) => fedPath.replace( /\.ifcfed$/i, '.bonsaiweb.json' );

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
	if ( root.schema !== DOC_SCHEMA ) {

		while ( MIGRATIONS[ version ] ) root = MIGRATIONS[ version ++ ]( root );
		if ( root.schema !== DOC_SCHEMA ) warnings.push( `Unknown schema '${ root.schema ?? '' }' in .bonsaiweb.json (expected '${ DOC_SCHEMA }'); loading what is known.` );

	}

	return root;

}

// The document and the model files of a bag. Throws when the bag has no
// `.ifcfed`, or more than one.
export function readProject( entries, label = 'project' ) {

	const bag = bagFromEntries( entries );
	if ( bag.projects.length === 0 ) throw new Error( `${ label } has no .ifcfed` );
	if ( bag.projects.length > 1 ) throw new Error( `${ label } has more than one .ifcfed: ${ bag.projects.join( ', ' ) }` );

	const fedPath = bag.projects[ 0 ];
	const parsed = parseIfcfed( textOf( bag.files.get( fedPath ) ) );
	const warnings = [ ...parsed.warnings ];
	const project = parsed.doc;
	if ( ! project.name ) project.name = basename( fedPath ).replace( /\.ifcfed$/i, '' );

	const manifest = lookupFile( bag.files, `${ fedPath }.manifest` );
	if ( manifest ) {

		try {

			project.manifest = JSON.parse( textOf( manifest.bytes ) );

		} catch ( error ) {

			warnings.push( `Ignoring malformed manifest ${ fedPath }.manifest: ${ error.message }` );

		}

	}

	const doc = blankDoc();
	doc.project = project;
	const extras = lookupFile( bag.files, sidecarJsonPath( fedPath ) );
	if ( extras ) {

		const root = readExtras( textOf( extras.bytes ), warnings );
		const ids = new Set( project.models.map( ( model ) => model.id ) );
		if ( Array.isArray( root.views ) ) doc.views = root.views.filter( ( view ) => view?.id && view.camera );
		if ( root.objects && typeof root.objects === 'object' ) {

			for ( const [ modelId, state ] of Object.entries( root.objects ) ) {

				if ( ! ids.has( modelId ) || ! state ) continue;
				doc.objects[ modelId ] = {
					base: state.base === 'hidden' ? 'hidden' : 'shown',
					except: Array.isArray( state.except ) ? state.except.filter( ( guid ) => typeof guid === 'string' ) : [],
					colors: state.colors && typeof state.colors === 'object' ? state.colors : {},
				};

			}

		}

		if ( root.render && typeof root.render === 'object' ) doc.render = { ...doc.render, ...root.render };
		if ( root.sections ) doc.sections = root.sections;
		if ( root.plugins && typeof root.plugins === 'object' ) doc.plugins = root.plugins;

	}

	return { doc, files: bag.files, warnings, fedPath };

}

// The `.bonsaiweb.json` text: the document without its `.ifcfed` part.
export function serializeExtras( doc ) {

	const objects = {};
	for ( const [ modelId, state ] of Object.entries( doc.objects ) ) {

		if ( state.base === 'shown' && ! state.except.length && ! Object.keys( state.colors ).length ) continue;
		objects[ modelId ] = state;

	}

	return JSON.stringify( {
		schema: DOC_SCHEMA,
		views: doc.views,
		objects,
		render: doc.render,
		sections: doc.sections,
		plugins: doc.plugins,
	}, null, 2 );

}

// The archive entries for a document. `payload` maps a model id to
// { ifc, view }, each { name, data } or null. The returned `doc` has the
// model paths that the written `.ifcfed` uses.
export function writeProject( doc, payload, now = new Date().toISOString() ) {

	const archive = archiveProject( doc.project, payload );
	const next = { ...doc, project: archive.project };
	const fedPath = `${ archive.stem }.ifcfed`;
	return {
		stem: archive.stem,
		warnings: archive.warnings,
		doc: next,
		files: [
			{ name: fedPath, data: bytesOf( serializeIfcfed( archive.project, now ) ) },
			{ name: sidecarJsonPath( fedPath ), data: bytesOf( serializeExtras( next ) ) },
			...archive.files,
		],
	};

}
