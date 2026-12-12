// This file was generated with the assistance of an AI coding tool.
//
// The Business plan and Residences tabs: the Business Plan and Units sheets
// of the workbook as printed reports, computed again in the page. A fixed
// number of the plan is an input: double-click it to type another value;
// the value goes into reviewData( context ).business.cells (one undo step).

import { formatCell, splitAddr } from '../../finance/business-plan.js';
import type { CellValue, SheetCell } from '../../finance/business-plan.js';
import type { Review } from '../../programme/types.js';
import { el } from '../dom.js';
import type { Child } from '../dom.js';
import { add } from './controls.js';
import { escapeRe, parseTyped, unitText } from './format.js';
import { BP, UNITS } from './model.js';
import type { Business } from './model.js';

/** A line of a report table: its cells by column and how it looks. */
interface Line {
	group: string;
	cells: Map<string, HTMLTableCellElement>;
	gapBefore: boolean;
	total: boolean;
	grand: boolean;
	sub: boolean;
	head: boolean;
	note: boolean;
	dim: boolean;
	header: boolean;
}

/** Sets or takes away a value the user typed in a cell of the plan: one undo step. */
function setCell( b: Business, key: string, value: CellValue | null ): void {

	const cells = { ...b.cells };
	if ( value == null ) delete cells[ key ];
	else cells[ key ] = value;
	b.edit( { cells } );

}

/** The patterns of the plan's currency and of its second currency. */
function currencyTests( b: Business ): { money: RegExp, caption: RegExp, priceIn: RegExp, otherLabel: RegExp | null } {

	const code = escapeRe( b.s.planCurrency );
	const other = b.s.otherCurrency;
	return {
		money: new RegExp( `^\\(?-?${ escapeRe( b.planSymbol ) }` ),
		caption: new RegExp( `^(${ escapeRe( b.planSymbol ) }|Price in (${ code }${ other ? `|(?:${ other }).*` : '' }))$`, 'i' ),
		priceIn: new RegExp( `^\\s*Price in ${ code }\\s*$`, 'i' ),
		otherLabel: other ? new RegExp( `^\\s*Price in (?:${ other })`, 'i' ) : null,
	};

}

