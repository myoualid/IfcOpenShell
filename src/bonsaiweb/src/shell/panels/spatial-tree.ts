// This file was generated with the assistance of an AI coding tool.
//
// The rows of the Spatial panel, as data: one row for each model, its
// spatial decomposition below it (spatialTree of ifc/), and for each row
// the drawn elements under it. No DOM: spatial.ts draws these rows.

import type { SpatialNode } from '../../ifc/spatial.js';

export interface SpatialRow {
	nodeId: string;
	kind: 'spatial' | 'model' | 'models' | 'pending';
	label: string;
	subtitle?: string;
	children: SpatialRow[];
	modelId?: string;
	guid?: string;
	ifcId?: number;
	ifcType?: string;
	/** a container whose elements are not read yet (spatialElements of ifc/) */
	lazy?: boolean;
	/** true when the viewer draws the row's own element */
	drawn?: boolean;
	/** the GlobalIds of every drawn element in the row and under it */
	guids?: string[];
}

export function spatialRow( node: SpatialNode, modelId: string ): SpatialRow {

	return {
		nodeId: `spatial:${ modelId }:${ node.id }`,
		kind: 'spatial',
		label: node.name,
		subtitle: node.type,
		children: node.children.map( ( child ) => spatialRow( child, modelId ) ),
		modelId,
		guid: node.guid || undefined,
		ifcId: node.id,
		ifcType: node.type,
		lazy: node.isContainer,
	};

}

export function modelRow( modelId: string, label: string, decomposition: SpatialNode[] ): SpatialRow {

	const children = decomposition.map( ( node ) => spatialRow( node, modelId ) );
	return { nodeId: `model:${ modelId }`, kind: 'model', label, subtitle: children.length ? undefined : 'Waiting for live IFC…', children, modelId };

}

/** What a closed container shows until it opens. */
export const pendingRow = ( row: SpatialRow ): SpatialRow => ( { nodeId: `${ row.nodeId }:pending`, kind: 'pending', label: '', children: [] } );

/** The first screen of the drill-down list: the one model, or the models. */
export function navigationRoot( roots: SpatialRow[] ): SpatialRow {

	if ( roots.length === 1 ) return roots[ 0 ]!;
	return { nodeId: 'spatial:models', kind: 'models', label: 'Models', children: roots };

}

/** The first row under `roots` for which `test` is true, or null. */
export function findRow( roots: readonly SpatialRow[], test: ( row: SpatialRow ) => boolean ): SpatialRow | null {

	for ( const root of roots ) {

		if ( test( root ) ) return root;
		const found = findRow( root.children, test );
		if ( found ) return found;

	}

	return null;

}

/** The rows from `root` down to the row with `nodeId`, or null. */
export function pathToRow( root: SpatialRow | null, nodeId: string | null ): SpatialRow[] | null {

	if ( ! root || ! nodeId ) return null;
	if ( root.nodeId === nodeId ) return [ root ];
	for ( const child of root.children ) {

		const path = pathToRow( child, nodeId );
		if ( path ) return [ root, ...path ];

	}

	return null;

}

/** Sets drawn and guids from the GlobalIds the viewer draws. Returns guids. */
export function assignDrawn( row: SpatialRow, drawn: ReadonlySet<string> ): string[] {

	const guids = new Set<string>();
	row.drawn = !! row.guid && drawn.has( row.guid );
	if ( row.drawn ) guids.add( row.guid! );
	for ( const child of row.children ) for ( const guid of assignDrawn( child, drawn ) ) guids.add( guid );
	row.guids = [ ...guids ];
	return row.guids;

}

export const hiddenCount = ( guids: readonly string[], hidden: ReadonlySet<string> ): number => guids.filter( ( guid ) => hidden.has( guid ) ).length;
