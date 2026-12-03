// This file was generated with the assistance of an AI coding tool.
//
// The rows of the spatial panel, as data: one root for each model, its
// spatial decomposition below it (Spatial.tree), and for each row the
// viewer objects under it. No DOM: ui.js draws these rows.

// A row of the decomposition. A row with _lazySource gets its children when
// it opens (Spatial.expand).
export function spatialNode( node, modelId ) {

	return {
		nodeId: `spatial:${ modelId }:${ node.id }`,
		kind: 'spatial',
		label: node.name,
		subtitle: node.type,
		children: node.children.map( ( child ) => spatialNode( child, modelId ) ),
		modelId,
		guid: node.guid || undefined,
		ifcId: node.id,
		ifcType: node.type,
		isContainer: node.isContainer,
		_lazySource: node._lazySource,
	};

}

// The row of a model, with its decomposition below it.
export function modelNode( modelId, label, decomposition ) {

	const children = decomposition.map( ( node ) => spatialNode( node, modelId ) );
	return {
		nodeId: `model:${ modelId }`,
		kind: 'model',
		label,
		subtitle: children.length ? undefined : 'Waiting for live IFC…',
		children,
		modelId,
	};

}

// The first screen of the drill-down list: the one model, or a list of the
// models.
export function navigationRoot( roots ) {

	if ( roots.length === 1 ) return roots[ 0 ];
	return { nodeId: 'spatial:models', kind: 'models', label: 'Models', children: roots };

}

// The first row under `roots` for which `test` is true, or null.
export function findNode( roots, test ) {

	for ( const root of roots ) {

		if ( test( root ) ) return root;
		const found = findNode( root.children ?? [], test );
		if ( found ) return found;

	}

	return null;

}

// The rows from `root` down to the row with `nodeId`, or null.
export function pathToNode( root, nodeId ) {

	if ( ! root || ! nodeId ) return null;
	if ( root.nodeId === nodeId ) return [ root ];
	for ( const child of root.children ?? [] ) {

		const path = pathToNode( child, nodeId );
		if ( path ) return [ root, ...path ];

	}

	return null;

}

// Sets objectId (the row's own object) and objectIds (every object under
// the row) from the GlobalIds the viewer knows. Returns objectIds.
export function assignObjectIds( node, objectIdByGuid ) {

	const ids = new Set();
	node.objectId = node.guid ? objectIdByGuid.get( node.guid ) : undefined;
	if ( node.objectId ) ids.add( node.objectId );
	for ( const child of node.children ) for ( const id of assignObjectIds( child, objectIdByGuid ) ) ids.add( id );
	node.objectIds = [ ...ids ];
	return node.objectIds;

}

// How many of `objectIds` are in `hidden`.
export function hiddenCount( objectIds, hidden ) {

	let count = 0;
	for ( const id of objectIds ) if ( hidden.has( id ) ) count += 1;
	return count;

}
