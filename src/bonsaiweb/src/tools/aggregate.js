// This file was generated with the assistance of an AI coding tool.

// Aggregate: elements built from other elements (an IfcElementAssembly such as
// a crane, a stair, a curtain wall), as the tree IfcViewer.setAssemblies takes:
//
//   Aggregate.tree( file )   → [ { objects: [ GlobalId, … ], children: [ … ] } ]
//
// A node's objects are the assembly itself and its parts that have no parts
// of their own. Spatial decomposition (site, storey, space) is left out, so a
// click never selects a whole storey.

import { Tool } from '../core/tool.js';

export class Aggregate extends Tool {

	static tree( file ) {

		const parts = new Map(); // assembly id → its part entities
		const owned = new Set(); // ids of parts already in an assembly
		const wholes = new Map(); // id → assembly entity
		for ( const rel of [ ...file.byType( 'IfcRelAggregates' ), ...file.byType( 'IfcRelNests' ) ] ) {

			const whole = rel.RelatingObject;
			if ( ! whole.isA( 'IfcElement' ) ) continue;
			for ( const part of rel.RelatedObjects ) {

				if ( ! part.isA( 'IfcElement' ) || owned.has( part.id() ) || part.id() === whole.id() ) continue;
				owned.add( part.id() );
				wholes.set( whole.id(), whole );
				if ( ! parts.has( whole.id() ) ) parts.set( whole.id(), [] );
				parts.get( whole.id() ).push( part );

			}

		}

		const visiting = new Set();
		const node = ( whole ) => {

			visiting.add( whole.id() );
			const out = { objects: [ whole.GlobalId ], children: [] };
			for ( const part of parts.get( whole.id() ) ?? [] ) {

				if ( parts.has( part.id() ) && ! visiting.has( part.id() ) ) out.children.push( node( part ) );
				else out.objects.push( part.GlobalId );

			}

			visiting.delete( whole.id() );
			return out;

		};

		return [ ...wholes.values() ].filter( ( whole ) => ! owned.has( whole.id() ) ).map( node );

	}

}
