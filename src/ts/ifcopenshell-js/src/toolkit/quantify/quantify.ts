// This file was generated with the assistance of an AI coding tool.
//
// ifc5d.qto of Python: the IfcOpenShell calculator, without the Blender one.

import { type EntityInstance, type File, schemaByName } from '../../core.js';
import { addQto, editQto } from '../../api/pset/index.js';
import { Dimensionality, Iterator, Settings, createShape } from '../../geom/index.js';
import { getElementMassDensity, getPredefinedType, getPset, getType, hasOpenings } from '../../util/element.js';
import { getContext, getRepresentation } from '../../util/representation.js';
import { filterElements } from '../../util/selector.js';
import { getArea, getBottomElevation, getFootprintArea, getFootprintPerimeter, getMaxSideArea, getMaxXy, getMaxXyz, getMinXyz, getOuterSurfaceArea, getSideArea, getTopArea, getTopElevation, getVolume, getX, getY, getZ } from '../../util/shape.js';
import { calculateUnitScale, convert, getProjectUnit, getUnitScale } from '../../util/unit.js';
import { loadedKernel } from '../shared/kernel.js';

export type Measure = 'IfcLengthMeasure' | 'IfcAreaMeasure' | 'IfcVolumeMeasure' | 'IfcMassMeasure';

/** The triangles of an element, in metres, in the frame of its placement. */
type Geometry = ReturnType<NonNullable<ReturnType<Iterator[ 'getAsTriangulationElement' ]>>[ 'geometry' ]>;

const bodyOf = ( element: EntityInstance ): EntityInstance | null => getRepresentation( element, 'Model', { subcontext: 'Body', targetView: 'MODEL_VIEW' } );

/** The length of a duct, a pipe or a cable, in the unit of the project. */
function segmentLength( _: Geometry, element: EntityInstance ): number | null {

	const items: EntityInstance[] = bodyOf( element )?.Items ?? [];
	const [ solid ] = items;
	if ( items.length !== 1 || ! solid.isA( 'IfcExtrudedAreaSolid' ) ) return null;
	const profile: EntityInstance = solid.SweptArea;
	// Revit does not always extrude along the segment, so a rectangle may not be its section
	if ( profile.isA( 'IfcRectangleProfileDef' ) ) return Math.max( profile.XDim, profile.YDim, solid.Depth );
	if ( profile.isA( 'IfcParameterizedProfileDef' ) ) return solid.Depth;
	const settings = new Settings();
	settings.set( 'dimensionality', Dimensionality.CURVES_SURFACES_AND_SOLIDS );
	try {

		const area = createShape( settings, profile, undefined, loadedKernel() );
		const scale = calculateUnitScale( element.file()! );
		return Math.max( getX( area ) / scale, getY( area ) / scale, solid.Depth );

	} catch {

		return null;

	}

}

/** The mass of the profiles by their lengths, or else the volume by the density of the material. */
function weight( geometry: Geometry, element: EntityInstance ): number | null {

	const body = hasOpenings( element ) ? null : bodyOf( element );
	if ( body ) {

		const solids: EntityInstance[] = body.Items;
		const masses = solids.map( ( solid ) => ( solid.isA( 'IfcExtrudedAreaSolid' ) ? getPset( solid.SweptArea, 'Pset_ProfileMechanical', { prop: 'MassPerLength' } ) : null ) );
		if ( masses.every( ( mass ) => typeof mass === 'number' ) ) return masses.reduce( ( sum, mass, i ) => sum + mass * solids[ i ].Depth, 0 );

	}

	const density = getElementMassDensity( element );
	return density == null ? null : getVolume( geometry ) * density;

}

/** An opening in a slab, which is thinner than it is wide. An opening in a wall has its depth along Y. */
const isFlat = ( geometry: Geometry ): boolean => getZ( geometry ) < Math.min( getX( geometry ), getY( geometry ) );
/** A footing whose length is along Z, as that of a beam. The others lie on the XY plane. */
const isStrip = ( element: EntityInstance ): boolean => [ 'STRIP_FOOTING', 'FOOTING_BEAM' ].includes( getPredefinedType( element ) ?? '' );
/** A covering of a wall, whose type has its layers along Y. */
function isOnWall( element: EntityInstance ): boolean {

	const type = getType( element );
	return !! type && getPset( type, 'EPset_Parametric', { prop: 'LayerSetDirection' } ) === 'AXIS2';

}

