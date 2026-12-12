// This file was generated with the assistance of an AI coding tool.
//
// The details panel at the right: the project at a glance with no
// selection; else the facts of the item selected, the box to enter the
// progress of a task, and everything linked to it as buttons that jump to
// the other tabs.

import type { CostRow, Crew, Equipment, Material, Order, Review, ReviewTask } from '../../programme/types.js';
import { el } from '../dom.js';
import type { Child } from '../dom.js';
import { amount, dmy, idOf, KIND_LABEL, kindOf, ORDER, short } from './format.js';
import type { View } from './state.js';

function chip( view: View, key: string, m: Review, extra = '' ): HTMLElement {

	const money = view.money();
	const it = m.item( key );
	const kind = kindOf( key );
	let sub = '';
	if ( kind === 'task' && it ) {

		const t = it as ReviewTask;
		sub = t.milestone ? `◆ ${ dmy( t.finish ) }` : `${ dmy( t.start ) } – ${ dmy( t.finish ) }${ t.completion >= 1 ? ' · done' : '' }`;

	}

	if ( kind === 'cost' && it ) sub = `${ amount( money, ( it as CostRow ).actual ) } of ${ amount( money, ( it as CostRow ).budget ) }`;
	if ( kind === 'order' && it ) sub = amount( money, ( it as Order ).value );
	return el( 'button', { type: 'button', className: `cp-rv-chip k-${ kind }${ extra }`, title: `Go to ${ m.label( key ) }`, onclick: () => view.select( key, { jump: true } ) },
		el( 'span', {}, kind === 'cost' ? idOf( key ) : kind === 'order' ? `${ idOf( key ) } · ${ ( it as Order | null )?.supplier ?? '' }` : m.label( key ) ), sub ? el( 'small', {}, sub ) : null,
	);

}

function linkSection( view: View, title: string, keys: string[], m: Review, { limit = 12, cls = '' } = {} ): HTMLElement | null {

	if ( ! keys.length ) return null;
	const box = el( 'div', { className: 'cp-rv-links' }, el( 'h5', {}, `${ title } · ${ keys.length }` ) );
	const list = el( 'div', { className: 'cp-rv-chips' } );
	keys.slice( 0, limit ).forEach( ( k ) => list.append( chip( view, k, m, cls ) ) );
	if ( keys.length > limit ) {

		list.append( el( 'button', {
			type: 'button', className: 'cp-rv-chip more', onclick: () => {

				list.replaceChildren( ...keys.map( ( k ) => chip( view, k, m, cls ) ) );

			},
		}, `+${ keys.length - limit } more` ) );

	}

	box.append( list );
	return box;

}

type Fact = [ string, Child ] | null | undefined | false | '';

function facts( rows: Fact[] ): HTMLElement {

	return el( 'dl', { className: 'cp-rv-facts' }, ...rows.flatMap( ( row ) => ( row ? [ el( 'dt', {}, row[ 0 ] ), el( 'dd', {}, row[ 1 ] ) ] : [] ) ) );

}

/** The box to enter the progress of a task (or to say that a milestone is reached). */
function progressBox( view: View, it: ReviewTask ): HTMLElement | null {

	const progress = view.progress;
	if ( ! progress ) return null;
	const apply = ( percent: number | string | null ): void => {

		view.ui.note = null;
		progress.set( it.id, percent == null ? null : Math.min( 100, Math.max( 0, Number( percent ) || 0 ) ) / 100 );
		view.render();

	};

	const pct = Math.round( it.completion * 100 );
	const quick = ( label: string, value: number ): HTMLElement => el( 'button', { type: 'button', className: `cp-rv-pbtn${ pct === value ? ' on' : '' }`, onclick: () => apply( value ) }, label );
	const source = it.edited
		? el( 'p', { className: 'cp-rv-pnote is-edited' }, `You changed this. Value in the IFC file: ${ Math.round( it.savedProgress * 100 ) }%. `,
			el( 'button', { type: 'button', className: 'cp-rv-plink', onclick: () => apply( null ) }, 'Put it back' ) )
		: el( 'p', { className: 'cp-rv-pnote' }, it.measured ? 'This value was entered by a person and saved.' : 'This value comes from the dates of the plan. Change it if the site is ahead or late.' );
	if ( it.milestone ) return el( 'div', { className: 'cp-rv-progress' },
		el( 'h5', {}, 'Is this milestone reached?' ),
		el( 'div', { className: 'cp-rv-pbtns' }, quick( 'Yes, reached', 100 ), quick( 'Not yet', 0 ) ),
		source );
	const range = el( 'input', { type: 'range', min: 0, max: 100, step: 5, value: pct, 'aria-label': 'Progress of the task' } );
	const number = el( 'input', { type: 'number', min: 0, max: 100, step: 1, value: pct, 'aria-label': 'Progress in percent' } );
	range.addEventListener( 'input', () => {

		number.value = range.value;

	} );
	range.addEventListener( 'change', () => apply( range.value ) );
	number.addEventListener( 'change', () => apply( number.value ) );
	return el( 'div', { className: 'cp-rv-progress' },
		el( 'h5', {}, 'How much of this task is done?' ),
		el( 'div', { className: 'cp-rv-prow' }, range, number, el( 'b', {}, '%' ) ),
		el( 'div', { className: 'cp-rv-pbtns' }, quick( 'Not started', 0 ), quick( 'Half', 50 ), quick( 'Done', 100 ) ),
		source );

}

