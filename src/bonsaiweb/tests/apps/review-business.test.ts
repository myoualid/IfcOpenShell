// This file was generated with the assistance of an AI coding tool.
//
// The business tabs of the review app on a small workbook (a business plan
// sheet and a units sheet) and a small programme: the tabs and their
// sections, the inputs (defaults, the assumptions of the project, the
// changes of the user in the review data, one undo step each), and, when a
// DOM library is installed, each tab drawn and a typed amount written to the
// review data and put back by undo.

import { attachUndo, createContext, undo } from '@aeco-dev/bonsaiweb';
import type { File } from '@aeco-dev/ifcopenshell';
import { beforeAll, describe, expect, it } from 'vitest';
import { addCostItem, addCostSchedule, addTask, addValues, addWorkSchedule, assignCostItem, cascade, linkTasks } from '../../apps/construction/src/index.js';
import type { WorkbookCell } from '../../apps/review/src/finance/business-plan.js';
import { moneyOf } from '../../apps/review/src/finance/money.js';
import { reviewData } from '../../apps/review/src/plugin.js';
import { readIfcProgramme } from '../../apps/review/src/programme/programme.js';
import { reviewOf } from '../../apps/review/src/programme/review.js';
import type { Review } from '../../apps/review/src/programme/types.js';
import { DEFAULTS, createBusinessTabs, inputsOf } from '../../apps/review/src/ui/business/index.js';
import type { BusinessJson } from '../../apps/review/src/ui/business/index.js';
import { editBusiness, resetBusiness } from '../../apps/review/src/ui/business/inputs.js';
import type { TabContext } from '../../apps/review/src/ui/tabs.js';
import { blankIfc } from '../../src/ifc/file.js';
import { loadSchema } from '../../src/ifc/runtime.js';

beforeAll( () => loadSchema( 'ifc4' ) );

// a block: frame, then the finishes, then a milestone at the end; each task on a cost line
async function model(): Promise<File> {

	const file = await blankIfc();
	const plan = addWorkSchedule( file, { name: 'Construction', start: '2027-01-04' } );
	const task = ( options: Parameters<typeof addTask>[ 1 ], id: string ) => {

		const made = addTask( file, options );
		made.Identification = id;
		return made;

	};

	const project = task( { schedule: plan, name: 'Project' }, 'P' );
	const frame = task( { parent: project, name: 'Frame', duration: 60 }, 'P.F' );
	const finishes = task( { parent: project, name: 'Finishes', duration: 60 }, 'P.FIN' );
	const done = task( { parent: project, name: 'Completion', milestone: true }, 'P.M1' );
	linkTasks( file, frame, finishes );
	linkTasks( file, finishes, done );
	cascade( file, plan );

	const budget = addCostSchedule( file, { name: 'Budget' } );
	const top = addCostItem( file, { schedule: budget, name: 'Project', identification: 'C' } );
	for ( const [ name, id, value, on ] of [[ 'Frame', 'C.1', 300000, frame ], [ 'Finishes', 'C.2', 200000, finishes ]] as const ) {

		const item = addCostItem( file, { parent: top, name, identification: id } );
		addValues( file, item, [ { value } ] );
		assignCostItem( file, item, [ on ] );

	}

	return file;

}

