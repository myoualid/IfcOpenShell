// This file was generated with the assistance of an AI coding tool.
//
// The page of the Construction app: no GUI, a run. It makes a small building
// (four walls and a slab), plans it, gives it resources and a budget, then
// prints the results and offers the IFC file it wrote.

import { blankIfc } from '@aeco-dev/bonsaiweb';
import { createEntity } from '@aeco-dev/ifcopenshell/api/root';
import type { EntityInstance, File } from '@aeco-dev/ifcopenshell';
import {
	addCostItem, addCostSchedule, addResource, addTask, addWorkCalendar, addWorkSchedule, assignCalendar, assignCostItem, assignOutputs, assignToTask,
	cascade, cashFlow, costRows, earnedValue, linkTasks, productStates, recordProgress, resourceRows, scheduleTotal, addValues, setRates,
	setResourceQuantity, setWork, takeOff,
} from './index.js';

// An element with its NetVolume in a quantity set. api/pset needs the pset
// templates from a file system, which ifcopenshell-js has in Node only.
function element( file: File, ifcClass: string, name: string, quantity: string, volume: number ): EntityInstance {

	const made = createEntity( file, { ifcClass, name } );
	const set = createEntity( file, { ifcClass: 'IfcElementQuantity', name: quantity } );
	set.Quantities = [ file.create( 'IfcQuantityVolume', { Name: 'NetVolume', VolumeValue: volume } ) ];
	const rel = createEntity( file, { ifcClass: 'IfcRelDefinesByProperties' } );
	rel.RelatedObjects = [ made ];
	rel.RelatingPropertyDefinition = set;
	return made;

}

const file = await blankIfc( 'Construction demo' );
const slab = element( file, 'IfcSlab', 'Ground slab', 'Qto_SlabBaseQuantities', 12 );
const walls = [ 'North', 'East', 'South', 'West' ].map( ( name, index ) => element( file, 'IfcWall', `${ name } wall`, 'Qto_WallBaseQuantities', 2 + index * 0.5 ) );

// planning
const plan = addWorkSchedule( file, { name: 'Construction', start: '2027-03-01' } );
const shell = addTask( file, { schedule: plan, name: 'Shell', identification: 'S' } );
const pour = addTask( file, { parent: shell, name: 'Pour the slab', duration: 3 } );
const build = addTask( file, { parent: shell, name: 'Build the walls', duration: 8 } );
const cure = addTask( file, { parent: shell, name: 'Cure the slab', duration: 5 } );
linkTasks( file, pour, build, { lag: 2 } );
linkTasks( file, pour, cure, { type: 'START_START', lag: 1 } );
assignOutputs( file, pour, [ slab ] );
assignOutputs( file, build, walls );
assignCalendar( file, addWorkCalendar( file, { weekdays: [ 1, 2, 3, 4, 5 ], holidays: [ '2027-03-12' ] } ), [ shell ] );
const tasks = cascade( file, plan );
const names = new Map( [ slab, ...walls ].map( ( item ) => [ item.GlobalId, item.Name ] ) );
const states = ( day: string ) => Object.entries( productStates( plan, day ) ).map( ( [ id, state ] ) => `${ names.get( id ) }: ${ state }` ).join( ', ' );
const planned4d = [ '2027-03-05', '2027-03-12', '2027-03-30' ].map( ( day ) => `4D on ${ day }:  ${ states( day ) }` );

// resources
const gang = addResource( file, { ifcClass: 'IfcCrewResource', name: 'Concrete gang' } );
const operatives = addResource( file, { name: 'Operatives', parent: gang } );
setWork( file, operatives, 4 * 11 * 8 ); // 4 operatives on the 3 + 8 days of their tasks
setRates( file, operatives, [ { value: 38, per: 'hour', category: 'Labour' } ] );
const concrete = addResource( file, { ifcClass: 'IfcConstructionMaterialResource', name: 'C30 concrete', parent: gang } );
setResourceQuantity( file, concrete, { ifcClass: 'IfcQuantityVolume', value: 23 } );
setRates( file, concrete, [ { value: 115, per: 'unit', category: 'Material' } ] );
const pump = addResource( file, { ifcClass: 'IfcConstructionEquipmentResource', name: 'Concrete pump' } );
setRates( file, pump, [ { value: 130, per: 'day', category: 'Plant' } ] );
assignToTask( file, pour, [ operatives, pump ] );
assignToTask( file, build, [ operatives ] );

