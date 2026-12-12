// This file was generated with the assistance of an AI coding tool.
//
// The finance of the review app, headless: the money text in each unit and
// display currency, the cash flow of a small review, its PDF bytes, the
// sales plan, the formulas of a workbook, and the pages of the Gantt chart.

import { describe, expect, it } from 'vitest';
import { cashFlow, cashFlowPage, cashFlowSvg, inCurrency, millions } from '../../apps/review/src/finance/cash-flow.js';
import type { CashFlowReview } from '../../apps/review/src/finance/cash-flow.js';
import { costCurves } from '../../apps/review/src/finance/cost-curves.js';
import { amountText, moneyOf, shown, shownCurrency, shownSymbol } from '../../apps/review/src/finance/money.js';
import { jpegPagesPdf } from '../../apps/review/src/finance/pdf.js';
import { formatCell, parseFormula, sheetModel } from '../../apps/review/src/finance/business-plan.js';
import type { WorkbookJson } from '../../apps/review/src/finance/business-plan.js';
import { paceSales, solveSales, timeline } from '../../apps/review/src/finance/sales-plan.js';
import type { SalesInput } from '../../apps/review/src/finance/sales-plan.js';
import { ganttPages } from '../../apps/review/src/ui/gantt-print.js';
import type { GanttRow, GanttTask } from '../../apps/review/src/ui/gantt-print.js';

describe( 'money', () => {

	it( 'writes an amount in each unit', () => {

		const money = moneyOf( 'EUR' );
		expect( amountText( money, 1234.5 ) ).toBe( '€1,235' );
		expect( amountText( { ...money, unit: 'k' }, 1234.5 ) ).toBe( '€1.2k' );
		expect( amountText( { ...money, unit: 'M' }, 1234567 ) ).toBe( '€1.23M' );
		expect( amountText( money, - 2500, { unit: 'k' } ) ).toBe( '−€2.5k' );
		expect( amountText( money, 10, { symbol: '#' } ) ).toBe( '#10' );

	} );

	it( 'shows the amounts in another currency at its rate', () => {

		const money = moneyOf( 'EUR', { code: 'USD', rate: 1.25 }, 'k' );
		expect( shown( money, 1000 ) ).toBe( 1250 );
		expect( shownSymbol( money ) ).toBe( '$' );
		expect( shownCurrency( money ) ).toEqual( { code: 'USD', symbol: '$', rate: 1.25, converted: true } );
		expect( amountText( money, shown( money, 1000 ) ) ).toBe( '$1.3k' );
		// the model's own currency, a rate of zero, an unknown unit: no conversion
		expect( moneyOf( 'EUR', { code: 'EUR', rate: 2 } ).display ).toBeNull();
		expect( moneyOf( 'EUR', { code: 'USD', rate: 0 } ).display ).toBeNull();
		expect( moneyOf( '', null, 'x' ) ).toEqual( { code: 'GBP', display: null, unit: '1' } );
		expect( shownCurrency( moneyOf( 'XYZ' ) ) ).toEqual( { code: 'XYZ', symbol: 'XYZ ', rate: 1, converted: false } );

	} );

} );

// Every day but Sunday is a working day. The status date is a Sunday.
const review: CashFlowReview = {
	statusDate: '2027-01-31',
	start: '2027-01-04',
	finish: '2027-02-13',
	tasks: [
		{ id: 'P.B1.FR.T1', name: 'Done', start: '2027-01-04', finish: '2027-01-09', completion: 1, cost: { budget: 600 } },
		{ id: 'P.B1.FR.T2', name: 'To do', start: '2027-02-01', finish: '2027-02-06', completion: 0, cost: { budget: 1200 } },
		{ id: 'P.B1.FR.T3', name: 'Half', start: '2027-01-25', finish: '2027-02-13', completion: 0.5, cost: { budget: 1800 } },
		{ id: 'P.MS.M01', name: 'Frame complete', start: '2027-02-10', finish: '2027-02-10', completion: 0 },
		{ id: 'P.MS.M02', name: 'Not shown', start: '2027-02-11', finish: '2027-02-11', completion: 0 },
		{ id: 'P.MS.F1', name: 'Loan tranche 1', start: '2027-02-03', finish: '2027-02-03', completion: 0 },
	],
	cost: { total: { actual: 1400, budget: 5000 }, contingency: { remaining: 100 } },
};

