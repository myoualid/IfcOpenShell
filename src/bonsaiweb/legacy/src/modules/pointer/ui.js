// This file was generated with the assistance of an AI coding tool.

import { Panel } from '../../shell/panel.js';

const BUTTONS = {
	RB_Section: 'section',
	RB_Fly: 'fly',
	RB_Ortho: 'ortho',
	RB_Grid: 'grid',
	RB_Axes: 'axes',
	RB_Fog: 'fog',
};

const MEASURE_BUTTONS = {
	RB_MeasureLength: 'length',
	RB_MeasureVolume: 'volume',
};

const GUIDE = {
	length: 'Measure — click points: 2 for a length, 3 for an angle, 4 or more for an area. Backspace removes the last. Esc exits.',
	volume: 'Volume — select the objects to measure. Esc exits.',
};

const CLICK_SLOP_PX = 4;

function ns( name ) {

	return document.createElementNS( 'http://www.w3.org/2000/svg', name );

}

class ViewerToolsUI extends Panel {

	static id = 'viewer';

	constructor( options ) {

		super( options );
		this.flags = null;
		this.measureState = this.bonsai.tool.Measure.readout();
		this.hint = document.createElement( 'div' );
		this.hint.id = 'viewer-tool-hint';
		this.hint.hidden = true;
		const viewport = this.bonsai.viewport;
		viewport?.appendChild( this.hint );
		this.overlay = ns( 'svg' );
		this.overlay.id = 'measure-overlay';
		this.overlay.setAttribute( 'aria-hidden', 'true' );
		this.overlay.hidden = true;
		viewport?.appendChild( this.overlay );
		this.watch( ( { context } ) => context.viewerFlags, ( flags ) => flags && this.syncFlags( flags ) );
		this.watch( ( { context } ) => context.measure, () => this.syncMeasure() );
		this._down = null;
		this._raf = 0;
		this.preview = null;
		this._hovering = false;
		this._hoverNext = null;
		const canvas = () => this.bonsai.tool.Viewer.api()?.canvas();
		viewport?.addEventListener( 'pointerdown', ( event ) => {

			if ( event.target !== canvas() ) return;
			this._down = event.button === 0 ? { x: event.clientX, y: event.clientY } : null;

		} );
		viewport?.addEventListener( 'pointermove', ( event ) => {

			if ( this._down || event.target !== canvas() ) return;
			this._hover( event, canvas() );

		} );
		viewport?.addEventListener( 'pointerup', ( event ) => {

			const down = this._down;
			this._down = null;
			if ( ! down || event.button !== 0 || event.target !== canvas() ) return;
			if ( Math.hypot( event.clientX - down.x, event.clientY - down.y ) > CLICK_SLOP_PX ) return;
			this._click( event, canvas() );

		} );
		const onKey = ( event ) => this._key( event );
		document.addEventListener( 'keydown', onKey );
		this.cleanups.push( () => document.removeEventListener( 'keydown', onKey ) );

	}

	syncFlags( flags ) {

		this.flags = flags;
		this._paintButtons();
		this._paintHint();

	}

	syncMeasure() {

		this.measureState = this.bonsai.tool.Measure.readout();
		this._paintButtons();
		this._paintHint();
		this._paintOverlay();
		const canvas = this.bonsai.tool.Viewer.api()?.canvas();
		if ( canvas ) {

			canvas.style.cursor = this.measureState.mode === 'length' ? 'crosshair' : '';

		}

		if ( this.measureState.mode ) this._watch();
		else if ( this._raf ) {

			cancelAnimationFrame( this._raf );
			this._raf = 0;

		}

	}

	_paintButtons() {

		const state = this.flags;
		if ( state ) {

			for ( const [ id, key ] of Object.entries( BUTTONS ) ) this._press( id, !! state[ key ] );

		}

		const mode = this.measureState?.mode ?? null;
		for ( const [ id, key ] of Object.entries( MEASURE_BUTTONS ) ) this._press( id, mode === key );

	}

	_press( id, on ) {

		const el = document.getElementById( id );
		if ( ! el ) return;
		const box = el.matches?.( 'input[type="checkbox"]' )
			? el
			: el.querySelector?.( 'input[type="checkbox"]' );
		if ( box ) {

			if ( box.checked !== on ) box.checked = on;
			return;

		}

		el.classList.toggle( 'Active', on );
		el.setAttribute( 'aria-pressed', String( on ) );

	}

	_paintHint() {

		const lines = [];
		if ( this.flags?.section ) lines.push( 'Section — click a surface to cut. Drag the arrow to slide it. Delete removes the last cut.' );
		if ( this.flags?.fly ) lines.push( 'Fly — WASD and QE move, the mouse looks, Shift boosts, Esc exits.' );
		const mode = this.measureState?.mode;
		if ( mode && ! this.flags?.fly ) {

			lines.push( GUIDE[ mode ] );
			for ( const line of this.measureState.lines ?? [] ) lines.push( line );

		}

		this.hint.hidden = lines.length === 0;
		this.hint.textContent = lines.join( '\n' );

	}

