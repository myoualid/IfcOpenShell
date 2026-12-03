// This file was generated with the assistance of an AI coding tool.

import {
	FloatingDialog,
	InputDropdown,
	Operator as IconButton,
	StackPanel,
	Text,
} from '@aeco-dev/gui';

import { hint, labeled, originFields, readLive, row } from '../../shell/form.js';
import { DialogPanel } from '../../shell/panel.js';


const FEDERATION_UNITS = {
	'METRE|': 'metre',
	'METRE|MILLI': 'millimetre',
	'METRE|CENTI': 'centimetre',
	'foot|': 'foot',
	'inch|': 'inch',
};

const UNIT_BY_LABEL = {
	m: 'METRE|',
	mm: 'METRE|MILLI',
	cm: 'METRE|CENTI',
	ft: 'foot|',
	in: 'inch|',
};

function fmtCoord( n ) {

	if ( ! Number.isFinite( n ) ) return '—';
	const abs = Math.abs( n );
	const digits = abs >= 1000 ? 2 : abs >= 10 ? 3 : 4;
	return n.toFixed( digits );

}

function helpButton( dialog ) {

	const button = new IconButton( 'help' );
	button.setTooltip( 'Help' );
	button.dom.addEventListener( 'click', ( event ) => {

		event.preventDefault();
		event.stopPropagation();
		if ( dialog.isActive ) dialog.hide();
		else dialog.show();

	} );
	return button;

}

// The fields already show this origin (to the precision typed).
function sameOrigin( fields, origin ) {

	if ( ! fields || ! origin ) return false;
	const close = ( a, b ) => Math.abs( a - b ) < 1e-6;
	return fields.xyz.every( ( value, index ) => close( value, origin.xyz[ index ] ) ) && close( fields.rzDeg, origin.rzDeg );

}

function originSeed( origin ) {

	return `${ origin.xyz.join( ',' ) }|${ origin.rzDeg }|${ origin.explicit }`;

}

function writeOrigin( fields, origin ) {

	const seed = originSeed( origin );
	if ( fields.hold || seed === fields.seed ) return;
	fields.seed = seed;
	fields.x.setValue( origin.xyz[ 0 ] );
	fields.y.setValue( origin.xyz[ 1 ] );
	fields.z.setValue( origin.xyz[ 2 ] );
	fields.north.setValue( origin.rzDeg );

}

class GeoreferencingPanelUI extends DialogPanel {

	static ribbonButton = 'RB_SurveyPoint';

	static id = 'georeferencing';

	constructor( options ) {

		super( options );
		this._baseline = null;
		this._applying = false;
		this._survey = originFields( () => this._applySurvey() );
		this._unit = hint( new InputDropdown(), 'Federation unit. Changing the unit does not convert the numbers; it changes what a number means.' );
		this._unit.setOptions( FEDERATION_UNITS );
		this._unit.dom.setAttribute( 'aria-label', 'federation unit' );
		this._surveyPoint = new Text( 'Survey point  —' );
		this._worldOrigin = new Text( 'World origin  —' );
		this._marker = new Text( 'False origin  —' );
		this._georef = new Text( 'Load a model to read its map conversion.' );
		for ( const line of [ this._surveyPoint, this._worldOrigin, this._marker, this._georef ] ) {

			line.setStyle( 'whiteSpace', [ 'pre-wrap' ] );

		}

		this._unit.onChange( () => this._setUnit() );

		const surveyHelp = new FloatingDialog( {
			title: 'Survey point',
			icon: 'help',
			panelStyles: { width: '18rem' },
		} );
		surveyHelp.content( new StackPanel( { isVertical: true } ).gap( '0.5rem' ).add(
			new Text( 'X, Y, Z and grid north are the survey marker in the world. Typing them moves the marker. Models stay where they are. A model’s own X, Y, Z and grid north place that model in the same world, about this survey point. Sync puts the marker back where it was when the model was loaded.' ),
		) );

		const sync = new IconButton( 'sync' ).setTooltip( 'Reset survey point' );
		sync.setStyle( 'cursor', [ 'pointer' ] );
		sync.dom.addEventListener( 'click', ( event ) => {

			event.preventDefault();
			event.stopPropagation();
			this._reset();

		} );

		this.dialog = new FloatingDialog( {
			title: 'Survey point',
			icon: 'my_location',
			panelStyles: { width: '22rem' },
		} );
		this.dialog.content( new StackPanel( { isVertical: true } )
			.gap( '0.5rem' )
			.add(
				row( sync, helpButton( surveyHelp ) ),
				this._surveyPoint,
				this._worldOrigin,
				this._marker,
				this._georef,
				this._unit,
				row(
					labeled( 'X', this._survey.x, 'Survey marker X in the world. Does not move models.' ),
					labeled( 'Y', this._survey.y, 'Survey marker Y in the world. Does not move models.' ),
					labeled( 'Z', this._survey.z, 'Survey marker Z in the world. Does not move models.' ),
				),
				labeled( 'Grid north °', this._survey.north, 'Grid north of the survey point, in degrees. Turns the drawing frame, not the models.' ),
			) );
		this.useDialog( this.dialog );

		// The false origin and unit are in the document; the viewer draws them,
		// and the panel reads the viewer once it has. An undo or a project
		// opened replaces what the fields hold.
		this.watch( ( state ) => [ state.session.ready, state.session.models, state.doc.project.origin, state.doc.project.unit ], ( next, previous ) => {

			if ( previous && ( next[ 2 ] !== previous[ 2 ] || next[ 3 ] !== previous[ 3 ] ) && ! sameOrigin( readLive( this._survey ), next[ 2 ] ) ) this._survey.hold = false;
			void this.bonsai.tool.Viewer.settled().then( () => this.refresh() );

		}, { immediate: true } );

	}