// The workbook: the business plan (the rate, the costs, the revenue, the funding and the shareholders) and four residences.
function workbook(): BusinessJson {

	const units: Record<string, WorkbookCell> = {
		A1: { v: 'Units – 4 residences', b: true },
		A5: { v: 'No.', b: true }, B5: { v: 'Floor', b: true }, C5: { v: 'Type', b: true }, D5: { v: 'Area (m²)', b: true }, E5: { v: '$/m²', b: true }, H5: { v: 'List price ($)', b: true }, I5: { v: 'Status', b: true },
		A10: { v: 'Total', b: true }, D10: { f: '=SUM(D6:D9)', b: true }, H10: { f: '=SUM(H6:H9)', b: true },
		E12: { f: '=H10/D10' },
	};
	[[ 1, 'Studio', 40 ], [ 1, '1-bed', 60 ], [ 2, '1-bed', 60 ], [ 2, '2-bed', 90 ]].forEach( ( [ floor, type, area ], i ) => {

		const r = 6 + i;
		Object.assign( units, {
			[ `A${ r }` ]: { v: `No. 0${ i + 1 }` }, [ `B${ r }` ]: { v: floor }, [ `C${ r }` ]: { v: type }, [ `D${ r }` ]: { v: area },
			[ `E${ r }` ]: { f: '=\'Business Plan\'!$E$5' }, [ `H${ r }` ]: { f: `=D${ r }*E${ r }` }, [ `I${ r }` ]: { v: 'Available' },
		} );

	} );
	const plan: Record<string, WorkbookCell> = {
		B1: { v: 'BUSINESS PLAN', b: true },
		D2: { v: '1 USD – 10 LOCAL Ex. Rate' }, E2: { v: 0.1 },
		D3: { v: 'Net Sellable Area ( in square meters) ', b: true }, E3: { f: '=Units!D10', b: true },
		D4: { v: 'Number of residences' }, E4: { f: '=COUNTA(Units!A6:A9)' },
		D5: { v: 'Base Price (per sqm)' }, E5: { v: 2000 },
		D6: { v: 'Average Selling Price (per sqm)' }, E6: { f: '=Units!E12' },
		B8: { v: 'BREAKDOWN', b: true }, D8: { v: '$', b: true },
		D9: { v: 'Price in USD' }, E9: { v: 'Price in other' },
		A14: { v: 'A', b: true }, B14: { v: 'CONSTRUCTION', b: true }, C14: { v: 0.1 }, D14: { v: 50000, b: true }, E14: { f: '=D14/$E$2', b: true },
		B16: { v: 'Land value / acquisition' }, D16: { v: 40000 }, E16: { f: '=D16/$E$2' },
		B17: { v: 'Architect' }, D17: { v: 5000 }, E17: { f: '=D17/$E$2' },
		B19: { v: 'Show residence and sales gallery' }, D19: { v: 2000 }, E19: { f: '=D19/$E$2' },
		B20: { v: 'Marketing and commission (on full sales value)' }, D20: { f: '=0.05*D25' }, E20: { f: '=D20/$E$2' },
		A21: { v: 'B', b: true }, B21: { v: 'CONSULTING FEES AND MARKETING ', b: true }, D21: { f: '=SUM(D16:D20)', b: true }, E21: { f: '=D21/$E$2', b: true },
		B22: { v: 'Project contingency (unforeseen costs)' }, C22: { v: 0.05, b: true }, D22: { f: '=C22*(D14+D21)' }, E22: { f: '=D22/$E$2' },
		A23: { v: 'C' }, B23: { v: '( A ) + ( B ) + project contingency TOTAL COSTS', b: true }, D23: { f: '=D21+D14+D22', b: true }, E23: { f: '=D23/$E$2', b: true },
		A25: { v: 'D' }, B25: { v: 'UNIT SALES REVENUE', b: true }, D25: { f: '=E3*E6', b: true }, E25: { f: '=D25/$E$2', b: true },
		A27: { v: 'E' }, B27: { v: '( D ) - ( C ) Profit before tax', b: true }, C27: { f: '=D27/D25', b: true }, D27: { f: '=D25-D23', b: true }, E27: { f: '=D27/$E$2', b: true },
		B31: { v: 'Total Investment' }, D31: { f: '=D23' },
		B32: { v: 'Funded as of 01.12.2026' }, D32: { v: 60000 },
		B33: { v: 'Total costs less the equity funded' }, D33: { f: '=D31-D32' },
		B35: { v: 'Funding required, today to the end of the project:', b: true },
		B36: { v: 'Construction still to pay, less cash at the start' }, D36: { f: '=D14-(D32-D16-D17)' },
		B37: { v: 'Show residence, other costs and sales commission still to pay' }, D37: { f: '=D19+D20+D22', b: true },
		B38: { v: 'Total funding required', b: true }, D38: { f: '=D36+D37', b: true },
		B40: { v: 'Funding strategy:', b: true },
		B41: { v: 'From Investor 1' }, D41: { v: 30000 },
		B43: { v: 'From Sales' }, D43: { f: '=D38-D41' },
		B45: { v: 'SHAREHOLDERS', b: true }, C45: { v: 'Share', b: true }, D45: { v: 'Equity', b: true }, E45: { v: ' Profit before tax', b: true }, G45: { v: 'ROI', b: true },
		B46: { v: 'Founder' }, C46: { f: '=D46/D50' }, D46: { f: '=D32' }, E46: { f: '=C46*D27' }, G46: { f: '=E46/D46' },
		B47: { v: 'Investor 1' }, C47: { f: '=D47/D50' }, D47: { f: '=D41' }, E47: { f: '=C47*D27' }, G47: { f: '=E47/D47' },
		B50: { v: 'CAPITAL INVESTED', b: true }, C50: { f: '=C46+C47' }, D50: { f: '=D46+D47', b: true }, E50: { f: '=E46+E47', b: true },
	};
	return { source: 'plan.xlsx', saved: '2026-12-01T10:00', exported: '2026-12-01T10:00', sheets: { 'Business Plan': { cells: plan }, Units: { cells: units } } };

}

