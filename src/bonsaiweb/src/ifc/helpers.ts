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
 */
export async function attributesOf( entity: EntityInstance ): Promise<Row[]> {

	return ( await layer() ).attributesOf( entity );

}

/**
 * Everything the properties panel shows of an element. Its type and storey
 * only: a full inverse walk stalls the panel on large models.
 */
export async function describeElement( element: EntityInstance ): Promise<ElementDescription> {

	return ( await layer() ).describeElement( element );

}


/** The Name of an entity, or its class when it has none. */
export async function displayName( entity: EntityInstance ): Promise<string> {

	return ( await layer() ).displayName( entity );

}

/**
 * Writes properties of one property set of an occurrence; the set is added
 * when it is missing. A value is the value, or { value, type, kind } to
 * choose the measure and the kind of a new property. An existing property
 * keeps its kind and measure. null removes the property. Edit in a step:
 * it records the change and marks the file edited.
 */
export async function editPset( element: EntityInstance, name: string, properties: Record<string, unknown> ): Promise<EntityInstance> {

	return ( await layer() ).editPset( element, name, properties );

}

/**
 * The property or quantity sets of an element, with the values of its type
 * under those of the occurrence (util.element.get_psets).
 */
export async function psetsOf( element: EntityInstance, options?: Parameters<IfcLayer[ 'psetsOf' ]>[ 1 ] ): Promise<Record<string, Record<string, string>>> {

	return ( await layer() ).psetsOf( element, options );

}

/**
 * The raw values of an occurrence's own property sets: { set: { property:
 * value | value[] } }. Enumerated and list properties are arrays.
 */
export async function psetValues( element: EntityInstance ): Promise<Record<string, Record<string, unknown>>> {

	return ( await layer() ).psetValues( element );

}

/** The storey an element is in, through its containers and aggregates. */
export async function storeyOf( element: EntityInstance ): Promise<EntityInstance | null> {

	return ( await layer() ).storeyOf( element );

}

/**
 * An element in names only: its class, STEP id, a few attributes, and the
 * names of its first property sets.
 */
export async function summarizeElement( element: EntityInstance ): Promise<ElementSummary> {

	return ( await layer() ).summarizeElement( element );

}

/**
 * The element assemblies of a file (an IfcElementAssembly such as a stair
 * or a curtain wall). Spatial decomposition is left out, so a click never
 * selects a whole storey.
 */
export async function assemblyTree( file: File ): Promise<Assembly[]> {

	return ( await layer() ).assemblyTree( file );

}

/**
 * A blank IFC4 file: project, site, building and storey, with metric units
 * and a model context, so later geometry has somewhere to live.
 */
export async function blankIfc( name?: string ): Promise<File> {

	return ( await layer() ).blankIfc( name );

}

/** 'window' → 'IfcWindow'; an empty name gives ''. */
export async function className( value: unknown ): Promise<string> {

	return ( await layer() ).className( value );

}

/** What a file holds, in counts and names. */
export async function summarizeFile( file: File ): Promise<FileSummary> {

	return ( await layer() ).summarizeFile( file );

}

/**
 * Without a coordinate operation the matrix is the identity and the units
 * are still given.
 */
export async function georefOf( file: File ): Promise<Georef> {

	return ( await layer() ).georefOf( file );

}

/** Metres per project length unit (calculate_unit_scale for LENGTHUNIT). */
export async function projectLengthToMeters( file: File ): Promise<number> {

	return ( await layer() ).projectLengthToMeters( file );

}

/**
 * Opens IFC bytes and loads what their schema needs. `lazy` is a live file:
 * one index pass, then each instance parses when it is first read. A file
 * to stream also gets the mapping and the kernels.
 */
export async function openIfc( bytes: Uint8Array, filename: string, options?: Parameters<IfcLayer[ 'openIfc' ]>[ 2 ] ): Promise<File> {

	return ( await layer() ).openIfc( bytes, filename, options );

}

/** bonsai.tool.Root.get_spatial_element_class */
export async function isSpatial( entity: EntityInstance ): Promise<boolean> {

	return ( await layer() ).isSpatial( entity );

}

/** The elements a container holds, for its row once it opens. */
export async function spatialElements( file: File, containerId: number ): Promise<SpatialNode[]> {

	return ( await layer() ).spatialElements( file, containerId );

}

/** The project and its spatial parts; no elements yet. */
export async function spatialTree( file: File ): Promise<SpatialNode[]> {

	return ( await layer() ).spatialTree( file );

}
