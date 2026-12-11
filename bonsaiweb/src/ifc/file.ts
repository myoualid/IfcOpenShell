// This file was generated with the assistance of an AI coding tool.
//
// A whole IFC file: a blank one, what one holds, and its element
// assemblies.

import * as ifcopenshell from '@aeco-dev/ifcopenshell';
import type { EntityInstance, File } from '@aeco-dev/ifcopenshell';
import { loadSchema } from './runtime.js';
import { asEntities, asEntity, asString } from './values.js';

/** What summarizeFile() gives: an IFC file in names and counts. */
export interface FileSummary {
	schema: string;
	project: string | null;
	products: number;
	/** the 12 most frequent product classes */
	types: Record<string, number>;
}

/**
 * An assembly as IfcViewer.setAssemblies takes it: the assembly and its
 * parts that have no parts of their own, and its sub-assemblies.
 */
export interface Assembly {
	objects: string[];
	children: Assembly[];
}

/** 'window' → 'IfcWindow'; an empty name gives ''. */
export function className( value: unknown ): string {

	const raw = String( value ?? '' ).trim();
	if ( ! raw ) return '';
	return /^ifc/i.test( raw ) ? raw : `Ifc${ raw[ 0 ]!.toUpperCase() }${ raw.slice( 1 ) }`;

}

/**
 * The classes among `types` that are `ifcClass` or a subclass of it, by the
 * IFC4 class tree. A class that IFC4 does not have matches by its name only.
 */
export async function classesOf( ifcClass: string, types: Iterable<string> ): Promise<Set<string>> {

	await loadSchema( 'ifc4' );
	const schema = ifcopenshell.schemaByName( 'IFC4' )!;
	const name = className( ifcClass );
	const found = new Set<string>();
	for ( const type of new Set( types ) ) {

		let match = type.toLowerCase() === name.toLowerCase();
		try {

			match ||= Boolean( schema.declarationByName( type )?.isA( name ) );

		} catch {

			// not an IFC4 class

		}

		if ( match ) found.add( type );

	}

	return found;

}

/**
 * A blank IFC4 file: a project, a site, a building and a storey, with metric
 * units and a model context, so that you can add geometry to it.
 */
export async function blankIfc( name = 'Project' ): Promise<File> {

	await loadSchema( 'ifc4' );
	const file = new ifcopenshell.File( 'IFC4' );
	const named = ( ifcClass: string, entityName: string ) => file.create( ifcClass, { GlobalId: ifcopenshell.guid.new(), Name: entityName } );
	const origin = file.create( 'IfcCartesianPoint', { Coordinates: [ 0, 0, 0 ] } );
	const context = file.create( 'IfcGeometricRepresentationContext', {
		ContextType: 'Model',
		CoordinateSpaceDimension: 3,
		Precision: 1e-5,
		WorldCoordinateSystem: file.create( 'IfcAxis2Placement3D', { Location: origin } ),
	} );
	const units = file.create( 'IfcUnitAssignment', {
		Units: [
			file.create( 'IfcSIUnit', { UnitType: 'LENGTHUNIT', Prefix: 'MILLI', Name: 'METRE' } ),
			file.create( 'IfcSIUnit', { UnitType: 'AREAUNIT', Name: 'SQUARE_METRE' } ),
			file.create( 'IfcSIUnit', { UnitType: 'VOLUMEUNIT', Name: 'CUBIC_METRE' } ),
		],
	} );
	const project = named( 'IfcProject', name );
	project.set( 'RepresentationContexts', [ context ] );
	project.set( 'UnitsInContext', units );
	const aggregate = ( parent: EntityInstance, child: EntityInstance ) => file.create( 'IfcRelAggregates', { GlobalId: ifcopenshell.guid.new(), RelatingObject: parent, RelatedObjects: [ child ] } );
	const site = named( 'IfcSite', 'Site' );
	const building = named( 'IfcBuilding', 'Building' );
	aggregate( project, site );
	aggregate( site, building );
	aggregate( building, named( 'IfcBuildingStorey', 'Ground Floor' ) );
	return file;

}

/** What a file holds, in counts and names. */
export function summarizeFile( file: File ): FileSummary {

	const products = file.byType( 'IfcProduct' );
	const counts: Record<string, number> = {};
	for ( const product of products ) counts[ product.isA() ] = ( counts[ product.isA() ] ?? 0 ) + 1;
	const ranked = Object.entries( counts ).sort( ( a, b ) => b[ 1 ] - a[ 1 ] || a[ 0 ].localeCompare( b[ 0 ] ) );
	const project = file.byType( 'IfcProject' )[ 0 ];
	return {
		schema: file.schemaIdentifier(),
		project: project ? asString( project.get( 'Name' ) ) || null : null,
		products: products.length,
		types: Object.fromEntries( ranked.slice( 0, 12 ) ),
	};

}

/**
 * The element assemblies of a file (an IfcElementAssembly such as a stair
 * or a curtain wall). Spatial decomposition is left out, so a click never
 * selects a whole storey.
 */
export function assemblyTree( file: File ): Assembly[] {

	const parts = new Map<number, EntityInstance[]>();
	const owned = new Set<number>();
	const wholes = new Map<number, EntityInstance>();
	for ( const rel of [ ...file.byType( 'IfcRelAggregates' ), ...file.byType( 'IfcRelNests' ) ] ) {

		const whole = asEntity( rel.get( 'RelatingObject' ) );
		if ( ! whole?.isA( 'IfcElement' ) ) continue;
		for ( const part of asEntities( rel.get( 'RelatedObjects' ) ) ) {

			if ( ! part.isA( 'IfcElement' ) || owned.has( part.id() ) || part.id() === whole.id() ) continue;
			owned.add( part.id() );
			wholes.set( whole.id(), whole );
			if ( ! parts.has( whole.id() ) ) parts.set( whole.id(), [] );
			parts.get( whole.id() )!.push( part );

		}

	}

	const visiting = new Set<number>();
	const node = ( whole: EntityInstance ): Assembly => {

		visiting.add( whole.id() );
		const out: Assembly = { objects: [ asString( whole.get( 'GlobalId' ) ) ], children: [] };
		for ( const part of parts.get( whole.id() ) ?? [] ) {

			if ( parts.has( part.id() ) && ! visiting.has( part.id() ) ) out.children.push( node( part ) );
			else out.objects.push( asString( part.get( 'GlobalId' ) ) );

		}

		visiting.delete( whole.id() );
		return out;

	};

	return [ ...wholes.values() ].filter( ( whole ) => ! owned.has( whole.id() ) ).map( node );

}
