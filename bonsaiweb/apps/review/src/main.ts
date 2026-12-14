// This file was generated with the assistance of an AI coding tool.
//
// Bonsai Web Review: the project review of an IFC model, on a page of its
// own with no viewer. The programme, the cost plan, the orders and the
// resources come from the IFC; the business tabs come from the business plan
// of the project, when it has one.
//
//   ?project=<address of a project file>   the project (src/project.ts)
//   ?src=<address of an .ifc>              an IFC alone, with no project file
//   (neither)                              the review of an empty model
//   &select=task:<id>                      open on an item
//   &tab=<id>                              open on a tab
//
// The review shows at once, empty when the link gives no model. Open IFC… in
// the header, or a drop on the page, opens an .ifc of the disk in its place.
//
// The engine has no viewer: the IFC opens as a live file. The data of the
// review (the progress entered, the look, the currency, the business inputs)
// is in the context: each change is one undo step, and autosave keeps a copy
// in the private storage of the browser. On the next visit, the page loads
// the IFC from its address again (it can be newer) and puts that data back.

import * as lib from '@aeco-dev/bonsaiweb';
import { attachUndo, autosave, clearUndo, createContext, createEngine, liveFile, loadModel, opfsStorage, pickFile, psetValues, readContextData, redo, undo, update } from '@aeco-dev/bonsaiweb';
import type { Context } from '@aeco-dev/bonsaiweb';
import { isTyping, watchCompact } from '@aeco-dev/bonsaiweb/gui';
import type { File as IfcFile } from '@aeco-dev/ifcopenshell';
import { fetchProject } from './project.js';
import type { ReviewProject } from './project.js';
import { progressControl } from './progress.js';
import { review as reviewPlugin, reviewData } from './plugin.js';
import { readIfcProgramme } from './programme/programme.js';
import { reviewDay, reviewOf } from './programme/review.js';
import type { Programme, Review } from './programme/types.js';
import { mountReview } from './ui/review/index.js';
import { createBusinessTabs } from './ui/business/index.js';
import type { WorkbookJson } from './finance/business-plan.js';

declare global {

	interface Window { bonsai: Record<string, unknown> }

}

const status = document.getElementById( 'Status' )!;
const say = ( text: string ): void => {

	status.textContent = text;

};

// The project of the link: a project file, an IFC alone, or null.
async function projectOf( params: URLSearchParams ): Promise<ReviewProject | null> {

	const project = params.get( 'project' );
	if ( project ) return fetchProject( project );
	const src = params.get( 'src' );
	if ( ! src ) return null;
	const ifc = new URL( src, document.baseURI ).href;
	return { name: stem( decodeURIComponent( new URL( ifc ).pathname.split( '/' ).pop() ?? 'model' ) ), ifc };

}

const stem = ( name: string ): string => name.replace( /\.ifc$/i, '' );

// The model of the review before the user opens one: a project and nothing else.
const EMPTY = [
	'ISO-10303-21;', 'HEADER;', 'FILE_DESCRIPTION((\'ViewDefinition [ReferenceView]\'),\'2;1\');',
	'FILE_NAME(\'Empty.ifc\',\'\',(\'\'),(\'\'),\'\',\'\',\'\');', 'FILE_SCHEMA((\'IFC4\'));', 'ENDSEC;', 'DATA;',
	'#1=IFCPROJECT(\'0YvctVUKr0kugbFTf53O9L\',$,\'Project\',$,$,$,$,$,$);', 'ENDSEC;', 'END-ISO-10303-21;',
].join( '\n' );
const emptyIfc = (): File => new File( [ EMPTY ], 'Empty.ifc' );

async function fetchIfc( address: string ): Promise<Blob & { name: string }> {

	const response = await fetch( address, { cache: 'no-cache' } );
	if ( ! response.ok ) throw new Error( `${ address }: HTTP ${ response.status }` );
	return new File( [ await response.blob() ], decodeURIComponent( new URL( address ).pathname.split( '/' ).pop() ?? 'model.ifc' ) );

}

// The data of the review of the last visit, from the autosave copy.
async function restore( context: Context, storage: ReturnType<typeof opfsStorage> ): Promise<void> {

	if ( ! storage.supported ) return;
	const copy = await storage.read();
	if ( ! copy ) return;
	try {

		const saved = await readContextData( copy );
		const entry = saved.plugins[ reviewPlugin.id ];
		if ( entry ) update( context, ( draft ) => {

			draft.plugins[ reviewPlugin.id ] = entry;

		} );

	} catch ( error ) {

		console.warn( '[review] the copy of the last visit is not read:', error );

	}

	// the data of the last visit is where the history starts
	clearUndo( context );

}

// The business plan of the project, if it has one.
async function businessPlan( project: ReviewProject ): Promise<WorkbookJson | null> {

	if ( ! project.businessPlan ) return null;
	try {

		const response = await fetch( project.businessPlan, { cache: 'no-cache' } );
		return response.ok ? await response.json() as WorkbookJson : null;

	} catch ( error ) {

		console.warn( '[review] no business plan:', error );
		return null;

	}

}

