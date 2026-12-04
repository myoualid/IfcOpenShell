// This file was generated with the assistance of an AI coding tool.
//
// The survey point dialog: the false origin of the federation (x, y, z and
// grid north), its unit, and whether each model has a map conversion.
// Typing the fields moves the survey marker; models stay where they are.

import { sceneSetGeoreference, sceneSetUnits } from '../../operations/scene.js';
import { engineModel, whenSettled } from '../../engine/engine.js';
import type { Vec3 } from '../../project/types.js';
import { definePanel } from '../plugins.js';
import { fillOrigin, hint, iconButton, labeled, originFields, readOrigin, row } from './form.js';
import { FloatingDialog, InputDropdown, Operator, StackPanel, Text } from '../gui.js';

const UNITS: Record<string, string> = {
	'METRE|': 'metre',
	'METRE|MILLI': 'millimetre',
	'METRE|CENTI': 'centimetre',
	'foot|': 'foot',
	'inch|': 'inch',
};

// The viewer names the unit of the false origin by its symbol.
const UNIT_BY_SYMBOL: Record<string, string> = { m: 'METRE|', mm: 'METRE|MILLI', cm: 'METRE|CENTI', ft: 'foot|', in: 'inch|' };

export function formatCoordinate( n: number ): string {

	if ( ! Number.isFinite( n ) ) return '—';
	const abs = Math.abs( n );
	return n.toFixed( abs >= 1000 ? 2 : abs >= 10 ? 3 : 4 );

}

interface Origin {
	xyz: Vec3;
	rzDeg: number;
	unit?: string;
	explicit?: boolean;
}

const sameOrigin = ( a: { xyz: Vec3, rzDeg: number } | null, b: { xyz: Vec3, rzDeg: number } | null ): boolean => Boolean( a && b ) && a!.xyz.every( ( value, i ) => Math.abs( value - b!.xyz[ i ]! ) < 1e-6 ) && Math.abs( a!.rzDeg - b!.rzDeg ) < 1e-6;