describe( 'cash flow', () => {

	it( 'spreads the work done and the work to do over the working days of each month', () => {

		const data = cashFlow( review, { currency: '€', milestones: /\.MS\.M\d+$/, skip: [ 'P.MS.M02' ] } )!;
		expect( data.rows.map( ( r ) => [ r.key, r.label, r.done, r.works, r.contingency, r.total, r.cumulative ] ) ).toEqual( [
			[ '2027-01', 'Jan 27', 1500, 0, 0, 1500, 1500 ],
			[ '2027-02', 'Feb 27', 0, 2100, 100, 2200, 3700 ],
		] );
		expect( data ).toMatchObject( { currency: '€', status: '2027-01-31', toDate: 1500, before: 0, remaining: 2100, contingency: 100, contingencyDay: '2027-02-14', total: 3700, budget: 5000 } );
		expect( data.peak.key ).toBe( '2027-02' );
		expect( data.rows[ 1 ]!.tasks.map( ( t ) => t.id ) ).toEqual( [ 'P.B1.FR.T2', 'P.B1.FR.T3' ] );
		expect( data.marks ).toEqual( [
			{ id: 'P.MS.F1', name: 'Loan tranche 1', day: '2027-02-03', kind: 'tranche' },
			{ id: 'P.MS.M01', name: 'Frame complete', day: '2027-02-10', kind: 'milestone' },
		] );
		// with no milestone rule, no milestone: the loan tranches stay
		expect( cashFlow( review )!.marks.map( ( m ) => m.kind ) ).toEqual( [ 'tranche' ] );
		// pro rata: the contingency follows the works
		expect( cashFlow( review, { contingencyAt: 'prorata' } )!.rows.map( ( r ) => r.contingency ) ).toEqual( [ 0, 100 ] );

	} );

	it( 'converts, writes millions, and draws the chart and the A3 page', () => {

		const data = inCurrency( cashFlow( review, { currency: '€', milestones: /\.MS\.M\d+$/ } ), { symbol: '$', code: 'USD', rate: 2 } )!;
		expect( [ data.total, data.rows[ 1 ]!.works, data.peak.total, data.currency, data.code ] ).toEqual( [ 7400, 4200, 4400, '$', 'USD' ] );
		expect( millions( data, 2.5e6 ) ).toBe( '$2.500M' );
		expect( millions( data, 12.5e6 ) ).toBe( '$12.50M' );
		const bars = cashFlowSvg( data, { part: 'bars' } );
		expect( bars.startsWith( '<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="380"' ) ).toBe( true );
		expect( bars ).toContain( 'Frame complete 10 Feb' );
		expect( bars ).toContain( 'Loan tranche date' );
		expect( bars ).toContain( '>Today<' );
		expect( cashFlowSvg( data, { part: 'line' } ) ).toContain( '<polyline' );
		const page = cashFlowPage( data, { title: 'A & B', notes: [ 'One note' ] } );
		expect( page ).toContain( '>A &amp; B<' );
		expect( page ).toContain( '>Total ($k)<' );
		expect( page ).toContain( '>One note<' );

	} );

	it( 'writes a PDF with one JPEG page for each image', async () => {

		const image = { bytes: new Uint8Array( [ 255, 216, 255, 217 ] ), width: 2, height: 1 };
		const pdf = jpegPagesPdf( [ image, image ], { title: 'Cash (flow) é', created: new Date( Date.UTC( 2027, 0, 2, 3, 4, 5 ) ) } );
		const text = new TextDecoder( 'latin1' ).decode( await pdf.arrayBuffer() );
		expect( pdf.type ).toBe( 'application/pdf' );
		expect( text.startsWith( '%PDF-1.4\n' ) ).toBe( true );
		expect( text ).toContain( '/Kids [4 0 R 7 0 R] /Count 2' );
		expect( text ).toContain( '/Title (Cash \\(flow\\) ) /Producer (Construction Protocol review) /CreationDate (D:20270102030405)' );
		expect( text ).toContain( '/Width 2 /Height 1 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length 4' );
		expect( text ).toMatch( /trailer\n<< \/Size 10 \/Root 1 0 R \/Info 3 0 R >>\nstartxref\n\d+\n%%EOF\n$/ );

	} );

	it( 'cumulates the cost incurred, committed and spent by day', () => {

		const curves = costCurves( { ...review, orders: [ { value: 500, date: '2027-01-10' }, { value: 300, lines: [ { task: 'P.B1.FR.T2' } ] } ] } )!;
		const at = ( day: string ): ReturnType<typeof curves.valuesAt> => curves.valuesAt( Date.parse( `${ day }T00:00:00Z` ) );
		expect( at( '2027-01-10' ).incurred ).toBeCloseTo( 600, 6 );
		expect( at( '2027-01-10' ).committed ).toBe( 500 );
		expect( at( '2027-02-01' ).committed ).toBe( 800 );
		expect( at( '2027-01-31' ).spent ).toBe( 0 );
		expect( at( '2027-02-01' ).spent ).toBe( 1400 );
		expect( curves.works ).toBeCloseTo( 3600, 6 );
		expect( [ curves.budget, curves.forecast ] ).toEqual( [ 5000, 3600 ] );

	} );

} );

