// This file was generated with the assistance of an AI coding tool.
//
// The construction programme, cost plan, orders and resources of an IFC
// model, read from its own entities:
//   tasks      the leaf IfcTask of the live work schedule, with baseline dates
//              (IfcRelDefinesByObject), logic (IfcRelSequence), resources
//              (IfcRelAssignsToProcess) and the cost line that controls them
//   calendar   the IfcWorkCalendar
//   cost       the budget IfcCostSchedule as a tree (IfcRelNests), with the
//              committed amounts (orders) and the actual cost
//   orders     IfcProjectOrder, their supplier and the lines they commit
//   resources  crews, equipment and materials
// The reader keeps no edits. The progress the user enters is an argument:
// review( day, progress ) shows it, writeProgress( progress ) writes it into
// the file. Property sets with the names LOG_WorkPackage, LOG_CostControl
// and LOG_Commitment, and others of the same meaning, are used when present.

import type { EntityInstance, File } from '@aeco-dev/ifcopenshell';
import { readCalendar } from './calendar.js';
import { DAY, dayOf, days, entities, field, idOf, isA, isEntity, iso, one, parse, round, setsOf, textOf, uniq, unwrap } from './ifc.js';
import type { Attr } from './ifc.js';
import type {
	Contingency, CostRow, CostStatus, CostSum, Crew, Day, Equipment, Link, Material, OrderLine, Programme, ProgrammeOrder, ProgrammeTask, Progress,
	PropertySets, PropertyValue, ReviewData, ReviewTask, TaskCost,
} from './types.js';

/** The first numeric property whose name matches, across every set of an entity. */
function propNumber( sets: PropertySets, pattern: RegExp ): number | null {

	for ( const values of Object.values( sets ) ) {

		for ( const [ name, value ] of Object.entries( values ) ) {

			if ( pattern.test( name ) && Number.isFinite( Number( value ) ) && value !== '' && value !== null ) return Number( value );

		}

	}

	return null;

}

/** The first text property whose name matches, across every set of an entity. */
function propText( sets: PropertySets, pattern: RegExp ): string | null {

	for ( const values of Object.values( sets ) ) {

		for ( const [ name, value ] of Object.entries( values ) ) {

			const v = Array.isArray( value ) ? value[ 0 ] : value;
			if ( pattern.test( name ) && v != null && v !== '' ) return String( v );

		}

	}

	return null;

}

// --- Relationships, read once --------------------------------------------------------

type Id = number | null;

function relations( file: File ) {

	const push = <T>( map: Map<Id, T[]>, key: Id, value: T ): void => {

		if ( key == null ) return;
		const items = map.get( key );
		if ( items ) items.push( value );
		else map.set( key, [ value ] );

	};

	const controls = new Map<Id, EntityInstance[]>(); // control id → objects
	for ( const rel of file.byType( 'IfcRelAssignsToControl' ) ) {

		const control = field( rel, 'RelatingControl' );
		for ( const object of entities( field( rel, 'RelatedObjects' ) ) ) push( controls, idOf( control ), object );

	}

	const children = new Map<Id, EntityInstance[]>(); // parent id → nested objects
	const parent = new Map<Id, EntityInstance>(); // child id → parent
	for ( const rel of file.byType( 'IfcRelNests' ) ) {

		const whole = field( rel, 'RelatingObject' );
		for ( const part of entities( field( rel, 'RelatedObjects' ) ) ) {

			push( children, idOf( whole ), part );
			if ( isEntity( whole ) ) parent.set( idOf( part ), whole );

		}

	}

	const operatesOn = new Map<Id, EntityInstance[]>(); // process id → resources and products assigned to it
	for ( const rel of file.byType( 'IfcRelAssignsToProcess' ) ) {

		const process = field( rel, 'RelatingProcess' );
		for ( const object of entities( field( rel, 'RelatedObjects' ) ) ) push( operatesOn, idOf( process ), object );

	}

	const outputs = new Map<Id, EntityInstance[]>(); // task id → products (IfcRelAssignsToProduct, product → task)
	for ( const rel of file.byType( 'IfcRelAssignsToProduct' ) ) {

		const product = field( rel, 'RelatingProduct' );
		if ( ! isEntity( product ) ) continue;
		for ( const object of entities( field( rel, 'RelatedObjects' ) ) ) if ( object.isA( 'IfcTask' ) ) push( outputs, idOf( object ), product );

	}

	const actorOf = new Map<Id, PropertyValue | null>(); // object id → actor name
	for ( const rel of file.byType( 'IfcRelAssignsToActor' ) ) {

		const actor = field( rel, 'RelatingActor' );
		const who = field( field( actor, 'TheActor' ), 'Name' ) ?? field( actor, 'Name' );
		const name = unwrap( who );
		for ( const object of entities( field( rel, 'RelatedObjects' ) ) ) actorOf.set( idOf( object ), typeof name === 'string' || typeof name === 'number' || typeof name === 'boolean' ? name : null );

	}

	const sequence: { from: Id, to: Id, type: string, lag: number }[] = [];
	for ( const rel of file.byType( 'IfcRelSequence' ) ) {

		const type = unwrap( field( rel, 'SequenceType' ) );
		sequence.push( {
			from: idOf( field( rel, 'RelatingProcess' ) ),
			to: idOf( field( rel, 'RelatedProcess' ) ),
			type: typeof type === 'string' ? type : 'FINISH_START',
			lag: days( field( field( rel, 'TimeLag' ), 'LagValue' ) ) ?? 0,
		} );

	}

	const declares = new Map<Id, EntityInstance>(); // live task id → baseline copy
	for ( const rel of file.byType( 'IfcRelDefinesByObject' ) ) {

		const original = field( rel, 'RelatingObject' );
		for ( const copy of entities( field( rel, 'RelatedObjects' ) ) ) declares.set( idOf( original ), copy );

	}

	return { controls, parent, children, operatesOn, outputs, actorOf, sequence, declares };

}

// --- Schedules -----------------------------------------------------------------------

const upper = ( value: unknown ): string => String( value ?? '' ).toUpperCase();

function pickLive( file: File ): EntityInstance | null {

	const all = file.byType( 'IfcWorkSchedule' );
	const type = ( s: EntityInstance ) => unwrap( field( s, 'PredefinedType' ) );
	const purpose = ( s: EntityInstance ) => upper( unwrap( field( s, 'Purpose' ) ) );
	return all.find( ( s ) => purpose( s ) === 'CONSTRUCTION' && type( s ) !== 'BASELINE' )
		?? all.find( ( s ) => type( s ) === 'PLANNED' && ! /installation|logistics/i.test( textOf( s, 'Name' ) ?? '' ) )
		?? all.find( ( s ) => type( s ) !== 'BASELINE' )
		?? null;

}

