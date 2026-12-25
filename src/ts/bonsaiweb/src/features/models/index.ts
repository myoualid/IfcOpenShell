// This file was generated with the assistance of an AI coding tool.

import { isModelVisible, type FederationGroup, type FederationModel } from 'ifcopenshell/toolkit/federation';
import type { Row } from 'ui-kit';
import type { App, Feature } from '../../core/feature.js';
import { maybe, number, point3, text, yesNo } from '../../core/input.js';
import { loadSchema, open } from '../../files/open.js';
import { openModel } from '../../files/project.js';
import { blankProject } from '../../model/blank.js';
import { setHome } from '../../model/places.js';
import { shapedElements } from '../../model/shapes.js';

const still = { a_frame: 'ModelGlobal' as const, a: [ 0, 0, 0 ] as const, b: [ 0, 0, 0 ] as const, rxyz_deg: [ 0, 0, 0 ] as const, pivot: [ 0, 0, 0 ] as const };
const inGroup = ( { federation: { value: { models, groups } } }: App, group: string ): FederationModel[] => models.filter( ( { group_id = '' } ) => group_id === group || ! group && ! JSON.stringify( groups ).includes( `"${ group_id }"` ) );

/** Changes one model or group of the project. */
function change( app: App, id: string, next: object ): void {

	const { groups, models } = app.federation.value;
	const isIn = ( list: readonly FederationGroup[] ): boolean => list.some( ( group ) => group.id === id || isIn( group.groups ?? [] ) );
	if ( ! isIn( groups ) && ! models.some( ( model ) => model.id === id ) ) throw new Error( `there is no model with the id "${ id }"` );
	const inside = ( list: FederationGroup[] ): FederationGroup[] => list.map( ( group ) => ( { ...group, ...group.id === id && next, groups: inside( group.groups ?? [] ) } ) );
	app.federation.value = { ...app.federation.value, groups: inside( groups ), models: models.map( ( model ) => model.id === id ? { ...model, ...next } : model ) };

}

/** Adds a model with a name that no other one has. */
function add( app: App, name: string, file: Parameters<App[ 'join' ]>[ 1 ] ): string {

	const paths = new Set( app.federation.value.models.map( ( { source } ) => source.path?.toLowerCase() ) );
	const base = name.replace( /\.ifc$/i, '' );
	let [ path, count ] = [ `${ base }.ifc`, 1 ];
	while ( paths.has( path.toLowerCase() ) ) path = `${ base } ${ ++ count }.ifc`;
	const id = crypto.randomUUID();
	app.join( { id, display_name: path.slice( 0, - 4 ), source: { connector: 'local', path } }, file );
	return id;

}