const FUNCTIONS = {
	get_x: [ 'IfcLengthMeasure', getX ],
	get_y: [ 'IfcLengthMeasure', getY ],
	get_z: [ 'IfcLengthMeasure', getZ ],
	get_max_xy: [ 'IfcLengthMeasure', getMaxXy ],
	get_max_xyz: [ 'IfcLengthMeasure', getMaxXyz ],
	get_min_xyz: [ 'IfcLengthMeasure', getMinXyz ],
	get_top_elevation: [ 'IfcLengthMeasure', getTopElevation ],
	get_bottom_elevation: [ 'IfcLengthMeasure', getBottomElevation ],
	get_footprint_perimeter: [ 'IfcLengthMeasure', getFootprintPerimeter ],
	get_segment_length: [ 'IfcLengthMeasure', segmentLength ],
	get_opening_width: [ 'IfcLengthMeasure', getX ],
	get_opening_height: [ 'IfcLengthMeasure', ( geometry ) => ( isFlat( geometry ) ? Math.min( getX( geometry ), getY( geometry ) ) : getZ( geometry ) ) ],
	get_opening_depth: [ 'IfcLengthMeasure', ( geometry ) => ( isFlat( geometry ) ? getZ( geometry ) : getY( geometry ) ) ],
	get_footing_length: [ 'IfcLengthMeasure', ( geometry, element ) => ( isStrip( element ) ? getZ( geometry ) : getMaxXy( geometry ) ) ],
	get_footing_width: [ 'IfcLengthMeasure', ( geometry, element ) => ( isStrip( element ) ? getX( geometry ) : Math.min( getX( geometry ), getY( geometry ) ) ) ],
	get_footing_height: [ 'IfcLengthMeasure', ( geometry, element ) => ( isStrip( element ) ? getY( geometry ) : getZ( geometry ) ) ],
	get_covering_width: [ 'IfcLengthMeasure', ( geometry, element ) => ( isOnWall( element ) ? getY( geometry ) : getZ( geometry ) ) ],
	get_area: [ 'IfcAreaMeasure', getArea ],
	get_covering_area: [ 'IfcAreaMeasure', ( geometry, element ) => ( isOnWall( element ) ? getSideArea( geometry ) : getFootprintArea( geometry ) ) ],
	get_footprint_area: [ 'IfcAreaMeasure', ( geometry ) => getFootprintArea( geometry ) ],
	get_max_side_area: [ 'IfcAreaMeasure', getMaxSideArea ],
	get_outer_surface_area: [ 'IfcAreaMeasure', getOuterSurfaceArea ],
	get_side_area: [ 'IfcAreaMeasure', ( geometry ) => getSideArea( geometry ) ],
	get_opening_area: [ 'IfcAreaMeasure', ( geometry ) => ( isFlat( geometry ) ? getFootprintArea( geometry ) : getSideArea( geometry ) ) ],
	get_top_area: [ 'IfcAreaMeasure', getTopArea ],
	get_volume: [ 'IfcVolumeMeasure', getVolume ],
	get_weight: [ 'IfcMassMeasure', weight ],
} satisfies Record<string, [ Measure, ( geometry: Geometry, element: EntityInstance ) => number | null ]>;

/** A function of an element, before (gross) or after (net) its openings are cut. */
export type Formula = `${ 'gross' | 'net' }_${ keyof typeof FUNCTIONS }`;

/** Which quantities to calculate: calculator → IFC class or selector query → quantity set → quantity → formula. This is the JSON format of ifc5d. */
export interface Rules {
	name?: string;
	description?: string;
	calculators: { IfcOpenShell: Record<string, Record<string, Record<string, Formula | null>>> };
}

/** The quantities of each element, in the units of the project: quantity set → quantity → value. */
export type Quantities = Map<EntityInstance, Record<string, Record<string, number>>>;

const functionOf = ( formula: string ) => ( /^(gross|net)_/.test( formula ) ? FUNCTIONS[ formula.replace( /^(gross|net)_/, '' ) as keyof typeof FUNCTIONS ] : undefined );

