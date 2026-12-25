// This file was generated with the assistance of an AI coding tool.

import { diff, type FileDiff } from 'ifcopenshell/toolkit/diff';
import type { App, Feature, Given } from '../../core/feature.js';
import { remember } from '../../core/session.js';
import { signal } from '../../core/signal.js';
import { open } from '../../files/open.js';
import { find } from '../../model/find.js';

const COLOURS = { added: '#30a14e', changed: '#ff9f0a', deleted: '#d93025' };
const WORDS = { attributes_changed: 'attributes', type_changed: 'type', properties_changed: 'properties', container_changed: 'storey', aggregate_changed: 'whole', classification_changed: 'classification', geometry_changed: 'shape' };
interface Result extends FileDiff { with: string; names: Record<string, string> }
const resultOf = remember( () => signal<Result | null>( null ) );

/** Compares the file that is open with an older one. */
async function compare( app: App, { name, bytes }: Given ): Promise<void> {

	const { file } = app.session;
	const found = await app.work( `Comparing with ${ name }`, async (): Promise<Result> => {

		const old = await open( bytes, name );
		const result = diff( old, file, { relationships: [ 'geometry', 'attributes', 'type', 'property', 'container', 'aggregate', 'classification' ] } );
		return { ...result, with: name, names: Object.fromEntries( result.deleted.map( ( id ) => [ id, find( old, id )?.Name || find( old, id )?.isA() ] ) ) };

	} );
	resultOf( app.session ).value = found;
	app.colours.value = new Map( [ ...found.added.map( ( id ) => [ id, COLOURS.added ] as const ), ...Object.keys( found.changed ).map( ( id ) => [ id, COLOURS.changed ] as const ) ] );

}

export const compareFiles: Feature = {
	actions: [ {
		id: 'compare',
		async run( app ) {

			const given = await app.host.ask( '.ifc' );
			if ( given ) await compare( app, given );

		},
	}, {
		id: 'read-changes',
		about: 'Gives what changed since the older file that the person compared this one with: the ids that were added, deleted and changed.',
		run: ( { session } ) => resultOf( session ).value,
	} ],
	panel: {
		id: 'compare', title: 'Compare', icon: 'difference', wide: true,
		show( app ) {

			const { file, selection } = app.session;
			const result = resultOf( app.session ).value;
			const nameOf = ( id: string ) => find( file, id )?.Name || find( file, id )?.isA() || result!.names[ id ] || id;
			const rows = result ? [
				...result.added.map( ( id ) => ( { id, mark: COLOURS.added, cells: { name: nameOf( id ), change: 'Added' } } ) ),
				...Object.entries( result.changed ).map( ( [ id, changes ] ) => ( { id, mark: COLOURS.changed, cells: { name: nameOf( id ), change: `Changed: ${ Object.keys( changes ).map( ( key ) => WORDS[ key as keyof typeof WORDS ] ).join( ', ' ) }` } } ) ),
				...result.deleted.map( ( id ) => ( { id, mark: COLOURS.deleted, cells: { name: nameOf( id ), change: 'Deleted' } } ) ),
			] : [];
			return [ {
				tag: 'ui-bar',
				set: { items: [ { id: 'compare', label: 'Compare with an older file', icon: 'difference', text: true }, { id: 'clear', label: 'Clear the colours', icon: 'close', enabled: app.colours.value.size > 0 } ] },
				onAction( id ) {

					if ( id === 'compare' ) return app.run( id );
					app.colours.value = new Map();

				},
			}, ...rows.length ? [ {
				tag: 'ui-table' as const,
				set: { data: { columns: [ { id: 'name', label: 'Element' }, { id: 'change', label: `Since ${ result!.with }` } ], rows, current: selection.value[ 0 ] } },
				onRow( id: string ) {

					if ( ! find( file, id ) ) return; // it is not in this file any more
					selection.value = [ id ];
					app.host.frame();

				},
			} ] : [ { tag: 'p' as const, set: { textContent: result ? `Nothing changed since ${ result.with }.` : 'See what was added, changed and deleted since an older version of this file.' } } ] ];

		},
	},
};
