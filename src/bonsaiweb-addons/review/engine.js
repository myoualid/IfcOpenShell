// This file was generated with the assistance of an AI coding tool.
//
// The 4D/5D review engine: plays a tool.Review timeline in the viewer.
//
//   viewer.setSchedule        what stands on site at t (construct / demolish /
//                             temporary, with grow and drop effects)
//   viewer.setSun             the real sun over the site on that date
//   view.snapshot           moments, stills and their thumbnails
//   viewer.onFrame + canvas   the construction film (WebM, captions burned in)
//
// `player` is the one review of the session (bonsai.tool.Review.player()). The
// Review.* operators drive it; it owns the viewer schedule and the clock.
// It reports through on( event, fn ), and the plugin's setup() writes each
// change into bonsai.plugins.context( 'review' ) (see operations.js):
//   'load'     a timeline was applied, or the review ended   ( timeline | null )
//   'time'     the date moved                    ( state from Review.stateAt )
//   'play'     playback started or stopped       ( playing )
//   'options'  the animation settings changed    ( options )
//   'moments'  the saved moments changed         ( moments )
//   'status'   a short message for the user      ( text )

import { DAY, Review } from './Review.js';
import { download } from '@aeco-dev/bonsaiweb';

export const COLOR_MODES = {
	status: 'Status',
	critical: 'Critical path',
	cost: 'Cost intensity',
	phase: 'Phase',
};

export const KIND_COLORS = {
	construct: '#F5A524',
	demolish: '#F2555A',
	temporary: '#A1A1AA',
};

const PHASE_COLORS = [ '#60A5FA', '#F59E0B', '#34D399', '#F472B6', '#A78BFA', '#FB923C', '#22D3EE', '#FACC15' ];

// Classes lowered into place rather than grown from their base.
const DROPPED = [ 'IfcColumn', 'IfcBeam', 'IfcMember', 'IfcCurtainWall', 'IfcPlate', 'IfcWindow', 'IfcDoor', 'IfcRailing', 'IfcStair' ];

// Moments are kept per model and schedule under this key prefix.
const STORAGE_PREFIX = 'bonsai.review.moments:';

function lerpColor( a, b, u ) {

	const pa = parseInt( a.slice( 1 ), 16 );
	const pb = parseInt( b.slice( 1 ), 16 );
	const ch = ( shift ) => Math.round( ( ( pa >> shift ) & 255 ) + ( ( ( pb >> shift ) & 255 ) - ( ( pa >> shift ) & 255 ) ) * u );
	return '#' + [ 16, 8, 0 ].map( ( s ) => ch( s ).toString( 16 ).padStart( 2, '0' ) ).join( '' );

}

// Low → high: cyan, amber, magenta.
export function heatColor( u ) {

	u = Math.min( 1, Math.max( 0, u ) );
	return u < 0.5 ? lerpColor( '#22D3EE', '#FACC15', u * 2 ) : lerpColor( '#FACC15', '#F43F5E', ( u - 0.5 ) * 2 );

}

export function phaseColor( index ) {

	return PHASE_COLORS[ index % PHASE_COLORS.length ];

}

const EASE = ( t ) => ( t < 0.5 ? 4 * t * t * t : 1 - Math.pow( - 2 * t + 2, 3 ) / 2 );

function blobToDataUrl( blob ) {

	return new Promise( ( resolve, reject ) => {

		const reader = new FileReader();
		reader.onload = () => resolve( reader.result );
		reader.onerror = () => reject( reader.error );
		reader.readAsDataURL( blob );

	} );

}

function loadImage( src ) {

	return new Promise( ( resolve, reject ) => {

		const image = new Image();
		image.onload = () => resolve( image );
		image.onerror = reject;
		image.src = src;

	} );

}

function slug( value ) {

	return String( value || 'review' ).toLowerCase().replace( /[^a-z0-9]+/g, '-' ).replace( /^-|-$/g, '' ) || 'review';

}

