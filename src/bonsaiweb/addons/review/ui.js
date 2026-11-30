// This file was generated with the assistance of an AI coding tool.
//
// The 4D tab of the floating plan review. There is no second timeline:
// the Planning Gantt is the timeline — it draws the playhead and scrubs —
// and its Review dialog holds every animation control. This tab keeps what
// belongs beside the model while it plays: the saved moments and the
// review checks, plus the HUD over the viewport. The session's player
// (engine.js) drives the viewer; the Review.* operators drive the this.player.
// This panel reads the player, draws what the reviewState event says, and
// acts through ops.Review.*.

import '../shared/styles.js';
import { Container } from '@aeco-dev/gui';

import { DAY, Review } from './Review.js';
import { element, plural } from '../shared/sheet.js';
import {
	compactMoney,
	heatColor,
	KIND_COLORS,
	longDate,
	moneyFormat,
	phaseColor,
	playerOf,
	shortDate,
} from './engine.js';
import { Panel } from '../../src/shell/panel.js';

const LEVEL_ICONS = { risk: 'error', warn: 'warning', info: 'insights', good: 'verified' };
const SVG = 'http://www.w3.org/2000/svg';

function svg( tag, attributes = {}, parent = null ) {

	const node = document.createElementNS( SVG, tag );
	for ( const [ key, value ] of Object.entries( attributes ) ) node.setAttribute( key, value );
	parent?.append( node );
	return node;

}

function icon( name, className = '' ) {

	return element( 'span', `material-symbols-outlined ${ className }`.trim(), name );

}

function button( label, iconName, onClick, { title = '', className = '' } = {} ) {

	const node = element( 'button', `ReviewButton ${ className }`.trim() );
	node.type = 'button';
	if ( iconName ) node.append( icon( iconName ) );
	if ( label ) node.append( element( 'span', 'ReviewButton-label', label ) );
	node.title = title || label;
	node.setAttribute( 'aria-label', title || label );
	node.addEventListener( 'click', ( event ) => {

		event.preventDefault();
		onClick( event );

	} );
	return node;

}

class ReviewPanelUI extends Panel {

	static id = 'review';

	static spec = {
		group: 'review',
		window: 'plan',
		tab: 'review',
		id: 'review-panel',
		label: '4D',
		icon: 'movie',
		title: 'Moments & Checks',
		autoShow: false,
	};

	constructor( options ) {

		super( options );
		this.workspacePanel = null;
		this.timeline = null;
		this.selectedMoments = new Set();
		this.money = moneyFormat( '' );
		this.compact = compactMoney( '' );

		this._build();
		this._buildHud();

		// A review command that needs the panel asks for it.
		this.listen( 'reviewPanel', ( request ) => this.onRequest( { show: true, ...request } ) );
		this.shell?.actions.add( 'review.compare', () => this.onRequest( { dialog: 'compare' } ) );
		this.listen( 'liveIfcReady', () => this.refresh() );
		this.listen( 'modelCleared', () => this.refresh() );
		this.listen( 'scheduleActivated', ( change ) => {

			if ( change?.module === 'sequence' ) this.refresh();

		} );
		this.listen( 'reviewState', ( state ) => this._onState( state ) );

		this.refresh();

	}

	attach( workspacePanel ) {

		this.workspacePanel = workspacePanel;

	}

	get player() {

		return playerOf( this.bonsai );

	}

	// shell.panels.request( 'review-panel', { dialog: 'compare' } ) opens the
	// comparison; showing the panel with a schedule to play starts it.
	onRequest( request ) {

		if ( request.show === false ) return this.workspacePanel?.hide?.();
		this.shell?.panels.toggle( 'plan-review', true );
		this.workspacePanel?.show?.( { open: true, select: true } );
		if ( request.dialog === 'compare' ) this._compare();
		else if ( ! this.player.active && this._schedules?.length ) this.bonsai.run( 'review.start' );

	}

	// BUILD