/** Adds the quantities of some elements to the results. */
function calculate( file: File, elements: EntityInstance[], qtos: Record<string, Record<string, Formula | null>>, results: Quantities ): void {

	const converter = ( type: string, si: string ) => {

		const unit = getProjectUnit( file, type );
		if ( ! unit ) return ( value: number ) => value;
		const [ prefix, name ]: string[] = [ 'Prefix' in unit ? unit.Prefix : '', unit.Name ];
		return ( value: number ) => convert( value, '', si, prefix, name );

	};
	const converters = {
		IfcLengthMeasure: converter( 'LENGTHUNIT', 'METRE' ),
		IfcAreaMeasure: converter( 'AREAUNIT', 'SQUARE_METRE' ),
		IfcVolumeMeasure: converter( 'VOLUMEUNIT', 'CUBIC_METRE' ),
		IfcMassMeasure: ( value: number ) => value, // Python does not convert it
	};
	const formulas = Object.entries( qtos ).flatMap( ( [ qto, quantities ] ) => Object.entries( quantities ).flatMap( ( [ quantity, formula ] ) => {

		if ( ! formula ) return [];
		const found = functionOf( formula );
		if ( ! found ) console.warn( `Unexpected formula: '${ formula }' (${ qto }.${ quantity }).` );
		return found ? [ { qto, quantity, formula, measure: found[ 0 ], run: found[ 1 ] } ] : [];

	} ) );
	const geometryLibrary = loadedKernel();
	const { types = [], products = [] } = Object.groupBy( elements, ( element ) => ( element.isA( 'IfcTypeProduct' ) ? 'types' : 'products' ) );

	for ( const kind of [ 'gross_', 'net_' ] ) {

		const wanted = formulas.filter( ( { formula } ) => formula.startsWith( kind ) );
		if ( ! wanted.length ) continue;
		const settings = new Settings();
		if ( kind === 'gross_' ) settings.set( 'disable-opening-subtractions', true );

		const read = ( element: EntityInstance, geometry: Geometry ) => {

			const found = results.get( element ) ?? {};
			results.set( element, found );
			for ( const { qto, quantity, formula, measure, run } of wanted ) {

				found[ qto ] ??= {};
				const value = run( geometry, element );
				if ( value !== null ) found[ qto ][ quantity ] = formula.endsWith( 'get_segment_length' ) ? value : converters[ measure ]( value );

			}

		};

		// the iterator gives products only
		const body = types.length ? getContext( file, 'Model', { subcontext: 'Body', targetView: 'MODEL_VIEW' } ) : null;
		for ( const type of types ) {

			const representation = body && getRepresentation( type, body );
			if ( representation ) read( type, createShape( settings, representation, undefined, geometryLibrary ) as Geometry );

		}

		if ( ! products.length ) continue;
		const iterator = new Iterator( settings, file, { include: products.map( ( product ) => product.id() ), geometryLibrary } );
		if ( iterator.initialize() ) do {

			const shape = iterator.get()!;
			const triangles = shape.asTriangulationElement()!;
			const geometry = triangles.geometry();
			read( file.byId( shape.id() ), geometry );
			// the garbage collector frees nothing before the loop ends
			for ( const part of [ geometry, triangles, shape ] ) part.destroy();

		} while ( iterator.next() );
		iterator.dispose();

	}

}

/**
 * The quantities of elements and types by some rules, from their geometry.
 * It writes nothing: see editQtos(). An element without a body has no
 * quantities. Load a geometry kernel before.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { IFC4QtoBaseQuantities, quantify } from 'ifcopenshell/toolkit/quantify';
 *
 * const ifc = open( await readFile( 'house.ifc' ) );
 * const results = quantify( ifc, ifc.byType( 'IfcWall' ), IFC4QtoBaseQuantities );
 * for ( const [ wall, qtos ] of results ) console.log( wall.Name, qtos.Qto_WallBaseQuantities.NetVolume );
 * ```
 */