// Older viewer builds cache an element table asked for while a model
// is still settling, so it stays empty until the next load. The review needs
// every GlobalId, so when the table is empty it asks the wasm for a fresh one
// under its own token and leaves the viewer's requests alone.
let freshToken = 0x3f000000;
async function objectTable( viewer ) {

	const cached = await viewer.getObjects();
	if ( cached.length ) return cached;
	const M = viewer.module;
	if ( typeof M?._ifcv_request_objects_c !== 'function' ) return cached;
	return new Promise( ( resolve ) => {

		const token = ++ freshToken;
		const rows = [];
		const batch = M.__ifcvOnObjectsBatch;
		const done = M.__ifcvOnObjectsDone;
		M.__ifcvOnObjectsBatch = ( t, json ) => {

			if ( t === token ) rows.push( ...JSON.parse( json ) );
			else batch?.( t, json );

		};

		M.__ifcvOnObjectsDone = ( t ) => {

			if ( t !== token ) return done?.( t );
			M.__ifcvOnObjectsBatch = batch;
			M.__ifcvOnObjectsDone = done;
			resolve( rows );

		};

		M._ifcv_request_objects_c( token );

	} );

}

export class ReviewEngine {

	constructor( bonsai ) {

		this.bonsai = bonsai;
		// the load review.start is running, shared by a second request
		this.loading = null;
		this.timeline = null;
		// "model:schedule" of the timeline, so a change of schedule can be told apart from an edit.
		this.scheduleKey = '';
		this.modelId = null;
		this.modelName = '';
		this.idsByGuid = new Map();
		this.t = null;
		this.playing = false;
		this.active = false;
		this.recording = false;
		this.options = {
			speed: 7, // days per second
			colorBy: 'status',
			ghost: true,
			motion: true,
			sun: false,
			tod: 10.5, // hours
			orbit: false,
			loop: false,
		};
		this.moments = [];
		this._listeners = new Map();
		this._raf = 0;
		this._fly = 0;
		this._saved = null;
		this._sunKey = '';

	}

	on( event, fn ) {

		if ( ! this._listeners.has( event ) ) this._listeners.set( event, new Set() );
		this._listeners.get( event ).add( fn );
		return () => this._listeners.get( event ).delete( fn );

	}

	emit( event, payload ) {

		for ( const fn of this._listeners.get( event ) ?? [] ) {

			try {

				fn( payload );

			} catch ( error ) {

				console.error( error );

			}

		}

	}

	status( text ) {

		this.emit( 'status', text );

	}

	get viewer() {

		return this.bonsai.tool.Viewer.api();

	}

	get state() {

		return this.timeline && this.t != null ? Review.stateAt( this.timeline, this.t ) : null;

	}

	// The player as plain values, what review.start returns.
	summary() {

		return {
			active: this.active,
			playing: this.playing,
			t: this.t,
			start: this.timeline?.start ?? null,
			finish: this.timeline?.finish ?? null,
			options: { ...this.options },
			scheduleId: this.timeline?.schedule.id ?? 0,
		};

	}

	// LOAD

	// Apply a timeline from tool.Review. Keeps the date when the same
	// schedule is reloaded (after an edit), else starts on its first day.
	async load( timeline, { modelId, modelName } ) {

		const viewer = this.viewer;
		if ( ! viewer ) throw new Error( 'The viewer is not ready yet.' );
		const same = this.timeline && this.timeline.schedule.id === timeline.schedule.id && this.modelId === modelId;
		this.timeline = timeline;
		this.modelId = modelId;
		this.modelName = modelName;

		// The live IFC can be ready a moment before the viewer has the model's
		// elements in its scene; wait for them (up to ~5 s) when the schedule
		// names elements.
		const wanted = Object.keys( timeline.products ).length;
		// The element rows name the viewer's source of the model.
		const sourceId = this.bonsai.tool.Models.get( modelId )?.sourceId;
		for ( let attempt = 0; attempt < 16; attempt ++ ) {

			const objects = await objectTable( viewer );
			this.idsByGuid = new Map();
			for ( const object of objects ) {

				if ( object.sourceId !== sourceId || ! object.guid || ! ( object.objectId > 0 ) ) continue;
				if ( ! this.idsByGuid.has( object.guid ) ) this.idsByGuid.set( object.guid, [] );
				this.idsByGuid.get( object.guid ).push( object.objectId );

			}

			if ( this.idsByGuid.size || ! wanted ) break;
			await new Promise( ( resolve ) => setTimeout( resolve, 300 ) );

		}

		if ( wanted && ! this.idsByGuid.size ) this.status( 'The schedule’s elements are not drawn in the viewer yet. Press Start again once the model has loaded.' );

		this.moments = this._readMoments();
		this.emit( 'moments', this.moments );
		if ( timeline.start == null ) {

			this.t = null;
			this.emit( 'load', timeline );
			return;

		}

		if ( ! same || this.t == null ) this.t = timeline.start;
		this.t = Math.min( Math.max( this.t, timeline.start ), timeline.finish );
		this.active = true;
		this._saveLighting();
		this.apply();
		// Settings given before it loaded: the sun is applied now.
		if ( this.options.sun ) this._applySunToggle();
		this._sunKey = '';
		this.emit( 'load', timeline );
		this.setTime( this.t );

	}

