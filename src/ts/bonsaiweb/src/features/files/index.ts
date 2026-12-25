// This file was generated with the assistance of an AI coding tool.

import { projectOf } from '../../core/app.js';
import type { App, Feature, Given } from '../../core/feature.js';
import { loadSchema, open } from '../../files/open.js';
import { openProject, saveProject } from '../../files/project.js';
import { blankProject } from '../../model/blank.js';

const mayLeave = async ( { sessions, unsaved, host }: App ) => ! unsaved || host.agree( `The changes in ${ [ ...sessions.value.values() ].filter( ( session ) => session.unsaved ).map( ( { name } ) => name ).join( ', ' ) || 'the project' } are not saved. Go on without them?` );

/** Opens a file that the person chose, or dropped on the page. */
export async function openGiven( app: App, { name, bytes }: Given ): Promise<void> {

	if ( /\.ifcfed$/i.test( name ) ) throw new Error( 'An .ifcfed file only names the files of a project. Press "Open a project" and choose the folder that it is in' );
	if ( await mayLeave( app ) ) await app.work( `Opening ${ name }`, async () => app.open( ...projectOf( await open( bytes, name ), name ) ) );

}

export const files: Feature = {
	actions: [ {
		id: 'open', label: 'Open a file', icon: 'file_open', bar: 'file', key: 'o',
		async run( app ) {

			const given = await app.host.ask( '.ifc' );
			if ( given ) await openGiven( app, given );

		},
	}, {
		id: 'open-project', label: 'Open a project', icon: 'folder_open', bar: 'file', help: 'A folder with an .ifcfed file, such as Bonsai Viewer makes, or with IFC files only',
		async run( app ) {

			const folder = await mayLeave( app ) && await app.host.folder();
			if ( folder ) await openProject( app, folder );

		},
	}, {
		id: 'new', label: 'New model', icon: 'note_add', bar: 'file',
		run: async ( app ) => await mayLeave( app ) && app.work( 'Making a new model', async () => {

			await loadSchema( 'ifc4' );
			app.open( ...projectOf( blankProject(), 'Untitled.ifc' ) );

		} ),
	}, {
		id: 'save', label: 'Save', icon: 'save', bar: 'file', key: 'Ctrl+s', help: 'One file goes to your downloads. A project goes into its folder, with its .ifcfed file',
		run: saveProject,
	} ],
};