	_build() {

		this._playButton = button( '', 'play_arrow', () => this.bonsai.run( 'review.play' ), { title: 'Play / pause', className: 'is-primary is-round' } );
		const toolbar = element( 'div', 'ReviewSide-toolbar PlanReview-tools' );
		toolbar.append(
			this._playButton,
			button( 'Review…', 'movie', () => this.shell?.panels.request( 'sequence-panel', { dialog: 'review' } ), { title: 'Open the reviewer: play, speed, colour, sun, stills and film — on the Gantt' } ),
			button( 'Gantt', 'view_timeline', () => this.shell?.panels.toggle( 'sequence-panel', true ), { title: 'Show the work schedule: the timeline of this review' } ),
		);
		this._compareButton = button( 'Compare moments', 'compare', () => this._compare(), { title: 'Compare two ticked moments' } );
		this._compareButton.disabled = true;
		const momentsHead = element( 'div', 'ReviewSide-head' );
		momentsHead.append( element( 'h4', 'ReviewBox-title', 'Moments' ), this._compareButton );
		this._moments = element( 'div', 'ReviewMoments is-side' );
		const momentsBox = element( 'section', 'ReviewBox' );
		momentsBox.append( momentsHead, this._moments );
		this._insights = element( 'div', 'ReviewInsights' );
		const insightsBox = element( 'section', 'ReviewBox' );
		insightsBox.append( element( 'h4', 'ReviewBox-title', 'Review checks' ), this._insights );
		this._status = element( 'div', 'ReviewStatus' );
		this._empty = element( 'div', 'ReviewEmpty' );

		this.root = new Container().addClass( 'Review ReviewSide PlanReview-sheet' );
		this.root.dom.append( toolbar, momentsBox, insightsBox, this._status, this._empty );

	}

	_buildHud() {

		this.hud = element( 'div', 'ReviewHud' );
		this.hud.hidden = true;
		this._hudKicker = element( 'div', 'ReviewHud-kicker' );
		this._hudDate = element( 'div', 'ReviewHud-date' );
		this._hudDay = element( 'div', 'ReviewHud-day' );
		this._hudBar = element( 'div', 'ReviewHud-bar' );
		this._hudBarFill = element( 'div', 'ReviewHud-barFill' );
		this._hudBar.append( this._hudBarFill );
		this._hudStats = element( 'div', 'ReviewHud-stats' );
		this._hudSpark = svg( 'svg', { class: 'ReviewHud-spark', viewBox: '0 0 200 40', preserveAspectRatio: 'none' } );
		this._hudMoney = element( 'div', 'ReviewHud-money' );
		this._hudNow = element( 'div', 'ReviewHud-now' );
		this._hudNext = element( 'div', 'ReviewHud-next' );
		this._hudSun = element( 'div', 'ReviewHud-sun' );
		this.hud.append( this._hudKicker, this._hudDate, this._hudDay, this._hudBar, this._hudStats, this._hudMoney, this._hudSpark, this._hudNow, this._hudNext, this._hudSun );

		this.legend = element( 'div', 'ReviewLegend' );
		this.legend.hidden = true;

		const viewport = this.bonsai.viewport;
		viewport?.append( this.hud, this.legend );
		this.hud.addEventListener( 'click', ( event ) => {

			const row = event.target.closest( '[data-task]' );
			if ( row ) this.bonsai.run( 'review.focusTask', { task: Number( row.dataset.task ) } );

		} );

	}

	// DATA

	_task( id ) {

		return this.timeline?.tasks.find( ( task ) => task.id === id ) ?? null;

	}

	async refresh() {

		const schedules = ( await this.bonsai.run( 'sequence.schedules' ) )?.result ?? [];
		this._schedules = schedules;
		if ( ! schedules.length ) {

			const hasFile = this.bonsai.models.list().some( ( entry ) => entry.file );
			this._showEmpty( hasFile
				? 'This model has no work schedule. Plan one in the Gantt, link its tasks to elements, and come back to watch it built.'
				: 'Open a model with a work schedule — or try the demo project: a three-storey block with a programme, a demolition, scaffolding and a cost plan.', true );

		} else if ( ! this.player.active ) {

			this._showEmpty( '', false );

		}

	}