function pickBudget( file: File ) {

	const all = file.byType( 'IfcCostSchedule' );
	const type = ( s: EntityInstance ) => unwrap( field( s, 'PredefinedType' ) );
	const superseded = ( s: EntityInstance ) => /superseded/i.test( textOf( s, 'Status' ) ?? '' );
	const objectType = ( s: EntityInstance ) => upper( unwrap( field( s, 'ObjectType' ) ) );
	const usable = all.filter( ( s ) => ! superseded( s ) );
	const budget = usable.find( ( s ) => type( s ) === 'BUDGET' )
		?? usable.find( ( s ) => type( s ) === 'COSTPLAN' )
		?? usable.find( ( s ) => type( s ) === 'ESTIMATE' )
		?? all.find( ( s ) => type( s ) === 'BUDGET' )
		?? usable.find( ( s ) => ! [ 'COMMITMENT', 'ACTUAL', 'CASHFLOW' ].includes( objectType( s ) ) )
		?? null;
	return {
		budget,
		commitment: all.find( ( s ) => objectType( s ) === 'COMMITMENT' ) ?? null,
		actual: all.find( ( s ) => objectType( s ) === 'ACTUAL' ) ?? null,
	};

}

const QUANTITY_KEYS = [ 'LengthValue', 'AreaValue', 'VolumeValue', 'CountValue', 'WeightValue', 'TimeValue' ];

/** Total of a cost item: its values, times its quantity when it has one. */
function itemTotal( item: Attr ): number | null {

	const values = entities( field( item, 'CostValues' ) );
	if ( ! values.length ) return null;
	let sum = 0;
	for ( const v of values ) {

		const applied = unwrap( field( v, 'AppliedValue' ) );
		// An IfcMeasureWithUnit has no AppliedValue: it counts 0, as before.
		const n = isEntity( applied ) ? Number( unwrap( field( applied, 'AppliedValue' ) ) ) : Number( applied );
		if ( Number.isFinite( n ) ) sum += n;

	}

	const quantities = entities( field( item, 'CostQuantities' ) );
	if ( quantities.length ) {

		let q = 0;
		for ( const quantity of quantities ) {

			for ( const key of QUANTITY_KEYS ) {

				const raw = unwrap( field( quantity, key ) );
				const n = raw == null ? NaN : Number( raw );
				if ( Number.isFinite( n ) ) {

					q += n;
					break;

				}

			}

		}

		if ( q > 0 ) sum *= q;

	}

	return sum;

}

function currencyOf( file: File ): string {

	const value = unwrap( field( file.byType( 'IfcMonetaryUnit' )[ 0 ], 'Currency' ) );
	return typeof value === 'string' ? value : 'GBP';

}

// --- The reader ----------------------------------------------------------------------

/** A line of the cost plan. */
interface CostNode {
	code: string;
	item: EntityInstance | null;
	sets: PropertySets;
	name: string;
	parent: string | null;
	children: string[];
}

/** The progress of a task with the edits: what the old reader kept in the task. */
interface TaskState {
	edited: boolean;
	progress: number | null;
	done: boolean;
}

/** What follows the progress entered: the progress of each task and the cost. */
interface ProgressState {
	task: ( t: ProgrammeTask ) => TaskState;
	status: ( code: string ) => CostStatus | null;
	costs: Map<string, TaskCost | null>;
	total: CostStatus | null;
}

const COST_FIELDS = [ 'budget', 'committed', 'actual', 'forecast', 'variance', 'headroom' ] as const;
const TO_DATE = /^(ActualCost|ValueToDate|CostToDate|Spent)/i;
const ORDER_TYPE: Record<string, string> = { WORKORDER: 'WORK_ORDER', CHANGEORDER: 'VARIATION', PURCHASEORDER: 'PURCHASE_ORDER', MAINTENANCEWORKORDER: 'WORK_ORDER', MOVEORDER: 'WORK_ORDER' };