describe( 'sales plan', () => {

	const input: SalesInput = {
		start: '2027-01-01', end: '2027-06-30',
		spend: new Map( [[ '2027-02-01', 100000 ], [ '2027-04-01', 100000 ]] ),
		opening: 0, buffer: 0,
		terms: { reservation: 0, spaDays: 0, deposit: 0.5, stages: [ { id: 'keys', name: 'Keys', share: 0.5, day: '2027-06-01' } ] },
		units: [ { id: 'U1', floor: 1, price: 200000 }, { id: 'U2', floor: 0, price: 200000 }, { id: 'U3', floor: 2, price: 200000 } ],
		marks: [ { id: 'keys', name: 'Keys', day: '2027-06-01' } ],
	};

	it( 'solves the latest sales that keep the cash above the buffer', () => {

		const plan = solveSales( input );
		expect( plan.sales.map( ( s ) => [ s.unit.id, s.day ] ) ).toEqual( [[ 'U2', '2027-02-01' ], [ 'U1', '2027-04-01' ]] );
		expect( plan.days ).toEqual( [ { day: '2027-02-01', cash: 0 }, { day: '2027-04-01', cash: 0 }, { day: '2027-06-01', cash: 200000 } ] );
		expect( plan ).toMatchObject( { gap: null, gdv: 600000, breakEven: '2027-02-01', profit: 200000, low: { day: '2027-02-01', cash: 0 } } );
		expect( plan.milestones ).toEqual( [ { id: 'keys', name: 'Keys', day: '2027-06-01', collected: 400000, sold: 2 } ] );
		const rows = timeline( input, plan, 'month' );
		expect( rows.map( ( r ) => [ r.key, r.works, r.deposit, r.stages.keys ?? 0, r.cash, r.soldTotal ] ) ).toEqual( [
			[ '2027-01', 0, 0, 0, 0, 0 ],
			[ '2027-02', 100000, 100000, 0, 0, 1 ],
			[ '2027-03', 0, 0, 0, 0, 1 ],
			[ '2027-04', 100000, 100000, 0, 0, 2 ],
			[ '2027-05', 0, 0, 0, 0, 2 ],
			[ '2027-06', 0, 0, 200000, 200000, 2 ],
		] );

	} );

	it( 'paces the sales: one each month on the 15th', () => {

		const plan = paceSales( input, { count: 1, every: 'month', from: '2027-01-10' } );
		expect( plan.sales.map( ( s ) => [ s.unit.id, s.day ] ) ).toEqual( [[ 'U2', '2027-01-15' ], [ 'U1', '2027-02-15' ], [ 'U3', '2027-03-15' ]] );
		expect( plan.gap ).toBeNull();
		expect( plan.low ).toEqual( { day: '2027-02-01', cash: 0 } );
		expect( plan.days.at( - 1 ) ).toEqual( { day: '2027-06-01', cash: 400000 } );

	} );

} );

describe( 'business plan', () => {

	const json: WorkbookJson = {
		sheets: {
			Inputs: { cells: { A1: { v: 'Price' }, B1: { v: 10 }, B2: { v: 3 } } },
			Plan: { cells: {
				C1: { f: '=Inputs!B1*Inputs!B2', v: 30 },
				C2: { f: '=SUM(Inputs!B1:B2)+ROUND(2.345,2)', v: 15.35 },
				C3: { f: '=IF(C1>20,"high","low")&"!"', v: 'high!' },
				C4: { f: '=-C1%', v: - 0.3 },
				C5: { f: '=IFERROR(1/0,\'Inputs\'!$B$2)', v: 3 },
			} },
		},
	};

	it( 'parses a formula into a tree', () => {

		expect( parseFormula( '=1+2*3' ) ).toEqual( { k: 'bin', op: '+', a: { k: 'num', v: 1 }, b: { k: 'bin', op: '*', a: { k: 'num', v: 2 }, b: { k: 'num', v: 3 } } } );
		expect( parseFormula( '=\'My sheet\'!$A$1:B2' ) ).toEqual( { k: 'ref', sheet: 'My sheet', v: 'A1:B2' } );
		expect( () => parseFormula( '=1+' ) ).toThrow( 'The formula ends too soon' );

	} );

	it( 'evaluates the sheet, and an input changed in the page moves the cells that read it', () => {

		const plan = sheetModel( json );
		expect( [ 'C1', 'C2', 'C3', 'C4', 'C5' ].map( ( a ) => plan.value( 'Plan', a ) ) ).toEqual( [ 30, 15.35, 'high!', - 0.3, 3 ] );
		expect( plan.check() ).toEqual( [] );
		expect( plan.refs( 'Plan', 'C2' ) ).toEqual( [ 'Inputs!B1', 'Inputs!B2' ] );
		expect( plan.isInput( 'Inputs', 'B1' ) ).toBe( true );
		expect( plan.isInput( 'Inputs', 'A1' ) ).toBe( false );
		let changes = 0;
		plan.onChange( () => changes ++ );
		plan.set( 'Inputs!B1', 1 );
		expect( [ plan.value( 'Plan', 'C1' ), plan.value( 'Plan', 'C3' ), plan.check() ] ).toEqual( [ 3, 'low!', null ] );
		plan.reset( 'Inputs!B1' );
		expect( [ plan.value( 'Plan', 'C1' ), changes ] ).toEqual( [ 30, 2 ] );

	} );

	it( 'formats a value with the number format of its cell', () => {

		expect( formatCell( 1234.5, '#,##0.00' ) ).toBe( '1,234.50' );
		expect( formatCell( - 1500, '#,##0;(#,##0)' ) ).toBe( '(1,500)' );
		expect( formatCell( 0.125, '0.0%' ) ).toBe( '12.5%' );
		expect( formatCell( 0, '#,##0;(#,##0);"-"' ) ).toBe( '–' );
		expect( formatCell( 2500, '"$"#,##0' ) ).toBe( '$2,500' );
		expect( formatCell( 1 / 0, '0' ) ).toBe( '#DIV/0!' );
		expect( formatCell( null ) ).toBe( '' );

	} );

} );

