// This file was generated with the assistance of an AI coding tool.
//
// What the viewport shows over the models while a tool is on: the hint
// line, and the measure overlay (points, segments, labels, and the point
// under the pointer). A click adds a measure point; Backspace removes the
// last; Esc goes back to select. The ribbon shows which tool is on.

import { measureAddPoint, measureUndoPoint } from '../../operations/measure.js';
import { pointerSet } from '../../operations/pointer.js';
import { measureReadout } from '../../engine/measurement.js';
import type { MeasureReadout } from '../../engine/measurement.js';
import type { Vec3 } from '../../project/types.js';
import { definePanel } from '../plugins.js';

const GUIDE: Record<string, string> = {
	length: 'Measure — click points: 2 for a length, 3 for an angle, 4 or more for an area. Backspace removes the last. Esc exits.',
	volume: 'Volume — select the objects to measure. Esc exits.',
};

const CLICK_SLOP_PX = 4;
const YELLOW = '#f6e05e';

const svg = <K extends keyof SVGElementTagNameMap>( name: K, attributes: Record<string, string | number> = {} ): SVGElementTagNameMap[ K ] => {

	const element = document.createElementNS( 'http://www.w3.org/2000/svg', name );
	for ( const [ key, value ] of Object.entries( attributes ) ) element.setAttribute( key, String( value ) );
	return element;

};

const typing = (): boolean => {

	const focused = document.activeElement as HTMLElement | null;
	return focused?.tagName === 'INPUT' || focused?.tagName === 'TEXTAREA' || Boolean( focused?.isContentEditable );

};

