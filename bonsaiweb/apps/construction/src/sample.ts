// This file was generated with the assistance of an AI coding tool.
//
// The sample plan: a work schedule, resources and a budget for the elements
// of the live file of the first model, so that the panels have something to
// show. The plan goes up the building storey by storey: erect the frame, pour
// the slab, let it cure; then fit out and hand over. One undo step.

import { bonsaiError, defineOperation, liveFile } from '@aeco-dev/bonsaiweb';
import type { Context } from '@aeco-dev/bonsaiweb';
import type { EntityInstance, File } from '@aeco-dev/ifcopenshell';
import {
	addCostItem, addCostSchedule, addQuantity, addResource, addTask, addValues, addWorkCalendar, addWorkSchedule, assignCalendar, assignCostItem, assignOutputs,
	assignToTask, cascade, linkTasks, recordProgress, setRates, setResourceQuantity, setWork,
} from './construction/index.js';

/** Plans the elements of the first live file, storey by storey. */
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

const FRAME = [ 'IfcColumn', 'IfcBeam', 'IfcMember', 'IfcWall' ];
const SLABS = [ 'IfcSlab', 'IfcFooting' ];
const isOf = ( item: EntityInstance, classes: string[] ): boolean => classes.some( ( name ) => item.isA( name ) );

/** The storeys of the elements, low to high; the elements in no storey are in a last one with no name. */
function storeysOf( file: File, products: EntityInstance[] ): Array<{ name: string, products: EntityInstance[] }> {

	const storeyOf = new Map<number, EntityInstance>();
	for ( const rel of file.byType( 'IfcRelContainedInSpatialStructure' ) ) {

		if ( rel.RelatingStructure?.isA( 'IfcBuildingStorey' ) ) for ( const item of rel.RelatedElements ?? [] ) storeyOf.set( item.id(), rel.RelatingStructure );

	}

	const groups = new Map<EntityInstance | null, EntityInstance[]>();
	for ( const item of products ) {

		const storey = storeyOf.get( item.id() ) ?? null;
		groups.set( storey, [ ...( groups.get( storey ) ?? [] ), item ] );

	}

	return [ ...groups ]
		.sort( ( [ a ], [ b ] ) => ( a ? Number( a.Elevation ?? 0 ) : Infinity ) - ( b ? Number( b.Elevation ?? 0 ) : Infinity ) )
		.map( ( [ storey, items ] ) => ( { name: storey?.Name ?? 'Building', products: items } ) );

}

