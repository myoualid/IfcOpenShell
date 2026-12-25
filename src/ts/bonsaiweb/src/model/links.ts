// This file was generated with the assistance of an AI coding tool.

import type { EntityInstance, File } from 'ifcopenshell/core';
import type { FederationModel } from 'ifcopenshell/toolkit/federation';
import { linkElements, listLinks, type Link } from 'ifcopenshell/toolkit/sync';
import type { App } from '../core/feature.js';
import { relativePath } from '../files/paths.js';
import { find } from './find.js';

const nameIn = ( path = '' ) => path.split( '/' ).at( - 1 );
/** The model of a link. A link of Bonsai knows only the file. */
export const modelOf = ( { federation: { value: { models } } }: App, link: Link ): FederationModel | undefined => models.find( ( { id } ) => id === link.id ) ?? models.find( ( { source } ) => source.path && nameIn( source.path ) === nameIn( link.path ) );

/** Says which open model an element belongs to. A model with a stand-in for it only uses it. */
export function ownerIn( app: App ): ( guid: string ) => string | undefined {

	const models = [ ...app.sessions.value ].map( ( [ id, { file } ] ) => ( { id, file, standIns: new Set( listLinks( file ).flatMap( ( { elements } ) => elements ) ) } ) );
	return ( guid ) => {

		const having = models.filter( ( { file } ) => find( file, guid ) );
		return ( having.find( ( { standIns } ) => ! standIns.has( guid ) ) ?? having[ 0 ] )?.id;

	};

}

/** The elements with these ids, for `file`. An element of another open model gets a stand-in there, which the panel Links keeps up to date. */
export function bring( app: App, file: File, ids: readonly string[] ): EntityInstance[] {

	const { federation: { value: { models } }, sessions: { value: sessions } } = app;
	const pathOf = ( wanted: File ) => models.find( ( { id } ) => sessions.get( id )?.file === wanted )?.source.path ?? '';
	const ownerOf = ownerIn( app );
	const far = Map.groupBy( ids.filter( ( id ) => ! find( file, id ) ), ( guid ) => {

		const owner = ownerOf( guid );
		const model = models.find( ( { id } ) => id === owner );
		if ( ! model ) throw new Error( `there is no element with the id "${ guid }"` );
		return model;

	} );
	for ( const [ model, guids ] of far ) {

		const link = listLinks( file ).find( ( known ) => modelOf( app, known ) === model ) ?? { id: model.id, name: model.display_name, path: relativePath( pathOf( file ), model.source.path ?? '' ) };
		linkElements( file, link, guids.map( ( guid ) => sessions.get( model.id )!.file.byGuid( guid ) ) );

	}

	return ids.map( ( id ) => file.byGuid( id ) );

}
