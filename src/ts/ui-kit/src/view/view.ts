// This file was generated with the assistance of an AI coding tool.

import { send } from '../parts/send.js';
import { pointAt, type Point2, type Point3 } from './point-at.js';
import { loadViewer, type Eye, type Shape, type Style, type Viewer } from './viewer.js';

export interface ViewState { style: Style; xray: boolean; section: boolean; fly: boolean }

/** The 3D view. Shapes and a selection go in; `ui-select`, `ui-point` and `ui-view` come out. It knows ids, and not what they stand for. */
export class UiView extends HTMLElement {

	/** Clicks give points on the plane at `level`, and select nothing. */
	picking = false;
	level = 0;
	/** What stays beside the place that was clicked, while something is selected. */
	beside: HTMLElement | null = null;
	state: ViewState = { style: 'shaded', xray: false, section: false, fly: false };
	#cut: number | null = null;
	#line: readonly Point2[] = [];
	readonly #flat = new Map<string, Shape>(); // shapes of lines only: the engine draws triangles
	#selection: readonly string[] = [];
	#marked = ''; // the selection that the viewer has from us
	#clicked: { id: string, point: Point3 } | null = null;
	#ready: Promise<Viewer> | null = null;
	#viewer: Viewer | null = null;
	#pressed: PointerEvent | null = null;
	#queue: Promise<unknown> = Promise.resolve(); // one drawing after another
	readonly #root = this.attachShadow( { mode: 'open' } );

