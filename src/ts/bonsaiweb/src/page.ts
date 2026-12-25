// This file was generated with the assistance of an AI coding tool.

import { bendGlass, type BarItem } from 'ui-kit';
import 'ui-kit/style.css';
import './page.css';
import type { Action, App, Block, Feature, Given, Host } from './core/feature.js';
import type { Session } from './core/session.js';
import { batch, effect } from './core/signal.js';
import { openGiven } from './features/files/index.js';
import { askFolder } from './folder.js';
import { selectedElements } from './model/find.js';
import { elevationOf } from './model/level.js';
import { homeOf, shownModels } from './model/places.js';
import { shapedElements, streamShapes } from './model/shapes.js';
import { invertMatrix, movePoint, multiplyMatrices } from 'ifcopenshell/toolkit/placement';
import { viewActions } from './view-actions.js';

const $ = ( id: string ) => document.getElementById( id )!;
const view = document.querySelector( 'ui-view' )!;

// what the view shows of each model. Two models can have the same element, so its id in the view starts with the model
let shown = new Map<string, { session: Session, matrix: Float64Array | null, look: string, change: readonly string[] }>();
const inView = ( model: string, guids: readonly string[] ) => guids.map( ( guid ) => `${ model }/${ guid }` );
const inAll = ( guids: readonly string[] ) => [ ...shown.keys() ].flatMap( ( model ) => inView( model, guids ) );

/** Says something, and waits for the button that the person presses. The first one is the good one. */
function say( words: string, ways: readonly string[] ): Promise<string> {

	$( 'says' ).textContent = words;
	$( 'notice' ).hidden = false;
	return new Promise( ( answer ) => {

		$( 'ways' ).replaceChildren( ...ways.map( ( way ) => Object.assign( document.createElement( 'button' ), { textContent: way, onclick() {

			$( 'notice' ).hidden = true;
			answer( way );

		} } ) ) );
		$( 'ways' ).querySelector( 'button' )!.focus();

	} );

}

/** What a page has for the app: pickers, downloads, and the view. */
export const host: Host = {
	ask: ( kinds ) => new Promise<Given | null>( ( done ) => {

		const input = Object.assign( document.createElement( 'input' ), { type: 'file', accept: kinds } );
		input.oncancel = () => done( null );
		input.onchange = async () => done( { name: input.files![ 0 ].name, bytes: new Uint8Array( await input.files![ 0 ].arrayBuffer() ) } );
		input.click();

	} ),
	folder: () => askFolder( host.give ),
	choose: say,
	give( name, data ) {

		const href = URL.createObjectURL( new Blob( [ data ] ) );
		Object.assign( document.createElement( 'a' ), { href, download: name } ).click();
		setTimeout( () => URL.revokeObjectURL( href ), 60_000 );

	},
	agree: async ( question ) => await say( question, [ 'Go on', 'Cancel' ] ) === 'Go on',
	eye: () => view.eye(),
	picture: () => view.use( ( viewer ) => viewer.picture( 800, 500 ) ),
	look: ( eye ) => void view.use( ( viewer ) => viewer.look( eye ) ),
	frame: () => void view.use( ( viewer ) => viewer.frame( true ) ),
	only: ( ids ) => void view.use( ( viewer ) => viewer.only( ids && inAll( ids ) ) ),
};

