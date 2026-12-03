// This file was generated with the assistance of an AI coding tool.

// The measure tool of the session. The viewer measures: pickSurface() gives
// the surface point and normal under a click, measure() the readout of the
// points (the desktop viewer's length tool), volumeOf() the mesh volume of
// objects. This tool keeps the measurement in state.session.measure:
//
//   { mode: 'length' | 'volume' | null, points, normals, volume }
//
// Each function reads it, makes the next one and writes it. Nothing else
// holds a copy.

import { SessionTool } from '../core/session-tool.js';

const MODES = Object.freeze( [ 'length', 'volume' ] );
const BLANK = Object.freeze( { mode: null, points: [], normals: [], volume: null } );

export class Measure extends SessionTool {

	static MODES = MODES;

	// The measurement: a blank one when the tool is off.
	static get() {

		return this.bonsai.state.get().session.measure ?? BLANK;

	}

	static set( measurement ) {

		this.bonsai.state.setSession( { measure: measurement } );

	}

	static mode() {

		return this.get().mode;

	}

	// A blank measurement in this mode (null turns the tool off). The same
	// mode keeps the points.
	static setMode( mode ) {

		const next = MODES.includes( mode ) ? mode : null;
		if ( next === this.mode() ) return;
		this.set( { ...BLANK, mode: next } );
		this.syncVolume();

	}

	// The surface under a canvas point (CSS pixels): { objectId, point, normal }
	// or null.
	static pick( x, y ) {

		return this.bonsai.tool.Viewer.api()?.pickSurface( x, y ) ?? Promise.resolve( null );

	}

	// Adds the surface point under a click to a length measurement. Resolves
	// with the hit, or null when nothing is under the click.
	static async addPoint( x, y ) {

		const hit = await this.pick( x, y );
		if ( ! hit || this.mode() !== 'length' ) return null;
		const m = this.get();
		this.set( { ...m, points: [ ...m.points, hit.point ], normals: [ ...m.normals, hit.normal ] } );
		return hit;

	}

	static undo() {

		const m = this.get();
		this.set( { ...m, points: m.points.slice( 0, - 1 ), normals: m.normals.slice( 0, - 1 ) } );

	}

	static clear() {

		this.set( { ...this.get(), points: [], normals: [] } );

	}

	// In volume mode, the volume of these objects (the selection when not given).
	static syncVolume( ids ) {

		const api = this.bonsai.tool.Viewer.api();
		if ( this.mode() !== 'volume' || ! api ) return;
		const list = ids ?? api.getSelection();
		this.set( { ...this.get(), volume: { total: api.volumeOf( list ), count: list.length } } );

	}

	// What a panel draws: { mode, points, lines, segments }. A segment is
	// { a, b, color, dashed, label }, the label at its middle.
	static readout() {

		const { mode, points, normals, volume } = this.get();
		let lines = [];
		let segments = [];
		if ( mode === 'length' ) {

			const api = this.bonsai.tool.Viewer.api();
			( { lines, segments } = api ? api.measure( points, normals ) : { lines: [], segments: [] } );

		} else if ( mode === 'volume' ) {

			const count = volume?.count ?? 0;
			lines = [ `Volume: ${ ( volume?.total ?? 0 ).toFixed( 4 ) } m³  (${ count } ${ count === 1 ? 'object' : 'objects' })` ];

		}

		return { mode, points: points.map( ( p ) => p.slice() ), lines, segments };

	}

}
