// This file was generated with the assistance of an AI coding tool.
//
// Aggregate.tree (src/tools/assembly.js): the element decomposition the
// viewer's click / Shift-cycle selection uses. Spatial parents never become
// assemblies.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import * as ifcopenshell from 'ifcopenshell';
import { initIfcOpenShell } from '../src/runtime.js';
import { Aggregate } from '../src/tools/pure.js';

const runtime = await initIfcOpenShell();
if ( ! runtime.loadedPlugins().includes( 'schema:ifc4' ) ) await runtime.loadPlugin( 'schema', 'ifc4' );

function model() {

	const file = new ifcopenshell.File( 'IFC4' );
	const make = ( ifcClass, guid ) => file.create( ifcClass, { GlobalId: guid } );
	const relate = ( ifcClass, whole, parts ) => file.create( ifcClass, { GlobalId: ifcopenshell.guid.new(), RelatingObject: whole, RelatedObjects: parts } );
	return { file, make, relate };

}

test( 'a crane with a nested slewing unit becomes a two-level tree', () => {

	const { file, make, relate } = model();
	const crane = make( 'IfcElementAssembly', '0crane0000000000000000' );
	const mast = make( 'IfcBuildingElementProxy', '0mast00000000000000000' );
	const slew = make( 'IfcElementAssembly', '0slew00000000000000000' );
	const jib = make( 'IfcBuildingElementProxy', '0jib000000000000000000' );
	const storey = make( 'IfcBuildingStorey', '0storey000000000000000' );
	relate( 'IfcRelAggregates', crane, [ mast, slew ] );
	relate( 'IfcRelNests', slew, [ jib ] );
	relate( 'IfcRelAggregates', storey, [ crane ] );

	assert.deepEqual( Aggregate.tree( file ), [
		{ objects: [ crane.GlobalId, mast.GlobalId ], children: [ { objects: [ slew.GlobalId, jib.GlobalId ], children: [] } ] },
	] );

} );

test( 'a file without element decomposition has no assemblies', () => {

	assert.deepEqual( Aggregate.tree( model().file ), [] );

} );
