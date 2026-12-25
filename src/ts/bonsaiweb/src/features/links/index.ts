// This file was generated with the assistance of an AI coding tool.

import type { File } from 'ifcopenshell/core';
import { compareLinks, listLinks, syncLinks, type Link, type LinkChange } from 'ifcopenshell/toolkit/sync';
import type { App, Feature } from '../../core/feature.js';
import { maybe, texts } from '../../core/input.js';
import { remember, type Session } from '../../core/session.js';
import { batch, signal } from '../../core/signal.js';
import { readAgain } from '../../files/project.js';
import { modelOf } from '../../model/links.js';
import { relativePath } from '../../files/paths.js';

const COLOURS = { added: '#30a14e', changed: '#ff9f0a', deleted: '#d93025' };
interface Found { link: Link; model: string; changes: LinkChange[]; unlinked: string[] }
const stateOf = remember( () => ( { found: signal<readonly Found[] | null>( null ), current: signal( '' ) } ) );
const older = new WeakMap<Session, File>(); // the version of a model that was open before this one

/** Each other model that is open, with what the active one knows of it. */
function linksOf( app: App ): { link: Link, model: string, session: Session, count: number }[] {

	const known = listLinks( app.session.file );
	const here = app.federation.value.models.find( ( { id } ) => id === app.active.value )!;
	return app.federation.value.models.flatMap( ( model ) => {

		const session = app.sessions.value.get( model.id );
		if ( ! session || model === here ) return [];
		const link = known.find( ( link ) => modelOf( app, link ) === model );
		return [ { session, model: model.id, count: link?.elements.length ?? 0, link: link ?? { id: model.id, name: model.display_name, path: relativePath( here.source.path ?? '', model.source.path ?? '' ) } } ];

	} );

}

function compare( app: App ): readonly Found[] {

	const found = linksOf( app ).map( ( { link, model, session } ) => ( { link, model, ...compareLinks( app.session.file, link, session.file, { since: older.get( session ) } ) } ) );
	batch( () => {

		stateOf( app.session ).found.value = found;
		app.colours.value = new Map( found.flatMap( ( { changes } ) => changes.map( ( { guid, change } ) => [ guid, COLOURS[ change ] ] ) ) );

	} );
	return found;

}

const short = ( value: unknown ) => typeof value === 'number' ? value.toLocaleString( undefined, { maximumFractionDigits: 3 } ) : value ?? 'nothing';
/** What happened to an element, in words. */
const wordsOf = ( { change, attributes, quantities, moved, since, joins, leaves }: LinkChange ): string => change === 'added' ? 'New' : change === 'deleted' ? 'Deleted' : [
	...Object.entries( quantities ).map( ( [ name, [ old, now ] ] ) => `${ name.split( '.' ).at( - 1 ) }: ${ short( old ) } → ${ short( now ) }` ),
	...Object.entries( attributes ).map( ( [ name, [ old, now ] ] ) => `${ name }: ${ short( old ) } → ${ short( now ) }` ),
	...moved === undefined ? [] : [ moved ? `Moved ${ short( moved ) } m` : 'Turned' ],
	...since?.geometry_changed ? [ 'Another shape' ] : [], ...since?.properties_changed ? [ 'Other properties' ] : [], ...since?.type_changed ? [ 'Another type' ] : [],
	...joins.length ? [ `Joins ${ joins.map( ( { name } ) => name ).join( ', ' ) }` ] : [], ...leaves.length ? [ `Leaves ${ leaves.map( ( { name } ) => name ).join( ', ' ) }` ] : [],
].join( '. ' );