export function quantify( file: File, elements: Iterable<EntityInstance>, rules: Rules ): Quantities {

	const results: Quantities = new Map();
	const chosen = new Set( elements );
	const queries = Object.entries( rules.calculators.IfcOpenShell );
	const classes = new Set( schemaByName( file.schemaIdentifier() )!.entities().map( ( entity ) => entity.name().toLowerCase() ) );
	if ( queries.every( ( [ query ] ) => classes.has( query.toLowerCase() ) ) ) {

		const byClass = new Map( queries.map( ( [ query, qtos ] ) => [ query.toLowerCase(), qtos ] ) );
		for ( const group of Map.groupBy( chosen, ( element ) => element.isA() ).values() )
			for ( let ifcClass = group[ 0 ].declaration().asEntity(); ifcClass; ifcClass = ifcClass.supertype() ) {

				const qtos = byClass.get( ifcClass.name().toLowerCase() );
				if ( qtos ) calculate( file, group, qtos, results );

			}

		return results;

	}

	for ( const [ query, qtos ] of queries ) {

		const found = classes.has( query.toLowerCase() ) ? file.byType( query ).filter( ( element ) => chosen.has( element ) ) : [ ...filterElements( file, query, { elements: chosen } ) ];
		if ( found.length ) calculate( file, found, qtos, results );

	}

	return results;

}

/**
 * The measure class of each quantity of some rules: quantity set → quantity → measure.
 *
 * @example
 * ```ts
 * import { IFC4QtoBaseQuantities, getQuantityMeasures } from 'ifcopenshell/toolkit/quantify';
 *
 * console.log( getQuantityMeasures( IFC4QtoBaseQuantities ).Qto_WallBaseQuantities.Length );   // 'IfcLengthMeasure'
 * ```
 */
export function getQuantityMeasures( rules: Rules ): Record<string, Record<string, Measure>> {

	const measures: Record<string, Record<string, Measure>> = {};
	for ( const qtos of Object.values( rules.calculators.IfcOpenShell ) )
		for ( const [ qto, quantities ] of Object.entries( qtos ) )
			for ( const [ quantity, formula ] of Object.entries( quantities ) ) {

				const found = formula && functionOf( formula );
				if ( found ) ( measures[ qto ] ??= {} )[ quantity ] = found[ 0 ];

			}

	return measures;

}

/**
 * Writes the results of quantify() into the quantity sets of the elements. A
 * quantity that has a unit of its own keeps it, and its value is converted
 * to it. The others are in the units of the project, or in the
 * `targetUnits` by measure, which need the `rules` of the results.
 *
 * @example
 * ```ts
 * import { readFile, writeFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { IFC4QtoBaseQuantities, editQtos, quantify } from 'ifcopenshell/toolkit/quantify';
 *
 * const ifc = open( await readFile( 'house.ifc' ) );
 * editQtos( ifc, quantify( ifc, ifc.byType( 'IfcElement' ), IFC4QtoBaseQuantities ) );
 * await writeFile( 'house.ifc', ifc.toString() );
 * ```
 */
export function editQtos( file: File, results: Quantities, { targetUnits, rules }: { targetUnits?: Partial<Record<Measure, EntityInstance>>, rules?: Rules } = {} ): void {

	const measures = targetUnits && rules ? getQuantityMeasures( rules ) : {};
	for ( const [ element, qtos ] of results ) for ( const [ name, quantities ] of Object.entries( qtos ) ) {

		const known = getPset( element, name, { shouldInherit: false } );
		const qto = known ? file.byId( known.id ) : addQto( file, element, name );
		const existing = new Map( ( qto.Quantities as EntityInstance[] | null ?? [] ).map( ( quantity ) => [ quantity.Name as string, quantity ] ) );
		const added = Object.keys( quantities ).filter( ( quantity ) => ! existing.has( quantity ) );
		const values = Object.entries( quantities ).map( ( [ quantity, value ] ) => {

			const old = existing.get( quantity );
			const unit: EntityInstance | undefined = ( old?.isA( 'IfcPhysicalSimpleQuantity' ) ? old.Unit : null ) ?? targetUnits?.[ measures[ name ]?.[ quantity ] ];
			if ( ! unit ) return [ quantity, value ];
			// a project without a unit has the value in SI
			const from = getProjectUnit( file, unit.UnitType );
			return [ quantity, { NominalValue: value * ( from ? getUnitScale( from ) : 1 ) / getUnitScale( unit ), Unit: unit } ];

		} );
		// editQto() makes a count of a new quantity that is a whole number, as an int is in Python: a fraction first makes a length, an area…
		editQto( file, qto, { properties: Object.fromEntries( added.map( ( quantity ) => [ quantity, 0.5 ] ) ) } );
		editQto( file, qto, { properties: Object.fromEntries( values ) } );

	}

}
