// This file was generated with the assistance of an AI coding tool.
//
// The sample plan: a work schedule, resources and a budget for the elements
// of the live file of the first model (load the sample model first), so
// that the panels have something to show. One undo step.

import { bonsaiError, defineOperation, liveFile } from '@aeco-dev/bonsaiweb';
import type { Context } from '@aeco-dev/bonsaiweb';
import type { EntityInstance, File } from '@aeco-dev/ifcopenshell';
import {
	addCostItem, addCostSchedule, addQuantity, addResource, addTask, addValues, addWorkCalendar, addWorkSchedule, assignCalendar, assignCostItem, assignOutputs,
	assignToTask, cascade, linkTasks, recordProgress, setRates, setResourceQuantity, setWork,
} from './construction/index.js';

/** Plans the elements of the first live file: the slabs, the walls, the rest. */
export const addSamplePlan = defineOperation( {
	id: 'addSamplePlan',
	label: 'Sample plan',
	undoable: true,
	available: ( context ) => ( context.models.some( ( model ) => model.live ) ? true : 'Load a model first' ),
	run: ( context: Context ): void => {

		const model = context.models.find( ( item ) => item.live );
		const file = model ? liveFile( context, model.id ) : null;
		if ( ! file ) throw bonsaiError( 'NOT_FOUND', 'Load a model first' );
		samplePlan( file );

	},
} );

/** Writes the sample plan into `file`, for its elements. The file needs an IfcProject. */
export function samplePlan( file: File ): void {

	const products = file.byType( 'IfcElement' ).filter( ( item: EntityInstance ) => ! item.isA( 'IfcOpeningElement' ) );
	const slabs = products.filter( ( item: EntityInstance ) => item.isA( 'IfcSlab' ) || item.isA( 'IfcFooting' ) );
	const walls = products.filter( ( item: EntityInstance ) => item.isA( 'IfcWall' ) || item.isA( 'IfcColumn' ) );
	const rest = products.filter( ( item: EntityInstance ) => ! slabs.includes( item ) && ! walls.includes( item ) );

	// planning
	const plan = addWorkSchedule( file, { name: 'Construction', start: '2027-03-01' } );
	const shell = addTask( file, { schedule: plan, name: 'Shell', identification: 'S' } );
	const pour = addTask( file, { parent: shell, name: 'Pour the slab', duration: 3 } );
	const cure = addTask( file, { parent: shell, name: 'Cure the slab', duration: 5 } );
	const build = addTask( file, { parent: shell, name: 'Build the walls', duration: 8 } );
	const fit = addTask( file, { schedule: plan, name: 'Fit out', identification: 'F', duration: 10 } );
	const handover = addTask( file, { schedule: plan, name: 'Handover', identification: 'H', milestone: true } );
	linkTasks( file, pour, build, { lag: 2 } );
	linkTasks( file, pour, cure, { type: 'START_START', lag: 1 } );
	linkTasks( file, build, fit );
	linkTasks( file, fit, handover );
	assignOutputs( file, pour, slabs );
	assignOutputs( file, build, walls );
	assignOutputs( file, fit, rest );
	assignCalendar( file, addWorkCalendar( file, { weekdays: [ 1, 2, 3, 4, 5 ], holidays: [ '2027-03-12' ] } ), [ shell, fit, handover ] );

	// resources
	const gang = addResource( file, { ifcClass: 'IfcCrewResource', name: 'Concrete gang' } );
	const operatives = addResource( file, { name: 'Operatives', parent: gang } );
	setWork( file, operatives, 4 * 11 * 8 );
	setRates( file, operatives, [ { value: 38, per: 'hour', category: 'Labour' } ] );
	const concrete = addResource( file, { ifcClass: 'IfcConstructionMaterialResource', name: 'C30 concrete', parent: gang } );
	setResourceQuantity( file, concrete, { ifcClass: 'IfcQuantityVolume', value: 23 } );
	setRates( file, concrete, [ { value: 115, per: 'unit', category: 'Material' } ] );
	const fitters = addResource( file, { name: 'Fitters' } );
	setRates( file, fitters, [ { value: 32, per: 'hour', category: 'Labour' } ] );
	const pump = addResource( file, { ifcClass: 'IfcConstructionEquipmentResource', name: 'Concrete pump' } );
	setRates( file, pump, [ { value: 130, per: 'day', category: 'Plant' } ] );
	assignToTask( file, pour, [ operatives, pump, concrete ] );
	assignToTask( file, build, [ operatives, concrete ] );
	assignToTask( file, fit, [ fitters ] );

	// costing
	const budget = addCostSchedule( file, { name: 'Budget', status: 'DRAFT' } );
	const frame = addCostItem( file, { schedule: budget, name: 'Shell', identification: '1' } );
	const slabCost = addCostItem( file, { parent: frame, name: 'Slab concrete', identification: '1.1' } );
	addQuantity( file, slabCost, { ifcClass: 'IfcQuantityVolume', value: 12 } );
	addValues( file, slabCost, [ { value: 115, category: 'Material' }, { value: 45, category: 'Labour' } ] );
	assignCostItem( file, slabCost, [ pour ] );
	const wallCost = addCostItem( file, { parent: frame, name: 'Wall concrete', identification: '1.2' } );
	addQuantity( file, wallCost, { ifcClass: 'IfcQuantityVolume', value: 11 } );
	addValues( file, wallCost, [ { value: 130, category: 'Material' }, { value: 70, category: 'Labour' } ] );
	assignCostItem( file, wallCost, [ build ] );
	const fitCost = addCostItem( file, { schedule: budget, name: 'Fit out', identification: '2' } );
	addQuantity( file, fitCost, { ifcClass: 'IfcQuantityCount', value: Math.max( 1, rest.length ) } );
	addValues( file, fitCost, [ { value: 450, category: 'Products' } ] );
	assignCostItem( file, fitCost, [ fit ] );

	// progress at a status date, then the dates
	recordProgress( file, pour, { actualStart: '2027-03-01', actualFinish: '2027-03-04', statusDate: '2027-03-10' } );
	recordProgress( file, build, { actualStart: '2027-03-09', completion: 0.15, statusDate: '2027-03-10' } );
	cascade( file, plan );

}
