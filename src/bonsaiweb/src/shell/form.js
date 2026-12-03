// This file was generated with the assistance of an AI coding tool.
//
// The form pieces the built-in panels share: a row, a labelled control with
// a tooltip, and the origin fields (x, y, z and the angle to north) of the
// Project and Georeferencing panels. tests/layers.test.mjs refuses a copy in
// another panel.

import { InputNumber, StackPanel, Text, Tooltip } from '@aeco-dev/gui';

export function row( ...children ) {

	return new StackPanel( { isVertical: false } )
		.gap( '0.5rem' )
		.setStyle( 'alignItems', [ 'center' ] )
		.setStyle( 'flexWrap', [ 'wrap' ] )
		.add( ...children );

}

export function hint( control, text ) {

	new Tooltip( text ).attachTo( control );
	return control;

}

// A caption above a control. The tooltip is attached once, also when the
// same control is labelled again.
export function labeled( label, control, tip ) {

	const caption = new Text( label );
	caption.setStyle( 'fontSize', [ '0.7rem' ] );
	if ( tip && ! control._hinted ) {

		hint( control, tip );
		control._hinted = true;

	}

	return new StackPanel( { isVertical: true } )
		.gap( '0.15rem' )
		.setStyle( 'flex', [ '1' ] )
		.setStyle( 'minWidth', [ '4.25rem' ] )
		.add( caption, control );

}

function numberField( precision, nudge, width ) {

	const input = new InputNumber( 0 ).setPrecision( precision ).setStep( 1 ).setNudge( nudge );
	input.setValue( 0 );
	input.setStyle( 'width', [ width ] );
	return input;

}

// x, y, z and north. `hold` is true while the user types, so a redraw from
// the state does not overwrite the field being edited.
export function originFields( onEdit ) {

	const fields = {
		x: numberField( 4, 0.01, '100%' ),
		y: numberField( 4, 0.01, '100%' ),
		z: numberField( 4, 0.01, '100%' ),
		north: numberField( 2, 0.1, '6rem' ),
		hold: false,
		seed: '',
	};
	for ( const input of [ fields.x, fields.y, fields.z, fields.north ] ) {

		input.dom.addEventListener( 'input', () => {

			fields.hold = true;
			onEdit( fields );

		} );
		input.onChange( () => onEdit( fields ) );

	}

	return fields;

}

// What the fields hold as typed: { xyz, rzDeg }, or null while one is not
// yet a number.
export function readLive( fields ) {

	const nums = [ fields.x, fields.y, fields.z, fields.north ].map( ( input ) => {

		const raw = input.dom.value.trim();
		if ( raw === '' || raw === '-' || raw === '.' || raw === '-.' ) return null;
		const n = Number( raw );
		return Number.isFinite( n ) ? n : null;

	} );
	if ( nums.some( ( n ) => n == null ) ) return null;
	return { xyz: nums.slice( 0, 3 ), rzDeg: nums[ 3 ] };

}