	_showEmpty( message, demo ) {

		if ( this.player.active ) return;
		this._empty.replaceChildren();
		this.root.dom.classList.add( 'is-empty' );
		const box = element( 'div', 'ReviewEmpty-box' );
		box.append( icon( 'movie', 'ReviewEmpty-icon' ) );
		if ( message ) {

			box.append( element( 'p', '', message ) );
			if ( demo ) box.append( button( 'Open the demo project', 'apartment', () => this.bonsai.run( 'review.loadDemo' ), { className: 'is-primary is-big' } ) );

		} else {

			box.append(
				element( 'h3', '', 'Watch it get built' ),
				element( 'p', '', 'The Gantt below is the timeline: press Review… there to play the programme in the model, keep the moments that matter here, and read the checks as you go.' ),
				button( 'Start the review', 'play_circle', () => this.bonsai.run( 'review.start' ), { className: 'is-primary is-big' } ),
			);

		}

		this._empty.append( box );

	}

	// REVIEW STATE

	_onState( state ) {

		switch ( state?.change ) {

			case 'load': this._onLoad( this.player.timeline ); break;
			case 'time': this._onTime( this.player.state ); break;
			case 'play': this._onPlay( state.playing ); break;
			case 'options': this._renderLegend(); break;
			case 'moments': this._renderMoments( this.player.moments ); break;
			case 'status': this._setStatus( state.message ); break;

		}

	}

	_onLoad( timeline ) {

		this.timeline = timeline;
		const live = Boolean( timeline && timeline.start != null && this.player.active );
		this.hud.hidden = ! live;
		this.legend.hidden = ! live;
		this.root.dom.classList.toggle( 'is-empty', ! live );
		if ( ! live ) {

			if ( timeline && timeline.start == null ) this._showEmpty( 'None of this schedule’s tasks have dates yet. Give them start and finish dates in the Gantt.', false );
			else this._showEmpty( '', false );
			return;

		}

		this._empty.replaceChildren();
		this.money = moneyFormat( timeline.currency );
		this.compact = compactMoney( timeline.currency );
		this._curve = Review.curve( timeline, 160 );
		this._hudKicker.textContent = `${ timeline.project || 'Project' } · ${ timeline.schedule.name }`;
		this._renderSpark();
		this._renderLegend();
		this._renderInsights();
		const site = timeline.site;
		this._setStatus( `${ plural( timeline.tasks.length, 'task' ) } · ${ shortDate( timeline.start ) } → ${ shortDate( timeline.finish ) }${ timeline.cost.total ? ` · ${ this.money( timeline.cost.total ) } budget` : '' }${ site ? ` · site ${ site.latitude.toFixed( 2 ) }°, ${ site.longitude.toFixed( 2 ) }°` : '' }` );

	}

	_onPlay( playing ) {

		this._playButton.querySelector( '.material-symbols-outlined' ).textContent = playing ? 'pause' : 'play_arrow';
		this._playButton.classList.toggle( 'is-playing', playing );
		this.hud.classList.toggle( 'is-playing', playing );

	}

	_onTime( state ) {

		if ( state && this.timeline ) this._updateHud( state );

	}

	_setStatus( text ) {

		this._status.textContent = text ?? '';

	}

	// HUD

