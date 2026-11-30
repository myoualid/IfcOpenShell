// This file was generated with the assistance of an AI coding tool.
//
// Triangles of a (small) IFC file, split by representation item, for the
// family editor's own viewer. Uses the page's ifcopenshell runtime and the
// OpenCASCADE kernel, as Bonsai's converter does; the kernel loads the first
// time something is meshed, so nothing is fetched until the editor is used.

import * as ifcopenshell from 'ifcopenshell';
import * as ifcopenshellGeom from 'ifcopenshell/geom';

const KERNEL = 'opencascade';
let ready = null;

async function plugin( runtime, kind, id ) {

	if ( runtime.loadedPlugins?.().includes( `${ kind }:${ id }` ) ) return;
	try {

		await runtime.loadPlugin( kind, id );

	} catch ( error ) {

		if ( ! /already/i.test( error.message ) ) throw error;

	}

}

async function init( schema ) {

	const runtime = await ifcopenshell.init();
	await plugin( runtime, 'schema', schema );
	await plugin( runtime, 'mapping', schema );
	await plugin( runtime, 'kernel', KERNEL );
	return runtime;

}

const SCHEMA = { IFC2X3: 'ifc2x3', IFC4: 'ifc4', IFC4X3: 'ifc4x3' };

/**
 * Mesh every product of `file`: [{ itemId, product, positions, normals, indices, colour }]
 * in world coordinates (metres × project units as the file stores them).
 */
export async function tessellate( file, schema = 'IFC4' ) {

	ready ??= {};
	const key = SCHEMA[ schema ] ?? 'ifc4';
	ready[ key ] ??= init( key );
	await ready[ key ];
	const settings = new ifcopenshellGeom.Settings();
	settings.set( 'weld-vertices', false );
	const iterator = new ifcopenshellGeom.Iterator( settings, file, { geometryLibrary: KERNEL } );
	const meshes = [];
	try {

		if ( ! iterator.initialize() ) return meshes;
		do {

			const shape = iterator.get();
			const tri = shape.asTriangulationElement();
			const geometry = tri.geometry();
			try {

				const verts = geometry.vertsBuffer( Float32Array );
				const faces = geometry.facesBuffer( Uint32Array );
				const normals = geometry.normalsBuffer( Float32Array );
				const items = geometry.itemIdsBuffer ? geometry.itemIdsBuffer( Int32Array ) : new Int32Array( faces.length / 3 );
				const materialIds = geometry.materialIdsBuffer( Int32Array );
				const colours = geometry.colorsBuffer( Float32Array );
				const m = shape.transformationBuffer( Float64Array );
				meshes.push( ...split( { verts, faces, normals, items, materialIds, colours, m, product: shape.id() } ) );

			} finally {

				geometry.destroy();
				tri.destroy();
				shape.destroy();

			}

		} while ( iterator.next() );

	} finally {

		iterator.destroy?.();
		settings.destroy?.();

	}

	return meshes;

}

// One mesh per representation item; the shape's transform baked in.
function split( { verts, faces, normals, items, materialIds, colours, m, product } ) {

	const apply = ( x, y, z ) => ( m.length >= 16
		? [ m[ 0 ] * x + m[ 4 ] * y + m[ 8 ] * z + m[ 12 ], m[ 1 ] * x + m[ 5 ] * y + m[ 9 ] * z + m[ 13 ], m[ 2 ] * x + m[ 6 ] * y + m[ 10 ] * z + m[ 14 ] ]
		: [ x, y, z ] );
	const byItem = new Map();
	for ( let t = 0; t < faces.length / 3; t ++ ) {

		const id = items[ t ] ?? 0;
		( byItem.get( id ) ?? byItem.set( id, [] ).get( id ) ).push( t );

	}

	const out = [];
	for ( const [ itemId, triangles ] of byItem ) {

		const positions = new Float32Array( triangles.length * 9 );
		const normalOut = normals.length ? new Float32Array( triangles.length * 9 ) : null;
		triangles.forEach( ( t, k ) => {

			for ( let c = 0; c < 3; c ++ ) {

				const v = faces[ t * 3 + c ];
				const [ x, y, z ] = apply( verts[ v * 3 ], verts[ v * 3 + 1 ], verts[ v * 3 + 2 ] );
				positions.set( [ x, y, z ], k * 9 + c * 3 );
				if ( normalOut ) normalOut.set( [ normals[ v * 3 ], normals[ v * 3 + 1 ], normals[ v * 3 + 2 ] ], k * 9 + c * 3 );

			}

		} );
		const material = materialIds[ triangles[ 0 ] ] ?? - 1;
		const colour = material >= 0 && colours.length >= ( material + 1 ) * 4 ? [ colours[ material * 4 ], colours[ material * 4 + 1 ], colours[ material * 4 + 2 ], colours[ material * 4 + 3 ] ] : null;
		out.push( { itemId, product, positions, normals: normalOut, colour } );

	}

	return out;

}