	// The ids the viewer draws for some GlobalIds.
	ids( guids ) {

		return guids.flatMap( ( guid ) => this.idsByGuid.get( guid ) ?? [] );

	}

	// The tint of a task while it runs, for the colour mode.
	taskColor( task, kind ) {

		const { colorBy } = this.options;
		if ( colorBy === 'critical' ) return task.isCritical ? '#FF3B6B' : '#3E9BFF';
		if ( colorBy === 'cost' ) return heatColor( this._heat( task ) );
		if ( colorBy === 'phase' ) return phaseColor( this._phaseIndex( task ) );
		return KIND_COLORS[ kind ] ?? KIND_COLORS.construct;

	}

	// Cost per day of a task against the most intense task, 0..1.
	_heat( task ) {

		if ( ! this._heatMax ) {

			this._heatMax = Math.max( 1e-9, ...this.timeline.tasks.map( ( t ) => this._density( t ) ) );

		}

		return Math.sqrt( this._density( task ) / this._heatMax );

	}

	_density( task ) {

		if ( task.start == null || ! task.cost ) return 0;
		return task.cost / Math.max( 1, ( task.finish - task.start ) / DAY );

	}

	_phaseIndex( task ) {

		this._phases ??= [ ...new Set( this.timeline.tasks.map( ( t ) => t.phaseId ) ) ];
		return Math.max( 0, this._phases.indexOf( task.phaseId ) );

	}

	// Put the timeline on the viewer with the current options.
	apply() {

		const viewer = this.viewer;
		if ( ! viewer || ! this.timeline || ! this.active ) return;
		this._heatMax = 0;
		this._phases = null;
		const { motion, ghost } = this.options;
		const records = [];
		for ( const task of this.timeline.tasks ) {

			if ( task.start == null ) continue;
			for ( const part of task.parts ) {

				const groups = new Map();
				for ( const guid of part.guids ) {

					const type = this.timeline.products[ guid ]?.type ?? '';
					let effect = 'none';
					if ( motion ) effect = part.kind === 'construct' && DROPPED.includes( type ) ? 'drop' : 'grow';
					if ( ! groups.has( effect ) ) groups.set( effect, [] );
					groups.get( effect ).push( guid );

				}

				for ( const [ effect, guids ] of groups ) {

					const ids = this.ids( guids );
					if ( ! ids.length ) continue;
					records.push( {
						ids,
						start: task.start / DAY,
						finish: Math.max( task.finish, task.start + DAY / 24 ) / DAY,
						kind: part.kind,
						effect,
						color: this.taskColor( task, part.kind ) + 'E0',
					} );

				}

			}

		}

		viewer.setSchedule( records, { ghost: ghost ? 0.1 : 0, dropHeight: 6 } );
		if ( this.t != null ) viewer.setScheduleTime( this.t / DAY );
		viewer.requestRedraw();

	}

	setOptions( changes ) {

		const before = { ...this.options };
		Object.assign( this.options, changes );
		const viewerKeys = [ 'colorBy', 'ghost', 'motion' ];
		if ( viewerKeys.some( ( key ) => before[ key ] !== this.options[ key ] ) ) this.apply();
		if ( before.sun !== this.options.sun ) this._applySunToggle();
		if ( before.sun !== this.options.sun || before.tod !== this.options.tod ) {

			this._sunKey = '';
			this._updateSun();
			this.emit( 'time', this.state );

		}

		this.emit( 'options', this.options );

	}

	// CLOCK

	setTime( t, { quiet = false } = {} ) {

		if ( ! this.timeline || this.timeline.start == null ) return;
		this.t = Math.min( Math.max( t, this.timeline.start ), this.timeline.finish );
		const viewer = this.viewer;
		if ( viewer && this.active ) {

			viewer.setScheduleTime( this.t / DAY );
			this._updateSun();
			viewer.requestRedraw();

		}

		if ( ! quiet ) this.emit( 'time', this.state );

	}

	step( days ) {

		this.pause();
		this.setTime( this.t + days * DAY );

	}