export default definePanel( {
	id: 'georeferencing',
	dialog: { title: 'Survey point', icon: 'my_location', width: '22rem', ribbonButton: 'RB_SurveyPoint' },
	mount( { project, run, watch } ) {

		const viewer = () => project.engine?.viewer ?? null;
		const state = { baseline: null as Origin | null, applying: false };
		const lines = { survey: new Text( 'Survey point  —' ), world: new Text( 'World origin  —' ), marker: new Text( 'False origin  —' ), georef: new Text( 'Load a model to read its map conversion.' ) };
		for ( const line of Object.values( lines ) ) line.setStyle( 'whiteSpace', [ 'pre-wrap' ] );
		const unit = hint( new InputDropdown(), 'Federation unit. Changing the unit does not convert the numbers; it changes what a number means.' );
		unit.setOptions( UNITS );
		unit.dom.setAttribute( 'aria-label', 'federation unit' );

		const paintSurvey = ( origin: Origin ): void => {

			const symbol = origin.unit || 'm';
			const magnitude = Math.hypot( ...origin.xyz );
			const how = origin.explicit ? 'set by you' : magnitude > 1e-4 || Math.abs( origin.rzDeg ) > 1e-3 ? 'guessed from the first model' : 'no shift yet';
			lines.survey.setValue( `Survey point  ${ ( viewer()?.surveyPoint() ?? [ 0, 0, 0 ] ).map( formatCoordinate ).join( ', ' ) } m` );
			lines.world.setValue( `World origin  ${ ( viewer()?.worldOrigin() ?? [ 0, 0, 0 ] ).map( formatCoordinate ).join( ', ' ) } m` );
			lines.marker.setValue( `False origin  ${ origin.xyz.map( formatCoordinate ).join( ', ' ) } ${ symbol }  ·  grid north ${ origin.rzDeg.toFixed( 2 ) }°  ·  ${ how }` );

		};

		const apply = (): void => {

			const pose = state.applying ? null : readOrigin( fields );
			if ( ! pose ) return;
			fields.hold = true;
			void run( sceneSetGeoreference, pose );
			paintSurvey( { ...pose, explicit: true, unit: viewer()?.getFalseOrigin()?.unit } );

		};

		const fields = originFields( apply );

		const syncSurvey = (): void => {

			const origin = viewer()?.getFalseOrigin();
			if ( ! origin ) return;
			if ( ! fields.hold ) {

				state.baseline = { xyz: [ ...origin.xyz ], rzDeg: origin.rzDeg };
				const seed = `${ origin.xyz.join( ',' ) }|${ origin.rzDeg }|${ origin.explicit }`;
				if ( seed !== fields.seed ) {

					fields.seed = seed;
					fillOrigin( fields, origin.xyz, origin.rzDeg );

				}

			}

			paintSurvey( origin );
			const key = UNIT_BY_SYMBOL[ origin.unit ?? '' ];
			if ( key && ! unit.dom.matches( ':focus' ) ) unit.setValue( key );

		};

		const paintGeoref = (): void => {

			const engine = project.engine;
			const models = project.current.models;
			if ( ! models.length || ! engine ) {

				lines.georef.setValue( 'Load a model to read its map conversion.' );
				return;

			}

			lines.georef.setValue( models.map( ( model ) => {

				const sourceId = engineModel( engine, model.id )?.sourceId;
				const georef = sourceId == null ? null : viewer()?.getModelGeoref( sourceId ) as { hasCoordinateOperation?: boolean } | null;
				const name = project.saved.federation.models.find( ( entry ) => entry.id === model.id )?.displayName || model.name;
				return `${ name }: ${ ! georef ? 'still loading' : georef.hasCoordinateOperation ? 'map conversion' : 'no map conversion' }`;

			} ).join( '\n' ) );

		};

		const refresh = (): void => {

			syncSurvey();
			paintGeoref();

		};

		const reset = (): void => {

			const origin = state.baseline ?? viewer()?.getFalseOrigin();
			if ( ! origin ) return;
			state.applying = true;
			void run( sceneSetGeoreference, { xyz: origin.xyz, rzDeg: origin.rzDeg } );
			fields.hold = false;
			fields.seed = '';
			state.applying = false;
			syncSurvey();

		};

		unit.onChange( () => {

			const [ name = 'METRE', prefix = '' ] = unit.getValue().split( '|' );
			void run( sceneSetUnits, { name, prefix } );
			syncSurvey();

		} );

		const help = new FloatingDialog( { title: 'Survey point', icon: 'help', panelStyles: { width: '18rem' } } );
		help.content( new StackPanel( { isVertical: true } ).gap( '0.5rem' ).add( new Text( 'X, Y, Z and grid north are the survey marker in the world. Typing them moves the marker. Models stay where they are. A model’s own X, Y, Z and grid north place that model in the same world, about this survey point. Reset puts the marker back where it was when the model was loaded.' ) ) );

		// The origin and unit are saved; the viewer draws them and the dialog
		// reads it once it has. An undo or a project opened replaces the fields.
		watch( ( p ) => [ p.current.models, p.saved.federation.origin, p.saved.federation.unit ] as const, ( next, previous ) => {

			if ( previous && ( next[ 1 ] !== previous[ 1 ] || next[ 2 ] !== previous[ 2 ] ) && ! sameOrigin( readOrigin( fields ), next[ 1 ] ) ) fields.hold = false;
			void ( project.engine ? whenSettled( project.engine ) : Promise.resolve() ).then( refresh );

		}, { immediate: true } );

		const root = new StackPanel( { isVertical: true } ).gap( '0.5rem' ).add(
			row( iconButton( new Operator( 'sync' ), 'Reset survey point', reset ), iconButton( new Operator( 'help' ), 'Help', () => void help.toggle() ) ),
			lines.survey,
			lines.world,
			lines.marker,
			lines.georef,
			unit,
			row(
				labeled( 'X', fields.x, 'Survey marker X in the world. Does not move models.' ),
				labeled( 'Y', fields.y, 'Survey marker Y in the world. Does not move models.' ),
				labeled( 'Z', fields.z, 'Survey marker Z in the world. Does not move models.' ),
			),
			labeled( 'Grid north °', fields.north, 'Grid north of the survey point, in degrees. Turns the drawing frame, not the models.' ),
		);
		return { root, shown: refresh };

	},
} );
