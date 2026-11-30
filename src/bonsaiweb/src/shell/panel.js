// This file was generated with the assistance of an AI coding tool.

// The base of a panel. The shell constructs it with { bonsai, shell }.
//
//   class PropertiesPanel extends Panel {
//
//       static id = 'properties';
//       static spec = { position: 'right', label: 'Properties', icon: 'list' };
//
//       constructor( options ) {
//
//           super( options );
//           this.root = …;
//           this.listen( 'objectPicked', ( pick ) => this.refresh( pick ) );
//           this.watch( ( s ) => s.session.selection, ( ids ) => … );
//
//       }
//
//   }
//
// listen() and watch() are undone by destroy(). A panel with toggle() can be
// opened from anywhere with shell.panels.toggle( id ); onRequest( data )
// receives shell.panels.request( id, data ).

export class Panel {

	static id = '';

	constructor( { bonsai, shell } ) {

		this.bonsai = bonsai;
		this.shell = shell;
		this.cleanups = [];
		shell?.panels.register( this.constructor.id, this );

	}

	// Runs fn on a session event until the panel is destroyed.
	listen( name, fn ) {

		this.cleanups.push( this.bonsai.on( name, fn ) );

	}

	// Runs fn when the selected part of the state changes.
	watch( selector, fn, options ) {

		this.cleanups.push( this.bonsai.state.subscribe( selector, fn, options ) );

	}

	// Runs a command. Reports a failure on the console and returns the result.
	run( id, args ) {

		const result = this.bonsai.run( id, args );
		Promise.resolve( result ).then( ( value ) => {

			if ( value?.status === 'ERROR' ) console.error( `[bonsai] ${ id }: ${ value.message }` );

		} );
		return result;

	}

	destroy() {

		for ( const cleanup of this.cleanups.splice( 0 ) ) cleanup();
		this.shell?.panels.unregister( this.constructor.id, this );

	}

}