	// The next ( +1 ) or previous ( -1 ) task start or finish.
	jumpEvent( direction ) {

		if ( ! this.timeline ) return;
		this.pause();
		const events = Review.events( this.timeline );
		const t = this.t;
		const target = direction > 0
			? events.find( ( e ) => e > t + 1000 )
			: [ ...events ].reverse().find( ( e ) => e < t - 1000 );
		if ( target != null ) this.glideTo( target );

	}

	// Animate the date to t (scrubbing feels physical).
	glideTo( t, seconds = 0.6 ) {

		const from = this.t;
		const begin = performance.now();
		cancelAnimationFrame( this._glide );
		const frame = ( now ) => {

			const u = Math.min( 1, ( now - begin ) / ( seconds * 1000 ) );
			this.setTime( from + ( t - from ) * EASE( u ) );
			if ( u < 1 ) this._glide = requestAnimationFrame( frame );

		};

		this._glide = requestAnimationFrame( frame );

	}

	play() {

		if ( ! this.timeline || this.timeline.start == null || this.playing ) return;
		if ( this.t >= this.timeline.finish ) this.setTime( this.timeline.start );
		this.playing = true;
		this.emit( 'play', true );
		let last = performance.now();
		const frame = ( now ) => {

			if ( ! this.playing ) return;
			const dt = Math.min( 0.1, ( now - last ) / 1000 );
			last = now;
			if ( this.options.orbit ) this._orbit( dt );
			let t = this.t + dt * this.options.speed * DAY;
			if ( t >= this.timeline.finish ) {

				if ( this.options.loop ) t = this.timeline.start;
				else {

					this.setTime( this.timeline.finish );
					this.pause();
					return;

				}

			}

			this.setTime( t );
			this._raf = requestAnimationFrame( frame );

		};

		this._raf = requestAnimationFrame( frame );

	}

	pause() {

		if ( ! this.playing ) return;
		this.playing = false;
		cancelAnimationFrame( this._raf );
		this.emit( 'play', false );

	}

	toggle() {

		if ( this.playing ) this.pause();
		else this.play();

	}

	_orbit( dt, degreesPerSecond = 7 ) {

		const viewer = this.viewer;
		const camera = viewer.getCamera();
		viewer.setCamera( { yaw: camera.yaw + dt * degreesPerSecond } );

	}

	// CAMERA

	flyTo( camera, seconds = 1.1 ) {

		const viewer = this.viewer;
		if ( ! viewer || ! camera ) return Promise.resolve();
		const a = viewer.getCamera();
		const b = { ...a, ...camera };
		const dyaw = ( ( ( b.yaw - a.yaw + 180 ) % 360 ) + 360 ) % 360 - 180;
		const begin = performance.now();
		cancelAnimationFrame( this._fly );
		return new Promise( ( resolve ) => {

			const frame = ( now ) => {

				const u = Math.min( 1, ( now - begin ) / ( seconds * 1000 ) );
				const e = EASE( u );
				const mix = ( x, y ) => x + ( y - x ) * e;
				viewer.setCamera( {
					target: a.target.map( ( v, i ) => mix( v, b.target[ i ] ) ),
					// Zoom geometrically, so near and far legs feel alike.
					distance: a.distance * Math.pow( b.distance / a.distance, e ),
					yaw: a.yaw + dyaw * e,
					pitch: mix( a.pitch, b.pitch ),
					fov: mix( a.fov, b.fov ),
				} );
				viewer.requestRedraw();
				if ( u < 1 ) this._fly = requestAnimationFrame( frame );
				else resolve();

			};

			this._fly = requestAnimationFrame( frame );

		} );

	}

	// Select what a task touches, frame it, and show it mid-task.
	focusTask( task ) {

		const viewer = this.viewer;
		if ( ! viewer || ! task ) return;
		this.pause();
		const ids = this.ids( task.parts.flatMap( ( part ) => part.guids ) );
		if ( task.start != null ) {

			const t = task.isMilestone ? task.start : task.start + ( task.finish - task.start ) * 0.65;
			this.glideTo( t );

		}

		if ( ids.length ) {

			viewer.setSelection( ids );
			viewer.frameSelection();

		}

		this.status( ids.length ? `${ task.name }: ${ ids.length } elements` : `${ task.name } has no elements` );

	}