export const links: Feature = {
	actions: [ {
		id: 'check-links',
		about: 'Compares what the active model knows of the elements of the other models with these models as they are now. Use it on a model of costs, tasks or structural members. Gives what is new, changed and deleted, and which cost items and tasks use it. It changes nothing.',
		async run( app ) {

			for ( const [ model, session ] of await readAgain( app ) ) older.set( app.sessions.value.get( model )!, session.file );
			return app.work( 'Comparing the models', () => compare( app ).map( ( { link, changes, unlinked } ) => ( { model: link.name, changes, unlinked: unlinked.length } ) ) );

		},
	}, {
		id: 'update-links',
		about: 'Brings the active model up to date with the other models, after check-links: quantities, names and places follow, deleted elements leave their cost items and tasks, and new ones join where a query asks for them.',
		input: { ids: maybe( texts( 'The ids of the elements to update. All when you leave it out' ) ) },
		run( app, { ids } ) {

			const found = stateOf( app.session ).found.value ?? compare( app );
			app.session.edit( 'Update from the other models', ( file ) => {

				for ( const { link, model, changes } of found ) {

					const wanted = changes.filter( ( { guid } ) => ! ids || ids.includes( guid ) );
					if ( wanted.length ) syncLinks( file, link, app.sessions.value.get( model )!.file, wanted );

				}

			} );
			if ( ! ids ) for ( const session of app.sessions.value.values() ) older.delete( session );
			compare( app );

		},
	} ],
	panel: {
		id: 'links', title: 'Links to other models', icon: 'sync', wide: true,
		show( app ) {

			const { found, current } = stateOf( app.session );
			const all = linksOf( app );
			const changes = found.value?.flatMap( ( { changes } ) => changes ) ?? [];
			const unlinked = found.value?.filter( ( { link, unlinked } ) => unlinked.length && all.some( ( known ) => known.link.id === link.id && known.count ) ) ?? [];
			const select = ( pick: ( model: string ) => string[] ) => batch( () => app.sessions.value.forEach( ( { selection }, model ) => { selection.value = pick( model ); } ) );
			if ( ! all.length ) return [ { tag: 'p', set: { textContent: 'Open a project of several models first, or add a model in the panel Models. Then a cost item or a task of one model can have elements of another one.' } } ];
			return [ {
				tag: 'ui-bar',
				set: { items: [
					{ id: 'check', label: 'Check', icon: 'sync', text: true, help: 'Compare with the other models as they are now' },
					{ id: 'all', label: 'Update all', icon: 'done_all', text: true, enabled: changes.length > 0 },
					{ id: 'one', label: 'Update the marked one', icon: 'check', enabled: changes.some( ( { guid } ) => guid === current.value ) },
					{ id: 'clear', label: 'Clear the colours', icon: 'close', enabled: app.colours.value.size > 0 },
				] },
				onAction( id ) {

					if ( id === 'clear' ) app.colours.value = new Map();
					else return id === 'check' ? app.run( 'check-links' ) : app.run( 'update-links', id === 'one' ? { ids: [ current.value ] } : {} );

				},
			}, {
				tag: 'ui-table',
				set: { data: {
					columns: [ { id: 'name', label: 'Element' }, { id: 'change', label: 'What changed' }, { id: 'users', label: 'Used by' } ],
					rows: all.flatMap( ( { link, model, count } ) => {

						const result = found.value?.find( ( known ) => known.model === model );
						return [
							{ id: `model ${ model }`, strong: true, cells: { name: link.name, change: ! result ? '' : result.changes.length ? `${ result.changes.length } changes` : count ? 'Up to date' : '', users: `${ count.toLocaleString() } elements used` } },
							...result?.changes.map( ( change ) => ( { id: change.guid, level: 1, mark: COLOURS[ change.change ], cells: { name: change.name || change.ifcClass, change: wordsOf( change ), users: [ ...change.usedBy, ...change.joins ].map( ( { name } ) => name ).join( ', ' ) } } ) ) ?? [],
						];

					} ),
					current: current.value,
				} },
				onRow( id ) {

					current.value = id;
					const owner = found.value?.find( ( { changes } ) => changes.some( ( { guid } ) => guid === id ) );
					if ( ! owner ) return;
					select( ( model ) => model === owner.model ? [ id ] : [] );
					app.host.frame();

				},
			}, ...unlinked.length ? [ {
				tag: 'ui-bar' as const,
				set: { items: unlinked.map( ( { model, link, unlinked } ) => ( { id: model, label: `Select ${ unlinked.length.toLocaleString() } of ${ link.name } that nothing uses`, icon: 'select_all', text: true } ) ) },
				onAction: ( id: string ) => select( ( model ) => model === id ? unlinked.find( ( { model } ) => model === id )!.unlinked : [] ),
			} ] : [], { tag: 'p', set: { textContent: found.value ? '' : 'Check compares the elements that this model uses with the other models.' } } ];

		},
	},
};
