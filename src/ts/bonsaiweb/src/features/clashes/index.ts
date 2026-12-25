// This file was generated with the assistance of an AI coding tool.

import { detectClashes, mergeRun, type Clash, type ClashSet, type ClashStatus } from 'ifcopenshell/toolkit/clash';
import type { App, Feature } from '../../core/feature.js';
import { choice, maybe, number, text } from '../../core/input.js';
import { remember } from '../../core/session.js';
import { signal } from '../../core/signal.js';
import { load } from '../../files/open.js';

const MODES = { intersection: 'They go into each other', collision: 'They touch', clearance: 'They are too near' };
const STATUSES: Record<ClashStatus, string> = { new: 'New', active: 'Active', reviewed: 'Reviewed', approved: 'Approved', resolved: 'Resolved' };
interface Search { a: string; b: string; mode: keyof typeof MODES; distance: number }
const stateOf = remember( () => ( {
	search: signal<Search>( { a: 'IfcElement, ! IfcDoor, ! IfcWindow', b: '', mode: 'intersection', distance: 0.01 } ),
	clashes: signal<Clash[] | null>( null ),
	current: signal( '' ),
} ) );

/** Tests the elements, and keeps what people said about the clashes that were there before. */
async function detect( app: App, { a, b, mode, distance }: Search ): Promise<Clash[]> {

	const { clashes } = stateOf( app.session );
	const { file } = app.session;
	return app.work( 'Looking for clashes', async () => {

		await load( [ 'kernel', 'opencascade' ], [ 'tree', 'opencascade.trianglebvh' ] );
		const groups = { name: 'Clashes', a: { models: [], classes: a }, b: b ? { models: [], classes: b } : null };
		const set: ClashSet = mode === 'intersection' ? { ...groups, mode, tolerance: distance, checkAll: true } : mode === 'clearance' ? { ...groups, mode, clearance: distance, checkAll: true } : { ...groups, mode, allowTouching: true };
		return clashes.value = mergeRun( detectClashes( [ { id: 'model', file } ], set ).hits, clashes.value ?? [], new Date().toISOString() );

	} );

}

/** Selects the two elements of a clash, gives each a colour, and goes there. */
function show( { session, colours, host }: App, key: string ): void {

	const { clashes, current } = stateOf( session );
	const { a, b } = clashes.value!.find( ( clash ) => clash.key === key )!;
	current.value = key;
	session.selection.value = [ a.guid, b.guid ];
	colours.value = new Map( [ [ a.guid, '#ff7a45' ], [ b.guid, '#4dabf7' ] ] );
	host.frame();

}

export const clashes: Feature = {
	actions: [ {
		id: 'detect-clashes',
		about: 'Finds elements that clash. Gives the pairs, the deepest first, with the distance in metres and the point.',
		input: { a: text( 'Which elements, such as "IfcBeam, IfcColumn", or "IfcElement, ! IfcDoor"' ), b: maybe( text( 'Against which ones. The same ones when you leave it out' ) ), mode: maybe( choice( 'What a clash is: they go into each other, they touch, or they are too near', Object.keys( MODES ) ) ), distance: maybe( number( 'In metres: how deep they may go into each other, or how near they may be. 0.01 when you leave it out' ) ) },
		run: ( app, { a, b = '', mode = 'intersection', distance = 0.01 } ) => detect( app, stateOf( app.session ).search.value = { a, b, mode, distance } ),
	}, {
		id: 'show-clash',
		about: 'Selects the two elements of a clash and turns the view to them.',
		input: { key: text( 'The key of the clash' ) },
		run: ( app, { key } ) => show( app, key ),
	} ],
	panel: {
		id: 'clashes', title: 'Clashes', icon: 'join_inner', wide: true,
		show( app ) {

			const { search, clashes, current } = stateOf( app.session );
			const { a, b, mode, distance } = search.value;
			const change = ( key: string, part: Partial<Clash> ) => clashes.value = clashes.value!.map( ( clash ) => clash.key === key ? { ...clash, ...part } : clash );
			const clash = clashes.value?.find( ( { key } ) => key === current.value );
			return [ {
				tag: 'ui-fields',
				set: { fields: [
					{ id: 'a', label: 'Elements', value: a, kind: 'text', help: 'Classes, such as "IfcBeam, IfcColumn"' },
					{ id: 'b', label: 'Against', value: b, kind: 'text', help: 'Empty is against the same ones' },
					{ id: 'mode', label: 'They clash when', value: mode, kind: 'choice', options: MODES },
					...mode === 'collision' ? [] : [ { id: 'distance', label: mode === 'clearance' ? 'Nearer than (m)' : 'Deeper than (m)', value: distance, kind: 'number' as const, min: 0 } ],
				] },
				onChange: ( { id, value } ) => { search.value = { ...search.value, [ id ]: value }; },
			}, {
				tag: 'ui-bar',
				set: { items: [ { id: 'detect', label: 'Find clashes', icon: 'join_inner', text: true }, { id: 'issue', label: 'Make an issue', icon: 'add_comment', text: true, enabled: !! clash } ] },
				onAction: ( id ) => id === 'detect' ? detect( app, search.value ) : app.run( 'add-issue', { title: `${ clash!.a.name || clash!.a.ifcClass } clashes with ${ clash!.b.name || clash!.b.ifcClass }`, description: `${ clash!.distance.toFixed( 3 ) } m`, ids: [ clash!.a.guid, clash!.b.guid ] } ),
			}, ...clashes.value?.length ? [ {
				tag: 'ui-table' as const,
				set: { data: {
					columns: [ { id: 'a', label: 'Element' }, { id: 'b', label: 'Clashes with' }, { id: 'distance', label: 'Distance', digits: 3 }, { id: 'group', label: 'Group', digits: 0 }, { id: 'status', label: 'Status' } ],
					rows: clashes.value.map( ( { key, a, b, distance, group, status } ) => ( { id: key, cells: { a: a.name || a.ifcClass, b: b.name || b.ifcClass, distance, group, status: STATUSES[ status ] } } ) ),
					current: current.value,
				} },
				onRow: ( key: string ) => show( app, key ),
			} ] : clashes.value ? [ { tag: 'p' as const, set: { textContent: 'Nothing clashes.' } } ] : [], ...clash ? [ {
				tag: 'ui-fields' as const,
				set: { fields: [
					{ id: 'status', label: 'Status', value: clash.status, kind: 'choice' as const, options: STATUSES },
					{ id: 'assignee', label: 'For', value: clash.assignee, kind: 'text' as const },
					{ id: 'comment', label: 'Comment', value: clash.comment, kind: 'text' as const },
				] },
				onChange: ( { id, value }: { id: string, value: unknown } ) => change( clash.key, { [ id ]: value } ),
			} ] : [] ];

		},
	},
};