	showGuids( guids, label = '' ) {

		const viewer = this.viewer;
		const ids = this.ids( guids );
		if ( ! viewer || ! ids.length ) {

			this.status( 'None of those elements are drawn in the viewer.' );
			return;

		}

		viewer.setSelection( ids );
		viewer.frameSelection();
		this.status( `${ label ? `${ label }: ` : '' }${ ids.length } elements selected` );

	}

	// SUN

	_saveLighting() {

		if ( this._saved ) return;
		const viewer = this.viewer;
		this._saved = {
			shadows: viewer.getShadows(),
			ground: viewer.getGround(),
			sky: viewer.getSky(),
			keyDir: viewer.getShading().keyDir,
		};

	}

	_applySunToggle() {

		const viewer = this.viewer;
		if ( ! viewer || ! this.active ) return;
		if ( this.options.sun ) {

			viewer.setShadows( { enabled: true, softness: 2 } );
			viewer.setGround( { enabled: true, opacity: 0.55 } );
			viewer.setSky( { enabled: true } );

		} else if ( this._saved ) {

			viewer.setShadows( this._saved.shadows );
			viewer.setGround( this._saved.ground );
			viewer.setSky( this._saved.sky );
			viewer.setShading( { keyDir: this._saved.keyDir } );

		}

		viewer.requestRedraw();

	}

	// The sun over the site at the review date and time of day.
	sunDate( t = this.t ) {

		const date = new Date( t );
		date.setHours( 0, 0, 0, 0 );
		return new Date( date.getTime() + this.options.tod * 3600000 );

	}

	_updateSun() {

		const site = this.timeline?.site;
		if ( ! this.options.sun || ! site || ! this.active ) return;
		const date = this.sunDate();
		const key = date.toISOString();
		if ( key === this._sunKey ) return;
		this._sunKey = key;
		this.sun = this.viewer.setSun( { latitude: site.latitude, longitude: site.longitude, date, trueNorth: site.trueNorth } );

	}

	// MOMENTS

	_storageKey() {

		return `${ STORAGE_PREFIX }${ this.modelName }:${ this.timeline?.schedule.name ?? '' }`;

	}

	// Moments are saved in the project (doc.plugins.review.moments), by
	// model and schedule.
	_readMoments() {

		return structuredClone( this.bonsai.plugins.state( 'review' )?.moments?.[ this._storageKey() ] ?? [] );

	}

	_writeMoments() {

		const key = this._storageKey();
		const moments = structuredClone( this.moments );
		this.bonsai.plugins.setState( 'review', ( state ) => ( { ...state, moments: { ...state?.moments, [ key ]: moments } } ) );
		this.emit( 'moments', this.moments );

	}

	// Save the date, camera and look as a moment, with a 16:9 thumbnail.
	async capture( label = '' ) {

		const viewer = this.viewer;
		if ( ! viewer || ! this.timeline || this.t == null ) return null;
		const state = this.state;
		const blob = await viewer.snapshot( { width: 960, height: 540, type: 'image/jpeg', quality: 0.82, samples: 2 } );
		const moment = {
			id: `m${ Date.now().toString( 36 ) }`,
			label: label || `Moment ${ this.moments.length + 1 }`,
			t: this.t,
			camera: viewer.getCamera(),
			options: { colorBy: this.options.colorBy, ghost: this.options.ghost, sun: this.options.sun, tod: this.options.tod },
			thumb: await blobToDataUrl( blob ),
			created: Date.now(),
			stats: {
				spent: state.spent,
				built: state.built,
				done: state.done.length,
				active: state.active.map( ( task ) => task.name ),
			},
		};
		this.moments.push( moment );
		this.moments.sort( ( a, b ) => a.t - b.t );
		this._writeMoments();
		this.status( `Captured “${ moment.label }”` );
		return moment;

	}

	async restore( moment ) {

		this.pause();
		this.setOptions( moment.options ?? {} );
		this.glideTo( moment.t, 1.1 );
		await this.flyTo( moment.camera, 1.1 );
		this.status( `Back at “${ moment.label }”` );

	}

	renameMoment( id, label ) {

		const moment = this.moments.find( ( m ) => m.id === id );
		if ( ! moment || ! label ) return;
		moment.label = label;
		this._writeMoments();

	}

	removeMoment( id ) {

		this.moments = this.moments.filter( ( m ) => m.id !== id );
		this._writeMoments();

	}

