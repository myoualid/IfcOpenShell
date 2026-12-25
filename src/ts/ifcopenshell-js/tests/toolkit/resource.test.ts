// This file was generated with the assistance of an AI coding tool.
//
// Resources: their rates, work and cost. Each result is read back from a written and opened IFC file too.

import * as ifcopenshell from 'ifcopenshell';
import type { EntityInstance, File } from 'ifcopenshell';
import * as costApi from 'ifcopenshell/api/cost';
import * as resourceApi from 'ifcopenshell/api/resource';
import { createEntity } from 'ifcopenshell/api/root';
import * as api from 'ifcopenshell/api/sequence';
import { beforeAll, expect } from 'vitest';
import { blankIfc, describe, it, loadPlugins } from './_helper';
import { listResources, resourceCost, timeUnit } from 'ifcopenshell/toolkit/resource';
import type { Rate } from 'ifcopenshell/toolkit/resource';

beforeAll( () => loadPlugins( [ 'schema', 'ifc4' ], [ 'mapping', 'ifc4' ] ) );

// a resource with a rate
function resource( file: File, ifcClass: string, name: string, parent: EntityInstance | null, { value, per, category }: Rate ): EntityInstance {

	const made = resourceApi.addResource( file, { ifcClass, name, parentResource: parent } );
	costApi.editCostValue( file, costApi.addCostValue( file, made ), { AppliedValue: value, Category: category ?? null, UnitBasis: per === 'unit' ? null : { ValueComponent: 1, UnitComponent: timeUnit( file, per ) } } );
	return made;

}

describe( 'resources', () => {

	it( 'prices labour by the hours of its tasks, and material by its quantity', async () => {

		const file = await blankIfc();
		const plan = api.addWorkSchedule( file, { name: 'Construction' } );
		const pour = api.addTask( file, { workSchedule: plan, name: 'Pour' } );
		api.editTaskTime( file, api.addTaskTime( file, pour ), { ScheduleStart: '2027-01-04', ScheduleDuration: 'P2D', DurationType: 'WORKTIME' } );
		const crew = resourceApi.addResource( file, { ifcClass: 'IfcCrewResource', name: 'Concrete gang' } );
		const labour = resource( file, 'IfcLaborResource', 'Operative', crew, { value: 40, per: 'hour', category: 'Labour' } );
		resourceApi.editResourceTime( file, resourceApi.addResourceTime( file, labour ), { ScheduleWork: 'PT48H' } ); // 3 operatives for the 2 days
		const concrete = resource( file, 'IfcConstructionMaterialResource', 'C30 concrete', crew, { value: 120, per: 'unit' } );
		resourceApi.editResourceQuantity( file, resourceApi.addResourceQuantity( file, concrete, { ifcClass: 'IfcQuantityVolume' } ), { VolumeValue: 10 } );
		const pump = resource( file, 'IfcConstructionEquipmentResource', 'Pump', null, { value: 100, per: 'day' } );
		for ( const item of [ labour, pump ] ) api.assignProcess( file, pour, item );
		resourceApi.assignResource( file, pump, createEntity( file, { ifcClass: 'IfcWall', name: 'Pump' } ) );
		expect( timeUnit( file, 'day' ).id() ).toBe( timeUnit( file, 'day' ).id() ); // one unit of a day per file

		expect( resourceCost( labour ) ).toBe( 48 * 40 );
		expect( resourceCost( pump ) ).toBe( 100 * 16 / 8 );
		expect( resourceCost( crew ) ).toBe( 1920 + 1200 );
		const rows = listResources( ifcopenshell.File.fromString( file.toString() ) );
		expect( rows.map( ( row ) => [ row.name, row.depth, row.hours, row.cost ] ) ).toEqual( [[ 'Concrete gang', 0, null, 3120 ], [ 'Operative', 1, 48, 1920 ], [ 'C30 concrete', 1, null, 1200 ], [ 'Pump', 0, null, 200 ]] );
		expect( rows[ 1 ]!.rates ).toEqual( [ { value: 40, per: 'hour', category: 'Labour' } ] );
		expect( rows[ 3 ]!.objects ).toHaveLength( 1 );

	} );

} );
