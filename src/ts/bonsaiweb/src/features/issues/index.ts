// This file was generated with the assistance of an AI coding tool.

import { addComment, addTopic, addViewpoint, cameraVectorsFromTarget, createBcf, elementsVisibility, perspectiveCamera, readBcf, removeTopic, selectedGuids, selectionComponents, topicFile, writeBcf, type Bcf, type BcfTopic, type VisualizationInfo } from 'ifcopenshell/toolkit/bcf';
import type { App, Feature } from '../../core/feature.js';
import { maybe, text, texts } from '../../core/input.js';
import { remember } from '../../core/session.js';
import { signal } from '../../core/signal.js';
import { find } from '../../model/find.js';
import { shapedElements } from '../../model/shapes.js';

const LISTS = { topicTypes: [ 'Issue', 'Clash', 'Request', 'Remark' ], topicStatuses: [ 'Open', 'In progress', 'Resolved', 'Closed' ], priorities: [ 'Low', 'Normal', 'High' ] };
const FOV = 45; // of the view
const author = signal( 'BonsaiWeb user' ); // of what the person writes, in each file
const stateOf = remember( () => ( { bcf: signal<{ data: Bcf }>( { data: createBcf( { extensions: LISTS } ) } ), current: signal( '' ) } ) );

/** Changes the BCF, which is not in the IFC file and has no undo. */
function change<T>( { session }: App, run: ( data: Bcf ) => T ): T {

	const { bcf } = stateOf( session );
	const result = run( bcf.value.data );
	bcf.value = { ...bcf.value }; // a new object, so that all that reads it runs
	return result;

}

/** Looks at what an issue is about, as the one who made it did. */
function look( { session, host }: App, { markup, viewpoints }: BcfTopic ): void {

	const [ first ] = markup.topic.viewpoints ?? [];
	const view = first?.viewpoint && viewpoints[ first.viewpoint ];
	if ( ! view ) return;
	const camera = view.perspectiveCamera ?? view.orthogonalCamera;
	const seen = elementsVisibility( view );
	const hidden = new Set( seen?.exceptions );
	host.only( ! seen || seen.defaultVisibility && ! hidden.size ? null : shapedElements( session.file ).filter( ( id ) => hidden.has( id ) !== seen.defaultVisibility ) );
	session.selection.value = ( selectedGuids( view ) ?? [] ).filter( ( id ) => find( session.file, id ) );
	if ( ! camera ) return;
	const { cameraViewPoint: { x, y, z }, cameraDirection: ahead } = camera;
	host.look( { from: [ x, y, z ], to: [ x + 10 * ahead.x, y + 10 * ahead.y, z + 10 * ahead.z ] } );

}

const pictures = new WeakMap<Uint8Array, string>();
function pictureOf( data: Bcf, topic: BcfTopic ): string | null {

	const name = topic.markup.topic.viewpoints?.[ 0 ]?.snapshot;
	const bytes = name && topicFile( data, topic, name );
	if ( ! bytes ) return null;
	if ( ! pictures.has( bytes ) ) pictures.set( bytes, URL.createObjectURL( new Blob( [ bytes as Uint8Array<ArrayBuffer> ] ) ) );
	return pictures.get( bytes )!;

}

