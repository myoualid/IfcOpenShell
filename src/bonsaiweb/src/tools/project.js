// This file was generated with the assistance of an AI coding tool.

// Project: a whole IFC file. Stateless.
//
//   Project.blank( 'Project' )   → a new IFC4 file: project → site → building → storey
//   Project.summary( file )      → { schema, project, products, types }

import * as ifcopenshell from 'ifcopenshell';
import { Tool } from '../core/tool.js';

export class Project extends Tool {

	// A blank IFC4 file with metric units and a model context, so later
	// geometry has somewhere to live. The IFC4 schema must be loaded.
	static blank( name = 'Project' ) {

		const file = new ifcopenshell.File( 'IFC4' );
		const named = ( ifcClass, entityName ) => file.create( ifcClass, { GlobalId: ifcopenshell.guid.new(), Name: entityName } );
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
		project.RepresentationContexts = [ context ];
		project.UnitsInContext = units;
		const aggregate = ( parent, child ) => file.create( 'IfcRelAggregates', { GlobalId: ifcopenshell.guid.new(), RelatingObject: parent, RelatedObjects: [ child ] } );
		const site = named( 'IfcSite', 'Site' );
		const building = named( 'IfcBuilding', 'Building' );
		aggregate( project, site );
		aggregate( site, building );
		aggregate( building, named( 'IfcBuildingStorey', 'Ground Floor' ) );
		return file;

	}

	// What a file holds, in counts and names: schema, project name, number of
	// products, and the 12 most frequent product classes.
	static summary( file ) {

		const products = file.byType( 'IfcProduct' );
		const counts = {};
		for ( const product of products ) counts[ product.isA() ] = ( counts[ product.isA() ] ?? 0 ) + 1;
		const ranked = Object.entries( counts ).sort( ( a, b ) => b[ 1 ] - a[ 1 ] || a[ 0 ].localeCompare( b[ 0 ] ) );
		return {
			schema: file.schemaIdentifier(),
			project: file.byType( 'IfcProject' )[ 0 ]?.Name ?? null,
			products: products.length,
			types: Object.fromEntries( ranked.slice( 0, 12 ) ),
		};

	}

}