	connectedCallback(): void {

		if ( this.#ready ) return;
		this.#root.innerHTML = `<style>
				:host { display: block; position: relative }
				canvas:not( .ready ) { visibility: hidden }
				canvas, svg { position: absolute; inset: 0; width: 100%; height: 100%; outline: none }
				svg { pointer-events: none }
				path { fill: none; stroke: #10151c; stroke-width: 1.5; pointer-events: stroke }
				path[aria-selected=true] { stroke: #0a6cff; stroke-width: 3 }
				polyline { fill: none; stroke: #0a6cff; stroke-width: 2.5 }
				#marquee { position: fixed; display: none; border: 1px solid #0a6cff; border-radius: 4px; background: rgb(10 108 255 / 12%); pointer-events: none }
				#axes { inset: auto auto 66px 74px; width: 80px; height: 80px; stroke-width: 2.5; stroke-linecap: round }
				:host( .picking ) canvas { cursor: crosshair }
			</style>
			<canvas tabindex="0" role="application" aria-label="3D view"></canvas><svg id="lines"><polyline/></svg>
			<svg id="axes" viewBox="-40 -40 80 80" role="img" aria-label="Directions of x, y and z"><line stroke="#ff3352"/><line stroke="#8bdc00"/><line stroke="#2890ff"/></svg><div id="marquee"></div>`;
		const canvas = this.#root.querySelector( 'canvas' )!;
		this.#ready = loadViewer( canvas, this.#root.querySelector<HTMLElement>( '#marquee' )! ).then( ( viewer ) => {

			canvas.className = 'ready';
			viewer.onFrame( () => this.#onFrame() );
			viewer.onSelect( ( ids ) => ids.join() !== this.#marked && send( this, 'ui-select', { ids } ) );
			return this.#viewer = viewer;

		} );
		// the click goes to the page while it picks points: the viewer does not select then
		canvas.addEventListener( 'mousedown', ( event ) => this.picking && event.button === 0 && event.stopImmediatePropagation(), true );
		canvas.addEventListener( 'pointerdown', ( event ) => this.#pressed = event );
		canvas.addEventListener( 'pointermove', ( event ) => void this.#point( 'move', event ) );
		canvas.addEventListener( 'pointerup', ( event ) => {

			const { offsetX: x, offsetY: y } = this.#pressed ?? event;
			if ( event.button === 0 && Math.hypot( event.offsetX - x, event.offsetY - y ) < 4 ) void this.#point( 'click', event ); // else a drag

		} );

	}

	/** The points of a line that is only shown. */
	set line( points: readonly Point2[] ) {

		this.#line = points;
		this.#drawLines();

	}

	get selection(): readonly string[] {

		return this.#selection;

	}
	set selection( ids: readonly string[] ) {

		this.#selection = ids;
		void this.#next( () => this.#mark() );

	}

	/** Takes the old shapes of these ids out, or of all, and puts the new ones in. */
	draw( ids: readonly string[] | null, shapes: readonly Shape[] ): Promise<void> {

		return this.#next( async ( viewer ) => {

			if ( ids ) for ( const id of ids ) this.#flat.delete( id );
			else this.#flat.clear();
			for ( const shape of shapes ) if ( ! shape.faces.length ) this.#flat.set( shape.id, shape );
			await viewer.draw( ids, shapes.filter( ( { faces } ) => faces.length ) );
			await this.#mark();

		} );

	}

	/** Looks straight down on a cut at this height. Null shows everything in 3D. */
	set cut( height: number | null ) {

		if ( height === this.#cut ) return; // the person keeps the camera and the cuts that they made
		this.#cut = height;
		void this.#next( ( viewer ) => viewer.lookDown( height ) );

	}

	/** Does something with the engine, after all that was asked before it. */
	use<T>( run: ( viewer: Viewer ) => T | Promise<T> ): Promise<T> {

		return this.#next( run );

	}

	/** All shapes have other coordinates from now on: the camera and the place that was clicked go with them. */
	turn( move: ( point: Point3 ) => Point3 ): Promise<void> {

		return this.#next( ( viewer ) => {

			const { eye, target } = viewer.camera();
			if ( this.#clicked ) this.#clicked = { ...this.#clicked, point: move( this.#clicked.point ) };
			viewer.look( { from: move( eye ), to: move( target ) } );

		} );

	}

	/** Where the person looks from now. */
	async eye(): Promise<Eye> {

		const { eye, target } = ( await this.#ready! ).camera();
		return { from: eye, to: target };

	}

	#next<T>( run: ( viewer: Viewer ) => T | Promise<T> ): Promise<T> {

		const result = this.#queue.then( async () => await run( await this.#ready! ) );
		this.#queue = result.catch( () => {} ); // who asked for it hears of an error, and the next one goes on
		return result;

	}

	/** Marks what is selected and drawn. Something selected can be gone after an undo, and come back. */
	async #mark(): Promise<void> {

		const viewer = await this.#ready!;
		const drawn = await viewer.drawn();
		const ids = this.#selection.filter( ( id ) => drawn.has( id ) );
		this.#marked = ids.join();
		viewer.select( ids );
		this.#onFrame();

	}

	#onFrame(): void {

		const viewer = this.#viewer;
		if ( ! viewer ) return;
		this.#drawLines();
		viewer.axes().forEach( ( [ x, y ], i ) => {

			const line = this.#root.querySelector( '#axes' )!.children[ i ];
			line.setAttribute( 'x2', String( 38 * x ) );
			line.setAttribute( 'y2', String( 38 * y ) );

		} );
		const { style, xray, section, fly } = viewer; // the engine has keys of its own for these
		if ( JSON.stringify( [ style, xray, section, fly ] ) !== JSON.stringify( Object.values( this.state ) ) ) {

			this.state = { style, xray, section, fly };
			send( this, 'ui-view', null );

		}

		if ( ! this.beside ) return;
		const at = this.#clicked && this.#selection.includes( this.#clicked.id ) ? viewer.project( this.#clicked.point ) : null;
		this.beside.style.setProperty( '--x', `${ Math.round( at?.x ?? this.clientWidth / 2 ) }px` );
		this.beside.style.setProperty( '--y', `${ Math.round( at ? at.y + 24 : this.clientHeight ) }px` );

	}

	#drawLines(): void {

		const svg = this.#root.querySelector( '#lines' );
		if ( ! svg || ! this.#viewer ) return;
		for ( const path of svg.querySelectorAll( 'path' ) ) if ( ! this.#flat.has( path.id ) ) path.remove();
		for ( const { id, verts, edges, placement: m } of this.#flat.values() ) {

			let path = svg.querySelector<SVGPathElement>( `path[id="${ id }"]` );
			if ( ! path ) {

				svg.append( path = document.createElementNS( 'http://www.w3.org/2000/svg', 'path' ) );
				path.id = id;
				path.addEventListener( 'click', () => send( this, 'ui-select', { ids: [ id ] } ) );

			}

			const at = ( index: number ) => {

				const [ x, y, z ] = verts.subarray( index * 3 );
				const point = this.#viewer!.project( [ 0, 1, 2 ].map( ( i ) => m[ i ] * x + m[ i + 4 ] * y + m[ i + 8 ] * z + m[ i + 12 ] ) );
				return point && `${ point.x },${ point.y }`;

			};
			path.setAttribute( 'd', Array.from( { length: edges.length / 2 }, ( _, i ) => [ at( edges[ 2 * i ] ), at( edges[ 2 * i + 1 ] ) ] ).filter( ( [ a, b ] ) => a && b ).map( ( [ a, b ] ) => `M${ a }L${ b }` ).join( '' ) );
			path.ariaSelected = String( this.#selection.includes( id ) );

		}

		const points = this.#line.map( ( [ x, y ] ) => this.#viewer?.project( [ x, y, this.level ] ) );
		svg.querySelector( 'polyline' )!.setAttribute( 'points', points.map( ( point ) => point ? `${ point.x },${ point.y }` : '' ).join( ' ' ) );

	}

	async #point( type: 'move' | 'click', { offsetX, offsetY }: PointerEvent ): Promise<void> {

		const viewer = this.#viewer;
		if ( ! viewer ) return;
		const hit = type === 'click' ? await viewer.pick( offsetX, offsetY ) : null;
		if ( ! this.picking ) {

			if ( type === 'click' ) this.#clicked = hit;
			return;

		}

		const at = pointAt( viewer.camera(), [ offsetX / this.clientWidth, offsetY / this.clientHeight ], this.clientWidth / this.clientHeight, this.level );
		if ( at || hit ) send( this, 'ui-point', { type, at: at ?? [ hit!.point[ 0 ], hit!.point[ 1 ] ], on: hit && { id: hit.id, at: [ hit.point[ 0 ], hit.point[ 1 ] ] } } );

	}

}

customElements.define( 'ui-view', UiView );