	_renderSpark() {

		const root = this._hudSpark;
		root.replaceChildren();
		const tl = this.timeline;
		this._hudSpark.hidden = ! ( tl.cost.total > 0 );
		if ( ! tl.cost.total ) return;
		const span = tl.finish - tl.start || 1;
		const pts = this._curve.map( ( [ t, v ] ) => `${ ( ( ( t - tl.start ) / span ) * 200 ).toFixed( 1 ) },${ ( 38 - ( v / tl.cost.total ) * 36 ).toFixed( 1 ) }` );
		svg( 'path', { d: `M0,40 L${ pts.join( ' L' ) } L200,40 Z`, class: 'ReviewHud-sparkArea' }, root );
		svg( 'path', { d: `M${ pts.join( ' L' ) }`, class: 'ReviewHud-sparkLine' }, root );
		this._sparkDot = svg( 'circle', { r: 3, class: 'ReviewHud-sparkDot' }, root );

	}

	_updateHud( state ) {

		const tl = this.timeline;
		const e = this.player;
		this._hudDate.textContent = longDate( state.t );
		this._hudDay.textContent = `Day ${ Math.max( 1, Math.min( state.days, state.day ) ) } of ${ state.days }  ·  week ${ Math.max( 1, Math.ceil( state.day / 7 ) ) }`;
		this._hudBarFill.style.width = `${ ( state.elapsed * 100 ).toFixed( 1 ) }%`;
		this._hudStats.replaceChildren(
			this._stat( `${ Math.round( state.built * 100 ) }%`, 'built' ),
			this._stat( String( state.active.length ), 'running' ),
			this._stat( String( state.done.filter( ( t ) => ! t.isMilestone ).length ), 'done' ),
		);

		if ( tl.cost.total > 0 ) {

			const pct = Math.round( ( state.spent / tl.cost.total ) * 100 );
			const week = Review.spentAt( tl, state.t + 3.5 * DAY ) - Review.spentAt( tl, state.t - 3.5 * DAY );
			this._hudMoney.replaceChildren(
				element( 'span', 'ReviewHud-moneyBig', this.money( state.spent ) ),
				element( 'span', 'ReviewHud-moneySmall', ` ${ pct }% of ${ this.compact( tl.cost.total ) }` ),
				element( 'div', 'ReviewHud-burn', week > 0 ? `burning ${ this.compact( week ) } this week` : 'no spend this week' ),
			);
			if ( this._sparkDot ) {

				this._sparkDot.setAttribute( 'cx', ( state.elapsed * 200 ).toFixed( 1 ) );
				this._sparkDot.setAttribute( 'cy', ( 38 - ( state.spent / tl.cost.total ) * 36 ).toFixed( 1 ) );

			}

		} else {

			this._hudMoney.replaceChildren();

		}

		const rows = state.active.slice().sort( ( a, b ) => a.finish - b.finish ).slice( 0, 5 ).map( ( task ) => {

			const row = element( 'button', 'ReviewHud-task' );
			row.type = 'button';
			row.dataset.task = task.id;
			const kind = task.parts[ 0 ]?.kind ?? 'construct';
			const dot = element( 'span', 'ReviewHud-dot' );
			dot.style.setProperty( '--dot', e.taskColor( task, kind ) );
			const left = Math.ceil( ( task.finish - state.t ) / DAY );
			const progress = element( 'span', 'ReviewHud-taskBar' );
			progress.style.setProperty( '--p', `${ ( Review.fraction( task, state.t ) * 100 ).toFixed( 0 ) }%` );
			progress.style.setProperty( '--dot', e.taskColor( task, kind ) );
			row.append( dot, element( 'span', 'ReviewHud-taskName', task.name ), element( 'span', 'ReviewHud-taskLeft', `${ left }d` ), progress );
			row.title = `${ task.name } — ${ left } days left. Click to focus.`;
			return row;

		} );

		this._hudNow.replaceChildren(
			element( 'div', 'ReviewHud-heading', rows.length ? 'On site now' : 'Quiet on site' ),
			...rows,
		);
		if ( state.active.length > 5 ) this._hudNow.append( element( 'div', 'ReviewHud-more', `+ ${ state.active.length - 5 } more` ) );

		const next = state.milestone ?? state.next;
		if ( next ) {

			const days = Math.ceil( ( next.start - state.t ) / DAY );
			this._hudNext.replaceChildren( icon( next.isMilestone ? 'flag' : 'update' ), element( 'span', '', `${ next.name } in ${ plural( days, 'day' ) }` ) );

		} else {

			this._hudNext.replaceChildren( icon( 'celebration' ), element( 'span', '', state.t >= tl.finish ? 'Programme complete' : '' ) );

		}

		if ( e.options.sun && e.sun && tl.site ) {

			const up = e.sun.elevation > 0;
			this._hudSun.hidden = false;
			this._hudSun.replaceChildren( icon( up ? 'wb_sunny' : 'dark_mode' ), element( 'span', '', `${ e.sunDate().toLocaleTimeString( undefined, { hour: '2-digit', minute: '2-digit' } ) } · sun ${ Math.round( e.sun.elevation ) }° up, ${ Math.round( e.sun.azimuth ) }° az` ) );

		} else {

			this._hudSun.hidden = true;

		}

	}