export const models: Feature = {
	actions: [ {
		id: 'read-models',
		about: 'Gives the models of the project, such as those of the architect, the structure and the costs. The tools work on the active one.',
		run: ( { federation, sessions, active } ) => federation.value.models.map( ( { id, display_name: name, source, visible = true } ) => ( { id, name, path: source.path, isShown: visible, isOpen: sessions.value.has( id ), isActive: id === active.value } ) ),
	}, {
		id: 'use-model',
		about: 'Makes a model the active one: all other actions read and change this model.',
		input: { id: text( 'The id of the model' ) },
		async run( app, { id } ) {

			await openModel( app, id );
			app.use( id );

		},
	}, {
		id: 'show-model',
		about: 'Shows or hides a model or a group of models.',
		input: { id: text( 'The id of the model' ), shown: yesNo( 'Whether it shows' ) },
		async run( app, { id, shown } ) {

			change( app, id, { visible: shown } );
			for ( const model of app.federation.value.models ) if ( ! isModelVisible( app.federation.value, model ) && app.sessions.value.has( model.id ) ) app.sessions.value.get( model.id )!.selection.value = [];
			if ( shown && app.place.value && app.federation.value.models.find( ( model ) => model.id === id )?.source.connector === 'local' ) await openModel( app, id );

		},
	}, {
		id: 'add-model',
		async run( app ) {

			const given = await app.host.ask( '.ifc' );
			if ( given ) await app.work( `Opening ${ given.name }`, async () => add( app, given.name, await open( given.bytes, given.name ) ) );

		},
	}, {
		id: 'add-empty-model',
		about: 'Adds an empty model to the project and makes it the active one, such as a model for the costs or the schedule. Gives its id.',
		input: { name: text( 'Its name, such as Costs' ) },
		async run( app, { name } ) {

			await loadSchema( 'ifc4' );
			const id = add( app, name, blankProject() );
			app.use( id );
			return id;

		},
	}, {
		id: 'move-model',
		about: 'Moves a model as a whole, when it is not in the right place beside the others. Its file does not change.',
		input: { id: text( 'The id of the model' ), by: point3( 'How far from where its file has it, in metres' ), turn: maybe( number( 'How far it turns about Z, in degrees' ) ) },
		run: ( app, { id, by, turn } ) => {

			const { model_transformation: move = still } = app.federation.value.models.find( ( model ) => model.id === id ) ?? {};
			change( app, id, { model_transformation: { ...move, b: by.map( ( value: number, i: number ) => value + move.a[ i ] ), rxyz_deg: [ move.rxyz_deg[ 0 ], move.rxyz_deg[ 1 ], turn ?? move.rxyz_deg[ 2 ] ] } } );

		},
	}, {
		id: 'remove-model',
		about: 'Takes a model out of the project. Its file stays.',
		input: { id: text( 'The id of the model' ) },
		async run( app, { id } ) {

			const [ session, others ] = [ app.sessions.value.get( id ), [ ...app.sessions.value.keys() ].filter( ( other ) => other !== id ) ];
			if ( ! others.length ) throw new Error( 'a project needs a model' );
			if ( session?.unsaved && ! await app.host.agree( `The changes in ${ session.name } are not saved. Go on without them?` ) ) return;
			if ( app.active.value === id ) app.use( others[ 0 ] );
			app.federation.value = { ...app.federation.value, models: app.federation.value.models.filter( ( model ) => model.id !== id ) };
			app.sessions.value = new Map( [ ...app.sessions.value ].filter( ( [ other ] ) => other !== id ) );

		},
	}, {
		id: 'set-home',
		run: async ( app ) => setHome( app, await app.host.eye() ),
	} ],
	panel: {
		id: 'models', title: 'Models', icon: 'stacks', wide: true,
		show( app ) {

			const { federation: { value: federation }, sessions: { value: sessions }, active, place } = app;
			const modelRow = ( { id, display_name, visible = true, source }: FederationModel, level: number ): Row => {

				const session = sessions.get( id );
				return { id, level, cells: { name: display_name, shown: visible, count: session && shapedElements( session.file ).length, state: id === active.value ? session!.unsaved ? 'Active, not saved' : 'Active' : session ? session.unsaved ? 'Not saved' : 'Open' : source.connector === 'local' ? 'Not open' : `In ${ source.connector }` } };

			};
			const groupRows = ( list: readonly FederationGroup[], level: number ): Row[] => list.flatMap( ( { id, display_name, visible = true, groups = [] } ) => [
				{ id, level, strong: true, cells: { name: display_name, shown: visible } }, ...groupRows( groups, level + 1 ), ...inGroup( app, id ).map( ( model ) => modelRow( model, level + 1 ) ),
			] );
			const current = federation.models.find( ( { id } ) => id === active.value )!;
			const { b, a, rxyz_deg } = current.model_transformation ?? still;
			const place3 = b.map( ( value, i ) => value - a[ i ] );
			return [ {
				tag: 'ui-bar',
				set: { items: [
					{ id: 'add-model', label: 'Add a file', icon: 'add', text: true },
					{ id: 'add-empty-model', label: 'Add an empty model', icon: 'note_add', text: true, help: 'For the costs, the schedule or a part of the building' },
					{ id: 'set-home', label: 'Start here', icon: 'home', help: 'The project opens with the view that you have now' },
					{ id: 'remove-model', label: 'Take out the active model', icon: 'delete', enabled: sessions.size > 1 },
				] },
				onAction: ( id ) => app.run( id, id === 'add-empty-model' ? { name: 'New model' } : id === 'remove-model' ? { id: active.value } : {} ),
			}, {
				tag: 'ui-table',
				set: { data: {
					columns: [ { id: 'name', label: 'Model', edit: 'text' }, { id: 'shown', label: 'Shown', edit: 'switch' }, { id: 'count', label: 'Elements', digits: 0 }, { id: 'state', label: '' } ],
					rows: [ ...groupRows( federation.groups, 0 ), ...inGroup( app, '' ).map( ( model ) => modelRow( model, 0 ) ) ],
					current: active.value,
				} },
				onRow: ( id ) => federation.models.some( ( model ) => model.id === id ) && app.run( 'use-model', { id } ),
				onChange: ( { id, column, value } ) => column === 'shown' ? app.run( 'show-model', { id, shown: value } ) : change( app, id, { display_name: value } ),
			}, {
				tag: 'ui-fields',
				set: { fields: [ ...[ 'x', 'y', 'z' ].map( ( axis, i ) => ( { id: axis, group: `Move ${ current.display_name }`, label: `Along ${ axis }, in metres`, value: place3[ i ], kind: 'number' as const } ) ), { id: 'turn', group: `Move ${ current.display_name }`, label: 'Turn, in degrees', value: rxyz_deg[ 2 ], kind: 'number' } ] },
				onChange: ( { id, value } ) => app.run( 'move-model', { id: current.id, by: place3.map( ( old, i ) => id === 'xyz'[ i ] ? value : old ), turn: id === 'turn' ? value : rxyz_deg[ 2 ] } ),
			}, { tag: 'p', set: { textContent: [ 'Click a model to work on it. The others stay in view.', ...place.value?.warnings ?? [] ].join( '\n' ) } } ];

		},
	},
};
