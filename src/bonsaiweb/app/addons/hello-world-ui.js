// This file was generated with the assistance of an AI coding tool.
//
// The panel of the hello-world plugin. The shell loads this file; a headless
// page never does.

import { gui, Panel } from '../../dist/bonsai-full.js';

const { Button, StackPanel, Text } = gui;

class HelloPanel extends Panel {

	static id = 'hello-world';
	static spec = { group: 'hello', position: 'right', id: 'hello-panel', label: 'Hello', icon: 'waving_hand', title: 'Hello World' };

	constructor( options ) {

		super( options );
		this.count = new Text();
		this.message = new Text( 'Press Greet.' );
		const greet = new Button( 'Greet' );
		greet.dom.addEventListener( 'click', () => this.run( 'hello.greet' ) );
		this.root = new StackPanel( { isVertical: true } ).gap( '0.5rem' ).add( this.count, this.message, greet );

		// listen() and watch() are undone by destroy().
		this.listen( 'hello', ( { message } ) => this.message.setValue( message ) );
		this.watch( ( state ) => state.doc.project.models.length, ( count ) => this.count.setValue( `Models: ${ count }` ), { immediate: true } );

	}

}

export default [ HelloPanel ];