	_stat( value, label ) {

		const node = element( 'div', 'ReviewHud-stat' );
		node.append( element( 'b', '', value ), element( 'span', '', label ) );
		return node;

	}

	_renderLegend() {

		if ( ! this.timeline ) return;
		const mode = this.player.options.colorBy;
		const items = [];
		if ( mode === 'status' ) {

			items.push( [ KIND_COLORS.construct, 'Being built' ], [ KIND_COLORS.demolish, 'Being removed' ], [ KIND_COLORS.temporary, 'Temporary works' ] );

		} else if ( mode === 'critical' ) {

			items.push( [ '#FF3B6B', 'Critical' ], [ '#3E9BFF', 'Has float' ] );

		} else if ( mode === 'cost' ) {

			items.push( [ heatColor( 0.05 ), 'Low € / day' ], [ heatColor( 0.5 ), '' ], [ heatColor( 1 ), 'High € / day' ] );

		} else {

			const phases = [];
			for ( const task of this.timeline.tasks ) if ( ! phases.some( ( p ) => p.id === task.phaseId ) ) phases.push( { id: task.phaseId, name: task.phase } );
			phases.slice( 0, 8 ).forEach( ( p, i ) => items.push( [ phaseColor( i ), p.name ] ) );

		}

		this.legend.replaceChildren( ...items.map( ( [ color, label ] ) => {

			const node = element( 'span', 'ReviewLegend-item' );
			const swatch = element( 'i' );
			swatch.style.background = color;
			node.append( swatch, document.createTextNode( label ) );
			return node;

		} ) );
		if ( this.player.options.ghost ) {

			const node = element( 'span', 'ReviewLegend-item is-ghost' );
			node.append( element( 'i' ), document.createTextNode( 'Not built yet' ) );
			this.legend.append( node );

		}

	}

	// MOMENTS