/** Joins the app to the page: data goes down to the parts, and their events go up to the app. */
export function startPage( app: App, features: readonly Feature[] ): void {

	app.actions.push( ...viewActions( view ) );
	const panels = features.flatMap( ( { panel } ) => panel ?? [] );
	/** Does what the person asked. An error is for them to read. */
	const act = ( run: () => unknown ) => void ( async () => run() )().catch( ( error: Error ) => say( error.message.replace( /^./, ( first ) => first.toUpperCase() ), [ 'OK' ] ) );

	// data down: the bars, the name of the file, and what goes on
	const itemOf = ( { id, label = '', icon, text, split, key, help, isEnabled, isOn }: Action ): BarItem => ( { id, label, icon, text, split, help, key: key?.replace( '+', ' ' ), enabled: isEnabled?.( app ), on: isOn?.( app ) } );
	for ( const bar of document.querySelectorAll<HTMLElementTagNameMap[ 'ui-bar' ]>( 'ui-bar[data-bar]' ) ) effect( () => { bar.items = app.actions.filter( ( action ) => action.label && ( action.bar ?? 'tools' ) === bar.dataset.bar ).map( itemOf ); } );
	effect( () => {

		const { session: { name, file, change }, unsaved, federation: { value: { models, name: project } } } = app;
		$( 'name' ).textContent = document.title = `${ name }${ unsaved ? ' *' : '' }`;
		$( 'count' ).textContent = change.value && `${ shapedElements( file ).length.toLocaleString() } elements${ models.length > 1 ? `, ${ project || `one of ${ models.length } models` }` : '' }`;

	} );
	effect( () => {

		$( 'stage' ).textContent = app.busy.value;
		$( 'loading' ).hidden = ! app.busy.value;

	} );

	// data down: the view. A model draws again when its file, its place or the look is another one, and else what its last step changed
	effect( () => {

		const [ look, home, old ] = [ app.look.value, homeOf( app ), shown ];
		shown = new Map( [ ...shownModels( app ) ].map( ( [ id, model ] ) => [ id, { ...model, look, change: model.session.change.value } ] ) );
		const isSame = ( id: string ) => {

			const [ a, b ] = [ old.get( id ), shown.get( id ) ];
			return a?.session === b?.session && a?.look === look && ( a.matrix === b!.matrix || a.matrix?.every( ( value, i ) => Math.abs( value - ( b!.matrix?.[ i ] ?? NaN ) ) < 1e-6 ) );

		};
		const steps = [ ...shown ].map( ( [ id, model ] ) => ( { ...model, id, isNew: ! isSame( id ), guids: ! isSame( id ) ? shapedElements( model.session.file ) : old.get( id )!.change === model.change ? [] : model.change } ) );
		const gone = [ ...[ ...old ].filter( ( [ id ] ) => ! isSame( id ) ).flatMap( ( [ id, { session } ] ) => inView( id, shapedElements( session.file ) ) ), ...steps.flatMap( ( { id, isNew, guids } ) => isNew ? [] : inView( id, guids ) ) ];
		const isOther = ! [ ...shown.keys() ].some( ( id ) => old.has( id ) ); // another project
		const wasAt = old.get( app.active.value )?.matrix; // it stood somewhere else in the view, and has its own coordinates now
		const back = wasAt && ! isOther && invertMatrix( wasAt );
		if ( ! gone.length && ! steps.some( ( { guids } ) => guids.length ) ) return;
		act( async () => {

			let first = true;
			const draw = async ( shapes: Parameters<typeof view.draw>[ 1 ] ) => {

				await view.draw( ! first ? [] : isOther ? null : gone, shapes );
				if ( first && isOther ) await view.use( ( viewer ) => home ? viewer.look( home ) : viewer.frame( false ) );
				if ( first && back ) await view.turn( ( point ) => movePoint( back, point ) );
				first = false;

			};
			for ( const { id, session, matrix, guids } of steps ) for ( const shapes of streamShapes( session.file, guids, look ) ) {

				await draw( shapes.map( ( shape ) => ( { ...shape, id: `${ id }/${ shape.id }`, mesh: `${ id }/${ shape.mesh }`, placement: matrix ? multiplyMatrices( matrix, shape.placement ) : shape.placement } ) ) );
				await new Promise( ( next ) => setTimeout( next ) ); // the page goes on between two parts

			}

			if ( first ) await draw( [] ); // nothing has a shape any more

		} );

	} );
	effect( () => {

		view.level = elevationOf( app.session.file, app.storey.value );
		view.cut = app.look.value === 'plan' ? view.level + 1.2 : null; // where an architect cuts a plan

	} );
	effect( () => {

		const on = app.tool.value;
		view.picking = on !== null;
		view.classList.toggle( 'picking', view.picking );
		view.line = on ? on.tool.line( on.state ) : [];
		$( 'advice' ).textContent = on && on.tool.say( on.state );
		$( 'advice' ).hidden = ! on;

	} );
	effect( () => {

		const colours = app.colours.value;
		shownModels( app ); // paint a model that comes later, too
		void view.use( ( viewer ) => viewer.paint( new Map( [ ...shown.keys() ].flatMap( ( model ) => [ ...colours ].map( ( [ guid, colour ] ) => [ `${ model }/${ guid }`, colour ] ) ) ) ) );

	} );
	view.beside = $( 'context' );
	effect( () => {

		view.selection = [ ...app.sessions.value ].flatMap( ( [ model, { selection } ] ) => inView( model, selection.value ) );
		const [ first, ...more ] = selectedElements( app ).map( ( { element } ) => element );
		$( 'context' ).hidden = ! first || app.tool.value !== null;
		$( 'chip' ).textContent = first ? more.length ? `${ more.length + 1 } elements` : first.Name || first.isA() : '';

	} );

	// data down: the panel. It keeps its parts while they stay the same, so that a person can go on typing
	let blocks: Block[] = [];
	const details = $( 'details' );
	effect( () => {

		const panel = panels.find( ( { id } ) => id === app.panel.value );
		$( 'side' ).hidden = ! panel;
		if ( ! panel ) return;
		for ( const { change } of app.sessions.value.values() ) change.value; // read again after each step
		$( 'title' ).textContent = panel.title;
		$( 'side' ).classList.toggle( 'wide', panel.wide === true );
		blocks = panel.show( app );
		blocks.forEach( ( { tag, set }, i ) => {

			let part = details.children[ i ];
			if ( part?.localName !== tag ) {

				const next = document.createElement( tag );
				if ( part ) part.replaceWith( next );
				else details.append( next );
				part = next;

			}

			Object.assign( part, set );
			if ( 'selection' in part ) part.selection = app.session.selection.value;

		} );
		while ( details.children.length > blocks.length ) details.lastChild!.remove();

	} );
	const blockOf = ( target: EventTarget | null ) => target instanceof HTMLElement && target.parentElement === details ? blocks[ [ ...details.children ].indexOf( target ) ] : undefined;

	// events up
	document.addEventListener( 'ui-action', ( { target, detail: { id } } ) => act( () => {

		const block = blockOf( target );
		return block && 'onAction' in block ? block.onAction?.( id ) : app.run( id );

	} ) );
	details.addEventListener( 'ui-change', ( { target, detail } ) => act( () => {

		const block = blockOf( target );
		return block && 'onChange' in block && block.onChange?.( detail );

	} ) );
	details.addEventListener( 'ui-row', ( { target, detail: { id } } ) => act( () => {

		const block = blockOf( target );
		return block && 'onRow' in block && block.onRow?.( id );

	} ) );
	document.addEventListener( 'ui-select', ( { target, detail: { ids } } ) => {

		batch( () => app.sessions.value.forEach( ( { selection }, model ) => {

			selection.value = target === view ? ids.filter( ( id ) => id.startsWith( `${ model }/` ) ).map( ( id ) => id.slice( model.length + 1 ) ) : model === app.active.value ? ids : []; // a tree has the active model

		} ) );
		if ( target === view && ids.length && ! panels.find( ( { id } ) => id === app.panel.value )?.wide ) app.panel.value = 'properties'; // a table stays open: the selection is for it

	} );
	document.addEventListener( 'ui-point', ( { detail: { on, ...detail } } ) => act( () => {

		const [ model, id ] = on?.id.split( '/' ) ?? [];
		app.point( { ...detail, on: on && model === app.active.value ? { ...on, id } : null } ); // a door goes only into a wall of the active model

	} ) );
	$( 'close' ).onclick = () => app.panel.value = '';
	document.addEventListener( 'keydown', ( event ) => {

		const isTyping = ( event.target as HTMLElement ).matches?.( 'input, select, textarea' );
		if ( isTyping || event.repeat || view.state.fly ) return;
		const key = `${ event.ctrlKey || event.metaKey ? 'Ctrl+' : '' }${ event.key.length === 1 ? event.key.toLowerCase() : event.key }`;
		const action = app.actions.find( ( action ) => action.key === key );
		if ( ! action || action.isEnabled?.( app ) === false ) return;
		event.preventDefault();
		act( () => app.press( key ) );

	} );
	document.addEventListener( 'dragover', ( event ) => {

		event.preventDefault();
		document.body.classList.add( 'dropping' );

	} );
	document.addEventListener( 'dragleave', ( { relatedTarget } ) => relatedTarget || document.body.classList.remove( 'dropping' ) );
	document.addEventListener( 'drop', ( event ) => {

		event.preventDefault();
		document.body.classList.remove( 'dropping' );
		const file = event.dataTransfer?.files[ 0 ];
		if ( file ) act( async () => openGiven( app, { name: file.name, bytes: new Uint8Array( await file.arrayBuffer() ) } ) );

	} );
	addEventListener( 'beforeunload', ( event ) => app.unsaved && event.preventDefault() );
	bendGlass( document );

}
