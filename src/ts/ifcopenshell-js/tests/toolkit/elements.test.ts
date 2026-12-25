// This file was generated with the assistance of an AI coding tool.
//
// Elements of any IFC class and tiled coverings on a blank file (millimetre
// units), read back after a new open of the file.

import { expect } from 'vitest';
import { blankIfc, describe, it, openIfc } from './_helper';
import type { EntityInstance, File } from 'ifcopenshell';
import { getPredefinedType, getPsets } from 'ifcopenshell/util/element';
import { addElement, addElementType, addTiledCovering, layoutTiles, setProperties, type TiledCoveringSpec } from 'ifcopenshell/toolkit/model';

const again = ( file: File ): Promise<File> => openIfc( new TextEncoder().encode( file.toString() ) );
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const body = ( element: EntityInstance ): any => ( element as any ).Representation.Representations.find( ( item: any ) => item.RepresentationIdentifier === 'Body' );
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const parentOf = ( element: EntityInstance ): any => ( element as any ).Decomposes[ 0 ]?.RelatingObject;

describe( 'elements of any class', () => {

	it( 'a type with a shape gives its elements a mapped item; an assembly holds its parts', async () => {

		const file = await blankIfc();
		const cabinet = addElementType( file, { ifcClass: 'IfcFurnitureType', name: 'Base cabinet 600', predefinedType: 'USERDEFINED', objectType: 'BASE_CABINET', shape: { kind: 'box', size: [ 0.6, 0.58, 0.72 ] }, material: 'Oak veneer', color: [ 0.7, 0.55, 0.35 ] } );
		const run = file.byGuid( addElement( file, { ifcClass: 'IfcElementAssembly', name: 'Kitchen run', predefinedType: 'USERDEFINED', objectType: 'KITCHEN' } ).GlobalId as string );
		const first = addElement( file, { ifcClass: 'IfcFurniture', type: cabinet, parent: run, placement: { at: [ 0, 0, 0.1 ] } } ).GlobalId as string;
		addElement( file, { ifcClass: 'IfcFurniture', type: cabinet, parent: run, placement: { at: [ 0.6, 0, 0.1 ] } } );
		const top = addElement( file, { ifcClass: 'IfcFurniture', name: 'Worktop', parent: run, placement: { at: [ 0, 0, 0.82 ], rotation: 0 }, shape: { kind: 'extrusion', outline: [[ 0, 0 ], [ 1.2, 0 ], [ 1.2, 0.62 ], [ 0, 0.62 ]], holes: [[[ 0.3, 0.1 ], [ 0.8, 0.1 ], [ 0.8, 0.5 ], [ 0.3, 0.5 ]]], depth: 0.03 } } ).GlobalId as string;
		setProperties( file, file.byGuid( first ), 'Pset_FurnitureTypeCommon', { Reference: 'B600' } );

		const read = await again( file );
		const cabinetOne = read.byGuid( first );
		expect( body( cabinetOne ).Items[ 0 ].isA() ).toBe( 'IfcMappedItem' );
		expect( parentOf( cabinetOne ).GlobalId ).toBe( run.GlobalId );
		expect( getPsets( cabinetOne ).Pset_FurnitureTypeCommon?.Reference ).toBe( 'B600' );
		// the placement is in the units of the file: 100 mm above the storey
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		expect( ( cabinetOne as any ).ObjectPlacement.RelativePlacement.Location.Coordinates[ 2 ] ).toBeCloseTo( 100, 6 );
		const worktop = body( read.byGuid( top ) ).Items[ 0 ];
		expect( worktop.isA() ).toBe( 'IfcExtrudedAreaSolid' );
		expect( worktop.Depth ).toBeCloseTo( 30, 6 );
		expect( worktop.SweptArea.InnerCurves.length ).toBe( 1 );
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		expect( ( read.byGuid( run.GlobalId as string ) as any ).ContainedInStructure[ 0 ].RelatingStructure.isA() ).toBe( 'IfcBuildingStorey' );

	} );

	it( 'refuses USERDEFINED with no object type, and a type class as an element', async () => {

		const file = await blankIfc();
		expect( () => addElementType( file, { ifcClass: 'IfcFurnitureType', name: 'X', predefinedType: 'USERDEFINED' } ) ).toThrow( /objectType/ );
		expect( () => addElement( file, { ifcClass: 'IfcFurnitureType' } ) ).toThrow( /addElementType/ );
		expect( () => addElementType( file, { ifcClass: 'IfcFurniture', name: 'X' } ) ).toThrow( /type class/ );
		const shaped = addElementType( file, { ifcClass: 'IfcFurnitureType', name: 'Shaped', shape: { kind: 'box', size: [ 1, 1, 1 ] } } );
		expect( () => addElement( file, { ifcClass: 'IfcFurniture', type: shaped, shape: { kind: 'box', size: [ 2, 2, 2 ] } } ) ).toThrow( /not both/ );

	} );

} );

