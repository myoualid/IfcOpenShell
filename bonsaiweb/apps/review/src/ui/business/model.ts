// This file was generated with the assistance of an AI coding tool.
//
// The model of the business tabs for one draw: the business plan of the
// workbook (finance/business-plan.ts) with the cells the user typed, the
// inputs (inputs.ts), and the sales and cash plan of the programme
// (finance/sales-plan.ts). openBusiness() makes it from the context each
// time a tab draws; the tabs read it and write a change with edit().
//
// The page computes some cells of the plan from the sales plan (the
// exchange rate, the shareholder money, the funding lines): derivedKeys
// holds them, with the reason. They are not saved: each draw computes them.

import type { Context } from '@aeco-dev/bonsaiweb';
import { sheetModel, splitAddr } from '../../finance/business-plan.js';
import type { CellValue, SheetCell, SheetModel, WorkbookJson } from '../../finance/business-plan.js';
import { currency, shownCurrency, shownUnit, symbolOf } from '../../finance/money.js';
import type { Money } from '../../finance/money.js';
import { addDays, equityForFirstSale, paceSales, paymentsOf, programmeSpend, saleQueue, solveSales, timeline } from '../../finance/sales-plan.js';
import type { CashEvent, DatedAmount, ProgrammeSpend, Sale, SaleUnit, SalesInput, SalesMark, SalesPlan, TimelineRow } from '../../finance/sales-plan.js';
import type { Calendar, Review } from '../../programme/types.js';
import { monthsBefore, rawShort, unitText } from './format.js';
import { businessData, editBusiness, inputsOf, resetBusiness } from './inputs.js';
import type { BusinessData, BusinessInputs, Stage } from './inputs.js';

export const BP = 'Business Plan';
export const UNITS = 'Units';

/** The JSON of the workbook, with the file it comes from and its dates. */
export type BusinessJson = WorkbookJson & { source?: string, saved?: string, exported?: string };

/** A residence of the Units sheet. */
export interface Unit extends SaleUnit {
	id: string;
	row: number;
	floor: number;
	type: string;
	area: number;
	price: number;
	status: string;
	buyer: string;
	soldOn: string | null;
}

/** A residence in the sale order. */
export type QUnit = Unit & { index: number };

/** A shareholder: a row of the SHAREHOLDERS table of the plan. */
export interface Holder {
	name: string;
	/** the cell of its equity */
	eqKey: string;
	profitKey: string | null;
	/** the cell its equity reads: "Funded as of" for money paid before today, else its "From ..." line */
	key: string;
	/** it paid before today */
	past: boolean;
	pastAmount: number;
	pastDay: string | null;
	/** the saved value of its key */
	book: number;
	index: number;
	/** the most it puts in from today; null: no limit */
	cap: number | null;
	plan: number;
	/** its money from today, in this plan */
	future: number;
	day: string;
	amount: number;
}

/** The cells of the plan, found by their labels. */
export interface PlanKeys {
	rate: string | null;
	constructionAll: string | null;
	constructionRate: string | null;
	projectContingency: string | null;
	showFlat: string | null;
	marketing: string | null;
	revenue: string | null;
	fromSales: string | null;
	funded: string | null;
	profit: string | null;
	marketingName?: string | null;
}

/** A date of the programme that a stage payment can follow. */
export interface DateOption {
	id: string;
	name: string;
	day: string | null;
}

/** A stage payment with its day. */
export type StageDay = Stage & { day: string | null };

/** A cost line of the plan: its budget and the amount paid to date. */
export interface CostLine {
	id: string;
	row: number;
	name: string;
	budget: number;
	paid: number;
	/** computed by the page, not typed */
	derived?: boolean;
	typed?: boolean;
	how: string;
}

/** The profit of the plan shared by capital. */
export interface ProfitSplit {
	profit: number;
	rows: { name: string, cap: number, fraction: number, profit: number }[];
	of: ( name: string ) => { name: string, cap: number, fraction: number, profit: number } | undefined;
}

/** The residences kept for one shareholder and what they settle. */
export interface Kind {
	units: Unit[];
	value: number;
	owed: number;
	shareValue: number;
	used: number;
	profitInKind: number;
	capitalInKind: number;
	cash: number;
}

/** The input of the sales plan, with what the tabs show of it. */
export interface PlanInput extends SalesInput<Unit> {
	k: PlanKeys;
	/** the exchange rate of the plan: its currency for one unit of the model's */
	rate: number;
	prog: ProgrammeSpend;
	options: DateOption[];
	start: string;
	end: string;
	contingency: number;
	projectContingency: number;
	worksAhead: number;
	equityIn: number;
	paidToDate: number;
	cashLeft: number;
	opening: number;
	buffer: number;
	equityMode: string;
	coverMonths: number;
	repay: string;
	equityCap: number | null;
	equity: DatedAmount[];
	/** the shareholders */
	holders: Holder[];
	owedStart: Record<string, number>;
	costs: DatedAmount[];
	commission: number;
	terms: { reservation: number, spaDays: number, deposit: number, stages: StageDay[] };
	units: Unit[];
	salesFrom: string;
	marks: SalesMark[];
	/** the period of a day in the rows */
	zoomKey: ( day: string ) => string;
	target?: number;
	split?: ProfitSplit;
	kinds?: Record<string, Kind>;
	allUnits?: Unit[];
	lastEvents?: CashEvent[];
	lastSales?: Sale<QUnit>[];
	kindValue?: number;
	kindDay?: string | null;
	worksToDate?: number;
	planConstruction?: number;
}

/** A period of the charts and tables: the timeline row and what the charts add to it. */
export interface Row extends TimelineRow<Unit> {
	div: number;
	divMs: number;
	close: number;
	cumOut: number;
	cumBuyers: number;
	cumEquity: number;
	cumRepay: number;
	cumDiv: number;
	cumDist: number;
	cumPaid: number;
	balance: number;
	flow: number;
	bank: number;
	lowMain: number;
	lowAlt: number;
	upfront: number;
	upfrontSold: number;
	gap: number;
	need: number;
	needHi: number;
	past: number;
	cumAll: number;
	history?: boolean;
}

/** The sales plan of the programme and its rows. */
export interface SalesModel {
	input: PlanInput;
	result: SalesPlan<QUnit>;
	rows: Row[];
}

/** The shareholder money of the plan. */
export interface EquityView {
	need: number;
	pots: Holder[];
	amounts: number[];
}

/** What the sales, funding and cash flow tabs share. */
export interface SalesView extends SalesModel {
	eq: EquityView;
	invShare: number;
	diff: number;
	checkText: string;
	handover: string | null;
	keysDay: string | null;
}

/** The minimum required funding and its curve. */
export interface FundingNeed {
	days: { day: string, need: number, spend: number, sales: number, works: number }[];
	peak: { day: string, need: number, spend: number, sales: number, works: number };
	closed: string | null;
	buffer: number;
	opening: number;
	spend: number;
	sales: number;
	minimum: number;
}

