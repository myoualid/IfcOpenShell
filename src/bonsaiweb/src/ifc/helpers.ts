// This file was generated with the assistance of an AI coding tool.
//
// The IFC helpers as the package gives them: each one loads the IFC layer,
// and ifcopenshell with it, the first time a page calls one. A page that
// reads no IFC data never downloads ifcopenshell.

import type { EntityInstance, File } from '@aeco-dev/ifcopenshell';
import type * as Layer from './layer.js';
import type { Assembly, FileSummary } from './file.js';
import type { ElementDescription, ElementSummary, Row } from './element.js';
import type { Georef } from './georef.js';
import type { SpatialNode } from './spatial.js';

type IfcLayer = typeof Layer;

const layer = (): Promise<IfcLayer> => import( './layer.js' );

/**
 * The direct attributes with a text, number or boolean value, in
 * declaration order.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { attributesOf, openIfc } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * for ( const { key, value } of await attributesOf( ifc.byType( 'IfcWall' )[ 0 ] ) ) console.log( key, value );   // GlobalId, Name, …
 * ```
 */
export async function attributesOf( entity: EntityInstance ): Promise<Row[]> {

	return ( await layer() ).attributesOf( entity );

}

/**
 * Everything the properties panel shows of an element. Of its relations, it
 * reads only the type and the storey: to read all of them is too slow on large
 * models.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { describeElement, openIfc } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * const { entity, attributes, property_sets } = await describeElement( ifc.byType( 'IfcWall' )[ 0 ] );
 * console.log( entity.entity_class, attributes.length, property_sets.map( ( set ) => set.title ) );
 * ```
 */
export async function describeElement( element: EntityInstance ): Promise<ElementDescription> {

	return ( await layer() ).describeElement( element );

}


/**
 * The Name of an entity, or its class when it has none.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { displayName, openIfc } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * for ( const element of ifc.byType( 'IfcProduct' ) ) console.log( await displayName( element ) );   // its Name, or its class
 * ```
 */
export async function displayName( entity: EntityInstance ): Promise<string> {

	return ( await layer() ).displayName( entity );

}

/**
 * Writes properties to one property set of an occurrence. When the set does not
 * exist, it adds it. Give each property its value, or { value, type, kind } to
 * choose the IFC type and the kind of a new property. An existing property
 * keeps its kind and its type. The value null removes the property. Call it in
 * a step(): the step records the change and marks the file edited.
 *
 * @example
 * ```ts
 * import { readFile, writeFile } from 'node:fs/promises';
 * import { editPset, openIfc } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * const wall = ifc.byType( 'IfcWall' )[ 0 ];
 * await editPset( wall, 'Pset_WallCommon', { FireRating: 'REI60', IsExternal: true } );   // adds the set when it is not there
 * await writeFile( 'edited.ifc', ifc.toString() );
 * ```
 */
export async function editPset( element: EntityInstance, name: string, properties: Record<string, unknown> ): Promise<EntityInstance> {

	return ( await layer() ).editPset( element, name, properties );

}

/**
 * The property sets or the quantity sets of an element, as
 * util.element.get_psets gives them: the values of its type, with the values of
 * the occurrence in place of them where both have the property.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { openIfc, psetsOf } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * const wall = ifc.byType( 'IfcWall' )[ 0 ];
 * console.log( await psetsOf( wall ) );                       // property and quantity sets, as text
 * console.log( await psetsOf( wall, { qtosOnly: true } ) );   // only the quantity sets
 * ```
 */
export async function psetsOf( element: EntityInstance, options?: Parameters<IfcLayer[ 'psetsOf' ]>[ 1 ] ): Promise<Record<string, Record<string, string>>> {

	return ( await layer() ).psetsOf( element, options );

}

/**
 * The raw values of an occurrence's own property sets: { set: { property:
 * value | value[] } }. Enumerated and list properties are arrays.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { openIfc, psetValues } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * const psets = await psetValues( ifc.byType( 'IfcWall' )[ 0 ] );
 * console.log( psets.Pset_WallCommon?.FireRating );   // values keep their type: string, number, boolean
 * ```
 */
export async function psetValues( element: EntityInstance ): Promise<Record<string, Record<string, unknown>>> {

	return ( await layer() ).psetValues( element );

}

/**
 * The storey an element is in, through its containers and aggregates.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { openIfc, storeyOf } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * const storey = await storeyOf( ifc.byType( 'IfcWall' )[ 0 ] );   // null when it is on no storey
 * console.log( storey?.get( 'Name' ) );
 * ```
 */
export async function storeyOf( element: EntityInstance ): Promise<EntityInstance | null> {

	return ( await layer() ).storeyOf( element );

}

/**
 * An element as text: its class, its STEP id, some attributes, and the names of
 * its first property sets.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { openIfc, summarizeElement } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * const summary = await summarizeElement( ifc.byType( 'IfcWall' )[ 0 ] );
 * console.log( summary.class, summary.step, summary.attrs.Name, summary.psets );   // short: for a list or a log
 * ```
 */
export async function summarizeElement( element: EntityInstance ): Promise<ElementSummary> {

	return ( await layer() ).summarizeElement( element );

}

/**
 * The element assemblies of a file (an IfcElementAssembly such as a stair
 * or a curtain wall). Spatial decomposition is left out, so a click never
 * selects a whole storey.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { assemblyTree, openIfc } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * for ( const assembly of await assemblyTree( ifc ) ) console.log( assembly.objects, assembly.children.length, 'parts' );
 * ```
 */
export async function assemblyTree( file: File ): Promise<Assembly[]> {

	return ( await layer() ).assemblyTree( file );

}