const IDS = [ 'overall', 'business', 'funding', 'cash', 'spend', 'sales', 'payplan', 'units' ];
const ASSUMPTIONS = { from: '2027-02-01', fitOut: '^P\\.FIN$', keys: 'P.M1', handover: 'P.M1', reservation: 1000 };

describe( 'review business tabs', () => {

	let review: Review;
	beforeAll( async () => {

		const programme = readIfcProgramme( await model() );
		review = reviewOf( programme, '2027-01-06', {} );

	} );

	it( 'gives one tab for each view, in two sections, and none without a business plan sheet', () => {

		const context = createContext();
		expect( createBusinessTabs( { json: null, context } ) ).toEqual( [] );
		expect( createBusinessTabs( { json: { sheets: {} } as BusinessJson, context } ) ).toEqual( [] );
		const tabs = createBusinessTabs( { json: workbook(), context, assumptions: ASSUMPTIONS } );
		expect( tabs.map( ( t ) => t.id ) ).toEqual( IDS );
		expect( [ ...new Set( tabs.map( ( t ) => t.section ) ) ] ).toEqual( [ 'Project development', 'Sales' ] );
		expect( tabs.find( ( t ) => t.home )?.id ).toBe( 'overall' );
		expect( tabs.find( ( t ) => t.start )?.id ).toBe( 'business' );

	} );

	it( 'puts the assumptions over the defaults, and the changes of the user over both', () => {

		const merged = inputsOf( { ...ASSUMPTIONS, unknown: 1 }, { count: 2 } );
		expect( merged ).toMatchObject( { from: '2027-02-01', reservation: 1000, count: 2, every: DEFAULTS.every, planCurrency: 'USD' } );
		expect( 'unknown' in merged ).toBe( false );
		expect( DEFAULTS.stages.every( ( st ) => st.at === null || ! /\./.test( st.at ) ) ).toBe( true );

	} );

	it( 'keeps each change in the review data, one undo step each', () => {

		const context = createContext();
		attachUndo( context );
		editBusiness( context, { count: 3 } );
		editBusiness( context, { cells: { 'Business Plan!E5': 2100 } } );
		expect( reviewData( context ).business ).toEqual( { count: 3, cells: { 'Business Plan!E5': 2100 } } );
		resetBusiness( context );
		expect( reviewData( context ).business ).toEqual( { cells: { 'Business Plan!E5': 2100 } } );
		undo( context );
		expect( reviewData( context ).business ).toEqual( { count: 3, cells: { 'Business Plan!E5': 2100 } } );
		undo( context );
		expect( reviewData( context ).business ).toEqual( { count: 3 } );
		undo( context );
		expect( reviewData( context ).business ?? {} ).toEqual( {} );

	} );

	// The DOM library is not a dependency of the package: this part runs where one is installed.
	const domLibrary = 'happy-dom';
	it( 'draws each tab and writes a typed amount to the review data', async ( { skip } ) => {

		const dom = await import( /* @vite-ignore */ domLibrary ).catch( () => null ) as { Window: new () => Record<string, unknown> } | null;
		if ( ! dom ) return skip();
		const window = new dom.Window();
		for ( const key of [ 'document', 'Node', 'Element', 'HTMLElement', 'SVGElement', 'Event' ] ) ( globalThis as Record<string, unknown> )[ key ] = window[ key ];

		const context = createContext();
		attachUndo( context );
		const tabs = createBusinessTabs( { json: workbook(), context, assumptions: ASSUMPTIONS } );
		const ctx: TabContext = { rerender: () => {}, showTab: () => {}, calendar: null, theme: 'day', money: moneyOf( 'USD' ) };
		const draw = ( id: string ): HTMLElement => {

			const tab = tabs.find( ( t ) => t.id === id );
			const host = document.createElement( 'div' );
			for ( const child of tab?.tools?.( review, ctx ) ?? [] ) if ( child instanceof Node ) host.append( child );
			const body = tab?.render( review, ctx );
			if ( body instanceof Node ) host.append( body );
			return host;

		};

		for ( const id of IDS ) expect( draw( id ).textContent?.length, id ).toBeGreaterThan( 100 );
		expect( draw( 'business' ).textContent ).toContain( 'UNIT SALES REVENUE' );
		expect( draw( 'units' ).textContent ).toContain( 'No. 04' );

		const box = draw( 'spend' ).querySelector( 'input.cp-spend-in' ) as HTMLInputElement;
		box.value = '1500';
		box.dispatchEvent( new Event( 'change' ) );
		expect( Object.values( reviewData( context ).business?.paid ?? {} ) ).toEqual( [ 1500 ] );
		undo( context );
		expect( reviewData( context ).business?.paid ).toBeUndefined();

	} );

} );