/** The residences in the sale order and the money each brings. */
export interface Ladder {
	rows: { u: QUnit, kept: boolean, chunks: { day: string, amount: number, early?: boolean, left?: number }[], net: number, early: number, parts: [ number, number, number ] }[];
	gdv: number;
	rate: number;
	costs: number;
	capital: number;
	fund: number;
	lastCost: string;
	keysDay: string;
	capitalDay: string | null;
	capitalUnit: QUnit | null;
	profit: number;
	short: number;
	toCosts: number;
	lateShare: number;
}

/** The currency the tabs show the amounts of the plan in. */
export interface Fx {
	code: string;
	symbol: string;
	/** units of the currency shown for one unit of the plan's */
	factor: number;
	unit: string;
}

/** What the tabs keep while the page is open: not saved, no undo. */
export interface BusinessView {
	/** the chart shown in each group of charts */
	chartTabs: Record<string, number>;
	/** the settings drawer is open */
	more: boolean;
	/** the details of the Cash flow tab are open */
	details: boolean;
}

/** What a tab draws from. */
export interface BusinessSource {
	json: BusinessJson;
	context: Context;
	assumptions: Record<string, unknown> | null | undefined;
	money: Money;
	calendar: Calendar | null;
	rerender: () => void;
	/** the construction spend of each review, computed once */
	spendCache: WeakMap<object, ProgrammeSpend>;
	view: BusinessView;
}

/** The model of one draw. */
export interface Business {
	json: BusinessJson;
	plan: SheetModel;
	/** the cells of the plan the user typed, by "Sheet!A1" */
	cells: Record<string, CellValue>;
	s: BusinessInputs;
	money: Money;
	fx: Fx;
	calendar: Calendar | null;
	view: BusinessView;
	/** cells the page computes, with the reason */
	derivedKeys: Map<string, string>;
	/** label cells the page words otherwise */
	derivedLabels: Map<string, string>;
	/** the symbol of the plan's currency, and of the model's */
	planSymbol: string;
	modelSymbol: string;
	/** the second currency of the workbook, or null */
	otherCurrency: RegExp | null;
	rerender: () => void;
	/** changes some inputs: one undo step; the review draws again */
	edit: ( change: BusinessData ) => void;
	/** puts back the default settings of all the tabs: one undo step */
	reset: () => void;
	/** an amount of the plan in the currency and the unit shown */
	usd: ( v: number ) => string;
	/** the same, short */
	short: ( v: number ) => string;
	val: ( key: string | null | undefined ) => number;
	cellAt: ( key: string ) => SheetCell | undefined;
	labelCell: ( sheet: string, re: RegExp ) => SheetCell | undefined;
	keyRightOf: ( re: RegExp, sheet?: string, col?: string | null ) => string | null;
	keys: () => PlanKeys;
	units: () => Unit[];
	milestoneTasks: ( m: Review | null ) => Review['tasks'];
	costLines: ( m: Review | null ) => CostLine[];
	salesModel: ( m: Review ) => SalesModel;
	salesView: ( m: Review ) => SalesView;
	equityOf: ( input: PlanInput ) => EquityView;
	fundingNeed: ( input: { start: string, buffer?: number | null, opening?: number | null }, result: { events: CashEvent[] } ) => FundingNeed;
	ladderOf: ( input: PlanInput, kept?: string[] | null ) => Ladder;
	timedMinimum: ( input: PlanInput, lad: Ladder ) => number | null;
	shareholders: () => { name: string, share: number, equity: number, profit: number, roi: number, total: boolean }[];
	drawOrder: ( holders: Holder[] ) => Holder[];
}

/** The A1 address of a cell, split. */
const at = ( addr: string ): { col: number, row: number, letters: string } => splitAddr( addr ) ?? { col: 0, row: 0, letters: '' };
const sheetOf = ( key: string ): [ string, string ] => {

	const bang = key.indexOf( '!' );
	return [ key.slice( 0, bang ), key.slice( bang + 1 ) ];

};