	_renderMoments( moments ) {

		for ( const id of [ ...this.selectedMoments ] ) if ( ! moments.some( ( m ) => m.id === id ) ) this.selectedMoments.delete( id );
		this._compareButton.disabled = this.selectedMoments.size !== 2;
		if ( ! moments.length ) {

			this._moments.replaceChildren( element( 'p', 'ReviewHint', 'Use “Moment” in the Gantt’s Review dialog to keep a date, a view and a look. Tick two to compare them.' ) );
			return;

		}

		this._moments.replaceChildren( ...moments.map( ( moment, i ) => {

			const card = element( 'div', 'ReviewMoment' );
			card.classList.toggle( 'is-selected', this.selectedMoments.has( moment.id ) );
			const image = element( 'img' );
			image.src = moment.thumb;
			image.alt = moment.label;
			const pick = element( 'input', 'ReviewMoment-pick' );
			pick.type = 'checkbox';
			pick.checked = this.selectedMoments.has( moment.id );
			pick.title = 'Tick two moments to compare them';
			pick.addEventListener( 'click', ( event ) => event.stopPropagation() );
			pick.addEventListener( 'change', () => {

				if ( pick.checked ) {

					if ( this.selectedMoments.size >= 2 ) this.selectedMoments.delete( [ ...this.selectedMoments ][ 0 ] );
					this.selectedMoments.add( moment.id );

				} else this.selectedMoments.delete( moment.id );
				this._renderMoments( this.player.moments );

			} );
			const label = element( 'div', 'ReviewMoment-label', `${ i + 1 }. ${ moment.label }` );
			label.title = 'Double-click to rename';
			label.addEventListener( 'dblclick', ( event ) => {

				event.stopPropagation();
				const name = prompt( 'Name this moment', moment.label );
				if ( name ) this.bonsai.run( 'review.renameMoment', { moment: moment.id, label: name } );

			} );
			const remove = button( '', 'close', () => this.bonsai.run( 'review.removeMoment', { moment: moment.id } ), { title: 'Forget this moment', className: 'ReviewMoment-remove' } );
			const meta = element( 'div', 'ReviewMoment-meta', `${ shortDate( moment.t ) }${ this.timeline?.cost.total ? ` · ${ this.compact( moment.stats.spent ) }` : '' } · ${ Math.round( moment.stats.built * 100 ) }%` );
			card.append( image, pick, remove, label, meta );
			card.title = `${ moment.label } — ${ longDate( moment.t ) }\n${ moment.stats.active.length ? `Running: ${ moment.stats.active.join( ', ' ) }` : 'Nothing running' }\nClick to go back to it.`;
			card.addEventListener( 'click', () => this.bonsai.run( 'review.restoreMoment', { moment: moment.id } ) );
			return card;

		} ) );

	}

	// CHECKS

	_renderInsights() {

		const items = this.timeline.insights ?? [];
		if ( ! items.length ) {

			this._insights.replaceChildren( element( 'p', 'ReviewHint', 'No checks yet.' ) );
			return;

		}

		this._insights.replaceChildren( ...items.map( ( insight ) => {

			const node = element( 'div', `ReviewInsight is-${ insight.level }` );
			node.append( icon( insight.icon || LEVEL_ICONS[ insight.level ], 'ReviewInsight-icon' ) );
			const body = element( 'div', 'ReviewInsight-body' );
			body.append( element( 'div', 'ReviewInsight-title', insight.title ), element( 'div', 'ReviewInsight-detail', insight.detail ) );
			node.append( body );
			const actions = element( 'div', 'ReviewInsight-actions' );
			if ( insight.guids?.length ) actions.append( button( '', 'select', () => this.bonsai.run( 'review.selectElements', { guids: insight.guids, label: insight.title } ), { title: 'Select these elements' } ) );
			if ( insight.taskIds?.length && ! insight.guids?.length ) {

				actions.append( button( '', 'select', () => {

					const guids = [ ...new Set( insight.taskIds.flatMap( ( id ) => this._task( id )?.parts.flatMap( ( p ) => p.guids ) ?? [] ) ) ];
					if ( guids.length ) this.bonsai.run( 'review.selectElements', { guids, label: insight.title } );
					else this._setStatus( 'Those tasks have no elements to show.' );

				}, { title: 'Select what these tasks touch' } ) );

			}

			if ( insight.at != null ) actions.append( button( '', 'event', () => this.bonsai.run( 'review.seek', { date: insight.at } ), { title: `Go to ${ longDate( insight.at ) }` } ) );
			node.append( actions );
			return node;

		} ) );

	}

	// COMPARE TWO MOMENTS (for a baseline comparison, use the Gantt's
	// Compare button next to the baseline picker: two programmes, one date).