// costing
const budget = addCostSchedule( file, { name: 'Budget', status: 'DRAFT' } );
const frame = addCostItem( file, { schedule: budget, name: 'Shell', identification: '1' } );
const slabCost = addCostItem( file, { parent: frame, name: 'Slab concrete', identification: '1.1' } );
takeOff( file, slabCost, [ slab ], 'NetVolume' );
addValues( file, slabCost, [ { value: 115, category: 'Material' }, { value: 45, category: 'Labour' } ] );
assignCostItem( file, slabCost, [ pour ] );
const wallCost = addCostItem( file, { parent: frame, name: 'Wall concrete', identification: '1.2' } );
takeOff( file, wallCost, walls, 'NetVolume' );
addValues( file, wallCost, [ { value: 130, category: 'Material' }, { value: 70, category: 'Labour' } ] );
assignCostItem( file, wallCost, [ build ] );

// progress at a status date
recordProgress( file, pour, { actualStart: '2027-03-01', actualFinish: '2027-03-04', statusDate: '2027-03-10' } );
recordProgress( file, build, { actualStart: '2027-03-09', completion: 0.15, statusDate: '2027-03-10' } );
const replanned = cascade( file, plan );

// the report
const money = ( value: number ) => value.toLocaleString( 'en', { maximumFractionDigits: 0 } );
const table = ( rows: ( string | number )[][] ) => {

	const widths = rows[ 0 ]!.map( ( _, column ) => Math.max( ...rows.map( ( row ) => String( row[ column ] ).length ) ) );
	return rows.map( ( row ) => row.map( ( cell, column ) => String( cell ).padEnd( widths[ column ]! ) ).join( '  ' ) ).join( '\n' );

};

const taskTable = ( rows: typeof tasks ) => table( [
	[ 'Task', 'Days', 'Start', 'Finish', 'Float', 'Critical' ],
	...rows.map( ( row ) => [ '  '.repeat( row.depth ) + row.name, row.duration, row.start ?? '', row.finish ?? '', row.float ?? '', row.critical ? 'yes' : '' ] ),
] );
const value = earnedValue( budget, '2027-03-10' );

const report = [
	'PLAN (critical path, holiday on 2027-03-12)',
	taskTable( tasks ),
	'',
	'4D OF THE PLAN',
	...planned4d,
	'',
	'PLAN AFTER PROGRESS (status date 2027-03-10: slab poured, walls 15 %)',
	taskTable( replanned ),
	'',
	'4D on 2027-03-10 (actual):  ' + states( '2027-03-10' ),
	'',
	'RESOURCES',
	table( [[ 'Resource', 'Class', 'Quantity', 'Cost' ], ...resourceRows( file ).map( ( row ) => [ '  '.repeat( row.depth ) + row.name, row.ifcClass, row.quantity ? `${ row.quantity.value } ${ row.quantity.ifcClass }` : '', money( row.cost ) ] ) ] ),
	'',
	'BUDGET',
	table( [[ 'Code', 'Item', 'Quantity', 'Rate', 'Total' ], ...costRows( budget ).map( ( row ) => [ row.identification, '  '.repeat( row.depth ) + row.name, row.quantity ? `${ row.quantity.value } ${ row.quantity.ifcClass }` : '', row.rate ? money( row.rate ) : '', money( row.total ) ] ) ] ),
	`Total: ${ money( scheduleTotal( budget ) ) }`,
	'',
	'CASH FLOW',
	table( [[ 'Month', 'Planned', 'Cumulative' ], ...cashFlow( budget ).map( ( row ) => [ row.month, money( row.planned ), money( row.cumulative ) ] ) ] ),
	'',
	`EARNED VALUE on 2027-03-10: planned ${ money( value.planned ) }, earned ${ money( value.earned ) }, SPI ${ value.spi.toFixed( 2 ) }`,
].join( '\n' );

document.querySelector( 'pre' )!.textContent = report;
const link = document.querySelector( 'a' )!;
link.href = URL.createObjectURL( new Blob( [ file.toString() ], { type: 'application/octet-stream' } ) );
link.hidden = false;
console.log( report );
