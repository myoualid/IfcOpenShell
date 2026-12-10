// This file was generated with the assistance of an AI coding tool.
//
// The survey point dialog: the false origin of the federation (x, y, z and
// grid north), its unit, and whether each model has a map conversion.
// Typing the fields moves the survey marker; models stay where they are.

import { column, dialog, dropdown, field, iconButton, row, text } from '@aeco-dev/gui';
import { setGeoreference, setUnits } from '../../view/scene.js';
import { engineModel, whenSettled } from '../../engine/engine.js';
import type { Vec3 } from '../../context/types.js';
import { definePanel } from '../plugins.js';
import { fillOrigin, originFields, readOrigin } from './form.js';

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
	dialog: { title: 'Survey point', icon: 'my_location', width: '22rem' },
	mount( { context, run, watch, onCleanup } ) {

		const viewer = () => context.engine?.viewer ?? null;
		const state = { baseline: null as Origin | null, applying: false };
		const lines = { survey: text( 'Survey point  —' ), world: text( 'World origin  —' ), marker: text( 'False origin  —' ), georef: text( 'Load a model to read its map conversion.' ) };
		for ( const line of Object.values( lines ) ) line.style.whiteSpace = 'pre-wrap';
		const unit = dropdown( UNITS, undefined, ( value ) => {

			const [ name = 'METRE', prefix = '' ] = value.split( '|' );
			void run( setUnits, { name, prefix } );
			syncSurvey();

		} );
		unit.title = 'Federation unit. Changing the unit does not convert the numbers; it changes what a number means.';
		unit.ariaLabel = 'federation unit';

		const paintSurvey = ( origin: Origin ): void => {

			const symbol = origin.unit || 'm';
			const magnitude = Math.hypot( ...origin.xyz );
			const how = origin.explicit ? 'set by you' : magnitude > 1e-4 || Math.abs( origin.rzDeg ) > 1e-3 ? 'guessed from the first model' : 'no shift yet';
			lines.survey.textContent = `Survey point  ${ ( viewer()?.surveyPoint() ?? [ 0, 0, 0 ] ).map( formatCoordinate ).join( ', ' ) } m`;
			lines.world.textContent = `World origin  ${ ( viewer()?.worldOrigin() ?? [ 0, 0, 0 ] ).map( formatCoordinate ).join( ', ' ) } m`;
			lines.marker.textContent = `False origin  ${ origin.xyz.map( formatCoordinate ).join( ', ' ) } ${ symbol }  ·  grid north ${ origin.rzDeg.toFixed( 2 ) }°  ·  ${ how }`;

		};

		const apply = (): void => {

			const pose = state.applying ? null : readOrigin( fields );
			if ( ! pose ) return;
			fields.hold = true;
			void run( setGeoreference, pose );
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
			if ( key && ! unit.matches( ':focus' ) ) unit.value = key;

		};

		const paintGeoref = (): void => {

			const engine = context.engine;
			const models = context.models;
			if ( ! models.length || ! engine ) {

				lines.georef.textContent = 'Load a model to read its map conversion.';
				return;

			}

			lines.georef.textContent = models.map( ( model ) => {

				const sourceId = engineModel( engine, model.id )?.sourceId;
				const georef = sourceId == null ? null : viewer()?.getModelGeoref( sourceId ) as { hasCoordinateOperation?: boolean } | null;
				const name = context.federation.models.find( ( entry ) => entry.id === model.id )?.displayName || model.name;
				return `${ name }: ${ ! georef ? 'still loading' : georef.hasCoordinateOperation ? 'map conversion' : 'no map conversion' }`;

			} ).join( '\n' );

		};

		const refresh = (): void => {

			syncSurvey();
			paintGeoref();

		};

		const reset = (): void => {

			const origin = state.baseline ?? viewer()?.getFalseOrigin();
			if ( ! origin ) return;
			state.applying = true;
			void run( setGeoreference, { xyz: origin.xyz, rzDeg: origin.rzDeg } );
			fields.hold = false;
			fields.seed = '';
			state.applying = false;
			syncSurvey();

		};

		const help = dialog( { title: 'Survey point', icon: 'help', width: '18rem' }, text( 'X, Y, Z and grid north are the survey marker in the world. Typing them moves the marker. Models stay where they are. A model’s own X, Y, Z and grid north place that model in the same world, about this survey point. Reset puts the marker back where it was when the model was loaded.' ) );

		// The origin and unit are saved; the viewer draws them and the dialog
		// reads it once it has. An undo or a context opened replaces the fields.
		watch( ( p ) => [ p.models, p.federation.origin, p.federation.unit ] as const, ( next, previous ) => {

			if ( previous && ( next[ 1 ] !== previous[ 1 ] || next[ 2 ] !== previous[ 2 ] ) && ! sameOrigin( readOrigin( fields ), next[ 1 ] ) ) fields.hold = false;
			void ( context.engine ? whenSettled( context.engine ) : Promise.resolve() ).then( refresh );

		}, { immediate: true } );

		const root = column(
			row( iconButton( 'sync', 'Reset survey point', reset ), iconButton( 'help', 'Help', () => help.toggle() ) ),
			lines.survey,
			lines.world,
			lines.marker,
			lines.georef,
			unit,
			row(
				field( 'X', fields.x, 'Survey marker X in the world. Does not move models.' ),
				field( 'Y', fields.y, 'Survey marker Y in the world. Does not move models.' ),
				field( 'Z', fields.z, 'Survey marker Z in the world. Does not move models.' ),
			),
			field( 'Grid north °', fields.north, 'Grid north of the survey point, in degrees. Turns the drawing frame, not the models.' ),
		);
		onCleanup( () => help.remove() );
		return { root, shown: refresh };

	},
} );