/** An extra cost charged on a line (the transactions of the cost plan). */
interface Transaction {
	wbs?: string;
	unplanned?: boolean;
	amount?: number;
	description?: string;
	date?: string;
	commitment?: string;
	task?: string;
}

export function renderInspector( view: View, m: Review ): void {

	const { ui, inspector } = view;
	const money = view.money();
	inspector.replaceChildren();
	if ( ! ui.selected ) {

		const t = m.cost?.total;
		const running = m.tasks.filter( ( x ) => x.running );
		inspector.append( ...[
			el( 'h4', {}, 'Project at a glance' ),
			facts( [
				m.today && [ 'Today', dmy( m.today ) ],
				[ 'End', dmy( m.finish ) ],
				t && [ 'Budget', amount( money, t.budget ) ],
				t && [ 'Work done', `${ amount( money, t.actual ) } (${ Math.round( 100 * t.actual / Math.max( 1, t.budget ) ) }%)` ],
				t && [ 'Still to pay', amount( money, t.budget - t.actual ) ],
			] ),
			el( 'p', { className: 'cp-muted cp-rv-howto' }, 'Click any line in the list. Its details come here, with buttons to go to what is linked to it.' ),
			linkSection( view, 'Next milestones', m.tasks.filter( ( x ) => x.milestone && x.completion < 1 && /\.M\d+$/.test( x.id ) ).sort( ( x, y ) => ( x.finish < y.finish ? - 1 : 1 ) ).slice( 0, 6 ).map( ( x ) => x.key ), m ),
			linkSection( view, 'Running today', running.map( ( x ) => x.key ), m ),
			linkSection( view, 'Lines over budget', ( m.cost?.over ?? [] ).map( ( c ) => `cost:${ c }` ), m ),
		].filter( ( x ): x is HTMLElement => x != null ) );
		return;

	}

	const key = ui.selected;
	const kind = kindOf( key );
	const it = m.item( key );
	const links = m.links( key );
	const task = kind === 'task' ? it as ReviewTask | null : null;
	const top = el( 'div', { className: 'cp-rv-insp-head' },
		ui.history.length ? el( 'button', { type: 'button', className: 'cp-review-icon cp-rv-back', title: 'Go back to the line you looked at before (Backspace)', onclick: view.back }, '← Back' ) : null,
		el( 'small', { className: `cp-rv-kind k-${ kind }` }, task?.milestone ? '◆ Milestone' : KIND_LABEL[ kind ] ?? kind ),
	);
	inspector.append( top, el( 'h4', {}, m.label( key ) ) );
	if ( ! it ) return;

	if ( task ) {

		const moved = task.baselineStart !== task.start || task.baselineFinish !== task.finish;
		if ( task.milestone ) inspector.append( facts( [
			[ 'Code', task.id ],
			[ 'Date', dmy( task.finish ) ],
			[ 'Status', task.completion >= 1 ? 'Reached' : 'To come' ],
			moved && [ 'First plan', dmy( task.baselineFinish ) ],
		] ), progressBox( view, task ) ?? '' );
		else inspector.append( progressBox( view, task ) ?? '', facts( [
			[ 'Code', task.id ],
			[ 'Dates', `${ dmy( task.start ) } – ${ dmy( task.finish ) }${ task.slip > 0 ? ` (${ task.slip } days late)` : '' }` ],
			moved && [ 'First plan', `${ dmy( task.baselineStart ) } – ${ dmy( task.baselineFinish ) }` ],
			[ 'Duration', `${ task.duration } working days` ],
			[ 'Progress', `${ Math.round( task.completion * 100 ) }%${ task.completion >= 1 ? ' · done' : task.critical ? ' · no spare time (critical)' : task.float != null ? ` · ${ task.float } days of spare time` : '' }` ],
			[ 'Work', [ task.quantity && task.unit ? `${ task.quantity } ${ task.unit }` : null, task.gangs && task.gangSize ? `${ task.gangs } gang${ Number( task.gangs ) > 1 ? 's' : '' } of ${ task.gangSize }` : null, task.trade ].filter( Boolean ).join( ' · ' ) ],
			task.cost && [ 'Cost', `budget ${ amount( money, task.cost.budget ) } · done ${ amount( money, task.cost.budget * task.completion ) }` ],
			task.packageName ? [ 'Package', String( task.packageName ) ] : null,
		] ) );
		// The sequence, first: what must be complete before this task, and what it lets start.
		const seq = ( title: string, ids: string[], sort: ( x: ReviewTask, y: ReviewTask ) => number ): HTMLElement | null => linkSection( view, title, [ ...new Set( ids ) ].map( ( x ) => m.item( `task:${ x }` ) as ReviewTask | null ).filter( ( x ): x is ReviewTask => Boolean( x ) ).sort( sort ).map( ( x ) => x.key ), m, { limit: 8, cls: ' logic' } );
		const before = seq( '← Before this (must come first)', links.before, ( x, y ) => ( x.finish > y.finish ? - 1 : 1 ) );
		const after = seq( 'After this (comes next) →', links.after, ( x, y ) => ( x.start < y.start ? - 1 : 1 ) );
		inspector.append( el( 'div', { className: 'cp-rv-seq' },
			before ?? el( 'p', { className: 'cp-muted' }, 'Nothing comes before this: it is a start of the plan.' ),
			after ?? el( 'p', { className: 'cp-muted' }, 'Nothing comes after this: it is an end of the plan.' ) ) );

	} else if ( kind === 'cost' ) {

		const row = it as CostRow;
		inspector.append( facts( [
			[ 'Line', `${ row.lineType && row.lineType !== 'SUMMARY' ? ` · ${ String( row.lineType ).toLowerCase() }` : '' }` ],
			[ 'Budget', `${ amount( money, row.budget ) }${ row.changes ? ` (${ amount( money, row.original ) } ${ row.changes > 0 ? '+' : '' }${ amount( money, row.changes ) } moved)` : '' }` ],
			[ 'Committed', amount( money, row.committed ) ],
			[ 'Spent', amount( money, row.actual ) ],
			[ 'Forecast', `${ amount( money, row.forecast ) } · variance ${ amount( money, row.variance ) }` ],
			[ 'Uncommitted', amount( money, row.headroom ) ],
		] ) );
		const txs = ( ( m.cost?.transactions ?? [] ) as Transaction[] ).filter( ( t ) => t.wbs === idOf( key ) && t.unplanned ).slice( - 5 );
		if ( txs.length ) inspector.append( el( 'div', { className: 'cp-rv-links' }, el( 'h5', {}, 'Extras charged here' ), ...txs.map( ( t ) => el( 'p', { className: 'cp-rv-tx' }, el( 'b', {}, amount( money, t.amount ) ), ` ${ t.description }`, el( 'small', {}, ` ${ t.date }${ t.commitment ? ` · ${ t.commitment }` : '' }${ t.task ? ` · ${ t.task }` : '' }` ) ) ) ) );

	} else if ( kind === 'crew' ) {

		const crew = it as Crew;
		inspector.append( facts( [[ 'Subcontractor', String( crew.supplier ?? 'not let' ) ], [ 'Work order', crew.order ?? '—' ], [ 'Gang', `${ crew.gangSize ?? '?' } operatives` ], [ 'Today', `${ crew.today } gangs` ], [ 'Cost', `budget ${ amount( money, crew.cost.budget ) } · committed ${ amount( money, crew.cost.committed ) } · spent ${ amount( money, crew.cost.actual ) }` ]] ) );

	} else if ( kind === 'equip' ) {

		const eq = it as Equipment;
		inspector.append( facts( [[ 'Type', eq.cls ], [ 'On site', `${ short( eq.mobilise ) } – ${ short( eq.demobilise ) }` ], [ 'Serves', eq.serves.join( ', ' ) || '—' ], [ 'Hire line', eq.hire ?? '—' ], eq.cost && [ 'Hire', `budget ${ amount( money, eq.cost.budget ) } · spent ${ amount( money, eq.cost.actual ) }` ], [ 'Today', `${ eq.today } tasks` ]] ) );

	} else if ( kind === 'mat' ) {

		const mat = it as Material;
		inspector.append( facts( [[ 'Supplier', mat.supplier ?? '—' ], [ 'In all', `${ Math.round( mat.total ).toLocaleString( 'en-GB' ) } ${ mat.unit }` ], [ 'Today', `${ mat.today } ${ mat.unit }` ]] ) );

	} else if ( kind === 'order' ) {

		const o = it as Order;
		inspector.append( facts( [[ 'Type', ORDER[ String( o.type ) ] ?? String( o.type ) ], [ 'Supplier', String( o.supplier ) ], [ 'Value', amount( money, o.value ) ], [ 'Raised', o.date == null ? '—' : String( o.date ) ], o.varies && [ 'Varies', o.varies ], o.costCode ? [ 'Cost code', String( o.costCode ) ] : null ] ) );

	}

	const others = ( list: string[], k: string ): string[] => list.map( ( x ) => `${ k }:${ x }` ).filter( ( x ) => x !== key );
	const leafCost = links.cost.filter( ( c ) => kind !== 'cost' || m.cost?.row( c )?.leaf || c === idOf( key ) );
	inspector.append( ...[
		linkSection( view, 'Tasks', others( links.tasks, 'task' ), m ),
		linkSection( view, 'Cost lines', others( leafCost, 'cost' ), m ),
		linkSection( view, 'Work orders', others( links.orders, 'order' ), m ),
		linkSection( view, 'Crews', others( links.crews, 'crew' ).filter( ( k ) => ! /notdefined$/i.test( k ) ), m ),
		linkSection( view, 'Equipment', others( links.equipment, 'equip' ), m ),
		linkSection( view, 'Materials', others( links.materials, 'mat' ), m ),
	].filter( ( x ): x is HTMLElement => x != null ) );

}