	// What changed between two moments (earlier first).
	compare( a, b ) {

		[ a, b ] = a.t <= b.t ? [ a, b ] : [ b, a ];
		const tasks = this.timeline.tasks.filter( ( task ) => ! task.hasChildren && task.start != null );
		const finished = tasks.filter( ( task ) => task.finish > a.t && task.finish <= b.t && ! task.isMilestone );
		const started = tasks.filter( ( task ) => task.start > a.t && task.start <= b.t && ! task.isMilestone );
		const milestones = tasks.filter( ( task ) => task.isMilestone && task.start > a.t && task.start <= b.t );
		const count = ( kind ) => finished.reduce( ( n, task ) => n + task.parts.filter( ( p ) => p.kind === kind ).reduce( ( m, p ) => m + p.guids.length, 0 ), 0 );
		return {
			a,
			b,
			days: Math.round( ( b.t - a.t ) / DAY ),
			spent: Review.spentAt( this.timeline, b.t ) - Review.spentAt( this.timeline, a.t ),
			finished,
			started,
			milestones,
			built: count( 'construct' ),
			removed: count( 'demolish' ),
		};

	}

	// STILLS AND FILM

	// Draw the review caption over a frame: date, progress, money, what runs.
	drawOverlay( ctx, width, height, state = this.state ) {

		if ( ! state || ! this.timeline ) return;
		const u = height / 1080;
		const pad = 40 * u;
		const tl = this.timeline;
		const money = moneyFormat( tl.currency );
		ctx.save();

		// Top-left card.
		const cardW = 620 * u;
		const lines = state.active.slice( 0, 4 );
		const cardH = ( 238 + lines.length * 40 ) * u;
		const grad = ctx.createLinearGradient( pad, pad, pad, pad + cardH );
		grad.addColorStop( 0, 'rgba(10, 14, 22, 0.78)' );
		grad.addColorStop( 1, 'rgba(10, 14, 22, 0.62)' );
		ctx.fillStyle = grad;
		roundRect( ctx, pad, pad, cardW, cardH, 18 * u );
		ctx.fill();
		ctx.strokeStyle = 'rgba(120, 220, 255, 0.35)';
		ctx.lineWidth = 1.5 * u;
		ctx.stroke();

		let y = pad + 34 * u;
		const x = pad + 28 * u;
		ctx.textBaseline = 'alphabetic';
		ctx.fillStyle = 'rgba(140, 225, 255, 0.9)';
		ctx.font = `600 ${ 17 * u }px system-ui, sans-serif`;
		ctx.fillText( `${ ( tl.project || 'PROJECT' ).toUpperCase() }  ·  4D/5D`, x, y );
		y += 54 * u;
		ctx.fillStyle = '#ffffff';
		ctx.font = `600 ${ 46 * u }px system-ui, sans-serif`;
		ctx.fillText( longDate( state.t ), x, y );
		y += 34 * u;
		ctx.fillStyle = 'rgba(255,255,255,0.72)';
		ctx.font = `${ 21 * u }px system-ui, sans-serif`;
		ctx.fillText( `Day ${ state.day } of ${ state.days }   ·   ${ Math.round( state.built * 100 ) }% built`, x, y );

		// Progress bar.
		y += 22 * u;
		const barW = cardW - 56 * u;
		ctx.fillStyle = 'rgba(255,255,255,0.12)';
		roundRect( ctx, x, y, barW, 8 * u, 4 * u );
		ctx.fill();
		const bar = ctx.createLinearGradient( x, 0, x + barW, 0 );
		bar.addColorStop( 0, '#22D3EE' );
		bar.addColorStop( 1, '#A78BFA' );
		ctx.fillStyle = bar;
		roundRect( ctx, x, y, Math.max( 8 * u, barW * state.elapsed ), 8 * u, 4 * u );
		ctx.fill();

		if ( state.budget > 0 ) {

			y += 46 * u;
			ctx.fillStyle = '#ffffff';
			ctx.font = `600 ${ 26 * u }px system-ui, sans-serif`;
			ctx.fillText( money( state.spent ), x, y );
			const w = ctx.measureText( money( state.spent ) ).width;
			ctx.fillStyle = 'rgba(255,255,255,0.6)';
			ctx.font = `${ 20 * u }px system-ui, sans-serif`;
			ctx.fillText( `  of ${ money( state.budget ) } spent`, x + w, y );

		} else {

			y += 20 * u;

		}

		y += 18 * u;
		for ( const task of lines ) {

			y += 40 * u;
			const kind = task.parts[ 0 ]?.kind ?? 'construct';
			ctx.fillStyle = this.taskColor( task, kind );
			ctx.beginPath();
			ctx.arc( x + 7 * u, y - 7 * u, 7 * u, 0, Math.PI * 2 );
			ctx.fill();
			ctx.fillStyle = '#ffffff';
			ctx.font = `${ 22 * u }px system-ui, sans-serif`;
			ctx.fillText( task.name, x + 26 * u, y );
			const pct = `${ Math.round( Review.fraction( task, state.t ) * 100 ) }%`;
			ctx.fillStyle = 'rgba(255,255,255,0.6)';
			ctx.textAlign = 'right';
			ctx.fillText( pct, x + barW, y );
			ctx.textAlign = 'left';

		}

		// Bottom-right timeline ribbon.
		const rw = 520 * u;
		const rx = width - pad - rw;
		const ry = height - pad - 22 * u;
		ctx.fillStyle = 'rgba(10, 14, 22, 0.55)';
		roundRect( ctx, rx - 16 * u, ry - 34 * u, rw + 32 * u, 66 * u, 14 * u );
		ctx.fill();
		ctx.fillStyle = 'rgba(255,255,255,0.18)';
		ctx.fillRect( rx, ry, rw, 3 * u );
		ctx.fillStyle = '#22D3EE';
		ctx.fillRect( rx, ry, rw * state.elapsed, 3 * u );
		ctx.beginPath();
		ctx.arc( rx + rw * state.elapsed, ry + 1.5 * u, 7 * u, 0, Math.PI * 2 );
		ctx.fill();
		ctx.fillStyle = 'rgba(255,255,255,0.75)';
		ctx.font = `${ 16 * u }px system-ui, sans-serif`;
		ctx.fillText( shortDate( tl.start ), rx, ry - 12 * u );
		ctx.textAlign = 'right';
		ctx.fillText( shortDate( tl.finish ), rx + rw, ry - 12 * u );
		ctx.restore();

	}