describe( 'Gantt chart', () => {

	const tasks: GanttTask[] = [
		{ id: 'P.B1.FR.T1', name: 'Columns', phase: 'Building - Frame', start: '2027-01-04', finish: '2027-01-15', duration: 10, completion: 1, cost: { budget: 12000 } },
		{ id: 'P.B1.FR.T2', name: 'Slab', phase: 'Building - Frame', start: '2027-01-18', finish: '2027-02-05', duration: 15, critical: true, cost: { budget: 30000 } },
		{ id: 'P.B1.EN.T1', name: 'Walls & windows', phase: 'Building - Envelope', start: '2027-02-08', finish: '2027-03-12', duration: 25 },
		{ id: 'P.MS.M01', name: 'Frame complete', start: '2027-02-05', finish: '2027-02-05', milestone: true },
		{ id: 'P.MS.F1', name: 'Package complete', start: '2027-03-12', finish: '2027-03-12', milestone: true },
	];

	it( 'draws one A3 page with a group for each phase, key milestones first', () => {

		const pages = ganttPages( tasks, { statusDate: '2027-01-29', money: ( v ) => `€${ v / 1000 }k`, links: [ { from: 'P.B1.FR.T2', to: 'P.B1.EN.T1' } ], showLinks: true } );
		expect( pages ).toHaveLength( 1 );
		const page = pages[ 0 ]!;
		expect( page.startsWith( '<svg xmlns="http://www.w3.org/2000/svg" width="1587" height="1123"' ) ).toBe( true );
		expect( page ).toContain( 'Gantt chart, page 1 of 1' );
		const order = [ 'Key milestones', 'Frame', 'Envelope', 'Work package milestones' ].map( ( name ) => page.indexOf( `>${ name }` ) );
		expect( order.every( ( at, i ) => at > 0 && ( i === 0 || at > order[ i - 1 ]! ) ) ).toBe( true );
		expect( page ).toContain( '\u2003Walls &amp; windows<' );
		expect( page ).toContain( '>€30k<' );
		expect( page ).toContain( 'status 29 Jan 27' );
		expect( page ).toContain( 'link between tasks' );

	} );

	it( 'puts the rows on more pages when they do not fit, and numbers the given rows', () => {

		const many = Array.from( { length: 100 }, ( _, i ): GanttTask => ( { id: `P.B1.FR.T${ i }`, name: `Task ${ i }`, phase: 'Frame', start: '2027-01-04', finish: '2027-01-08', duration: 5 } ) );
		expect( ganttPages( many ) ).toHaveLength( 2 );
		const rows: GanttRow[] = [ { kind: 'sum', level: 0, name: 'All', tasks }, ...tasks.map( ( task ): GanttRow => ( { kind: 'task', level: 1, task } ) ) ];
		expect( ganttPages( tasks, { rows, groupedBy: 'Floor' } )[ 0 ] ).toContain( 'grouped by: floor' );
		expect( rows.map( ( r ) => r.id ) ).toEqual( [ 1, 2, 3, 4, 5, 6 ] );
		expect( ganttPages( [ { id: 'X', name: 'No dates' } ] ) ).toEqual( [] );

	} );

} );