// The rate of the model to dollars, from the top cost item: a property set
// with an amount in both (Budget<code> and BudgetUSD). The currency field
// starts from it.
async function dollarRate( file: IfcFile, root: string | null ): Promise<Record<string, number>> {

	const items = file.byType( 'IfcCostItem' );
	const top = items.find( ( item ) => root !== null && item.get( 'Identification' ) === root ) ?? items[ 0 ];
	if ( ! top ) return {};
	for ( const values of Object.values( await psetValues( top ) ) ) {

		const base = Object.entries( values ).find( ( [ key, value ] ) => /^Budget[A-Z]{3}$/.test( key ) && ! /USD$/.test( key ) && typeof value === 'number' );
		const usd = values.BudgetUSD;
		if ( base && typeof usd === 'number' && base[ 1 ] ) return { USD: usd / ( base[ 1 ] as number ) };

	}

	return {};

}

// The review shown, and its context: Ctrl+Z and Ctrl+Y act on it.
let shown: { root: HTMLElement, context: Context, stopCompact: () => void } | null = null;

// Opens the review of an IFC: in place of the review shown, if there is one.
// An empty model has no data of its own to keep.
async function show( project: ReviewProject, source: Blob & { name: string }, params = new URLSearchParams(), empty = false ): Promise<void> {

	document.title = empty ? 'Project review' : `${ project.title ?? 'Project review' } - ${ project.name }`;
	const engine = await createEngine( null );
	const context = createContext( engine );
	attachUndo( context );
	const [ modelId ] = ( await loadModel( context, source ) ).modelIds;
	const file = modelId ? liveFile( context, modelId ) : null;
	if ( ! modelId || ! file ) throw new Error( `${ source.name } did not open` );

	// a file name of the private storage has no ':' or '/'
	const key = `review-${ project.ifc.replace( /[^\w.-]+/g, '_' ) }`;
	const storage = opfsStorage( key );
	if ( ! empty ) {

		await restore( context, storage );
		if ( storage.supported ) autosave( context, storage );

	}

	const programme: Programme = readIfcProgramme( file );
	const day = reviewDay( programme );
	// the review of the day, again only when the progress entered changes
	let cached: { progress: Record<string, number>, value: Review } | null = null;
	const review = (): Review => {

		const progress = reviewData( context ).progress;
		if ( cached?.progress !== progress ) cached = { progress, value: reviewOf( programme, day, progress ) };
		return cached.value;

	};

	const progress = empty ? null : await progressControl( { context, modelId, write: ( edits ) => programme.writeProgress( edits ), name: source.name, key } );
	const json = await businessPlan( project );
	const extraTabs = json ? createBusinessTabs( { json, context, assumptions: project.business } ) : [];
	const rates = await dollarRate( file, review().cost?.root ?? null );

	shown?.root.remove();
	shown?.stopCompact();
	status.hidden = true;
	const mounted = mountReview( { context, programme, review, project, rates, extraTabs, progress, openFile } );
	// a small screen has the class is-compact (css/page.css)
	shown = { root: mounted.root, context, stopCompact: watchCompact( mounted.root ) };
	mounted.open( params.get( 'select' ) );
	const tab = params.get( 'tab' );
	if ( tab ) mounted.showTab( tab );
	window.bonsai = { engine, context, lib, programme, review: mounted, ready: true };

}

// Opens an .ifc of the disk. A file of the disk has no address: its name is
// the key of its data.
async function showFile( source: File | null | undefined ): Promise<void> {

	if ( ! source || ! /\.ifc$/i.test( source.name ) ) return;
	say( `Reading ${ source.name }…` );
	status.hidden = false;
	try {

		await show( { name: stem( source.name ), ifc: source.name }, source );

	} catch ( error ) {

		console.error( error );
		say( `Could not open ${ source.name }: ${ ( error as Error ).message }` );
		// a click on the message shows the review again
		if ( shown ) status.onclick = () => {

			status.hidden = true;

		};

	}

}

async function openFile(): Promise<void> {

	await showFile( await pickFile( '.ifc' ) );

}

async function main(): Promise<void> {

	const params = new URLSearchParams( location.search );
	const project = await projectOf( params );
	if ( project ) {

		say( `Downloading ${ project.name }…` );
		await show( project, await fetchIfc( project.ifc ), params );

	} else await show( { name: 'Project', ifc: 'Empty.ifc' }, emptyIfc(), params, true );

	// a drop of an .ifc on the page opens it
	window.addEventListener( 'dragover', ( event ) => event.preventDefault() );
	window.addEventListener( 'drop', ( event ) => {

		event.preventDefault();
		void showFile( event.dataTransfer?.files[ 0 ] );

	} );

	// Ctrl+Z and Ctrl+Y (Cmd on a Mac), as in the other apps
	window.addEventListener( 'keydown', ( event ) => {

		const command = event.ctrlKey || event.metaKey;
		if ( ! command || isTyping() || ! shown ) return;
		const key = event.key.toLowerCase();
		if ( key === 'z' && ! event.shiftKey ) undo( shown.context );
		else if ( key === 'y' || ( key === 'z' && event.shiftKey ) ) redo( shown.context );
		else return;
		event.preventDefault();

	} );

}

main().catch( ( error: Error ) => {

	console.error( error );
	say( `Could not open the review: ${ error.message }` );
	window.bonsai = { ready: true, error: error.message };

} );