	_paintOverlay() {

		const state = this.measureState;
		const show = state?.mode === 'length';
		this.overlay.hidden = ! show;
		this.overlay.replaceChildren();
		const viewer = this.bonsai.tool.Viewer.api();
		if ( ! show || ! viewer ) return;
		const last = state.points?.[ state.points.length - 1 ];
		for ( const seg of state.segments ?? [] ) {

			this._stroke( seg.a, seg.b, seg.color || '#f7fafc', seg.dashed );
			const a = this.bonsai.tool.Viewer.projectPoint( seg.a );
			const b = this.bonsai.tool.Viewer.projectPoint( seg.b );
			if ( ! a || ! b || ! seg.label ) continue;
			const text = ns( 'text' );
			text.setAttribute( 'x', ( a.x + b.x ) / 2 );
			text.setAttribute( 'y', ( a.y + b.y ) / 2 - 6 );
			text.setAttribute( 'fill', seg.color || '#f7fafc' );
			text.setAttribute( 'font-size', '11' );
			text.setAttribute( 'font-family', 'ui-monospace, Menlo, Consolas, monospace' );
			text.setAttribute( 'text-anchor', 'middle' );
			text.textContent = seg.label;
			this.overlay.append( text );

		}

		for ( const point of state.points ) {

			const screen = this.bonsai.tool.Viewer.projectPoint( point );
			if ( ! screen ) continue;
			const dot = ns( 'circle' );
			dot.setAttribute( 'cx', screen.x );
			dot.setAttribute( 'cy', screen.y );
			dot.setAttribute( 'r', '4' );
			dot.setAttribute( 'fill', '#f6e05e' );
			this.overlay.append( dot );

		}

		const preview = this.preview?.point;
		if ( ! preview ) return;
		const screen = this.bonsai.tool.Viewer.projectPoint( preview );
		if ( ! screen ) return;
		if ( last ) {

			const from = this.bonsai.tool.Viewer.projectPoint( last );
			if ( from ) {

				const guide = ns( 'line' );
				guide.setAttribute( 'x1', from.x );
				guide.setAttribute( 'y1', from.y );
				guide.setAttribute( 'x2', screen.x );
				guide.setAttribute( 'y2', screen.y );
				guide.setAttribute( 'stroke', '#f6e05e' );
				guide.setAttribute( 'stroke-width', '1' );
				guide.setAttribute( 'stroke-dasharray', '3 3' );
				this.overlay.append( guide );

			}

		}

		const mark = ns( 'circle' );
		mark.setAttribute( 'cx', screen.x );
		mark.setAttribute( 'cy', screen.y );
		mark.setAttribute( 'r', '4' );
		mark.setAttribute( 'fill', 'none' );
		mark.setAttribute( 'stroke', '#f6e05e' );
		mark.setAttribute( 'stroke-width', '1.5' );
		this.overlay.append( mark );

	}

	_stroke( a, b, color, dashed ) {

		const from = this.bonsai.tool.Viewer.projectPoint( a );
		const to = this.bonsai.tool.Viewer.projectPoint( b );
		if ( ! from || ! to ) return;
		const line = ns( 'line' );
		line.setAttribute( 'x1', from.x );
		line.setAttribute( 'y1', from.y );
		line.setAttribute( 'x2', to.x );
		line.setAttribute( 'y2', to.y );
		line.setAttribute( 'stroke', color );
		line.setAttribute( 'stroke-width', '1.5' );
		if ( dashed ) line.setAttribute( 'stroke-dasharray', '4 3' );
		this.overlay.append( line );

	}

	_watch() {

		if ( this._raf || typeof requestAnimationFrame !== 'function' ) return;
		const tick = () => {

			if ( ! this.measureState?.mode ) {

				this._raf = 0;
				return;

			}

			this._paintOverlay();
			this._raf = requestAnimationFrame( tick );

		};

		this._raf = requestAnimationFrame( tick );

	}

	_click( event, canvas ) {

		if ( this.bonsai.tool.Measure.mode() !== 'length' ) return;
		if ( this.flags?.section || this.flags?.fly ) return;
		const rect = canvas.getBoundingClientRect();
		void this.run( 'measure.addPoint', { click: { x: event.clientX - rect.left, y: event.clientY - rect.top } } );

	}

	_hover( event, canvas ) {

		if ( this.bonsai.tool.Measure.mode() !== 'length' ) {

			this.preview = null;
			return;

		}

		if ( this.flags?.section || this.flags?.fly ) return;
		const rect = canvas.getBoundingClientRect();
		this._hoverNext = { x: event.clientX - rect.left, y: event.clientY - rect.top };
		this._pickHover();

	}

	// One surface pick at a time: a move during a pick waits for it, and only
	// the latest position is picked next.
	_pickHover() {

		if ( this._hovering || ! this._hoverNext ) return;
		const { x, y } = this._hoverNext;
		this._hoverNext = null;
		this._hovering = true;
		void this.bonsai.tool.Measure.pick( x, y ).then( ( hit ) => {

			this._hovering = false;
			this.preview = hit;
			this._paintOverlay();
			this._pickHover();

		} );

	}

	_key( event ) {

		if ( ! this.bonsai.tool.Measure.mode() ) return;
		const tag = document.activeElement?.tagName;
		if ( tag === 'INPUT' || tag === 'TEXTAREA' || document.activeElement?.isContentEditable ) return;
		if ( event.key === 'Escape' ) {

			event.preventDefault();
			this.run( 'pointer.set', { mode: 'select' } );

		} else if ( event.key === 'Backspace' && this.bonsai.tool.Measure.mode() === 'length' ) {

			event.preventDefault();
			this.run( 'measure.undoPoint' );

		}

	}

}

export default [ ViewerToolsUI ];
