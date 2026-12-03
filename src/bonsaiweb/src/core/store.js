// This file was generated with the assistance of an AI coding tool.

// bonsai.state: the session's state in two parts.
//
//   doc      what a project saves: plain JSON, replaced as a whole on each
//            change, so a reference is a snapshot. Undo keeps references.
//   session  what is current and not saved: the selection, the active object,
//            the loaded models, the undo stacks, the measurement, and each
//            plugin's working state (session.plugins[ id ]).
//
// The UI follows the state: a panel watches the part it shows and redraws
// when it changes. Events (core/events.js) are for what happens and is not
// state.
//
//   bonsai.state.get().doc.project.models
//   const off = bonsai.state.subscribe( ( s ) => s.session.selection, ( ids ) => … );
//   bonsai.state.updateDoc( ( doc ) => { doc.render.background = '#fff'; } );
//
// updateDoc runs the recipe on a copy and keeps it only when the recipe
// changed something. Subscribers run once per change.

// Arrays compare item by item, so a selector may return [ a, b ].
export function same( a, b ) {

	if ( a === b ) return true;
	if ( ! Array.isArray( a ) || ! Array.isArray( b ) || a.length !== b.length ) return false;
	return a.every( ( item, index ) => item === b[ index ] );

}

export class Store {

	constructor( { doc, session } ) {

		this.state = { doc, session, revision: 0 };
		this.subscribers = new Set();

	}

	get() {

		return this.state;

	}

	// The recipe changes `draft`, a deep copy of the document. Returns true
	// when the document changed.
	updateDoc( recipe ) {

		const draft = structuredClone( this.state.doc );
		const returned = recipe( draft );
		const next = returned === undefined ? draft : returned;
		if ( JSON.stringify( next ) === JSON.stringify( this.state.doc ) ) return false;
		this._commit( { ...this.state, doc: next, revision: this.state.revision + 1 } );
		return true;

	}

	// Replaces the whole document, as undo, redo and open do. `revision`
	// is kept as given when it is a number, so open can reset it.
	/** @param {object} doc @param {{ revision?: number }} [options] */
	replaceDoc( doc, { revision } = {} ) {

		this._commit( { ...this.state, doc, revision: typeof revision === 'number' ? revision : this.state.revision + 1 } );

	}

	// Shallow merge into the session part.
	setSession( patch ) {

		const session = { ...this.state.session, ...patch };
		if ( Object.keys( patch ).every( ( key ) => this.state.session[ key ] === patch[ key ] ) ) return;
		this._commit( { ...this.state, session } );

	}

	// `selector( state )` picks a value; `fn( value, previous )` runs when it
	// changes. Returns the function that unsubscribes.
	subscribe( selector, fn, { equals = same, immediate = false } = {} ) {

		let current = selector( this.state );
		const entry = ( state ) => {

			const next = selector( state );
			if ( equals( next, current ) ) return;
			const previous = current;
			current = next;
			fn( next, previous );

		};

		this.subscribers.add( entry );
		if ( immediate ) fn( current, undefined );
		return () => this.subscribers.delete( entry );

	}

	_commit( next ) {

		this.state = next;
		for ( const entry of [ ...this.subscribers ] ) {

			try {

				entry( next );

			} catch ( error ) {

				console.error( '[bonsai] state subscriber:', error );

			}

		}

	}

	clear() {

		this.subscribers.clear();

	}

}