	// A captioned 1920 × 1080 still of the current view, as a PNG download.
	async exportStill() {

		const viewer = this.viewer;
		if ( ! viewer || ! this.state ) return;
		this.status( 'Rendering a 1920 × 1080 still…' );
		const blob = await viewer.snapshot( { width: 1920, height: 1080, samples: 8, type: 'image/png' } );
		const image = await loadImage( URL.createObjectURL( blob ) );
		const canvas = document.createElement( 'canvas' );
		canvas.width = 1920;
		canvas.height = 1080;
		const ctx = canvas.getContext( '2d' );
		ctx.drawImage( image, 0, 0 );
		URL.revokeObjectURL( image.src );
		this.drawOverlay( ctx, 1920, 1080 );
		const out = await new Promise( ( resolve ) => canvas.toBlob( resolve, 'image/png' ) );
		download( out, `${ slug( this.timeline.schedule.name ) }-${ isoDay( this.t ) }.png` );
		this.status( 'Still saved' );

	}

	// Play the whole programme over `seconds` and record it with captions:
	// a 1280 × 720 WebM made from the viewer canvas as it is drawn.
	async record( { seconds = 20, orbit = true } = {} ) {

		const viewer = this.viewer;
		const source = viewer?.canvas();
		if ( ! viewer || ! this.timeline || this.timeline.start == null || this.recording ) return;
		if ( typeof MediaRecorder === 'undefined' ) throw new Error( 'This browser cannot record video.' );

		this.pause();
		this.recording = true;
		const W = 1280;
		const H = 720;
		const out = document.createElement( 'canvas' );
		out.width = W;
		out.height = H;
		const ctx = out.getContext( '2d' );
		const stream = out.captureStream( 30 );
		const mimeType = [ 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm' ].find( ( t ) => MediaRecorder.isTypeSupported( t ) );
		const recorder = new MediaRecorder( stream, { mimeType, videoBitsPerSecond: 12e6 } );
		const chunks = [];
		recorder.ondataavailable = ( event ) => event.data.size && chunks.push( event.data );
		const stopped = new Promise( ( resolve ) => {

			recorder.onstop = resolve;

		} );

		const { start, finish } = this.timeline;
		const span = finish - start;
		let begin = null;
		let last = 0;
		let finished;
		const done = new Promise( ( resolve ) => {

			finished = resolve;

		} );

		// The WebGPU canvas keeps its image only for the frame that drew it,
		// so it is copied inside the frame callback.
		const off = viewer.onFrame( () => {

			const now = performance.now();
			if ( begin == null ) {

				begin = now;
				last = now;

			}

			const u = Math.min( 1, ( now - begin ) / ( seconds * 1000 ) );
			const scale = Math.max( W / source.width, H / source.height );
			const dw = source.width * scale;
			const dh = source.height * scale;
			ctx.fillStyle = '#0b0f17';
			ctx.fillRect( 0, 0, W, H );
			ctx.drawImage( source, ( W - dw ) / 2, ( H - dh ) / 2, dw, dh );
			this.drawOverlay( ctx, W, H );
			this.status( `Recording… ${ Math.round( u * 100 ) }%` );
			if ( u >= 1 ) {

				finished();
				return;

			}

			// Advance after drawing: the next frame shows the next date.
			if ( orbit ) this._orbit( ( now - last ) / 1000, 360 / Math.max( 30, seconds * 1.5 ) );
			last = now;
			this.setTime( start + span * EASE_IN_OUT_SOFT( Math.min( 1, ( now - begin ) / ( seconds * 1000 ) ) ) );

		} );

		this.setTime( start );
		recorder.start( 250 );
		viewer.requestRedraw();
		// Keep frames coming while the clock is still.
		const keepDrawing = setInterval( () => viewer.requestRedraw(), 16 );
		await done;
		clearInterval( keepDrawing );
		off();
		recorder.stop();
		await stopped;
		stream.getTracks().forEach( ( track ) => track.stop() );
		this.recording = false;
		const blob = new Blob( chunks, { type: mimeType || 'video/webm' } );
		download( blob, `${ slug( this.timeline.schedule.name ) }-4D.webm` );
		this.status( `Film saved (${ ( blob.size / 1e6 ).toFixed( 1 ) } MB)` );

	}

	// EXIT

	exit() {

		this.pause();
		// No animation frames outside a browser (a test, a headless runtime).
		globalThis.cancelAnimationFrame?.( this._fly );
		globalThis.cancelAnimationFrame?.( this._glide );
		const viewer = this.viewer;
		if ( viewer && this.active ) {

			viewer.clearSchedule();
			if ( this.options.sun ) {

				this.options.sun = false;
				this._applySunToggle();

			}

			viewer.requestRedraw();

		}

		this._saved = null;
		this.active = false;
		this.emit( 'load', null );

	}

}

// The player of a session, which tool.Review keeps.
export function playerOf( bonsai ) {

	return bonsai.tool.Review.player();

}

// Starts and ends gently, but keeps time moving in the middle.
function EASE_IN_OUT_SOFT( u ) {

	return u - Math.sin( 2 * Math.PI * u ) / ( 2 * Math.PI ) * 0.35;

}

function roundRect( ctx, x, y, w, h, r ) {

	ctx.beginPath();
	if ( ctx.roundRect ) ctx.roundRect( x, y, w, h, r );
	else ctx.rect( x, y, w, h );

}

export function moneyFormat( currency ) {

	let format;
	try {

		format = new Intl.NumberFormat( undefined, currency ? { style: 'currency', currency, maximumFractionDigits: 0 } : { maximumFractionDigits: 0 } );

	} catch {

		format = new Intl.NumberFormat( undefined, { maximumFractionDigits: 0 } );

	}

	return ( value ) => format.format( value || 0 );

}

export function compactMoney( currency ) {

	let format;
	try {

		format = new Intl.NumberFormat( undefined, { notation: 'compact', maximumFractionDigits: 1, ...( currency ? { style: 'currency', currency } : {} ) } );

	} catch {

		format = new Intl.NumberFormat( undefined, { notation: 'compact', maximumFractionDigits: 1 } );

	}

	return ( value ) => format.format( value || 0 );

}

const LONG = new Intl.DateTimeFormat( undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' } );
const SHORT = new Intl.DateTimeFormat( undefined, { day: 'numeric', month: 'short', year: '2-digit' } );

export function longDate( t ) {

	return LONG.format( t );

}

export function shortDate( t ) {

	return SHORT.format( t );

}

export function isoDay( t ) {

	const d = new Date( t );
	return `${ d.getFullYear() }-${ String( d.getMonth() + 1 ).padStart( 2, '0' ) }-${ String( d.getDate() ).padStart( 2, '0' ) }`;

}