/**
 * Copies a type (an IfcTypeProduct, such as a door type or a title block
 * template) from another IFC file into a file, as IfcOpenShell's
 * append_asset does: its shapes, its property sets, its materials, its
 * styles. The two files can have different schemas and different length
 * units: the lengths go to the unit of the file. A type with the same
 * GlobalId in the file stays as it is; a material, a profile or a style with
 * the same name in the file is used again. Returns the type of the file.
 *
 * @example
 * ```ts
 * import { readFile, writeFile } from 'node:fs/promises';
 * import { appendType, openIfc } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * const library = await openIfc( new Uint8Array( await readFile( 'library.ifc' ) ), 'library.ifc' );
 * const doorType = library.byType( 'IfcDoorType' )[ 0 ]!;
 * console.log( ( await appendType( ifc, library, String( doorType.get( 'GlobalId' ) ) ) ).get( 'Name' ) );
 * await writeFile( 'model.ifc', ifc.toString() );
 * ```
 */
export async function appendType( file: File, library: File, guid: string ): Promise<EntityInstance> {

	return ( await import( './library.js' ) ).appendType( file, library, guid );

}

/**
 * A blank IFC4 file: a project, a site, a building and a storey, with metric
 * units and a model context, so that you can add geometry to it.
 *
 * @example
 * ```ts
 * import { blankIfc, summarizeFile } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await blankIfc( 'My project' );   // IFC4: a project, a site, a building, a storey, metric units
 * console.log( await summarizeFile( ifc ) );
 * ```
 */
export async function blankIfc( name?: string ): Promise<File> {

	return ( await layer() ).blankIfc( name );

}

/**
 * 'window' → 'IfcWindow'; an empty name gives ''.
 *
 * @example
 * ```ts
 * import { className } from '@aeco-dev/bonsaiweb';
 *
 * console.log( await className( 'window' ) );    // 'IfcWindow'
 * console.log( await className( 'IfcWall' ) );   // 'IfcWall'
 * ```
 */
export async function className( value: unknown ): Promise<string> {

	return ( await layer() ).className( value );

}

/**
 * What a file holds, in counts and names.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { openIfc, summarizeFile } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * const { schema, project, products, types } = await summarizeFile( ifc );
 * console.log( schema, project, products, types );   // 'IFC4' 'My project' 13 { IfcWall: 4, … }
 * ```
 */
export async function summarizeFile( file: File ): Promise<FileSummary> {

	return ( await layer() ).summarizeFile( file );

}

/**
 * Where an IFC file is on the map. When the file has no coordinate operation,
 * the matrix is the identity matrix. The units are always given.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { georefOf, openIfc } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * const { hasCoordinateOperation, matrix } = await georefOf( ifc );
 * if ( hasCoordinateOperation ) console.log( 'map x, y, z:', matrix[ 12 ], matrix[ 13 ], matrix[ 14 ] );
 * ```
 */
export async function georefOf( file: File ): Promise<Georef> {

	return ( await layer() ).georefOf( file );

}

/**
 * Metres per project length unit (calculate_unit_scale for LENGTHUNIT).
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { openIfc, projectLengthToMeters } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * console.log( await projectLengthToMeters( ifc ) );   // 0.001 for a file in millimetres
 * ```
 */
export async function projectLengthToMeters( file: File ): Promise<number> {

	return ( await layer() ).projectLengthToMeters( file );

}

/**
 * Opens IFC bytes and loads their schema and its mapping. With `lazy`, the file
 * is read in one fast index pass, and each instance is parsed when it is first
 * read. streamShapes() loads the kernels.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { openIfc } from '@aeco-dev/bonsaiweb';
 *
 * // Node, a worker or a page: no engine is necessary
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * console.log( ifc.schema, ifc.byType( 'IfcWall' ).length, 'walls' );
 * ```
 */
export async function openIfc( bytes: Uint8Array, filename: string, options?: Parameters<IfcLayer[ 'openIfc' ]>[ 2 ] ): Promise<File> {

	return ( await layer() ).openIfc( bytes, filename, options );

}

/**
 * Returns true when the entity is a spatial element: an IfcSpatialElement, or
 * an IfcSpatialStructureElement in IFC2X3.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { isSpatial, openIfc } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * console.log( await isSpatial( ifc.byType( 'IfcBuildingStorey' )[ 0 ] ) );   // true
 * console.log( await isSpatial( ifc.byType( 'IfcWall' )[ 0 ] ) );             // false
 * ```
 */
export async function isSpatial( entity: EntityInstance ): Promise<boolean> {

	return ( await layer() ).isSpatial( entity );

}

/**
 * The elements that a spatial container holds. The spatial tree panel reads
 * them when the user opens the row of the container.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { openIfc, spatialElements } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * const storey = ifc.byType( 'IfcBuildingStorey' )[ 0 ];
 * for ( const element of await spatialElements( ifc, storey.id() ) ) console.log( element.type, element.name );
 * ```
 */
export async function spatialElements( file: File, containerId: number ): Promise<SpatialNode[]> {

	return ( await layer() ).spatialElements( file, containerId );

}

/**
 * The project and its spatial elements (sites, buildings, storeys, spaces),
 * without the elements they hold. spatialElements() gives those.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { openIfc, spatialTree } from '@aeco-dev/bonsaiweb';
 * import type { SpatialNode } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * const print = ( node: SpatialNode, depth = 0 ): void => {
 *
 * 	console.log( '  '.repeat( depth ) + node.type, node.name );
 * 	for ( const child of node.children ) print( child, depth + 1 );
 *
 * };
 * for ( const root of await spatialTree( ifc ) ) print( root );   // project, site, building, storeys
 * ```
 */
export async function spatialTree( file: File ): Promise<SpatialNode[]> {

	return ( await layer() ).spatialTree( file );

}