export default definePanel( {
	id: 'viewer-tools',
	mount( { project, shell, run, watch, onCleanup } ) {

		const viewport = shell.canvas;
		const hint = document.createElement( 'div' );
		hint.id = 'viewer-tool-hint';
		hint.hidden = true;
		const overlay = svg( 'svg', { 'aria-hidden': 'true' } );
		overlay.id = 'measure-overlay';
		overlay.toggleAttribute( 'hidden', true );
		viewport.append( hint, overlay );
		const state = {
			readout: measureReadout( project ) as MeasureReadout,
			preview: null as Vec3 | null,
			down: null as { x: number, y: number } | null,
			hovering: false,
			hoverNext: null as { x: number, y: number } | null,
			frame: 0,
		};
		const canvas = (): HTMLCanvasElement | null => viewport.querySelector( 'canvas' );
		const flags = (): Record<string, boolean> => project.current.viewerFlags ?? {};
		const project2d = ( point: Vec3 ) => project.engine?.viewer?.projectWorld( point ) ?? null;

		const paintHint = (): void => {

			const lines: string[] = [];
			if ( flags().section ) lines.push( 'Section — click a surface to cut. Drag the arrow to slide it. Delete removes the last cut.' );
			if ( flags().fly ) lines.push( 'Fly — WASD and QE move, the mouse looks, Shift boosts, Esc exits.' );
			const mode = state.readout.mode;
			if ( mode && ! flags().fly ) lines.push( GUIDE[ mode ]!, ...state.readout.lines );
			hint.hidden = ! lines.length;
			hint.textContent = lines.join( '\n' );

		};

		const line = ( a: Vec3, b: Vec3, color: string, dash: string | null, width = 1.5 ): void => {

			const from = project2d( a );
			const to = project2d( b );
			if ( ! from || ! to ) return;
			overlay.append( svg( 'line', { x1: from.x, y1: from.y, x2: to.x, y2: to.y, stroke: color, 'stroke-width': width, ...( dash ? { 'stroke-dasharray': dash } : {} ) } ) );

		};

		const paintOverlay = (): void => {

			const { mode, points, segments } = state.readout;
			overlay.toggleAttribute( 'hidden', mode !== 'length' );
			overlay.replaceChildren();
			if ( mode !== 'length' || ! project.engine?.viewer ) return;
			for ( const segment of segments ) {

				const color = segment.color || '#f7fafc';
				line( segment.a, segment.b, color, segment.dashed ? '4 3' : null );
				const a = project2d( segment.a );
				const b = project2d( segment.b );
				if ( ! a || ! b || ! segment.label ) continue;
				const text = svg( 'text', { x: ( a.x + b.x ) / 2, y: ( a.y + b.y ) / 2 - 6, fill: color, 'font-size': 11, 'font-family': 'ui-monospace, Menlo, Consolas, monospace', 'text-anchor': 'middle' } );
				text.textContent = segment.label;
				overlay.append( text );

			}

			for ( const point of points ) {

				const at = project2d( point );
				if ( at ) overlay.append( svg( 'circle', { cx: at.x, cy: at.y, r: 4, fill: YELLOW } ) );

			}

			const preview = state.preview ? project2d( state.preview ) : null;
			if ( ! preview || ! state.preview ) return;
			const last = points.at( - 1 );
			if ( last ) line( last, state.preview, YELLOW, '3 3', 1 );
			overlay.append( svg( 'circle', { cx: preview.x, cy: preview.y, r: 4, fill: 'none', stroke: YELLOW, 'stroke-width': 1.5 } ) );

		};

		// The camera moves with no change of the project: redraw each frame while measuring.
		const follow = (): void => {

			if ( state.frame || typeof requestAnimationFrame !== 'function' ) return;
			const tick = (): void => {

				if ( ! state.readout.mode ) {

					state.frame = 0;
					return;

				}

				paintOverlay();
				state.frame = requestAnimationFrame( tick );

			};

			state.frame = requestAnimationFrame( tick );

		};

		const onMeasure = (): void => {

			state.readout = measureReadout( project );
			if ( state.readout.mode !== 'length' ) state.preview = null;
			paintHint();
			paintOverlay();
			const surface = canvas();
			if ( surface ) surface.style.cursor = state.readout.mode === 'length' ? 'crosshair' : '';
			if ( state.readout.mode ) follow();

		};

		const measuring = (): boolean => state.readout.mode === 'length' && ! flags().section && ! flags().fly;

		const at = ( event: PointerEvent ): { x: number, y: number } | null => {

			const surface = canvas();
			if ( ! surface || event.target !== surface ) return null;
			const rect = surface.getBoundingClientRect();
			return { x: event.clientX - rect.left, y: event.clientY - rect.top };

		};

		// One surface pick at a time: only the latest position is picked next.
		const pickHover = (): void => {

			const api = project.engine?.viewer;
			if ( state.hovering || ! state.hoverNext || ! api ) return;
			const { x, y } = state.hoverNext;
			state.hoverNext = null;
			state.hovering = true;
			void api.pickSurface( x, y ).then( ( hit ) => {

				state.hovering = false;
				state.preview = measuring() ? hit?.point ?? null : null;
				paintOverlay();
				pickHover();

			}, () => void ( state.hovering = false ) );

		};

		const onDown = ( event: PointerEvent ): void => void ( state.down = event.button === 0 && at( event ) ? { x: event.clientX, y: event.clientY } : null );
		const onMove = ( event: PointerEvent ): void => {

			const point = state.down ? null : at( event );
			if ( ! point || ! measuring() ) return;
			state.hoverNext = point;
			pickHover();

		};

		const onUp = ( event: PointerEvent ): void => {

			const down = state.down;
			state.down = null;
			const point = at( event );
			if ( ! down || ! point || event.button !== 0 || ! measuring() ) return;
			if ( Math.hypot( event.clientX - down.x, event.clientY - down.y ) > CLICK_SLOP_PX ) return;
			void run( measureAddPoint, point );

		};

		const onKey = ( event: KeyboardEvent ): void => {

			if ( ! state.readout.mode || typing() ) return;
			if ( event.key === 'Escape' ) {

				event.preventDefault();
				void run( pointerSet, { mode: 'select' } );

			} else if ( event.key === 'Backspace' && state.readout.mode === 'length' ) {

				event.preventDefault();
				void run( measureUndoPoint );

			}

		};

		viewport.addEventListener( 'pointerdown', onDown );
		viewport.addEventListener( 'pointermove', onMove );
		viewport.addEventListener( 'pointerup', onUp );
		document.addEventListener( 'keydown', onKey );
		onCleanup( () => {

			viewport.removeEventListener( 'pointerdown', onDown );
			viewport.removeEventListener( 'pointermove', onMove );
			viewport.removeEventListener( 'pointerup', onUp );
			document.removeEventListener( 'keydown', onKey );
			if ( state.frame ) cancelAnimationFrame( state.frame );
			hint.remove();
			overlay.remove();

		} );
		watch( ( p ) => p.current.viewerFlags, paintHint );
		watch( ( p ) => p.current.measure, onMeasure, { immediate: true } );
		return {};

	},
} );
