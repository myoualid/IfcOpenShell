// This file was generated with the assistance of an AI coding tool.

import { createFederation, guessFalseOrigin, isModelVisible, readIfcfed, writeIfcfed, type Federation, type FederationModel } from 'ifcopenshell/toolkit/federation';
import { getPlacement } from 'ifcopenshell/util/placement';
import { fileNameOf } from '../core/app.js';
import type { App, Folder, Place } from '../core/feature.js';
import { createSession, type Session } from '../core/session.js';
import { open } from './open.js';
import { followPath } from './paths.js';

const readTimes = new WeakMap<Session, number>(); // when the file of a session was changed last, as far as we know

/** Where the file of a model is in the folder. A full path of another computer leads to the file with the same name. */
function pathOf( { folder, path }: Pick<Place, 'folder' | 'path'>, model: FederationModel ): string {

	if ( model.source.connector !== 'local' ) throw new Error( `${ model.display_name } is in ${ model.source.connector }, and not in this folder` );
	const wanted = followPath( path, model.source.path! );
	return folder.paths.find( ( known ) => known === wanted ) ?? folder.paths.find( ( known ) => known.split( '/' ).at( - 1 ) === fileNameOf( model ) ) ?? wanted;

}

async function openSession( place: Pick<Place, 'folder' | 'path'>, model: FederationModel ): Promise<Session> {

	const path = pathOf( place, model );
	if ( ! place.folder.paths.includes( path ) ) throw new Error( `${ model.source.path } is not in the folder ${ place.folder.name }` );
	const session = createSession( await open( await place.folder.read( path ), fileNameOf( model ) ), fileNameOf( model ) );
	readTimes.set( session, await place.folder.modified( path ) );
	return session;

}

/** Opens the project in a folder: that of its .ifcfed file, or else all of its IFC files. What cannot open stays in the project, and the panel Models says why. */
export async function openProject( app: App, folder: Folder ): Promise<void> {

	const found = folder.paths.filter( ( path ) => /\.ifcfed$/i.test( path ) );
	const path = found.length > 1 ? await app.host.choose( 'Which project do you want to open?', found ) : found[ 0 ];
	const { federation, warnings }: { federation: Federation, warnings: string[] } = path ? readIfcfed( new TextDecoder().decode( await folder.read( path ) ) ) : {
		warnings: [],
		federation: { ...createFederation( folder.name ), models: folder.paths.map( ( file ) => ( { id: crypto.randomUUID(), display_name: file.split( '/' ).at( - 1 )!.replace( /\.ifc$/i, '' ), source: { connector: 'local', path: file } } ) ) },
	};
	const place = { folder, path: path ?? `${ folder.name }.ifcfed` };
	const sessions = new Map<string, Session>();
	for ( const model of federation.models ) {

		if ( ! isModelVisible( federation, model ) ) continue; // it opens when the person shows it
		try {

			sessions.set( model.id, await app.work( `Opening ${ model.display_name }`, () => openSession( place, model ) ) );

		} catch ( error ) {

			warnings.push( ( error as Error ).message );

		}

	}

	if ( ! sessions.size ) throw new Error( `There is no model to open in ${ folder.name }. ${ warnings.join( '. ' ) }` );
	app.open( federation, sessions, { ...place, saved: federation, warnings } );

}

/** Opens a model of the project that is not open yet. */
export async function openModel( app: App, id: string ): Promise<void> {

	const model = app.federation.value.models.find( ( known ) => known.id === id );
	if ( ! model ) throw new Error( `there is no model with the id "${ id }"` );
	if ( app.sessions.value.has( id ) ) return;
	if ( ! app.place.value ) throw new Error( `${ model.display_name } is not open, and this project has no folder` );
	const session = await app.work( `Opening ${ model.display_name }`, () => openSession( app.place.value!, model ) );
	app.sessions.value = new Map( app.sessions.value ).set( id, session );

}

/** Reads the models again that another program changed. One with changes of its own stays as it is. Gives the sessions from before. */
export async function readAgain( app: App ): Promise<Map<string, Session>> {

	const before = new Map<string, Session>();
	const place = app.place.value;
	for ( const model of place ? app.federation.value.models : [] ) {

		const old = app.sessions.value.get( model.id );
		if ( ! old || old.unsaved || ! readTimes.has( old ) || await place!.folder.modified( pathOf( place!, model ) ) === readTimes.get( old ) ) continue;
		const session = await app.work( `Reading ${ model.display_name } again`, () => openSession( place!, model ) );
		session.selection.value = old.selection.value;
		app.sessions.value = new Map( app.sessions.value ).set( model.id, session );
		before.set( model.id, old );

	}

	return before;

}

/** Writes what changed into the folder of the project, with the .ifcfed file. A new project asks for a folder first, and a single file goes to the person. */
export async function saveProject( app: App ): Promise<void> {

	const { host, sessions, session: current } = app;
	const isNew = ! app.place.value;
	if ( isNew && app.federation.value.models.length === 1 ) return current.save( ( text ) => host.give( current.name, text ) );
	const folder = app.place.value?.folder ?? await host.folder();
	if ( ! folder ) return;
	if ( isNew && ! Object.values( app.federation.value.federated_false_origin.xyz ).some( Boolean ) ) {

		// as Bonsai Viewer does: the origin of a new project is in the first model, which can be far away on the map
		const { file } = [ ...sessions.value.values() ][ 0 ];
		const [ element ] = file.byType( 'IfcElement' ).filter( ( { ObjectPlacement } ) => ObjectPlacement );
		const [ x, y, z ] = element ? getPlacement( { placement: element.ObjectPlacement, shouldReturnSi: true } ).map( ( row: number[] ) => row[ 3 ] ) : [ 0, 0, 0 ];
		app.federation.value = { ...app.federation.value, federated_false_origin: guessFalseOrigin( app.federation.value, file, [ x, y, z ] ) };

	}

	const place = { folder, path: app.place.value?.path ?? `${ folder.name }.ifcfed` };
	const federation = app.federation.value;
	const files = federation.models.flatMap( ( model ) => {

		const session = sessions.value.get( model.id );
		const path = session && pathOf( place, model );
		return path && ( isNew || session.unsaved || ! folder.paths.includes( path ) ) ? [ { path, session } ] : [];

	} );
	const taken = isNew ? [ place.path, ...files.map( ( { path } ) => path ) ].filter( ( path ) => folder.paths.includes( path ) ) : [];
	if ( taken.length && ! await host.agree( `${ folder.name } has ${ taken.join( ' and ' ) } already. Replace?` ) ) return;
	await app.work( 'Saving', async () => {

		for ( const { path, session } of files ) {

			await session.save( ( text ) => folder.write( path, text ) );
			readTimes.set( session, await folder.modified( path ) );

		}

		await folder.write( place.path, writeIfcfed( federation ) );

	} );
	app.place.value = { ...place, saved: federation, warnings: [] };

}