/** Writes the sample plan into `file`, for its elements. The file needs an IfcProject. */
export function samplePlan( file: File ): void {

	const products = file.byType( 'IfcElement' ).filter( ( item: EntityInstance ) => ! item.isA( 'IfcOpeningElement' ) );
	const frameAll = products.filter( ( item ) => isOf( item, FRAME ) );
	const slabsAll = products.filter( ( item ) => isOf( item, SLABS ) );
	const rest = products.filter( ( item ) => ! frameAll.includes( item ) && ! slabsAll.includes( item ) );

	// resources
	const erectors = addResource( file, { ifcClass: 'IfcCrewResource', name: 'Steel erectors' } );
	const fixers = addResource( file, { name: 'Erectors', parent: erectors } );
	setRates( file, fixers, [ { value: 42, per: 'hour', category: 'Labour' } ] );
	const crane = addResource( file, { ifcClass: 'IfcConstructionEquipmentResource', name: 'Mobile crane', parent: erectors } );
	setRates( file, crane, [ { value: 950, per: 'day', category: 'Plant' } ] );
	const gang = addResource( file, { ifcClass: 'IfcCrewResource', name: 'Concrete gang' } );
	const operatives = addResource( file, { name: 'Operatives', parent: gang } );
	setRates( file, operatives, [ { value: 38, per: 'hour', category: 'Labour' } ] );
	const concrete = addResource( file, { ifcClass: 'IfcConstructionMaterialResource', name: 'C30/37 concrete', parent: gang } );
	setResourceQuantity( file, concrete, { ifcClass: 'IfcQuantityVolume', value: 50 * Math.max( 1, slabsAll.length ) } );
	setRates( file, concrete, [ { value: 115, per: 'unit', category: 'Material' } ] );
	const pump = addResource( file, { ifcClass: 'IfcConstructionEquipmentResource', name: 'Concrete pump', parent: gang } );
	setRates( file, pump, [ { value: 130, per: 'day', category: 'Plant' } ] );
	const fitters = addResource( file, { name: 'Fitters' } );
	setRates( file, fitters, [ { value: 32, per: 'hour', category: 'Labour' } ] );

	// planning and costing, storey by storey
	const plan = addWorkSchedule( file, { name: 'Construction', start: '2027-03-01' } );
	const budget = addCostSchedule( file, { name: 'Budget', status: 'DRAFT' } );
	const calendar = addWorkCalendar( file, { weekdays: [ 1, 2, 3, 4, 5 ], holidays: [ '2027-04-05' ] } );
	const roots: EntityInstance[] = [];
	const firsts: EntityInstance[] = [];
	let previous: EntityInstance | null = null;
	for ( const [ i, storey ] of storeysOf( file, [ ...frameAll, ...slabsAll ] ).entries() ) {

		const code = String( i + 1 );
		const frame = storey.products.filter( ( item ) => isOf( item, FRAME ) );
		const slabs = storey.products.filter( ( item ) => isOf( item, SLABS ) );
		const level = addTask( file, { schedule: plan, name: storey.name, identification: code } );
		const cost = addCostItem( file, { schedule: budget, name: storey.name, identification: code } );
		roots.push( level );
		if ( frame.length ) {

			const erect = addTask( file, { parent: level, name: 'Erect the frame', duration: Math.max( 2, Math.ceil( frame.length / 12 ) ) } );
			assignOutputs( file, erect, frame );
			assignToTask( file, erect, [ fixers, crane ] );
			if ( previous ) linkTasks( file, previous, erect, { lag: 2 } );
			previous = erect;
			firsts.push( erect );
			const steel = addCostItem( file, { parent: cost, name: 'Structural steel', identification: `${ code }.1` } );
			addQuantity( file, steel, { ifcClass: 'IfcQuantityCount', value: frame.length } );
			addValues( file, steel, [ { value: 1100, category: 'Material' }, { value: 350, category: 'Labour' } ] );
			assignCostItem( file, steel, [ erect ] );

		}

		if ( slabs.length ) {

			const pour = addTask( file, { parent: level, name: 'Pour the slab', duration: 2 * slabs.length } );
			const cure = addTask( file, { parent: level, name: 'Cure the slab', duration: 5 } );
			assignOutputs( file, pour, slabs );
			assignToTask( file, pour, [ operatives, concrete, pump ] );
			if ( previous ) linkTasks( file, previous, pour );
			linkTasks( file, pour, cure );
			previous = cure;
			firsts.push( pour );
			const slab = addCostItem( file, { parent: cost, name: 'Slab concrete', identification: `${ code }.2` } );
			addQuantity( file, slab, { ifcClass: 'IfcQuantityVolume', value: 50 * slabs.length } );
			addValues( file, slab, [ { value: 115, category: 'Material' }, { value: 45, category: 'Labour' } ] );
			assignCostItem( file, slab, [ pour ] );

		}

	}

	setWork( file, fixers, 4 * 8 * Math.max( 2, Math.ceil( frameAll.length / 12 ) ) );
	setWork( file, operatives, 5 * 8 * 2 * Math.max( 1, slabsAll.length ) );
	const fit = addTask( file, { schedule: plan, name: 'Fit out', identification: String( roots.length + 1 ), duration: 20 } );
	const handover = addTask( file, { schedule: plan, name: 'Handover', identification: String( roots.length + 2 ), milestone: true } );
	if ( previous ) linkTasks( file, previous, fit );
	linkTasks( file, fit, handover );
	assignOutputs( file, fit, rest );
	assignToTask( file, fit, [ fitters ] );
	assignCalendar( file, calendar, [ ...roots, fit, handover ] );
	const fitCost = addCostItem( file, { schedule: budget, name: 'Fit out', identification: String( roots.length + 1 ) } );
	addQuantity( file, fitCost, { ifcClass: 'IfcQuantityCount', value: Math.max( 1, rest.length ) } );
	addValues( file, fitCost, [ { value: 450, category: 'Products' } ] );
	assignCostItem( file, fitCost, [ fit ] );

	// progress at a status date: the first task is done, the second under way
	const status = '2027-03-17';
	if ( firsts[ 0 ] ) recordProgress( file, firsts[ 0 ], { actualStart: '2027-03-01', actualFinish: '2027-03-05', statusDate: status } );
	if ( firsts[ 1 ] ) recordProgress( file, firsts[ 1 ], { actualStart: '2027-03-08', completion: 0.6, statusDate: status } );
	cascade( file, plan );

}
