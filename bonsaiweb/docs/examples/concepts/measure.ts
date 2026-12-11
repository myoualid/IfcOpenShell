// This file was generated with the assistance of an AI coding tool.
// tag::example
import { addMeasurePoint, clearMeasure, createContext, createEngine, loadModel, measureReadout, pointerOf, setPointer, undoMeasurePoint } from '@aeco-dev/bonsaiweb';

const viewer = document.getElementById( 'viewer' )!;
const context = createContext( await createEngine( viewer, { assets: '/bonsai/' } ) );
await loadModel( context, '/model.ifc' );

setPointer( context, 'measure.length' );   // also 'measure.volume', 'fly' and 'select'
console.log( pointerOf( context ) );        // measure.length

// with no shell, the page gives each click to the measure
viewer.addEventListener( 'click', async ( event ) => {

	const box = viewer.getBoundingClientRect();
	const readout = await addMeasurePoint( context, { x: event.clientX - box.left, y: event.clientY - box.top } );
	console.log( readout.lines );            // the result as text

} );
document.addEventListener( 'keydown', ( event ) => {

	if ( event.key === 'Backspace' ) undoMeasurePoint( context );   // remove the last point
	if ( event.key === 'Escape' ) clearMeasure( context );          // remove all points

} );
// end::example

import { check } from '../check.js';

// two clicks where the sample model is, after the viewer has drawn it
await new Promise( ( resolve ) => setTimeout( resolve, 1000 ) );
const { width, height } = viewer.getBoundingClientRect();
for ( const x of [ 0.5, 0.7 ] ) viewer.dispatchEvent( new MouseEvent( 'click', { clientX: width * x, clientY: height * 0.4, bubbles: true } ) );
for ( let wait = 0; wait < 50 && measureReadout( context ).points.length < 2; wait ++ ) await new Promise( ( resolve ) => setTimeout( resolve, 100 ) );
check( measureReadout( context ).lines.length > 0, 'two clicks measure a length' );
document.dispatchEvent( new KeyboardEvent( 'keydown', { key: 'Backspace' } ) );
check( measureReadout( context ).points.length === 1, 'Backspace removes the last point' );
document.dispatchEvent( new KeyboardEvent( 'keydown', { key: 'Escape' } ) );
check( measureReadout( context ).points.length === 0, 'Escape removes all points' );