/** The programme, cost plan, orders and resources of an open IFC file. */
export function readIfcProgramme( file: File ): Programme {

	const rel = relations( file );
	const calendar = readCalendar( file );
	const currency = currencyOf( file );
	const project = file.byType( 'IfcProject' )[ 0 ];
	const projectName = textOf( project, 'LongName' ) || textOf( project, 'Name' ) || 'Project';

	// --- Tasks: the tree of the live schedule ------------------------------------------

	const schedule = pickLive( file );
	const roots = schedule ? ( rel.controls.get( idOf( schedule ) ) ?? [] ).filter( ( o ) => o.isA( 'IfcTask' ) ) : [];
	const kids = ( task: EntityInstance ) => ( rel.children.get( idOf( task ) ) ?? [] ).filter( ( o ) => o.isA( 'IfcTask' ) );
	// One project task over everything: its children are the blocks.
	const blocks = roots.length === 1 && kids( roots[ 0 ]! ).length ? kids( roots[ 0 ]! ) : roots;

	const usedIds = new Set<string>();
	const taskId = new Map<Id, string>(); // entity id → task id
	const keyFor = ( entity: EntityInstance ): string => {

		const known = taskId.get( idOf( entity ) );
		if ( known !== undefined ) return known;
		let id = textOf( entity, 'Identification' ) || textOf( entity, 'GlobalId' ) || `T${ idOf( entity ) }`;
		if ( usedIds.has( id ) ) id = `${ id }#${ idOf( entity ) }`;
		usedIds.add( id );
		taskId.set( idOf( entity ), id );
		return id;

	};

	const timeOf = ( entity: EntityInstance ) => {

		const time = field( entity, 'TaskTime' );
		return {
			start: dayOf( field( time, 'ScheduleStart' ) ) ?? dayOf( field( time, 'EarlyStart' ) ),
			finish: dayOf( field( time, 'ScheduleFinish' ) ) ?? dayOf( field( time, 'EarlyFinish' ) ),
			actualStart: dayOf( field( time, 'ActualStart' ) ),
			actualFinish: dayOf( field( time, 'ActualFinish' ) ),
			completion: Number( unwrap( field( time, 'Completion' ) ) ),
			critical: unwrap( field( time, 'IsCritical' ) ) === true,
			float: days( field( time, 'TotalFloat' ) ),
			status: dayOf( field( time, 'StatusTime' ) ),
			// MEASURED: the progress was entered by a person, not computed from the dates.
			measured: String( unwrap( field( time, 'DataOrigin' ) ) ?? '' ) === 'MEASURED',
		};

	};

	// Each leaf with its block and its phase (the summary task under the block it sits in).
	const leaves: { entity: EntityInstance, block: EntityInstance, phaseOf: EntityInstance | null }[] = [];
	const walk = ( entity: EntityInstance, block: EntityInstance, phaseOf: EntityInstance | null ): void => {

		const children = kids( entity );
		if ( ! children.length ) {

			leaves.push( { entity, block, phaseOf } );
			return;

		}

		for ( const child of children ) walk( child, block, entity === block ? null : phaseOf ?? entity );

	};

	for ( const block of blocks ) walk( block, block, null );

	// --- Cost plan: the WBS tree of the budget schedule ---------------------------------

	const { budget: budgetSchedule, commitment: commitmentSchedule, actual: actualSchedule } = pickBudget( file );
	const nodes = new Map<string, CostNode>(); // code → node
	const codeOfItem = new Map<Id, string>(); // cost item entity id → code
	let rootCode: string | null = null;
	if ( budgetSchedule ) {

		const tops = ( rel.controls.get( idOf( budgetSchedule ) ) ?? [] ).filter( ( o ) => o.isA( 'IfcCostItem' ) );
		const ident = ( item: EntityInstance ) => String( textOf( item, 'Identification' ) || `I${ idOf( item ) }` );
		const costKids = ( item: EntityInstance ) => ( rel.children.get( idOf( item ) ) ?? [] ).filter( ( o ) => o.isA( 'IfcCostItem' ) );
		const addNode = ( item: EntityInstance, parentCode: string, index: number ): void => {

			let code = ident( item );
			if ( parentCode && ! code.startsWith( `${ parentCode }.` ) ) code = `${ parentCode }.${ code.replaceAll( '.', '-' ) || index }`;
			while ( nodes.has( code ) ) code = `${ code }-${ idOf( item ) }`;
			nodes.set( code, { code, item, sets: setsOf( item ), name: textOf( item, 'Name' ) ?? code, parent: parentCode, children: [] } );
			codeOfItem.set( idOf( item ), code );
			nodes.get( parentCode )?.children.push( code );
			costKids( item ).forEach( ( child, i ) => addNode( child, code, i + 1 ) );

		};

		const top = tops[ 0 ];
		if ( tops.length === 1 && top ) {

			const code = ident( top ).replaceAll( '.', '-' );
			rootCode = code;
			nodes.set( code, { code, item: top, sets: setsOf( top ), name: textOf( top, 'Name' ) ?? code, parent: null, children: [] } );
			codeOfItem.set( idOf( top ), code );
			costKids( top ).forEach( ( child, i ) => addNode( child, code, i + 1 ) );

		} else if ( tops.length ) {

			const code = String( textOf( budgetSchedule, 'Identification' ) || 'WBS' ).replaceAll( '.', '-' );
			rootCode = code;
			nodes.set( code, { code, item: null, sets: {}, name: textOf( budgetSchedule, 'Name' ) ?? 'Cost plan', parent: null, children: [] } );
			tops.forEach( ( item, i ) => addNode( item, code, i + 1 ) );

		}

	}

	const nodeOf = ( code: string ): CostNode => nodes.get( code )!;

	// Tasks and products each budget line controls; the deepest line of a task is its WBS line.
	const depth = ( code: string ) => code.split( '.' ).length;
	const linesOfEntity = new Map<Id, string[]>(); // task entity id → codes of the lines controlling it
	const assetOfLine = new Map<string, string | null>(); // code → equipment resource id
	for ( const [ code, node ] of nodes ) {

		if ( ! node.item ) continue;
		for ( const object of rel.controls.get( idOf( node.item ) ) ?? [] ) {

			if ( object.isA( 'IfcTask' ) ) {

				const codes = linesOfEntity.get( idOf( object ) );
				if ( codes ) codes.push( code );
				else linesOfEntity.set( idOf( object ), [ code ] );

			} else if ( object.isA( 'IfcConstructionEquipmentResource' ) ) {

				assetOfLine.set( code, textOf( object, 'Identification' ) || textOf( object, 'Name' ) );

			}

		}

	}

	// A task's WBS line: the one leaf line controlling it, or the line over all the
	// leaf lines that do (a task priced by many BOQ lines); its budget is those lines'.
	const wbsOfEntity = new Map<Id, string | null>(); // task entity id → code
	const budgetLinesOf = new Map<Id, string[]>(); // task entity id → leaf codes that price it
	for ( const [ id, codes ] of linesOfEntity ) {

		const leafLines = uniq( codes ).filter( ( c ) => ! nodeOf( c ).children.length );
		if ( leafLines.length > 1 ) {

			let common = leafLines[ 0 ]!.split( '.' );
			for ( const c of leafLines ) {

				const parts = c.split( '.' );
				let n = 0;
				while ( n < common.length && n < parts.length && common[ n ] === parts[ n ] ) n ++;
				common = common.slice( 0, n );

			}

			let code = common.join( '.' );
			while ( code && ! nodes.has( code ) ) code = code.includes( '.' ) ? code.slice( 0, code.lastIndexOf( '.' ) ) : '';
			wbsOfEntity.set( id, code || rootCode );
			budgetLinesOf.set( id, leafLines );

		} else {

			const deepest = codes.reduce( ( a, c ) => ( depth( c ) > depth( a ) ? c : a ), codes[ 0 ]! );
			wbsOfEntity.set( id, deepest );
			budgetLinesOf.set( id, [ deepest ] );

		}

	}

	// --- Resources -------------------------------------------------------------------

	const resourceKey = ( r: EntityInstance ) => String( textOf( r, 'Identification' ) || textOf( r, 'Name' ) || `R${ idOf( r ) }` );
	const crewName = ( r: EntityInstance ) => String( textOf( r, 'Name' ) ?? resourceKey( r ) ).replace( /\s+(gang|operatives|crew)$/i, '' );
	const materialInfo = new Map<string, { name: string, unit: string, total: number | null }>(); // key → name, unit, total
	for ( const r of file.byType( 'IfcConstructionMaterialResource' ) ) {

		const base = field( r, 'BaseQuantity' );
		const q = Array.isArray( base ) ? base[ 0 ] ?? base : base;
		let total: number | null = null;
		let unit = '';
		for ( const [ key, u ] of [[ 'VolumeValue', 'm3' ], [ 'AreaValue', 'm2' ], [ 'LengthValue', 'm' ], [ 'WeightValue', 'kg' ], [ 'CountValue', 'nr' ]] as const ) {

			// A missing value reads as Number( null ), 0: the first key always wins, as before.
			const n = Number( unwrap( field( q, key ) ) );
			if ( Number.isFinite( n ) ) {

				total = n;
				unit = u;
				break;

			}

		}

		materialInfo.set( resourceKey( r ), { name: textOf( r, 'Name' ) ?? resourceKey( r ), unit, total } );

	}

	const equipmentInfo = new Map<string, { name: string, cls: string }>(); // key → name, class
	for ( const r of file.byType( 'IfcConstructionEquipmentResource' ) ) {

		const predefined = unwrap( field( r, 'PredefinedType' ) );
		equipmentInfo.set( resourceKey( r ), { name: textOf( r, 'Name' ) ?? resourceKey( r ), cls: textOf( r, 'ObjectType' ) || ( typeof predefined === 'string' ? predefined : '' ) || 'Equipment' } );

	}

	// --- Leaf tasks --------------------------------------------------------------------

	const tasks: ProgrammeTask[] = [];
	const done0 = new Map<ProgrammeTask, boolean>(); // recorded complete in the file
	for ( const { entity, block, phaseOf } of leaves ) {

		const time = timeOf( entity );
		if ( ! time.start && ! time.finish ) continue;
		const start = ( time.start ?? time.finish )!;
		let finish = ( time.finish ?? start );
		if ( finish < start ) finish = start;
		const id = keyFor( entity );
		const copy = rel.declares.get( idOf( entity ) );
		const base = copy ? timeOf( copy ) : null;
		const sets = setsOf( entity );
		// The work package property set: LOG_WorkPackage, or the project's own (<Project>_WorkPackage).
		const wp = sets.LOG_WorkPackage ?? Object.entries( sets ).find( ( [ setName ] ) => /_WorkPackage$/.test( setName ) )?.[ 1 ] ?? {};
		const milestone = unwrap( field( entity, 'IsMilestone' ) ) === true;
		const assigned = rel.operatesOn.get( idOf( entity ) ) ?? [];
		const crews = assigned.filter( ( r ) => r.isA( 'IfcCrewResource' ) || r.isA( 'IfcLaborResource' ) || r.isA( 'IfcSubContractResource' ) );
		const equipment = assigned.filter( ( r ) => r.isA( 'IfcConstructionEquipmentResource' ) ).map( resourceKey );
		const materials = assigned.filter( ( r ) => r.isA( 'IfcConstructionMaterialResource' ) ).map( resourceKey );
		const name = textOf( entity, 'Name' ) ?? id;
		const blockName = textOf( block, 'Name' ) ?? '';
		const tail = name.includes( ' - ' ) ? name.slice( name.indexOf( ' - ' ) + 3 ) : null;
		const crew = crews[ 0 ];
		const trade = crew ? crewName( crew )
			: textOf( entity, 'ObjectType' ) || tail || String( unwrap( field( entity, 'PredefinedType' ) ) ?? 'Works' ).replaceAll( '_', ' ' ).toLowerCase().replace( /^./, ( c ) => c.toUpperCase() );
		const completion = Number.isFinite( time.completion ) ? ( time.completion > 1 ? time.completion / 100 : time.completion ) : null;
		const measured = time.measured && completion != null;
		const task: ProgrammeTask = {
			id, entity, name, trade,
			block: textOf( block, 'Identification' ) || blockName || 'Works', blockName,
			phase: phaseOf ? textOf( phaseOf, 'Name' ) ?? null : blockName,
			workPackage: wp.WorkPackage ?? tail ?? null, storey: wp.Storey ?? null,
			quantity: wp.Quantity ?? null, unit: wp.Unit ?? null, gangs: wp.Gangs ?? null, gang: wp.GangSize ?? null,
			start, finish,
			baselineStart: base?.start ?? start, baselineFinish: base?.finish ?? finish,
			actualStart: time.actualStart, actualFinish: time.actualFinish, recordedCompletion: completion, statusDate: time.status,
			critical: time.critical, float: time.float,
			duration: milestone ? 0 : Math.max( 1, calendar.span( start, finish ) ),
			milestone, package: wp.Package ?? null, packageName: wp.PackageName ?? null,
			budgetLines: budgetLinesOf.get( idOf( entity ) ) ?? null, activityName: wp.ActivityName ?? null,
			wbs: wbsOfEntity.get( idOf( entity ) ) ?? null,
			equipment, materials,
			products: ( rel.outputs.get( idOf( entity ) ) ?? [] ).map( ( p ) => textOf( p, 'GlobalId' ) ).filter( ( g ): g is string => Boolean( g ) ),
			budgetHint: Number( wp.BudgetCost ) || null,
			// Recorded complete by its status date: done before that day (work done
			// before the status date is often filed as a task on the status date).
			done: measured ? completion >= 0.999 : completion != null && completion >= 0.999 && ( ! time.status || finish <= time.status ),
			// Progress entered by a person (0 to 1): it replaces the progress computed from the dates.
			measured, progress: measured ? completion : null,
			cost: null, budget: 0, before: [], after: [],
		};
		tasks.push( task );
		done0.set( task, task.done );

	}

	tasks.sort( ( a, b ) => ( a.start < b.start ? - 1 : a.start > b.start ? 1 : a.finish < b.finish ? - 1 : a.finish > b.finish ? 1 : 0 ) );
	const taskByEntity = new Map( tasks.map( ( t ) => [ idOf( t.entity ), t ] ) );
	const taskById = new Map( tasks.map( ( t ) => [ t.id, t ] ) );
	const links: Link[] = [];
	for ( const l of rel.sequence ) {

		const from = taskByEntity.get( l.from );
		const to = taskByEntity.get( l.to );
		if ( from && to ) links.push( { ...l, from: from.id, to: to.id } );

	}

	for ( const l of links ) {

		taskById.get( l.to )!.before.push( l.from );
		taskById.get( l.from )!.after.push( l.to );

	}

	const first = tasks[ 0 ];
	const start = first ? tasks.reduce( ( m, t ) => ( t.start < m ? t.start : m ), first.start ) : null;
	const finish = first ? tasks.reduce( ( m, t ) => ( t.finish > m ? t.finish : m ), first.finish ) : null;
	const baselineFinish = first ? tasks.reduce( ( m, t ) => ( t.baselineFinish > m ? t.baselineFinish : m ), first.baselineFinish ) : null;

	// --- Orders --------------------------------------------------------------------

	const commitmentHeads = new Set( commitmentSchedule ? ( rel.controls.get( idOf( commitmentSchedule ) ) ?? [] ).map( idOf ) : [] );
	const leafCodes = ( code: string ): string[] => {

		const out: string[] = [];
		const visit = ( c: string ): void => {

			const n = nodes.get( c );
			if ( ! n ) return;
			if ( n.children.length ) n.children.forEach( visit );
			else out.push( c );

		};

		visit( code );
		return out;

	};

	const orders: ProgrammeOrder[] = [];
	for ( const order of file.byType( 'IfcProjectOrder' ) ) {

		const sets = setsOf( order );
		const commitment = sets.LOG_Commitment ?? {};
		const predefined = unwrap( field( order, 'PredefinedType' ) );
		const objectType = textOf( order, 'ObjectType' );
		const type = one( commitment.OrderType )
			?? ( predefined === 'PURCHASEORDER' && ( objectType === 'SUBCONTRACT' || objectType === 'HIRE_ORDER' ) ? objectType : null )
			?? ( typeof predefined === 'string' ? ORDER_TYPE[ predefined ] : undefined ) ?? ( objectType || 'WORK_ORDER' );
		const controlled = rel.controls.get( idOf( order ) ) ?? [];
		const lineItems = controlled.filter( ( o ) => o.isA( 'IfcCostItem' ) );
		const orderTasks = controlled.filter( ( o ) => o.isA( 'IfcTask' ) ).map( ( o ) => taskByEntity.get( idOf( o ) ) ).filter( ( t ): t is ProgrammeTask => Boolean( t ) );
		let lines: OrderLine[] = [];
		// The order's head in the COMMITMENT schedule gives the amount of each line.
		const head = lineItems.find( ( o ) => commitmentHeads.has( idOf( o ) ) );
		if ( head ) {

			for ( const line of rel.children.get( idOf( head ) ) ?? [] ) {

				const wbs = String( unwrap( field( line, 'Identification' ) ) ?? '' );
				lines.push( { wbs: nodes.has( wbs ) ? wbs : null, amount: round( itemTotal( line ) ?? 0 ), task: null } );

			}

		}

		const value = Number( commitment.OrderValue ) || propNumber( sets, /^OrderValue/i ) || ( lines.length ? lines.reduce( ( s, l ) => s + l.amount, 0 ) : 0 );
		const codes = uniq( lineItems.map( ( o ) => codeOfItem.get( idOf( o ) ) ).flatMap( ( c ) => ( c ? leafCodes( c ) : [] ) ) );
		if ( ! lines.length && codes.length ) {

			// The order's text may state each line: "<WBS code> <name>: <currency> <amount>; …".
			const text = String( unwrap( field( order, 'LongDescription' ) ) ?? unwrap( field( order, 'Description' ) ) ?? '' );
			const stated = codes.map( ( wbs ): OrderLine | null => {

				const code = wbs.replace( /[.*+?^${}()|[\]\\]/g, '\\$&' );
				const m = new RegExp( `(?:^|[;\\n])\\s*${ code }\\b[^;:\\n]*:\\s*[A-Z]{3}\\s*([\\d,]+(?:\\.\\d+)?)` ).exec( text );
				return m ? { wbs, amount: round( Number( m[ 1 ]!.replaceAll( ',', '' ) ) ), task: null } : null;

			} );
			if ( stated.some( Boolean ) ) lines = stated.filter( ( l ): l is OrderLine => Boolean( l ) );

		}

		if ( ! lines.length ) {

			// Otherwise the value is spread over the budget lines it controls, by their budget.
			const weights = codes.map( ( c ) => Math.max( 0, itemTotal( nodeOf( c ).item ) ?? propNumber( nodeOf( c ).sets, /budget/i ) ?? 0 ) );
			const sum = weights.reduce( ( s, w ) => s + w, 0 );
			lines = codes.map( ( wbs, i ) => ( { wbs, amount: round( value * ( sum ? weights[ i ]! / sum : 1 / codes.length ) ), task: null } ) );

		}

		for ( const line of lines ) line.task = orderTasks.find( ( t ) => t.wbs === line.wbs )?.id ?? null;
		for ( const t of orderTasks ) if ( ! lines.some( ( l ) => l.task === t.id ) ) lines.push( { wbs: t.wbs, task: t.id, amount: 0 } );
		const parentOrder = rel.parent.get( idOf( order ) );
		const status = unwrap( field( order, 'Status' ) );
		orders.push( {
			id: String( textOf( order, 'Identification' ) || textOf( order, 'GlobalId' ) ),
			type,
			supplier: rel.actorOf.get( idOf( order ) ) ?? commitment.Supplier ?? propText( sets, /^(Supplier|Contractor|Vendor)$/i ) ?? '—',
			title: textOf( order, 'Name' ) ?? '',
			value: round( value ),
			status: typeof status === 'string' ? status : null,
			date: commitment.DateRaised ?? propText( sets, /^(DateRaised|OrderDate|StartDate|IssueDate)$/i ) ?? null,
			varies: parentOrder && parentOrder.isA( 'IfcProjectOrder' ) ? String( unwrap( field( parentOrder, 'Identification' ) ) ?? '' ) : null,
			trade: propText( sets, /^Trade$/i ),
			asset: null,
			costCode: one( commitment.CostCode ) ?? null,
			lines: lines.filter( ( l ) => l.wbs || l.task ),
			source: null,
		} );

	}

	// --- Cost status of each line ------------------------------------------------------

	const committedOn = new Map<string, number>();
	for ( const o of orders ) for ( const l of o.lines ) if ( l.wbs ) committedOn.set( l.wbs, ( committedOn.get( l.wbs ) ?? 0 ) + l.amount );
	const actualOn = new Map<string, number>();
	if ( actualSchedule ) {

		for ( const item of rel.controls.get( idOf( actualSchedule ) ) ?? [] ) {

			const code = String( unwrap( field( item, 'Identification' ) ) ?? '' );
			if ( nodes.has( code ) ) actualOn.set( code, ( actualOn.get( code ) ?? 0 ) + ( itemTotal( item ) ?? 0 ) );

		}

	}

	const contingencyCode = [ ...nodes.values() ].find( ( n ) => ! n.children.length && ( /contingency/i.test( n.name ) || /CONTINGENCY/i.test( String( one( n.sets.LOG_CostControl?.LineType ) ?? '' ) ) ) )?.code ?? null;

	/** The cost status of each line, with the change of the cost to date from the progress entered. */
	const statusWith = ( progressDelta: Map<string, number> ) => {

		const cache = new Map<string, CostStatus>();
		const status = ( code: string ): CostStatus | null => {

			const cached = cache.get( code );
			if ( cached ) return cached;
			const node = nodes.get( code );
			if ( ! node ) return null;
			let row: Omit<CostStatus, 'parent' | 'children' | 'lineType'>;
			const cc = node.sets.LOG_CostControl ?? {};
			if ( node.children.length ) {

				const below = node.children.map( ( c ) => status( c )! );
				const sum = ( key: 'original' | 'changes' | 'budget' | 'committed' | 'actual' | 'forecast' | 'variance' | 'headroom' ) => round( below.reduce( ( s, k ) => s + ( k[ key ] ?? 0 ), 0 ) );
				row = {
					code, name: node.name, task: null, asset: null,
					original: sum( 'original' ), changes: sum( 'changes' ), budget: sum( 'budget' ), committed: sum( 'committed' ), actual: sum( 'actual' ),
					forecast: sum( 'forecast' ), variance: sum( 'variance' ), headroom: sum( 'headroom' ), over: below.filter( ( k ) => k.over ).length,
				};
				// Cost to date recorded on the summary line when its lines carry none.
				const toDate = row.actual ? null : Number( cc.ActualCost ) || propNumber( node.sets, /^(ActualCost|ValueToDate|CostToDate|Spent)/i );
				if ( toDate ) {

					row.actual = round( toDate );
					row.headroom = round( row.budget - Math.max( row.committed, row.actual ) );

				}

			} else {

				const budget = round( Number( cc.CurrentBudget ) || itemTotal( node.item ) || propNumber( node.sets, /^(Current)?Budget/i ) || 0 );
				const original = round( Number( cc.OriginalBudget ) || budget );
				const committed = round( Number( cc.Committed ) || committedOn.get( code ) || 0 );
				const actual = Math.max( 0, round( ( Number( cc.ActualCost ) || actualOn.get( code ) || propNumber( node.sets, /^(ActualCost|ValueToDate|CostToDate|Spent)/i ) || 0 ) + ( progressDelta.get( code ) ?? 0 ) ) );
				const toComplete = propNumber( node.sets, /^CostToComplete/i );
				const forecast = round( Number( cc.ForecastFinalCost ) || ( toComplete != null ? actual + toComplete : Math.max( budget, committed, actual ) ) );
				const linked = ( rel.controls.get( idOf( node.item ) ) ?? [] ).filter( ( o ) => o.isA( 'IfcTask' ) ).map( ( o ) => taskByEntity.get( idOf( o ) ) ).filter( ( t ): t is ProgrammeTask => Boolean( t ) && t!.wbs === code );
				row = {
					code, name: node.name, task: linked.length === 1 ? linked[ 0 ]!.id : null, asset: assetOfLine.get( code ) ?? null,
					original, changes: round( budget - original ), budget, committed, actual, forecast,
					variance: round( budget - forecast ), headroom: round( budget - Math.max( committed, actual ) ), over: forecast > budget + 0.5,
				};

			}

			const full: CostStatus = { ...row, parent: node.parent, children: node.children, lineType: one( node.sets.LOG_CostControl?.LineType ) ?? ( code === contingencyCode ? 'CONTINGENCY' : null ) };
			cache.set( code, full );
			return full;

		};

		return status;

	};

	// The budget of each task: its lines', each shared by the tasks the line prices, by working days.
	const linesOf = ( t: ProgrammeTask ) => budgetLinesOf.get( idOf( t.entity ) ) ?? [];
	const tasksOfLine = new Map<string, ProgrammeTask[]>();
	for ( const t of tasks ) {

		for ( const code of linesOf( t ) ) {

			const mates = tasksOfLine.get( code );
			if ( mates ) mates.push( t );
			else tasksOfLine.set( code, [ t ] );

		}

	}

	const shareOf = ( t: ProgrammeTask, code: string ) => ( ( mates ) => ( mates.length > 1 ? t.duration / mates.reduce( ( n, m ) => n + m.duration, 0 ) : 1 ) )( tasksOfLine.get( code )! );
	const priceTasks = ( status: ( code: string ) => CostStatus | null ): Map<string, TaskCost | null> => {

		const costs = new Map<string, TaskCost | null>();
		for ( const t of tasks ) {

			const codes = linesOf( t );
			if ( codes.length ) {

				const sum: TaskCost = { budget: 0, committed: 0, actual: 0, forecast: 0, variance: 0, headroom: 0 };
				for ( const code of codes ) {

					const s = status( code )!;
					const share = shareOf( t, code );
					for ( const k of COST_FIELDS ) sum[ k ] += ( s[ k ] ?? 0 ) * share;

				}

				costs.set( t.id, { budget: round( sum.budget ), committed: round( sum.committed ), actual: round( sum.actual ), forecast: round( sum.forecast ), variance: round( sum.variance ), headroom: round( sum.headroom ) } );

			} else {

				costs.set( t.id, null );

			}

		}

		return costs;

	};

	// The date the recorded progress and cost were reported to.
	const rootNode = rootCode ? nodes.get( rootCode ) : undefined;
	const statusDate = tasks.map( ( t ) => t.statusDate ).filter( ( d ): d is Day => Boolean( d ) ).sort().pop()
		?? ( rootNode?.item ? propText( rootNode.sets, /^StatusDate$/i ) : null );

	// --- Time axis -------------------------------------------------------------------

	const monday = ( day: Day ) => iso( parse( day ) - ( ( new Date( parse( day ) ).getUTCDay() + 6 ) % 7 ) * DAY );
	const weeks: Day[] = [];
	if ( start && finish ) for ( let t = parse( monday( start ) ); t <= parse( finish ); t += 7 * DAY ) weeks.push( iso( t ) );
	const weekOf = ( day: Day ) => Math.floor( ( parse( day ) - parse( weeks[ 0 ]! ) ) / ( 7 * DAY ) );
	const spreadCache = new Map<string, { weeks: Record<number, number>, days: number }>();
	const spread = ( task: { id: string, start: Day, finish: Day } ) => {

		const cached = spreadCache.get( task.id );
		if ( cached ) return cached;
		const out: Record<number, number> = {};
		let n = 0;
		for ( let t = parse( task.start ); t <= parse( task.finish ); t += DAY ) {

			const d = iso( t );
			if ( ! calendar.isWorkday( d ) ) continue;
			out[ weekOf( d ) ] = ( out[ weekOf( d ) ] ?? 0 ) + 1;
			n ++;

		}

		const value = { weeks: out, days: Math.max( 1, n ) };
		spreadCache.set( task.id, value );
		return value;

	};

	const load = <T extends { id: string, start: Day, finish: Day }>( mine: T[], weight: ( t: T, n: number ) => number ): number[] => {

		const out: number[] = new Array( weeks.length ).fill( 0 );
		for ( const t of mine ) {

			const { weeks: w, days: n } = spread( t );
			const per = weight( t, n );
			for ( const [ i, d ] of Object.entries( w ) ) {

				const at = Number( i );
				const v = out[ at ];
				if ( v != null ) out[ at ] = v + per * d;

			}

		}

		return out.map( ( v ) => round( v, 2 ) );

	};

	/** Completion from the dates alone (and the tasks recorded complete in the file). */
	const byDates = ( t: ProgrammeTask, day: Day ): number => {

		if ( done0.get( t ) && day >= t.finish ) return 1;
		if ( day <= t.start ) return 0;
		if ( day > t.finish ) return 1;
		return Math.min( 1, calendar.between( calendar.add( t.start, - 1 ), calendar.add( day, - 1 ) ) / Math.max( 1, calendar.span( t.start, t.finish ) ) );

	};

	/** Planned completion of a task at the start of `day`, on its live dates. */
	const plannedAt = ( t: ProgrammeTask, day: Day, progress: number | null ): number => {

		// Progress entered by a person: it is the progress from the status date; before it, not more than it.
		if ( progress != null ) return ! statusDate || day >= statusDate ? progress : Math.min( progress, byDates( t, day ) );
		return byDates( t, day );

	};

	const materialUsers = new Map<string, ProgrammeTask[]>();
	for ( const t of tasks ) {

		for ( const m of t.materials ) {

			const users = materialUsers.get( m );
			if ( users ) users.push( t );
			else materialUsers.set( m, [ t ] );

		}

	}

	const materialShare = ( key: string, t: ProgrammeTask ): number => {

		const total = materialInfo.get( key )?.total ?? null;
		const users = materialUsers.get( key ) ?? [];
		if ( total == null || ! users.length ) return 0;
		return total * t.duration / users.reduce( ( n, u ) => n + u.duration, 0 );

	};

	// --- Progress entered by a person ------------------------------------------------------

	/** The progress of a task in the file: the value entered and saved, else the value from the dates. */
	const baseProgress = ( t: ProgrammeTask ): number => ( t.measured ? t.recordedCompletion ?? 0 : statusDate ? byDates( t, statusDate ) : 0 );

	/** The progress of a task with the edits: an edit is kept when it is not the value of the file. */
	const editOf = ( t: ProgrammeTask, progress: Progress ): TaskState => {

		const value = Object.hasOwn( progress, t.id ) ? progress[ t.id ] : undefined;
		const given = value == null || ! Number.isFinite( Number( value ) ) ? null : Math.min( 1, Math.max( 0, Number( value ) ) );
		const edited = given != null && Math.abs( given - baseProgress( t ) ) > 0.0005;
		const p = edited ? given : t.measured ? t.recordedCompletion : null;
		return { edited, progress: p, done: p != null ? p >= 0.999 : done0.get( t ) ?? false };

	};

	const fileState = ( t: ProgrammeTask ): TaskState => ( { edited: false, progress: t.progress, done: done0.get( t ) ?? false } );

	/** The cost to date of each line follows the progress entered: line budget x share x change of progress. */
	const stateOf = ( progress: Progress ): ProgressState => {

		const edits = new Map<ProgrammeTask, TaskState>();
		for ( const id of Object.keys( progress ) ) {

			const t = taskById.get( id );
			if ( t ) edits.set( t, editOf( t, progress ) );

		}

		const plain = statusWith( new Map() );
		const delta = new Map<string, number>();
		for ( const t of tasks ) {

			const edit = edits.get( t );
			if ( ! edit?.edited ) continue;
			const change = ( edit.progress ?? 0 ) - baseProgress( t );
			for ( const code of linesOf( t ) ) delta.set( code, ( delta.get( code ) ?? 0 ) + plain( code )!.budget * shareOf( t, code ) * change );

		}

		const status = delta.size ? statusWith( delta ) : plain;
		return {
			task: ( t ) => edits.get( t ) ?? fileState( t ),
			status,
			costs: priceTasks( status ),
			total: rootCode ? status( rootCode ) : null,
		};

	};

	// The state of each progress object: a new object for each change of the progress.
	const NONE: Progress = Object.freeze( {} );
	let states = new WeakMap<Progress, ProgressState>();
	const state = ( progress: Progress ): ProgressState => {

		const known = states.get( progress );
		if ( known ) return known;
		const value = stateOf( progress );
		states.set( progress, value );
		return value;

	};

	/** The cost and budget of each task, with the progress of the file. */
	const priceFromFile = (): void => {

		const costs = state( NONE ).costs;
		for ( const t of tasks ) {

			t.cost = costs.get( t.id ) ?? null;
			t.budget = t.cost ? t.cost.budget : round( t.budgetHint ?? 0 );

		}

	};

	priceFromFile();

	/**
	 * Writes the progress entered into the IFC: IfcTaskTime.Completion with DataOrigin MEASURED,
	 * the actual dates, the task status, and the cost to date of the lines the tasks price.
	 * The tasks and lines of the reader then have the values written. Returns the number of tasks written.
	 */
	function writeProgress( progress: Progress ): number {

		const now = state( progress );

		// Puts a number in a single-value property of a property set of an element (same value type).
		const writeNumber = ( element: EntityInstance, setName: string, key: string, value: number ): boolean => {

			for ( const r of entities( field( element, 'IsDefinedBy' ) ) ) {

				const set = r.isA( 'IfcRelDefinesByProperties' ) ? field( r, 'RelatingPropertyDefinition' ) : null;
				if ( ! isA( set, 'IfcPropertySet' ) || field( set, 'Name' ) !== setName ) continue;
				for ( const property of entities( field( set, 'HasProperties' ) ) ) {

					if ( field( property, 'Name' ) !== key || ! property.isA( 'IfcPropertySingleValue' ) ) continue;
					property.set( 'NominalValue', file.create( 'IfcReal', [ value ] ) );
					return true;

				}

			}

			return false;

		};

		const edited = tasks.filter( ( t ) => now.task( t ).edited );
		const lines = new Map<string, { node: CostNode, set: string, key: string, value: number }>(); // code → cost to date with the progress entered
		for ( const node of nodes.values() ) {

			const row = now.status( node.code )!;
			const found = Object.entries( node.sets ).flatMap( ( [ set, values ] ) => Object.keys( values ).filter( ( k ) => TO_DATE.test( k ) && typeof values[ k ] === 'number' ).map( ( k ) => [ set, k ] as const ) );
			for ( const [ set, key ] of found ) if ( Math.abs( ( node.sets[ set ]![ key ] as number ) - row.actual ) > 0.005 ) lines.set( `${ node.code }|${ set }|${ key }`, { node, set, key, value: row.actual } );

		}

		for ( const t of edited ) {

			const time = field( t.entity, 'TaskTime' );
			if ( ! isEntity( time ) ) continue;
			const p = now.task( t ).progress ?? 0;
			const completion = round( p, 4 );
			time.set( 'Completion', completion );
			time.set( 'DataOrigin', 'MEASURED' );
			time.set( 'ActualStart', p > 0 ? `${ t.start }T07:00:00` : null );
			time.set( 'ActualFinish', p >= 0.999 ? `${ t.finish }T17:00:00` : null );
			if ( field( t.entity, 'Status' ) != null ) t.entity.set( 'Status', p >= 0.999 ? 'COMPLETED' : p > 0 ? 'STARTED' : 'NOT STARTED' );
			// The task as the file now says.
			t.measured = true;
			t.recordedCompletion = completion;
			t.progress = completion;
			t.done = completion >= 0.999;
			t.actualStart = p > 0 ? t.start : null;
			t.actualFinish = p >= 0.999 ? t.finish : null;
			done0.set( t, t.done );

		}

		for ( const { node, set, key, value } of lines.values() ) {

			if ( node.item && writeNumber( node.item, set, key, value ) ) node.sets[ set ]![ key ] = value;

		}

		states = new WeakMap();
		priceFromFile();
		return edited.length;

	}

	// --- The review of a day --------------------------------------------------------------

	function review( today: Day | null, progress: Progress = NONE ): ReviewData {

		const now = state( progress );
		const running = ( t: ProgrammeTask, done: boolean ) => Boolean( today ) && t.start <= today! && today! <= t.finish && ! ( done && today! >= t.finish );
		const rows: ReviewTask[] = tasks.map( ( t ) => {

			const { edited, progress: p, done } = now.task( t );
			return {
				key: `task:${ t.id }`, id: t.id, name: t.name, block: t.block, blockName: t.blockName, phase: t.phase, workPackage: t.workPackage, storey: t.storey,
				trade: t.trade, gangs: t.gangs, gangSize: t.gang, quantity: t.quantity, unit: t.unit, duration: t.duration,
				start: t.start, finish: t.finish, baselineStart: t.baselineStart, baselineFinish: t.baselineFinish,
				completion: today ? round( plannedAt( t, today, p ), 2 ) : 0,
				actualStart: today && ( today > t.start || ( done && today >= t.finish ) ) ? t.start : null,
				actualFinish: today && ( today > t.finish || ( done && today >= t.finish ) ) ? t.finish : null,
				critical: t.critical, float: t.float, slip: calendar.between( t.baselineFinish, t.finish ), running: running( t, done ) && ! t.milestone,
				milestone: t.milestone, package: t.package, packageName: t.packageName,
				budgetLines: t.budgetLines, activityName: t.activityName,
				edited, measured: t.measured, planned: today ? round( byDates( t, today ), 2 ) : 0, savedProgress: round( baseProgress( t ), 2 ),
				wbs: t.wbs, cost: now.costs.get( t.id ) ?? null, equipment: t.equipment,
				materials: t.materials.map( ( m ) => ( { material: m, quantity: round( materialShare( m, t ), 1 ), by: t.start } ) ),
				before: t.before, after: t.after,
			};

		} );

		const lineCost = ( mine: ReviewTask[] ): CostSum => {

			const sum: CostSum = { budget: 0, committed: 0, actual: 0 };
			for ( const t of mine ) for ( const k of [ 'budget', 'committed', 'actual' ] as const ) sum[ k ] += t.cost?.[ k ] ?? 0;
			return { budget: round( sum.budget ), committed: round( sum.committed ), actual: round( sum.actual ) };

		};

		const ordersOf = ( ids: string[] ) => {

			const set = new Set<string | null>( ids );
			return orders.filter( ( o ) => o.lines.some( ( l ) => set.has( l.task ) ) );

		};

		const gangsOf = ( t: ReviewTask ) => Number( t.gangs ?? 1 );
		const crews: Crew[] = uniq( rows.map( ( t ) => t.trade ) ).map( ( trade ) => {

			const mine = rows.filter( ( t ) => t.trade === trade );
			const own = ordersOf( mine.map( ( t ) => t.id ) );
			const suppliers = uniq( own.map( ( o ) => o.supplier ) );
			const sc = own.find( ( o ) => o.type === 'SUBCONTRACT' ) ?? ( own.length === 1 ? own[ 0 ] : null );
			return {
				key: `crew:${ trade }`, id: trade, name: trade,
				supplier: sc?.supplier ?? ( suppliers.length === 1 ? suppliers[ 0 ]! : suppliers.length > 1 ? `${ suppliers.length } suppliers` : null ),
				order: sc?.id ?? null, tasks: mine.map( ( t ) => t.id ), gangSize: mine[ 0 ]?.gangSize ?? null,
				today: mine.filter( ( t ) => t.running ).reduce( ( n, t ) => n + gangsOf( t ), 0 ),
				cost: lineCost( mine ), load: load( mine, ( t ) => gangsOf( t ) / 5 ), unit: 'gangs',
			};

		} );

		const equipment: Equipment[] = [ ...equipmentInfo ].map( ( [ key, info ] ): Equipment => {

			const mine = rows.filter( ( t ) => t.equipment.includes( key ) );
			const hire = [ ...assetOfLine ].find( ( [ , asset ] ) => asset === key )?.[ 0 ] ?? null;
			const s = hire ? now.status( hire ) : null;
			const firstRow = mine[ 0 ];
			const mobilise = firstRow ? mine.reduce( ( m, t ) => ( t.start < m ? t.start : m ), firstRow.start ) : null;
			const demobilise = firstRow ? mine.reduce( ( m, t ) => ( t.finish > m ? t.finish : m ), firstRow.finish ) : null;
			return {
				key: `equip:${ key }`, id: key, name: info.name ?? key, cls: info.cls, mobilise, demobilise,
				install: null, dismantle: null, plannedMobilise: mobilise, plannedDemobilise: demobilise,
				serves: [], tasks: mine.map( ( t ) => t.id ), hire,
				orders: orders.filter( ( o ) => o.asset === key || ( hire && o.lines.some( ( l ) => l.wbs === hire ) ) ).map( ( o ) => o.id ),
				today: mine.filter( ( t ) => t.running ).length,
				cost: s ? { budget: s.budget, committed: s.committed, actual: s.actual } : null,
				load: load( mine, () => 1 / 5 ), unit: 'tasks',
				onSite: weeks.map( ( w ) => Boolean( mobilise && mobilise <= iso( parse( w ) + 4 * DAY ) && ( ! demobilise || demobilise >= w ) ) ),
			};

		} ).filter( ( e ) => e.tasks.length || e.hire );

		const materials: Material[] = [ ...materialUsers.keys() ].map( ( key ) => {

			const mine = rows.filter( ( t ) => t.materials.some( ( m ) => m.material === key ) );
			const qty = ( t: ReviewTask ) => t.materials.filter( ( m ) => m.material === key ).reduce( ( s, m ) => s + m.quantity, 0 );
			const info = materialInfo.get( key );
			return {
				key: `mat:${ key }`, id: key, name: info?.name ?? key, unit: info?.unit ?? '', supplier: null,
				tasks: mine.map( ( t ) => t.id ), total: round( mine.reduce( ( s, t ) => s + qty( t ), 0 ), 1 ),
				today: round( mine.filter( ( t ) => t.running ).reduce( ( s, t ) => s + qty( t ) / spread( t ).days, 0 ), 1 ),
				load: load( mine, ( t, n ) => qty( t ) / n ),
			};

		} );

		const costRows: CostRow[] = [];
		const visit = ( code: string ): void => {

			const row = now.status( code );
			if ( ! row ) return;
			costRows.push( { ...row, key: `cost:${ code }`, level: code.split( '.' ).length - 1, leaf: ! row.children.length } );
			row.children.forEach( visit );

		};

		if ( rootCode ) visit( rootCode );
		const contingencyRow = contingencyCode ? now.status( contingencyCode ) : null;
		const contingency: Contingency | null = contingencyCode && contingencyRow ? { code: contingencyCode, original: contingencyRow.original, remaining: contingencyRow.budget, drawn: round( contingencyRow.original - contingencyRow.budget ) } : null;

		return {
			schema: 'cpr.review/1',
			today, statusDate, start, finish, weeks,
			tasks: rows, crews, equipment, materials,
			orders: orders.map( ( o ) => ( { ...o, key: `order:${ o.id }` } ) ),
			cost: rootCode ? {
				root: rootCode, rows: costRows, total: now.total, contingency, transactions: [], changes: [],
				over: costRows.filter( ( r ) => r.leaf && r.over ).map( ( r ) => r.code ),
			} : null,
		};

	}

	return {
		name: projectName,
		currency,
		calendar,
		schedule: schedule ? textOf( schedule, 'Name' ) : null,
		costSchedule: budgetSchedule ? textOf( budgetSchedule, 'Name' ) : null,
		start, finish, baselineFinish, statusDate,
		tasks, links, orders,
		task: ( id ) => taskById.get( id ) ?? null,
		status: ( code, progress = NONE ) => state( progress ).status( code ),
		review,
		writeProgress,
		counts: { tasks: tasks.length, costLines: nodes.size, orders: orders.length, crews: uniq( tasks.map( ( t ) => t.trade ) ).length, equipment: equipmentInfo.size, materials: materialInfo.size },
	};

}