/** One cell of the plan: a <td>, or null when it is not shown (the second currency). */
function sheetCell( b: Business, sheet: string, c: SheetCell, L: string, perArea: boolean, tests: ReturnType<typeof currencyTests> ): HTMLTableCellElement | null {

	const { plan, derivedKeys: derived, derivedLabels, fx } = b;
	const key = `${ sheet }!${ c.addr }`;
	const v = plan.value( sheet, c.addr );
	const numeric = typeof v === 'number';
	const plain = formatCell( v, c.nf );
	// One currency only: no column in the second currency, and its heading goes with it.
	if ( ( numeric && b.otherCurrency?.test( plain ) ) || ( ! numeric && tests.otherLabel?.test( String( c.v ) ) ) ) {

		return null;

	}

	// Money: in the currency of the top bar; large amounts in the unit chosen ($, k, M).
	const isMoney = numeric && tests.money.test( plain );
	const scaled = isMoney && ! perArea && ! ( sheet === BP && L === 'G' ) && ( sheet !== UNITS || Math.abs( v ) >= 10000 );
	const bpMoney = ( x: number, unit = fx.unit ): string => unitText( x * fx.factor, fx.symbol, unit );
	const show = ( x: CellValue | undefined ): string => ( ! isMoney ? formatCell( x, c.nf ) : scaled && fx.unit !== '1' ? bpMoney( Number( x ) ) : fx.factor === 1 ? formatCell( x, c.nf ) : bpMoney( Number( x ), '1' ) );
	const td = el( 'td', { className: `c-${ L }${ numeric ? ' is-num' : '' }${ c.b ? ' is-bold' : '' }` } );
	if ( derived.has( key ) ) {

		td.textContent = show( v as CellValue );
		td.classList.add( 'is-derived' );
		td.title = `${ c.addr }: ${ derived.get( key ) }. The page computes this number.${ Math.abs( Number( v ) - Number( c.v ) ) > 0.5 ? `\nSaved value: ${ show( c.v ) }` : '' }`;

	} else if ( numeric && plan.isInput( sheet, c.addr ) ) {

		// An input of the plan: a plain cell with a mark. Double-click to type; Enter applies, Escape cancels.
		const changed = plan.isSet( key );
		td.classList.add( 'is-input' );
		if ( changed ) td.classList.add( 'is-changed' );
		td.title = `${ c.addr }: an input of the plan${ isMoney ? `, in ${ fx.code }` : '' }. Double-click to change it.${ changed ? `
Saved value: ${ show( c.v ) }` : '' }`;
		const draw = (): void => td.replaceChildren( show( v ), ...( changed ? [ el( 'button', { type: 'button', className: 'cp-bp-undo', title: `Back to the saved value ${ show( c.v ) }`, onclick: () => setCell( b, key, null ) }, '↺' ) ] : [] ) );
		draw();
		td.addEventListener( 'dblclick', () => {

			if ( td.querySelector( 'input' ) ) return;
			const raw = /%/.test( c.nf ?? '' ) ? `${ Number( ( v * 100 ).toPrecision( 10 ) ) }%` : isMoney ? String( Math.round( v * fx.factor * 100 ) / 100 ) : String( v );
			const input = el( 'input', { className: 'cp-bp-input', value: raw, 'aria-label': `${ c.addr }` } );
			let done = false;
			const end = ( commit: boolean ): void => {

				if ( done ) return;
				done = true;
				td.classList.remove( 'is-editing' );
				if ( ! commit || input.value.trim() === raw ) return draw();
				const typed = parseTyped( input.value );
				const n = typed != null && isMoney ? typed / fx.factor : typed;
				setCell( b, key, n == null || Math.abs( n - Number( c.v ) ) < 1e-9 ? null : n );

			};

			input.addEventListener( 'blur', () => end( true ) );
			input.addEventListener( 'keydown', ( e ) => {

				if ( e.key === 'Enter' ) end( true );
				if ( e.key === 'Escape' ) end( false );

			} );
			td.classList.add( 'is-editing' );
			td.replaceChildren( input );
			input.focus();
			input.select();

		} );

	} else {

		const moved = Boolean( c.f ) && numeric && typeof c.v === 'number' && Math.abs( v - c.v ) > Math.max( 0.5, Math.abs( c.v ) * 1e-9 );
		td.textContent = numeric ? show( v ) : derivedLabels.get( key ) ?? ( sheet === BP && tests.priceIn.test( plain ) ? `Price in ${ fx.code }` : plain );
		if ( c.f ) td.title = `${ c.addr } ${ c.f }${ plan.refs( sheet, c.addr ).some( ( r ) => derived.has( r ) ) ? ' (from numbers that the page computes)' : '' }${ moved ? `\nSaved value: ${ show( c.v ) }` : '' }`;
		if ( moved ) {

			td.classList.add( v > ( c.v as number ) ? 'is-up' : 'is-down' );
			td.append( el( 'small', {}, ` ${ v > ( c.v as number ) ? '▲' : '▼' }` ) );

		}

	}

	return td;

}

/**
 * A sheet of the plan as a printed report: no column letters or row numbers, light rule lines,
 * headings and totals in bold with a line under the row. In the Business Plan sheet, the
 * figures above the cost breakdown are grouped as Assumptions, in the same columns as the costs.
 * The Business Plan sheet gives three tables (assumptions, plan, funding); another sheet one (all).
 */