export const issues: Feature = {
	actions: [ {
		id: 'read-issues',
		about: 'Gives the issues (BCF topics), with their status, their comments and the elements that they are about.',
		run: ( { session } ) => Object.values( stateOf( session ).bcf.value.data.topics ).map( ( { markup: { topic: { viewpoints = [], ...topic } }, viewpoints: views } ) => ( { ...topic, ids: viewpoints.flatMap( ( { viewpoint } ) => viewpoint && views[ viewpoint ] ? selectedGuids( views[ viewpoint ] ) ?? [] : [] ) } ) ),
	}, {
		id: 'add-issue',
		about: 'Writes an issue about elements, with the view as the person sees it now. Gives its id.',
		input: { title: text( 'What it is about, in a few words' ), description: maybe( text( 'More about it' ) ), ids: maybe( texts( 'The ids of the elements. Those that are selected when you leave it out' ) ) },
		async run( app, { title, description, ids = app.session.selection.value } ) {

			const { from, to } = await app.host.eye();
			const picture = await app.host.picture();
			const { position, direction, up } = cameraVectorsFromTarget( [ ...to ], [ from[ 0 ] - to[ 0 ], from[ 1 ] - to[ 1 ], from[ 2 ] - to[ 2 ] ] );
			const view: VisualizationInfo = { guid: crypto.randomUUID(), components: selectionComponents( [ ...ids ] ), perspectiveCamera: perspectiveCamera( position, direction, up, { fieldOfView: FOV } ) };
			const guid = change( app, ( data ) => {

				const topic = addTopic( data, { title, description, author: author.value, topicType: 'Issue', topicStatus: 'Open' } );
				addViewpoint( data, topic, view, picture );
				return topic.markup.topic.guid;

			} );
			stateOf( app.session ).current.value = guid;
			app.panel.value = 'issues';
			return guid;

		},
	}, {
		id: 'comment-issue',
		about: 'Writes a comment under an issue.',
		input: { id: text( 'The id of the issue' ), comment: text( 'What to say' ) },
		run: ( app, { id, comment } ) => { change( app, ( data ) => addComment( data.topics[ id ], { author: author.value, comment } ) ); },
	}, {
		id: 'open-issues',
		async run( app ) {

			const given = await app.host.ask( '.bcf,.bcfzip' );
			if ( given ) change( app, ( data ) => {

				const { topics, files, documents = data.documents, extensions } = readBcf( given.bytes );
				Object.assign( data.topics, topics );
				Object.assign( data.files, files );
				Object.assign( data, { documents, extensions: { ...data.extensions, ...extensions } } );

			} );

		},
	}, {
		id: 'save-issues',
		run: ( { session, host } ) => host.give( session.name.replace( /\.ifc$/i, '.bcf' ), writeBcf( stateOf( session ).bcf.value.data ) as Uint8Array<ArrayBuffer> ),
	} ],
	panel: {
		id: 'issues', title: 'Issues', icon: 'add_comment', wide: true,
		show( app ) {

			const { bcf, current } = stateOf( app.session );
			const { data } = bcf.value;
			const all = Object.entries( data.topics );
			const entry = all.find( ( [ , { markup } ] ) => markup.topic.guid === current.value );
			const chosen = entry?.[ 1 ].markup.topic;
			const picture = entry && pictureOf( data, entry[ 1 ] );
			const options = ( list: readonly string[] = [], now = '' ) => Object.fromEntries( [ ...new Set( [ now, ...list ] ) ].map( ( name ) => [ name, name ] ) );
			return [ {
				tag: 'ui-bar',
				set: { items: [ { id: 'add', label: 'New issue', icon: 'add_comment', text: true, help: 'About what is selected, as you see it now' }, { id: 'open-issues', label: 'Open .bcf', icon: 'folder_open' }, { id: 'save-issues', label: 'Save as .bcf', icon: 'download', enabled: all.length > 0 }, { id: 'delete', label: 'Delete', icon: 'delete', enabled: !! chosen } ] },
				onAction: ( id ) => id === 'add' ? app.run( 'add-issue', { title: 'New issue' } ) : id === 'delete' ? change( app, () => removeTopic( data, entry![ 0 ] ) ) : app.run( id ),
			}, all.length ? {
				tag: 'ui-table',
				set: { data: {
					columns: [ { id: 'title', label: 'Issue' }, { id: 'status', label: 'Status' }, { id: 'priority', label: 'Priority' }, { id: 'assignedTo', label: 'For' } ],
					rows: all.map( ( [ , { markup: { topic: { guid, title, topicStatus, priority, assignedTo } } } ] ) => ( { id: guid, cells: { title, status: topicStatus, priority, assignedTo } } ) ),
					current: current.value,
				} },
				onRow( id ) {

					current.value = id;
					look( app, all.find( ( [ , { markup } ] ) => markup.topic.guid === id )![ 1 ] );

				},
			} : { tag: 'p', set: { textContent: 'There are no issues yet.' } }, ...picture ? [ { tag: 'img' as const, set: { src: picture, alt: 'What the issue is about' } } ] : [], ...chosen ? [ {
				tag: 'ui-fields' as const,
				set: { fields: [
					{ id: 'title', label: 'Title', value: chosen.title, kind: 'text' as const },
					{ id: 'description', label: 'Description', value: chosen.description, kind: 'text' as const },
					{ id: 'topicType', label: 'Type', value: chosen.topicType, kind: 'choice' as const, options: options( data.extensions?.topicTypes, chosen.topicType ) },
					{ id: 'topicStatus', label: 'Status', value: chosen.topicStatus, kind: 'choice' as const, options: options( data.extensions?.topicStatuses, chosen.topicStatus ) },
					{ id: 'priority', label: 'Priority', value: chosen.priority ?? '', kind: 'choice' as const, options: options( data.extensions?.priorities, chosen.priority ) },
					{ id: 'assignedTo', label: 'For', value: chosen.assignedTo, kind: 'text' as const },
					...( chosen.comments ?? [] ).map( ( { guid, author, comment } ) => ( { id: guid, group: 'Comments', label: author, value: comment } ) ),
					{ id: 'comment', group: 'Comments', label: 'Say something', value: '', kind: 'text' as const },
					{ id: 'author', group: 'Comments', label: 'Your name', value: author.value, kind: 'text' as const },
				] },
				onChange( { id, value }: { id: string, value: unknown } ) {

					if ( id === 'author' ) author.value = String( value );
					else if ( id === 'comment' ) app.run( 'comment-issue', { id: entry![ 0 ], comment: value } );
					else change( app, () => Object.assign( chosen, { [ id ]: value || undefined, modifiedDate: new Date().toISOString(), modifiedAuthor: author.value } ) );

				},
			} ] : [] ];

		},
	},
};