	_compare() {

		const picked = this.player.moments.filter( ( m ) => this.selectedMoments.has( m.id ) );
		if ( picked.length !== 2 ) {

			this._setStatus( 'Tick two moments to compare them — or compare the plan with a baseline from the Gantt.' );
			return;

		}

		const diff = this.player.compare( picked[ 0 ], picked[ 1 ] );
		const overlay = element( 'div', 'ReviewCompare' );
		const dialog = element( 'div', 'ReviewCompare-dialog' );
		dialog.setAttribute( 'role', 'dialog' );
		dialog.setAttribute( 'aria-label', 'Compare moments' );

		const head = element( 'div', 'ReviewCompare-head' );
		head.append(
			element( 'div', 'ReviewCompare-side', `${ diff.a.label } · ${ longDate( diff.a.t ) }` ),
			element( 'div', 'ReviewCompare-delta', `+${ plural( diff.days, 'day' ) }` ),
			element( 'div', 'ReviewCompare-side is-right', `${ diff.b.label } · ${ longDate( diff.b.t ) }` ),
			button( '', 'close', () => close(), { title: 'Close (Esc)', className: 'ReviewCompare-close' } ),
		);

		const stage = element( 'div', 'ReviewCompare-stage' );
		const before = element( 'img', 'ReviewCompare-img' );
		before.src = diff.a.thumb;
		const after = element( 'img', 'ReviewCompare-img is-after' );
		after.src = diff.b.thumb;
		const handle = element( 'div', 'ReviewCompare-handle' );
		handle.append( icon( 'unfold_more_double' ) );
		const slider = element( 'input', 'ReviewCompare-slider' );
		slider.type = 'range';
		slider.min = '0';
		slider.max = '100';
		slider.value = '50';
		slider.setAttribute( 'aria-label', 'Wipe between the two moments' );
		const setWipe = () => {

			after.style.clipPath = `inset(0 0 0 ${ slider.value }%)`;
			handle.style.left = `${ slider.value }%`;

		};

		slider.addEventListener( 'input', setWipe );
		setWipe();
		stage.append( before, after, handle, slider );

		const facts = element( 'div', 'ReviewCompare-facts' );
		const fact = ( value, label ) => {

			const node = element( 'div', 'ReviewCompare-fact' );
			node.append( element( 'b', '', value ), element( 'span', '', label ) );
			return node;

		};

		facts.append(
			fact( String( diff.finished.length ), 'tasks finished' ),
			fact( String( diff.started.length ), 'tasks started' ),
			fact( `+${ diff.built }`, 'elements built' ),
			fact( diff.removed ? `−${ diff.removed }` : '0', 'removed' ),
			...( this.timeline.cost.total ? [ fact( this.money( diff.spent ), 'spent between' ) ] : [] ),
		);

		const list = element( 'div', 'ReviewCompare-list' );
		const line = ( iconName, text ) => {

			const node = element( 'div', 'ReviewCompare-line' );
			node.append( icon( iconName ), element( 'span', '', text ) );
			return node;

		};

		for ( const m of diff.milestones ) list.append( line( 'flag', `Milestone: ${ m.name } (${ shortDate( m.start ) })` ) );
		for ( const t of diff.finished ) list.append( line( 'check_circle', `${ t.name } finished ${ shortDate( t.finish ) }${ t.cost ? ` · ${ this.money( t.cost ) }` : '' }` ) );
		for ( const t of diff.started.filter( ( s ) => ! diff.finished.includes( s ) ) ) list.append( line( 'play_circle', `${ t.name } started ${ shortDate( t.start ) }` ) );
		if ( ! list.children.length ) list.append( line( 'hourglass_empty', 'Nothing started or finished between these moments.' ) );

		dialog.append( head, stage, facts, list );
		overlay.append( dialog );
		document.body.append( overlay );
		slider.focus();

		const onKey = ( event ) => {

			if ( event.key === 'Escape' ) close();

		};

		const close = () => {

			overlay.remove();
			document.removeEventListener( 'keydown', onKey );

		};

		document.addEventListener( 'keydown', onKey );
		overlay.addEventListener( 'click', ( event ) => {

			if ( event.target === overlay ) close();

		} );

	}

}

export default [ ReviewPanelUI ];

export { windows } from '../shared/plan-window.js';