function sheetTables( b: Business, sheet: string ): Record<string, HTMLTableElement> {

	const cells = b.plan.cellsOf( sheet );
	const tests = currencyTests( b );
	const at = new Map( cells.map( ( c ) => [ c.addr, c ] ) );
	const pos = cells.map( ( c ) => splitAddr( c.addr ) ?? { col: 0, row: 0, letters: '' } );
	const maxRow = Math.max( ...pos.map( ( p ) => p.row ) );
	const cols = [ ...new Set( pos.map( ( p ) => p.letters ) ) ].sort( ( a, c ) => a.length - c.length || ( a < c ? - 1 : 1 ) );
	const textOf = ( c: SheetCell | undefined ): string => ( typeof c?.v === 'string' ? c.v.trim() : '' );
	const breakdownRow = sheet === BP ? /\d+/.exec( cells.find( ( c ) => /^BREAKDOWN$/i.test( textOf( c ) ) )?.addr ?? '' )?.[ 0 ] : null;
	const lines: Line[] = [];
	let gap = false;
	let funding = false;
	let lastGroup: string | null = null;
	for ( let r = 1; r <= maxRow; r ++ ) {

		const raw = cols.map( ( L ) => at.get( `${ L }${ r }` ) );
		const rowText = raw.map( textOf ).join( ' ' );
		// Not in the report: the title (the card has it) and the exchange rate (in the top bar).
		if ( sheet === BP && ( /Ex\.?\s*Rate/i.test( rowText ) || ( r === 1 && /^BUSINESS PLAN$/i.test( rowText.trim() ) ) ) ) continue;
		const perArea = /per sqm|per m²|per m2/i.test( rowText );
		const out = new Map<string, HTMLTableCellElement>();
		raw.forEach( ( c, i ) => {

			if ( ! c ) return;
			const L = cols[ i ] as string;
			// The currency and "Price in" captions: one column heading on the BREAKDOWN row instead.
			if ( sheet === BP && tests.caption.test( textOf( c ) ) ) return;
			const td = sheetCell( b, sheet, c, L, perArea, tests );
			if ( td ) out.set( L, td );

		} );
		const isAssumption = Boolean( breakdownRow ) && r < Number( breakdownRow );
		if ( isAssumption ) {

			for ( const td of out.values() ) td.classList.remove( 'is-bold' );

			// Label in column D and value in E: move them to the label and amount columns of the costs.
			if ( ! out.has( 'B' ) && out.has( 'D' ) && ! out.get( 'D' )?.classList.contains( 'is-num' ) ) {

				out.set( 'B', out.get( 'D' ) as HTMLTableCellElement );
				out.delete( 'D' );

			}

			if ( ! out.has( 'D' ) && out.has( 'E' ) ) {

				out.set( 'D', out.get( 'E' ) as HTMLTableCellElement );
				out.delete( 'E' );

			}

		}

		if ( ! out.size ) {

			gap = lines.length > 0;
			continue;

		}

		// Three tables in the Business Plan sheet: assumptions, the plan (costs to profit), investment and funding.
		if ( sheet === BP && /^\s*Total Investment/i.test( rowText ) ) funding = true;
		const group = sheet !== BP ? 'all' : isAssumption ? 'assumptions' : funding ? 'funding' : 'plan';
		if ( group !== lastGroup ) gap = false;
		lastGroup = group;

		if ( breakdownRow && r === Number( breakdownRow ) ) out.set( 'D', el( 'td', { className: 'is-num is-caption' }, `Amount (${ b.fx.code })` ) );
		const nums = [ ...out.values() ].filter( ( td ) => td.classList.contains( 'is-num' ) ).length;
		const bold = raw.some( ( c ) => c?.b );
		const letter = /^[A-E]$/.test( textOf( at.get( `A${ r }` ) ) );
		const head = ! nums && ( bold || /:$/.test( rowText.trim() ) || /^[A-Z][A-Z\s()+-]+$/.test( rowText.trim() ) || ( sheet === UNITS && /^No\.?$/.test( textOf( at.get( `A${ r }` ) ) ) ) );
		const note = out.size === 1 && rowText.length > 90;
		// A label with no amount and no heading: a line of description (the trades in the construction total).
		const dim = ! nums && ! head && ! note && out.size === 1;
		// Per m²: the amount and its unit in one cell.
		if ( out.has( 'G' ) && out.has( 'H' ) ) {

			out.get( 'G' )?.append( el( 'small', {}, ` ${ ( out.get( 'H' )?.textContent ?? '' ).trim().replace( /^\/m2$/, '/m²' ) }` ) );
			out.delete( 'H' );

		}

		// A "Total ..." row is not a sub-total row of the page (as in the first version of the page).
		const isTotal = /^\s*(CAPITAL INVESTED|Remaining to fund)/i.test( rowText );
		lines.push( { group, cells: out, gapBefore: gap, total: letter, grand: letter && /Profit/i.test( rowText ), sub: ! letter && ! isAssumption && nums > 0 && isTotal, head, note, dim, header: sheet === UNITS && /^No\.?$/.test( textOf( at.get( `A${ r }` ) ) ) } );
		gap = false;

	}

	const groups = [ ...new Set( lines.map( ( l ) => l.group ) ) ];
	return Object.fromEntries( groups.map( ( g ) => [ g, tableOf( lines.filter( ( l ) => l.group === g ) ) ] ) );

}