/** The model of one draw, from the context. */
export function openBusiness( source: BusinessSource ): Business {

	const { json, context, money, calendar, rerender, view } = source;
	const saved = businessData( context );
	const s = inputsOf( source.assumptions, saved );
	const plan = sheetModel( json, { overrides: saved.cells ?? {} } );
	const derivedKeys = new Map<string, string>();
	const derivedLabels = new Map<string, string>();
	const planSymbol = ( symbolOf( s.planCurrency ) ?? '$' ).trim();
	const modelSymbol = currency( money );
	const milestoneRe = s.milestones ? new RegExp( s.milestones ) : null;
	const fitOutRe = s.fitOut ? new RegExp( s.fitOut ) : null;
	const paidRe = s.paidBefore.map( ( p ) => new RegExp( p, 'i' ) );

	// --- The plan's cells, found by their label (the owner moves rows in the workbook) -----

	const cellAt = ( key: string ): SheetCell | undefined => plan.cell( ...sheetOf( key ) );
	const labelCell = ( sheet: string, re: RegExp ): SheetCell | undefined => plan.cellsOf( sheet ).find( ( c ) => typeof c.v === 'string' && re.test( c.v ) );
	/** The first number or formula right of a label, on its row: "Sheet!E2". */
	function keyRightOf( re: RegExp, sheet = BP, col: string | null = null ): string | null {

		const label = labelCell( sheet, re );
		if ( ! label ) return null;
		const { row, col: from } = at( label.addr );
		const cells = plan.cellsOf( sheet ).map( ( c ) => ( { c, a: at( c.addr ) } ) )
			.filter( ( { c, a } ) => a.row === row && a.col > from && ( c.f || typeof c.v === 'number' ) && ( ! col || a.letters === col ) )
			.sort( ( p, q ) => p.a.col - q.a.col );
		return cells[ 0 ] ? `${ sheet }!${ cells[ 0 ].c.addr }` : null;

	}

	const val = ( key: string | null | undefined ): number => ( key ? Number( plan.value( key ) ) || 0 : 0 );
	const keys = (): PlanKeys => ( {
		rate: keyRightOf( /Ex\.?\s*Rate/i ),
		constructionAll: keyRightOf( /^\s*CONSTRUCTION\s*$/i, BP, 'D' ),
		constructionRate: keyRightOf( /^\s*CONSTRUCTION\s*$/i, BP, 'C' ),
		projectContingency: keyRightOf( /^\s*Project contingency/i, BP, 'D' ),
		showFlat: keyRightOf( /Show residence|sales gallery/i, BP, 'D' ),
		marketing: keyRightOf( /Marketing and commission/i, BP, 'D' ),
		revenue: keyRightOf( /UNIT SALES REVENUE/i, BP, 'D' ),
		fromSales: keyRightOf( /^\s*From Sales/i, BP, 'D' ),
		funded: keyRightOf( /^\s*Funded as of/i, BP, 'D' ),
		profit: keyRightOf( /Profit before tax/i, BP, 'D' ),
	} );

	function units(): Unit[] {

		return plan.cellsOf( UNITS ).filter( ( c ) => c.addr.startsWith( 'A' ) && /^No\.?\s*\d+/.test( String( c.v ) ) ).map( ( c ) => {

			const row = at( c.addr ).row;
			const v = ( col: string ): CellValue | undefined => plan.value( UNITS, `${ col }${ row }` ) as CellValue | undefined;
			const status = String( v( 'I' ) ?? 'Available' );
			const reserved = v( 'K' );
			return {
				id: String( c.v ), row, floor: Number( v( 'B' ) ) || 0, type: String( v( 'C' ) ?? '' ), area: Number( v( 'D' ) ) || 0,
				price: Number( v( 'H' ) ) || 0, status, buyer: String( v( 'J' ) ?? '' ),
				soldOn: ! /avail/i.test( status ) && typeof reserved === 'string' && /^\d{4}-\d{2}-\d{2}/.test( reserved ) ? reserved.slice( 0, 10 ) : null,
			};

		} );

	}

	// --- Programme: spend and dates -----------------------------------------------------------

	const spendOf = ( m: Review ): ProgrammeSpend => {

		let spend = source.spendCache.get( m );
		if ( ! spend ) {

			spend = programmeSpend( m, { calendar, contingencyAt: 'end' } );
			source.spendCache.set( m, spend );

		}

		return spend;

	};

	/** The milestone tasks of the programme, with a finish. */
	const milestoneTasks = ( m: Review | null ): Review['tasks'] => ( m?.tasks ?? [] ).filter( ( t ) => ( milestoneRe ? milestoneRe.test( t.id ) : t.milestone ) && t.finish );
	/** The short name of a milestone: the first group of its pattern, else its id. */
	const shortId = ( id: string ): string => ( milestoneRe ? milestoneRe.exec( id )?.[ 1 ] : null ) ?? id;

	function dateOptions( m: Review ): DateOption[] {

		const status = m.statusDate ?? m.today ?? '';
		const fitOut = ( t: { id: string } ): boolean => fitOutRe != null && fitOutRe.test( t.id );
		const fit = m.tasks.filter( ( t ) => fitOut( t ) && t.start ).map( ( t ) => t.start ).filter( ( d ) => d >= status ).sort()[ 0 ] ?? null;
		const fitEnd = m.tasks.filter( ( t ) => fitOut( t ) && t.finish ).map( ( t ) => t.finish ).sort().at( - 1 ) ?? null;
		const out: DateOption[] = [
			{ id: 'finishesEnd', name: 'End of the interior finishes (last fit-out task)', day: fitEnd },
			{ id: 'finishes', name: 'Start of the interior finishes (first fit-out task)', day: fit },
		];
		for ( const t of milestoneTasks( m ) ) out.push( { id: t.id, name: `${ shortId( t.id ) } ${ t.name }`, day: t.finish } );
		return out;

	}

	/**
	 * The shareholders: one row each in the SHAREHOLDERS table of the plan. Each has the cell of its equity
	 * (eqKey) and the cell that this one reads (key: "Funded as of" for money paid before today, else its
	 * "From ..." line of the funding strategy). Nothing is typed here: names, cells, the date of the money paid
	 * before today and the default limits all come from the plan.
	 *   limit (cap)  typed in the settings, else: a shareholder who paid before today puts in nothing more;
	 *                the last of the others has no limit; the others at most their saved amount.
	 */
	function holdersOf( start: string ): Holder[] {

		const head = labelCell( BP, /^\s*SHAREHOLDERS\s*$/i );
		if ( ! head ) return [];
		const { row, letters } = at( head.addr );
		const eqCol = plan.cellsOf( BP ).find( ( c ) => at( c.addr ).row === row && /Equity/i.test( String( c.v ) ) )?.addr.replace( /\d+$/, '' );
		const profitCol = plan.cellsOf( BP ).find( ( c ) => at( c.addr ).row === row && /Profit/i.test( String( c.v ) ) )?.addr.replace( /\d+$/, '' );
		if ( ! eqCol ) return [];
		const funded = keys().funded;
		const fundedText = /(\d{1,2})[./-](\d{1,2})[./-](\d{4})/.exec( String( labelCell( BP, /^\s*Funded as of/i )?.v ?? '' ) );
		const fundedDay = fundedText ? `${ fundedText[ 3 ] }-${ ( fundedText[ 2 ] ?? '' ).padStart( 2, '0' ) }-${ ( fundedText[ 1 ] ?? '' ).padStart( 2, '0' ) }` : addDays( start, - 1 );
		const out: Holder[] = [];
		for ( let r = row + 1; r < row + 20; r ++ ) {

			const label = plan.cell( BP, `${ letters }${ r }` );
			if ( ! label || typeof label.v !== 'string' ) continue;
			if ( /CAPITAL INVESTED|^\s*Total/i.test( label.v ) ) break;
			const eqKey = `${ BP }!${ eqCol }${ r }`;
			const refs = plan.refs( BP, `${ eqCol }${ r }` );
			const key = refs.length === 1 ? refs[ 0 ] as string : eqKey;
			const past = Boolean( funded ) && key === funded;
			out.push( {
				name: label.v.trim(), eqKey, profitKey: profitCol ? `${ BP }!${ profitCol }${ r }` : null, key, past, pastAmount: past ? val( key ) : 0, pastDay: past ? fundedDay : null, book: Number( cellAt( key )?.v ) || 0,
				index: 0, cap: null, plan: 0, future: 0, day: start, amount: 0,
			} );

		}

		const others = out.filter( ( h ) => ! h.past );
		out.forEach( ( h, i ) => {

			const typed = Object.hasOwn( s.limits, h.name ) ? s.limits[ h.name ] : undefined;
			Object.assign( h, { index: i, cap: typed !== undefined ? typed : h.past ? 0 : h === others.at( - 1 ) ? null : h.book, plan: 0, future: 0, day: start } );
			h.amount = h.cap ?? 0;

		} );
		return out;

	}

	/** The profit of the plan shared by equity: share = capital ÷ total capital. */
	function profitSplit( holders: Holder[] ): ProfitSplit {

		const profit = val( keys().profit );
		const capT = holders.reduce( ( a, h ) => a + h.pastAmount + h.future, 0 ) || 1;
		const rows = holders.map( ( h ) => {

			const cap = h.pastAmount + h.future;
			return { name: h.name, cap, fraction: cap / capT, profit: profit * cap / capT };

		} );
		return { profit, rows, of: ( name ) => rows.find( ( r ) => r.name === name ) };

	}

	/** The draw order: the shareholders with no money in yet first (in the plan's order), then the others. */
	const drawOrder = ( holders: Holder[] ): Holder[] => [ ...holders.filter( ( h ) => ! h.past ), ...holders.filter( ( h ) => h.past ) ];

	/**
	 * Marketing and commission on the full sales value: the plan's figure. When residences are kept for
	 * shareholders, the page computes the plan's figure (no commission on them) and this gives the full one back
	 * at the plan's rate: saved marketing ÷ saved sales revenue × sales revenue.
	 */
	function marketingFull(): number {

		const k = keys();
		// The marketing line is a formula of the plan: a page value on it is always the page's own.
		if ( ! k.marketing || ! plan.isSet( k.marketing ) ) return val( k.marketing );
		const savedRate = ( Number( cellAt( k.marketing )?.v ) || 0 ) / ( Number( cellAt( k.revenue ?? '' )?.v ) || 1 );
		return savedRate * val( k.revenue );

	}

	/** No commission on the residences kept for shareholders: the plan's marketing line less the plan's rate × their value. */
	function keptCommission( kept: number ): void {

		const k = keys();
		if ( ! k.marketing ) return;
		const full = marketingFull();
		if ( kept < 0.5 ) {

			if ( plan.isSet( k.marketing ) ) {

				derivedKeys.delete( k.marketing );
				plan.reset( k.marketing );

			}

			return;

		}

		const rate = full / ( val( k.revenue ) || 1 );
		derivedKeys.set( k.marketing, `Marketing and commission at ${ ( rate * 100 ).toFixed( 1 ) }% of the sales value, less ${ usd( rate * kept ) }: no commission on the residences kept for shareholders (${ usd( kept ) })` );
		const v = full - rate * kept;
		if ( Math.abs( val( k.marketing ) - v ) > 0.5 ) plan.set( k.marketing, v );

	}

	/** The works of the construction line without its contingency: construction ÷ (1 + contingency rate of the packages). */
	function worksBudgetOf( k = keys() ): number {

		return val( k.constructionAll ) / ( 1 + ( k.constructionRate ? val( k.constructionRate ) : 0 ) );

	}

	function inputOf( m: Review ): PlanInput {

		const k = keys();
		const rate = val( k.rate ) || 1;
		const prog = spendOf( m );
		const spend = new Map( [ ...prog.spend ].map( ( [ d, v ] ) => [ d, v * rate ] ) );
		const options = dateOptions( m );
		const dayOf = ( id: string | null ): string | null => options.find( ( o ) => o.id === id )?.day ?? null;
		const start = prog.status;
		// Two contingencies, both spent pro rata to the works still to do (no lump sum).
		//   Construction: the same rate in each work package, so pro rata to the works of each day; the part of the
		//   works done before today comes on the works to come, so works + contingency = the construction line.
		//   Project contingency (unforeseen costs of the plan): an other cost, also pro rata to the works to come.
		const worksAhead = [ ...spend.values() ].reduce( ( a, b ) => a + b, 0 );
		const contingency = Math.max( 0, val( k.constructionAll ) - worksBudgetOf( k ) );
		const projectContingency = val( k.projectContingency );
		const projectSpread: DatedAmount[] = [];
		if ( worksAhead > 0.5 ) for ( const [ day, v ] of spend ) {

			if ( projectContingency > 0.5 ) projectSpread.push( { name: 'Project contingency', amount: projectContingency * v / worksAhead, day } );
			spend.set( day, v * ( 1 + contingency / worksAhead ) );

		}

		const stages: StageDay[] = s.stages.map( ( st ) => ( { ...st, day: monthsBefore( dayOf( st.at ), st.lead ?? 0 ) } ) );
		const lastSpend = [ ...spend.keys() ].sort().at( - 1 ) ?? start;
		const end = [ lastSpend, ...stages.map( ( st ) => st.day ).filter( ( d ): d is string => Boolean( d ) ) ].sort().at( - 1 ) as string;
		const revenue = val( k.revenue );
		const allCosts = costLines( m );
		const others = allCosts.filter( ( x ) => ! x.derived );
		// Cash at the start: the equity funded before today, less all the costs paid to date.
		const paidToDate = allCosts.reduce( ( a, x ) => a + x.paid, 0 );
		const cashLeft = Math.max( 0, val( k.funded ) - paidToDate );
		k.marketingName = k.marketing ? String( plan.value( BP, `B${ at( sheetOf( k.marketing )[ 1 ] ).row }` ) ?? '' ).trim() : null;
		const holders = holdersOf( start );
		return {
			k, rate, prog, options, start, end, contingency, projectContingency, worksAhead,
			spend,
			equityIn: val( k.funded ), paidToDate, cashLeft, opening: s.cashAtStart ?? cashLeft, buffer: s.buffer, equityMode: s.equityMode, coverMonths: s.equityMode === 'needed' ? s.coverMonths ?? 0 : 0, repay: s.repay ?? 'none', equityCap: s.mode === 'solve' && s.equityUse === 'amount' ? s.equityCap : null,
			equity: holders,
			holders,
			owedStart: Object.fromEntries( holders.filter( ( h ) => h.pastAmount > 0.5 ).map( ( h ) => [ h.name, h.pastAmount ] ) ),
			// The other costs of the plan: what is still to pay (Spending tab), today; the show residence on its day.
			// The commission: what is still to pay of it, shared over the sales at each SPA.
			costs: [ ...others.filter( ( x ) => x.id !== k.marketingName ).map( ( x ) => ( { name: x.name, amount: Math.max( 0, x.budget - x.paid ), day: /Show residence|sales gallery/i.test( x.name ) ? s.showFlatDay ?? start : start } ) ).filter( ( x ) => x.amount > 0.5 ), ...projectSpread ],
			commission: revenue ? Math.max( 0, marketingFull() - ( others.find( ( x ) => x.id === k.marketingName )?.paid ?? 0 ) ) / revenue : 0,
			terms: { reservation: s.reservation, spaDays: s.spaDays, deposit: s.deposit, stages },
			units: units(),
			salesFrom: s.from ?? start,
			marks: stages.filter( ( st ): st is StageDay & { day: string } => Boolean( st.day ) ).map( ( st ) => ( { id: st.id, name: st.name, day: st.day } ) ),
			zoomKey: ( day ) => ( s.zoom === 'month' ? day.slice( 0, 7 ) : day ),
		};

	}

	// --- The exchange rate and the currency shown ------------------------------------------------

	// The plan is in its own currency (planCurrency) and the cost plan in the model's. The tabs show the
	// currency of the head of the review; when that is the plan's, its rate is the plan's exchange rate
	// (the plan has no field of its own for it).
	function syncRate(): void {

		const k = keys().rate;
		const c = shownCurrency( money );
		if ( ! k || c.code !== s.planCurrency || ! ( c.rate > 0 ) ) return;
		derivedKeys.set( k, 'The exchange rate of the top bar' );
		if ( Math.abs( val( k ) - c.rate ) > 1e-12 ) plan.set( k, c.rate );

	}

	function bpCurrency(): { code: string, symbol: string, factor: number } {

		const c = shownCurrency( money );
		if ( c.code === s.planCurrency ) return { code: s.planCurrency, symbol: planSymbol, factor: 1 };
		return { code: c.code, symbol: c.symbol, factor: ( c.converted ? c.rate : 1 ) / ( val( keys().rate ) || 1 ) };

	}

	syncRate();
	const cur = bpCurrency();
	const fx: Fx = { symbol: cur.symbol, factor: cur.factor, code: cur.code, unit: shownUnit( money ) };
	const usd = ( v: number ): string => unitText( v * fx.factor, fx.symbol, fx.unit );
	const short = ( v: number ): string => rawShort( v * fx.factor, fx.symbol );

	/** Investor money = the minimum required funding: Investor 1 first, to its limit; then the next. */
	function shareOut( target: number, pots: Holder[] ): number[] {

		let left = target;
		return pots.map( ( e ) => {

			const a = Math.max( 0, Math.min( e.cap ?? Infinity, left ) );
			left -= a;
			return a;

		} );

	}

	/**
	 * Minimum required funding, from the two curves of the plan (by day, investor money not included):
	 *   S(t)  planned spending: works, contingency, other costs, sales commission
	 *   B(t)  money from sales: the buyers' payments
	 *   F(t)  funding required = Σ ( S − B ) from today to t: the area between the two curves
	 *   minimum required funding = max F(t) + minimum cash − opening cash
	 */
	function fundingNeed( input: { start: string, buffer?: number | null, opening?: number | null }, result: { events: CashEvent[] } ): FundingNeed {

		const byDay = new Map<string, { spend: number, sales: number, works?: number }>();
		for ( const e of result.events ) {

			if ( e.kind === 'equity' || e.kind === 'repay' ) continue;
			const d = byDay.get( e.day ) ?? { spend: 0, sales: 0 };
			if ( e.kind === 'works' ) d.works = ( d.works ?? 0 ) - e.amount;
			if ( e.kind === 'works' || e.kind === 'costs' || e.kind === 'commission' ) d.spend -= e.amount;
			else d.sales += e.amount;
			byDay.set( e.day, d );

		}

		let spend = 0;
		let sales = 0;
		let works = 0;
		let peak = { day: input.start, need: 0, spend: 0, sales: 0, works: 0 };
		const days = [ ...byDay.keys() ].sort().map( ( day ) => {

			const b = byDay.get( day ) as { spend: number, sales: number, works?: number };
			spend += b.spend;
			sales += b.sales;
			works += b.works ?? 0;
			const d = { day, need: spend - sales, spend, sales, works };
			if ( d.need > peak.need ) peak = d;
			return d;

		} );
		let lastOpen = days.length - 1;
		while ( lastOpen >= 0 && ! ( ( days[ lastOpen ] as { need: number } ).need > 0.5 ) ) lastOpen --;
		const closed = lastOpen < 0 ? input.start : days[ lastOpen + 1 ]?.day ?? null;
		const buffer = input.buffer ?? 0;
		const opening = input.opening ?? 0;
		return { days, peak, closed, buffer, opening, spend, sales, minimum: Math.max( 0, peak.need + buffer - opening ) };

	}

	// --- The sales model ---------------------------------------------------------------------------

	/** Everything the Sales tab shows, computed once. */
	function salesModel( m: Review ): SalesModel {

		syncRate();
		const input = inputOf( m );
		const holders = input.holders;
		const ordered = drawOrder( holders );
		// The money of each shareholder from today, in the plan (page only): the "From ..." line, or for a
		// shareholder who paid before today its equity cell (= paid before today + from today).
		const write = ( result: SalesPlan<QUnit> ): void => {

			const by = new Map<string, number>();
			for ( const e of result.events ) if ( e.kind === 'equity' ) by.set( e.name as string, ( by.get( e.name as string ) ?? 0 ) + e.amount );
			for ( const h of holders ) {

				h.future = Math.round( by.get( h.name ) ?? 0 );
				h.plan = h.future;
				h.amount = h.future;
				const target = h.past ? h.eqKey : h.key;
				const v = h.past ? h.pastAmount + h.future : h.future;
				const why = s.fundMode === 'manual' ? `${ h.name }: the amounts by month of the Shareholders chart (Funding tab)` : `${ h.name }: its part of the minimum required funding, drawn when the cash needs it${ h.cap != null ? `, at most ${ usd( h.cap ) }` : '' }`;
				if ( h.past && h.future < 0.5 ) {

					derivedKeys.delete( target );
					if ( plan.isSet( target ) ) plan.reset( target );
					continue;

				}

				derivedKeys.set( target, h.past ? `${ why }, plus ${ usd( h.pastAmount ) } paid before today` : why );
				if ( Math.abs( val( target ) - v ) > 0.5 ) plan.set( target, v );

			}

		};

		// The months of the dragged plan: one amount on the 1st of each month (today for this month).
		const tranches = (): DatedAmount[] => holders.flatMap( ( h ) => Object.entries( s.tranches[ h.name ] ?? {} )
			.filter( ( [ mo, a ] ) => a > 0.5 && mo >= input.start.slice( 0, 7 ) )
			.map( ( [ mo, a ] ) => ( { name: h.name, amount: a, day: mo === input.start.slice( 0, 7 ) ? input.start : `${ mo }-01` } ) ) );
		const fundWith = ( target: number ): void => {

			if ( s.fundMode === 'manual' ) {

				input.equityMode = 'dates';
				input.coverMonths = 0;
				input.equity = tranches();
				return;

			}

			const amounts = shareOut( target, ordered );
			input.equity = ordered.map( ( h, i ) => ( { name: h.name, amount: amounts[ i ] ?? 0, day: input.start } ) );

		};

		// The funding block of the plan covers ALL the spending still to come, from today to the end of the
		// project (no cut at the day of the highest funding). Its total = total costs less the costs paid to date
		// less the cash at the start. The investors pay the highest gap between spending and sales; the rest of
		// the total is paid by the sales: "From Sales" keeps the plan's own formula.
		const useNeed = ( need: FundingNeed ): void => {

			const cash = Math.min( need.opening, need.spend );
			const works = need.days.at( - 1 )?.works ?? 0;
			const rows: [ string | null, number, string, string ][] = [
				[ keyRightOf( /^\s*Construction\s*$/, BP, 'D' ), works - cash, `Construction still to pay${ cash > 0.5 ? ', less cash at the start' : '' }`, `Works and contingency from today to the end of the project (${ usd( works ) })${ cash > 0.5 ? `, less the equity not spent to date (${ usd( cash ) })` : '' }` ],
				[ keyRightOf( /^\s*Show Flat, Marketing/i, BP, 'D' ), need.spend - works, 'Show residence, other costs and sales commission still to pay', 'The other costs of the plan from today to the end of the project' ],
			];
			for ( const [ key, v, label, what ] of rows ) {

				if ( ! key ) continue;
				derivedKeys.set( key, what );
				derivedLabels.set( key.replace( /![A-Z]+/, '!B' ), label );
				if ( Math.abs( val( key ) - v ) > 0.5 ) plan.set( key, Math.round( v ) );

			}

			const labelAt = ( re: RegExp, label: string ): void => {

				const c = labelCell( BP, re );
				if ( c ) derivedLabels.set( `${ BP }!${ c.addr }`, label );

			};

			labelAt( /^\s*Minimum required funding/i, 'Funding required, today to the end of the project:' );
			if ( rows[ 1 ]?.[ 0 ] ) labelAt( /^\s*Total\s*$/, 'Total funding required' );
			// This line is the total costs less the equity funded, not the money still to find: the sales pay a part.
			labelAt( /^\s*Remaining to fund/i, 'Total costs less the equity funded' );
			const fromSales = keyRightOf( /^\s*From Sales/i, BP, 'D' );
			if ( fromSales && plan.isSet( fromSales ) ) plan.reset( fromSales );
			if ( fromSales ) derivedKeys.delete( fromSales );

		};

		const solveOptions = { order: s.order, maxPerMonth: s.maxPerMonth > 0 ? s.maxPerMonth : Infinity };
		const allUnits = input.units;
		const base = { equityMode: input.equityMode, coverMonths: input.coverMonths, equityCap: input.equityCap };
		const kindDay = input.marks.find( ( x ) => x.id === 'keys' )?.day ?? input.end;
		const runOnce = ( reserved: Set<string> ): SalesPlan<QUnit> => {

			let result: SalesPlan<QUnit>;
			Object.assign( input, base, { equity: holders, units: allUnits.filter( ( u ) => ! reserved.has( u.id ) ) } );
			if ( s.mode === 'pace' ) {

				// The sale dates do not depend on the shareholder money: first the need, then the amounts.
				const open = paceSales( { ...input, equityCap: null, equity: [], owedStart: {} }, { order: s.order, count: s.count, every: s.every, from: s.from } );
				const need = fundingNeed( input, open );
				useNeed( need );
				input.target = Math.round( need.minimum );
				fundWith( input.target );
				result = paceSales( input, { order: s.order, count: s.count, every: s.every, from: s.from } );

			} else {

				// Check mode: the latest sales with the shareholders' limits (no limit: all the cost still to pay).
				const all = input.spend ? [ ...input.spend.values() ].reduce( ( a, b ) => a + b, 0 ) + input.costs.reduce( ( a, c ) => a + ( c.amount ?? 0 ), 0 ) : 0;
				input.equity = ordered.map( ( h ) => ( { name: h.name, amount: h.cap ?? all, day: input.start } ) );
				if ( s.equityUse === 'fit' && s.fitTo ) input.equityCap = equityForFirstSale( input, s.fitTo, solveOptions );
				result = solveSales( input, solveOptions );
				useNeed( fundingNeed( input, result ) );
				input.target = Math.round( result.equityUsed );

			}

			write( result );
			// The profit of each shareholder: the plan's own formula (share of equity × profit).
			input.split = profitSplit( holders );
			for ( const h of holders ) if ( h.profitKey && plan.isSet( h.profitKey ) && ! derivedKeys.has( h.profitKey ) ) plan.reset( h.profitKey );
			for ( const h of holders ) if ( h.profitKey && derivedKeys.has( h.profitKey ) ) {

				derivedKeys.delete( h.profitKey );
				plan.reset( h.profitKey );

			}

			return result;

		};

		// The residences chosen for each shareholder (reserve). Units sold already are left out.
		// The payback is capital back + profit in cash, or the residence equivalent. A kept residence counts as
		// sold at its list price and settles that much of the shareholder's theoretical capital + profit:
		// used = kept value ÷ (capital + profit). The same part of its capital and of its profit is settled in
		// residences; the rest, (1 − used) × (capital + profit), is paid in cash. No other shareholder pays for it.
		// Capital + profit comes from the run before; the first run takes no profit.
		const byId = new Map( allUnits.map( ( u ) => [ u.id, u ] ) );
		const gdvAll = allUnits.reduce( ( a2, u ) => a2 + u.price, 0 );
		const allocate = ( split: ProfitSplit | null | undefined ): Record<string, Kind> => {

			const kinds: Record<string, Kind> = {};
			const taken = new Set<string>();
			const capT = holders.reduce( ( a2, h ) => a2 + h.pastAmount + h.future, 0 ) || 1;
			for ( const h of holders ) {

				const list = ( s.reserve[ h.name ] ?? [] ).map( ( id ) => byId.get( id ) ).filter( ( u ): u is Unit => u != null && ! u.soldOn && ! taken.has( u.id ) );
				if ( ! list.length ) continue;
				for ( const u of list ) taken.add( u.id );
				const r = split?.of( h.name );
				const profit = Math.max( 0, r?.profit ?? 0 );
				const cap = r?.cap ?? h.pastAmount + h.future;
				const owed = cap + profit;
				const value = list.reduce( ( a2, u ) => a2 + u.price, 0 );
				const shareValue = ( r?.fraction ?? cap / capT ) * gdvAll;
				const used = owed > 0.5 ? Math.min( 1, value / owed ) : 1;
				kinds[ h.name ] = { units: list, value, owed, shareValue, used, profitInKind: used * profit, capitalInKind: used * cap, cash: ( 1 - used ) * owed };

			}

			return kinds;

		};

		let kinds = allocate( null );
		let result: SalesPlan<QUnit> | null = null;
		for ( let pass = 0; pass < 8; pass ++ ) {

			const reserved = new Set( Object.values( kinds ).flatMap( ( k ) => k.units.map( ( u ) => u.id ) ) );
			input.kindCapital = Object.fromEntries( Object.entries( kinds ).map( ( [ n, k ] ) => [ n, k.capitalInKind ] ) );
			input.kindValue = Object.values( kinds ).reduce( ( a, k ) => a + k.value, 0 );
			input.kindDay = input.kindValue ? kindDay : null;
			keptCommission( input.kindValue );
			result = runOnce( reserved );
			const next = allocate( input.split );
			const sig = ( x: Record<string, Kind> ): string => JSON.stringify( Object.entries( x ).map( ( [ n, k ] ) => [ n, Math.round( k.capitalInKind / 50 ), Math.round( k.owed / 50 ) ] ) );
			const stable = sig( next ) === sig( kinds );
			kinds = next;
			if ( stable ) break;

		}

		const done = result as SalesPlan<QUnit>;
		input.kinds = kinds;
		input.allUnits = allUnits;
		input.lastEvents = done.events;
		input.lastSales = done.sales;
		input.equity = holders;
		if ( done.lastDay > input.end ) input.end = done.lastDay;
		input.zoomKey = ( day ) => ( s.zoom === 'month' ? day.slice( 0, 7 ) : day );
		const rows = rowsOf( timeline<Unit>( input, done, s.zoom ) );
		return { input, result: done, rows };

	}

	/** The investor money of this rhythm: the amounts that salesModel() wrote into the plan. */
	function equityOf( input: PlanInput ): EquityView {

		// The shareholders who put money in from today.
		const pots = input.holders.filter( ( e ) => e.future > 0.5 );
		const amounts = pots.map( ( e ) => e.future );
		const need = amounts.reduce( ( a, b ) => a + b, 0 );
		return { need, pots, amounts };

	}

	/** The sales model, the investor money and shares, and the check of the profit against the plan. */
	function salesView( m: Review ): SalesView {

		const { input, result, rows } = salesModel( m );
		const eq = equityOf( input );
		// The plan's profit against this cash plan (the equity not spent to date is the cash at the start).
		const planProfit = val( input.k.profit );
		const diff = planProfit - result.profit;
		const worksToDate = ( m.cost?.total?.actual ?? 0 ) * input.rate;
		input.worksToDate = worksToDate;
		input.planConstruction = val( keys().constructionAll );
		const checkText = `Plan profit ${ usd( planProfit ) }, this cash plan ${ usd( result.profit ) }: ${ usd( Math.abs( diff ) ) } ${ diff > 0 ? 'less' : 'more' }. Funded before the start ${ usd( input.equityIn ) }, costs paid to date ${ usd( input.paidToDate ) }, cash at the start ${ usd( input.opening ) }. ${ diff > 0 ? 'The cash at the start is less than the equity not spent: the plan does not include this cost.' : 'The plan has costs that this cash plan does not.' }`;
		// All the profit paid out goes to the shareholders, each by its share: one payout line in the charts.
		const invShare = 1;
		const handover = input.marks.find( ( x ) => x.id === 'handover' )?.day ?? null;
		const keysDay = input.marks.find( ( x ) => x.id === 'keys' )?.day ?? handover;
		return { input, result, rows, eq, invShare, diff, checkText, handover, keysDay };

	}

	// --- Residences to sell and to give back ------------------------------------------------------

	/**
	 * The residences and the money they bring, by installment. Together the shareholders own all the
	 * residences. A residence sold brings its installments on their dates (reservation and deposit at the
	 * SPA, then the stages), less the commission at the SPA; a kept one brings its list price at the keys
	 * (no commission). The sale days are those of the plan.
	 *   1. Costs: the costs that the shareholder capital does not pay (costs without commission − capital). Only
	 *      money that comes in by the last day of spending can pay them: residence by residence in the sale order.
	 *   2. Capital back, then 3. profit: all the other money, in the order of its dates.
	 * The residences of 1 must be sold; the money of 2 and 3 can be residences given back in place of cash.
	 * kept: the ids of the residences kept for shareholders. short: the money that the residences for sale do
	 * not bring in time for 1.
	 */
	function ladderOf( input: PlanInput, kept: string[] | null = null ): Ladder {

		const k = keys();
		const all = input.allUnits ?? input.units;
		const keptSet = new Set( kept ?? Object.values( input.kinds ?? {} ).flatMap( ( x ) => x.units.map( ( u ) => u.id ) ) );
		const gdv = all.reduce( ( a, u ) => a + u.price, 0 );
		const rate = gdv ? marketingFull() / gdv : 0;
		const costs = val( keyRightOf( /TOTAL COSTS/i, BP, 'D' ) ) - val( k.marketing );
		const capital = input.holders.reduce( ( a, h ) => a + h.pastAmount + h.future, 0 );
		const fund = Math.max( 0, costs - capital );
		const lastCost = [ ...input.spend.keys(), ...input.costs.map( ( c ) => c.day ) ].sort().at( - 1 ) ?? input.end;
		const keysDay = input.marks.find( ( x ) => x.id === 'keys' )?.day ?? input.end;
		const saleDay = new Map( ( input.lastSales ?? [] ).map( ( x ) => [ x.unit.id, x.day ] ) );
		const lastSale = [ ...saleDay.values() ].sort().at( - 1 ) ?? input.salesFrom ?? input.start;
		const queue = saleQueue( all, s.order );
		const order = [ ...queue.filter( ( u ) => u.soldOn ), ...queue.filter( ( u ) => ! u.soldOn && ! keptSet.has( u.id ) ), ...queue.filter( ( u ) => ! u.soldOn && keptSet.has( u.id ) ) ];
		const rows: Ladder['rows'] = order.map( ( u ) => {

			const isKept = keptSet.has( u.id ) && ! u.soldOn;
			let chunks: { day: string, amount: number, early?: boolean, left?: number }[];
			if ( isKept ) chunks = [ { day: keysDay, amount: u.price } ];
			else {

				// A residence not sold in this plan (kept now, given up in the popup) sells after the last sale.
				const day = u.soldOn ?? saleDay.get( u.id ) ?? addDays( lastSale, 30 );
				const pay = paymentsOf( u.price, day, input.terms );
				chunks = pay.payments.map( ( x ) => ( { day: x.day, amount: x.amount } ) ).sort( ( p, q ) => ( p.day < q.day ? - 1 : 1 ) );
				// The commission at the SPA comes out of the first payments.
				let fee = u.price * rate;
				for ( const c of chunks ) {

					const take = Math.min( fee, c.amount );
					c.amount -= take;
					fee -= take;

				}

			}

			for ( const c of chunks ) c.early = ! isKept && c.day <= lastCost;
			const net = chunks.reduce( ( a, c ) => a + c.amount, 0 );
			return { u, kept: isKept, chunks, net, early: chunks.filter( ( c ) => c.early ).reduce( ( a, c ) => a + c.amount, 0 ), parts: [ 0, 0, 0 ] };

		} );
		// 1. Costs: the early money, residence by residence in the sale order.
		let need = fund;
		let toCosts = 0;
		rows.forEach( ( r, i ) => {

			for ( const c of r.chunks ) {

				if ( need <= 0.5 || ! c.early ) continue;
				const take = Math.min( need, c.amount );
				c.left = c.amount - take;
				r.parts[ 0 ] += take;
				need -= take;
				toCosts = i + 1;

			}

		} );
		// 2. Capital back, then 3. profit: the rest of the money, by its dates.
		const rest = rows.flatMap( ( r, i ) => r.chunks.map( ( c ) => ( { r, i, day: c.day, amount: c.left ?? c.amount } ) ) ).filter( ( c ) => c.amount > 0.005 ).sort( ( p, q ) => ( p.day < q.day ? - 1 : p.day > q.day ? 1 : p.i - q.i ) );
		let capLeft = capital;
		let capitalDay: string | null = null;
		let capitalUnit: QUnit | null = null;
		for ( const c of rest ) {

			const toCap = Math.min( capLeft, c.amount );
			c.r.parts[ 1 ] += toCap;
			c.r.parts[ 2 ] += c.amount - toCap;
			capLeft -= toCap;
			if ( toCap > 0 && capLeft <= 0.5 && ! capitalDay ) {

				capitalDay = c.day;
				capitalUnit = c.r.u;

			}

		}

		const total = rows.reduce( ( a, r ) => a + r.net, 0 );
		return {
			rows, gdv, rate, costs, capital, fund, lastCost, keysDay, capitalDay, capitalUnit,
			profit: total - fund - capital, short: Math.max( 0, need ),
			toCosts: fund > 0.5 ? toCosts : 0,
			lateShare: rows.filter( ( r ) => ! r.kept ).reduce( ( a, r ) => a + r.net - r.early, 0 ),
		};

	}

	/** The least residences to sell, in the sale order, so that the cash stays above the minimum with the shareholder money of this plan (amounts and dates). */
	function timedMinimum( input: PlanInput, lad: Ladder ): number | null {

		const equity = ( input.lastEvents ?? [] ).filter( ( e ) => e.kind === 'equity' ).map( ( e ) => ( { name: e.name as string, amount: e.amount, day: e.day } ) );
		const base = { ...input, equity, equityMode: 'dates', coverMonths: 0, repay: 'none', kindCapital: {}, kindValue: 0, kindDay: null, equityCap: null };
		const free = lad.rows.filter( ( r ) => ! r.u.soldOn ).map( ( r ) => r.u );
		const sold = lad.rows.filter( ( r ) => r.u.soldOn ).map( ( r ) => r.u );
		for ( let n = Math.max( 0, lad.toCosts - sold.length ); n <= free.length; n ++ ) {

			const list = [ ...sold, ...free.slice( 0, n ) ];
			const r = s.mode === 'solve' ? solveSales( { ...base, units: list }, { order: s.order } ) : paceSales( { ...base, units: list }, { order: s.order, count: s.count, every: s.every, from: s.from } );
			if ( ! r.gap ) return sold.length + n;

		}

		return null;

	}

	/** The rows of the SHAREHOLDERS table of the plan, the total row last. */
	function shareholders(): { name: string, share: number, equity: number, profit: number, roi: number, total: boolean }[] {

		const head = plan.cellsOf( BP ).find( ( c ) => /^\s*SHAREHOLDERS\s*$/i.test( String( c.v ) ) );
		if ( ! head ) return [];
		const { row, col } = at( head.addr );
		const colOf = ( re: RegExp ): string | undefined => plan.cellsOf( BP ).find( ( c ) => at( c.addr ).row === row && re.test( String( c.v ) ) )?.addr.replace( /\d+$/, '' );
		const cols = { share: colOf( /^\s*Share\s*$/i ), equity: colOf( /Equity/i ), profit: colOf( /Profit/i ), roi: colOf( /ROI/i ) };
		const out: { name: string, share: number, equity: number, profit: number, roi: number, total: boolean }[] = [];
		for ( let r = row + 1; r < row + 20; r ++ ) {

			const label = plan.cellsOf( BP ).find( ( c ) => at( c.addr ).row === r && at( c.addr ).col === col );
			if ( ! label ) continue;
			const get = ( L: string | undefined ): number => ( L ? Number( plan.value( BP, `${ L }${ r }` ) ) || 0 : 0 );
			out.push( { name: String( label.v ), share: get( cols.share ), equity: get( cols.equity ), profit: get( cols.profit ), roi: get( cols.roi ), total: /CAPITAL INVESTED/i.test( String( label.v ) ) } );
			if ( /CAPITAL INVESTED/i.test( String( label.v ) ) ) break;

		}

		return out;

	}

	// --- Spending ------------------------------------------------------------------------------------

	/** The cost lines of the plan: the construction (paid = work done in the cost plan), then the other costs (paid = typed). */
	function costLines( m: Review | null ): CostLine[] {

		const k = keys();
		const rowOf = ( key: string | null ): number | null => ( key ? at( sheetOf( key )[ 1 ] ).row : null );
		const top = rowOf( k.constructionAll );
		const totalLabel = labelCell( BP, /CONSULTING FEES/i );
		const bottom = totalLabel ? at( totalLabel.addr ).row : null;
		const rate = val( k.rate ) || 1;
		const out: CostLine[] = [];
		if ( k.constructionAll ) {

			const budget = val( k.constructionAll );
			const t2 = m?.cost?.total;
			// Paid = the works budget less the works to complete of the programme: the same amounts as the cash
			// plan, so the paid to date and the spending to come add up to the budget. No contingency is spent to date.
			const worksBudget = worksBudgetOf( k ) || budget;
			const prog = m?.tasks?.length ? spendOf( m ) : null;
			const done = prog ? Math.max( 0, Math.min( worksBudget, worksBudget - prog.works * rate ) ) : t2 ? Math.min( budget, t2.actual * rate * ( budget / ( t2.budget * rate || budget ) ) ) : 0;
			out.push( { id: 'construction', row: - 1, name: 'Construction (works + contingency)', budget, paid: done, derived: true, how: 'Work done to date in the cost plan (Construction planning). No contingency spent to date' } );

		}

		if ( k.projectContingency && val( k.projectContingency ) > 0.5 ) out.push( { id: 'projectContingency', row: 1e6, name: 'Project contingency (unforeseen costs)', budget: val( k.projectContingency ), paid: 0, derived: true, how: 'Rate × (construction + consulting fees and marketing) in the plan. Spent pro rata to the works to come' } );

		if ( top && bottom ) {

			for ( const c of plan.cellsOf( BP ) ) {

				const a = at( c.addr );
				if ( a.letters !== 'B' || a.row <= top || a.row >= bottom || typeof c.v !== 'string' ) continue;
				const key = `${ BP }!D${ a.row }`;
				const budget = val( key );
				if ( ! budget ) continue;
				const name = c.v.trim();
				const typed = s.paid[ name ];
				const paid = typed != null ? Math.max( 0, typed ) : paidRe.some( ( re ) => re.test( name ) ) ? budget : 0;
				out.push( { id: name, row: a.row, name, budget, paid, typed: typed != null, how: typed != null ? 'Typed in this page' : paid ? 'Default: paid before today' : 'Default: nothing paid yet' } );

			}

		}

		return out.sort( ( a, b ) => a.row - b.row );

	}

	return {
		json, plan, cells: saved.cells ?? {}, s, money, fx, calendar, view, derivedKeys, derivedLabels, planSymbol, modelSymbol,
		otherCurrency: s.otherCurrency ? new RegExp( s.otherCurrency ) : null,
		rerender,
		edit: ( change ) => editBusiness( context, change ),
		reset: () => resetBusiness( context ),
		usd, short, val, cellAt, labelCell, keyRightOf, keys, units, milestoneTasks, costLines,
		salesModel, salesView, equityOf, fundingNeed, ladderOf, timedMinimum, shareholders, drawOrder,
	};

}

/** The timeline rows with the fields the charts fill in. */
export const rowsOf = ( rows: TimelineRow<Unit>[] ): Row[] => rows.map( ( r ) => Object.assign( r, {
	div: 0, divMs: 0, close: 0, cumOut: 0, cumBuyers: 0, cumEquity: 0, cumRepay: 0, cumDiv: 0, cumDist: 0, cumPaid: 0, balance: 0, flow: 0, bank: 0,
	lowMain: 0, lowAlt: 0, upfront: 0, upfrontSold: 0, gap: 0, need: 0, needHi: 0, past: 0, cumAll: 0,
} ) );