describe( 'addTiledCovering', () => {

	it( 'writes a covering of the storey whose parts are the tiles', async () => {

		const file = await blankIfc();
		const spec: TiledCoveringSpec = { outline: [[ 0, 0 ], [ 2.0, 0 ], [ 2.0, 1.5 ], [ 0, 1.5 ]], size: [ 0.6, 0.6 ], joint: 0.004, material: 'Porcelain', color: [ 0.85, 0.85, 0.8 ] };
		const layout = layoutTiles( spec.outline, spec );
		const guid = addTiledCovering( file, spec ).GlobalId as string;
		expect( layout.full.length ).toBe( 6 );
		expect( layout.cut.length ).toBe( 6 );

		const read = await again( file );
		const covering = read.byGuid( guid as string );
		// the type has the PredefinedType: assign_type leaves the occurrence's empty
		expect( getPredefinedType( covering ) ).toBe( 'FLOORING' );
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		const parts: EntityInstance[] = ( covering as any ).IsDecomposedBy[ 0 ].RelatedObjects;
		expect( parts.length ).toBe( 12 );
		expect( parts.every( ( part ) => part.isA( 'IfcBuildingElementPart' ) && getPredefinedType( part ) === 'TILE' ) ).toBe( true );
		const kinds = parts.map( ( part ) => body( part ).Items[ 0 ].isA() );
		expect( kinds.filter( ( kind ) => kind === 'IfcMappedItem' ).length ).toBe( 6 );
		expect( kinds.filter( ( kind ) => kind === 'IfcExtrudedAreaSolid' ).length ).toBe( 6 );
		const psets = getPsets( covering );
		expect( psets.BonsaiWeb_Tiling?.TilesNeeded ).toBe( 12 );
		expect( psets.Qto_CoveringBaseQuantities?.GrossArea ).toBeCloseTo( 3e6, 0 );
		expect( psets.Qto_CoveringBaseQuantities?.Width ).toBeCloseTo( 10, 6 );

	} );

	it( 'lays a wall cladding in the plane of the wall', async () => {

		const file = await blankIfc();
		const { GlobalId: guid } = addTiledCovering( file, { predefinedType: 'CLADDING', outline: [[ 0, 0 ], [ 1.2, 0 ], [ 1.2, 0.6 ], [ 0, 0.6 ]], size: [ 0.3, 0.15 ], joint: 0, pattern: 'running', placement: { at: [ 0, 0, 0.9 ], xAxis: [ 1, 0, 0 ], zAxis: [ 0, - 1, 0 ] } } );
		const read = await again( file );
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		const placement = ( read.byGuid( guid as string ) as any ).ObjectPlacement.RelativePlacement;
		expect( placement.Axis.DirectionRatios.map( Math.round ) ).toEqual( [ 0, - 1, 0 ] );
		expect( placement.Location.Coordinates[ 2 ] ).toBeCloseTo( 900, 6 );

	} );

} );