/** One report table from its lines: the columns that have a value; the price per m² floats right of the lines. */
function tableOf( lines: Line[] ): HTMLTableElement {

	const cols = [ ...new Set( lines.flatMap( ( l ) => [ ...l.cells.keys() ] ) ) ].sort( ( a, b ) => a.length - b.length || ( a < b ? - 1 : 1 ) );
	const shown = cols.filter( ( L ) => L !== 'G' || lines.some( ( l ) => l.cells.has( 'D' ) ) );
	const float = shown.includes( 'G' ) && ! lines.some( ( l ) => l.cells.has( 'E' ) );
	const ruled = float ? shown.filter( ( L ) => L !== 'G' ) : shown;
	const table = el( 'table', { className: `cp-bp-sheet cp-bp-print${ lines[ 0 ]?.group === 'all' ? ' is-units' : '' }${ float ? ' has-float' : '' }` } );
	for ( const l of lines ) {

		const cls = [ l.gapBefore ? 'is-gap' : '', l.total ? 'is-total' : '', l.grand ? 'is-grand' : '', l.sub ? 'is-sub' : '', l.head ? 'is-head' : '', l.header ? 'is-header' : '', l.note ? 'is-note' : '', l.dim ? 'is-dim' : '' ].filter( Boolean ).join( ' ' );
		// A blank line between blocks: its own row, so the lines under the totals stay whole.
		if ( l.gapBefore ) table.append( el( 'tr', { className: 'is-spacer' }, el( 'td', { colSpan: ruled.length } ), ...( float ? [ el( 'td', { className: 'c-G' } ) ] : [] ) ) );
		const tr = el( 'tr', { className: cls } );
		if ( l.note ) {

			const td = [ ...l.cells.values() ][ 0 ] as HTMLTableCellElement;
			td.colSpan = ruled.length;
			tr.append( td );

		} else {

			for ( const L of shown ) {

				const td = l.cells.get( L ) ?? el( 'td' );
				// The cell keeps the class of its workbook column and gets the class of the column it shows in (the page CSS reads both).
				td.className = `${ td.className } c-${ L }`.trim();
				tr.append( td );

			}

		}

		table.append( tr );

	}

	return table;

}

/** The Business plan tab. */
export function renderPlan( b: Business, m: Review | null ): HTMLElement {

	const box = el( 'div', { className: 'cp-bp' } );
	// First: the sales model writes the derived numbers (exchange rate, investor money) into the plan.
	if ( m?.tasks?.length ) b.salesModel( m );
	// The headline figures are on the Overall tab; the funding is on the Funding tab; the units on the Residences tab.
	const tb = sheetTables( b, BP );
	const { json } = b;
	box.append(
		tb.assumptions ? el( 'section', { className: 'cp-bp-card is-narrow' }, el( 'h3', {}, 'Assumptions' ), tb.assumptions ) : '',
		el( 'section', { className: 'cp-bp-card' }, el( 'h3', {}, 'Business plan' ), tb.plan ?? null ),
		tb.funding ? el( 'section', { className: 'cp-bp-card' }, el( 'h3', {}, 'Investment and funding' ), tb.funding ) : '',
		el( 'p', { className: 'cp-bp-note' }, `From ${ json.source } (saved ${ ( json.saved ?? '' ).replace( 'T', ' ' ) }, exported ${ ( json.exported ?? '' ).replace( 'T', ' ' ) }). Cells with ✎ are the inputs of the plan: double-click one to change it, Enter to apply, Escape to cancel, ↺ to go back to the saved value. Cells with ƒ are computed by the page. The changes stay in this page.` ),
	);
	return box;

}

/** The tools of the Business plan and Residences tabs: the check of the formulas, the undo of all the typed values. */
export function planTools( b: Business, m: Review | null ): Child[] {

	// The tools come before the tab: know the derived numbers first, so they do not count as changes.
	if ( m?.tasks?.length ) b.salesModel( m );

	const { plan, derivedKeys } = b;
	const check = plan.check();
	const changed = Object.keys( plan.overrides() ).filter( ( key ) => ! derivedKeys.has( key ) ).length;
	return [
		changed
			? el( 'span', { className: 'cp-bp-badge is-changed' }, `${ changed } value${ changed > 1 ? 's' : '' } changed` )
			: check?.length
				? el( 'span', { className: 'cp-bp-badge is-bad', title: check.map( ( c ) => `${ c.key } ${ c.formula }: saved ${ c.workbook }, page ${ c.page }${ c.error ? ` (${ c.error })` : '' }` ).join( '\n' ) }, `${ check.length } formulas do not check` )
				: el( 'span', { className: 'cp-bp-badge is-ok', title: 'Every formula gives its saved value' }, '✓ Formulas checked' ),
		el( 'span', { className: 'cp-review-spacer' } ),
		changed ? el( 'button', { type: 'button', className: 'cp-review-icon', onclick: () => b.edit( { cells: {} } ) }, 'Undo all changes' ) : null,
	];

}

/** The Residences tab: the Units sheet. */
export function renderUnits( b: Business, m: Review | null ): HTMLElement {

	if ( m?.tasks?.length ) b.salesModel( m );
	return add( el( 'div', { className: 'cp-bp' } ),
		el( 'section', { className: 'cp-bp-card' }, el( 'h3', {}, 'Residences' ), sheetTables( b, UNITS ).all ?? null ),
		el( 'p', { className: 'cp-bp-note' }, 'Cells with ✎ are inputs: double-click one to change it, Enter to apply, Escape to cancel, ↺ to go back to the saved value. A change of price moves the business plan and the sales plan. The changes stay in this page.' ),
	);

}