	refresh() {

		this._syncSurvey();
		this._paintGeoref();

	}

	_syncSurvey() {

		const origin = this.bonsai.tool.Viewer.api()?.getFalseOrigin();
		if ( ! origin ) return;
		if ( ! this._survey.hold ) {

			this._baseline = { xyz: origin.xyz.slice(), rzDeg: origin.rzDeg };
			writeOrigin( this._survey, origin );

		}

		this._paintSurvey( origin );
		if ( ! this._unit.dom.matches( ':focus' ) ) {

			const key = UNIT_BY_LABEL[ origin.unit ];
			if ( key ) this._unit.setValue( key );

		}

	}

	_applySurvey() {

		if ( this._applying ) return;
		const pose = readLive( this._survey );
		if ( ! pose ) return;
		this._survey.hold = true;
		this.run( 'scene.setGeoreference', { origin: pose } );
		this._paintSurvey( { ...pose, explicit: true, unit: this.bonsai.tool.Viewer.api()?.getFalseOrigin()?.unit } );

	}

	_reset() {

		const origin = this._baseline ?? this.bonsai.tool.Viewer.api()?.getFalseOrigin();
		if ( ! origin ) return;
		this._applying = true;
		this.run( 'scene.setGeoreference', { origin: {
			xyz: origin.xyz,
			rzDeg: origin.rzDeg,
		} } );
		this._survey.hold = false;
		this._survey.seed = '';
		this._applying = false;
		this._syncSurvey();

	}

	_paintSurvey( origin ) {

		const unit = origin.unit || 'm';
		const survey = this.bonsai.tool.Viewer.api()?.surveyPoint() ?? [ 0, 0, 0 ];
		const world = this.bonsai.tool.Viewer.api()?.worldOrigin() ?? [ 0, 0, 0 ];

		const mag = Math.hypot( origin.xyz[ 0 ], origin.xyz[ 1 ], origin.xyz[ 2 ] );
		const how = origin.explicit ? 'set by you' :
			( mag > 1e-4 || Math.abs( origin.rzDeg ) > 1e-3 ? 'guessed from the first model' : 'no shift yet' );
		this._surveyPoint.setValue( `Survey point  ${ survey.map( fmtCoord ).join( ', ' ) } m` );
		this._worldOrigin.setValue( `World origin  ${ world.map( fmtCoord ).join( ', ' ) } m` );
		this._marker.setValue(
			`False origin  ${ origin.xyz.map( fmtCoord ).join( ', ' ) } ${ unit }  ·  grid north ${ origin.rzDeg.toFixed( 2 ) }°  ·  ${ how }`,
		);

	}

	_paintGeoref() {

		const models = this.bonsai.tool.Models.list();
		if ( ! models.length ) {

			this._georef.setValue( 'Load a model to read its map conversion.' );
			return;

		}

		const lines = [];
		for ( const entry of models ) {

			const georef = this.bonsai.tool.Viewer.georef( entry.modelId );
			const name = entry.name || entry.modelId;
			if ( ! georef ) {

				lines.push( `${ name }: still loading` );
				continue;

			}

			const map = georef.hasCoordinateOperation ? 'map conversion' : 'no map conversion';
			lines.push( `${ name }: ${ map }` );

		}

		this._georef.setValue( lines.join( '\n' ) );

	}

	_setUnit() {

		const [ name, prefix = '' ] = this._unit.getValue().split( '|' );
		this.run( 'scene.setUnits', { length: { name, prefix } } );
		this._syncSurvey();

	}

}

export default [ GeoreferencingPanelUI ];
