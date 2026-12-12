// This file was generated with the assistance of an AI coding tool.
//
// The grouping of the task list. The list can follow the programme nesting,
// or one part of the task code (the parts between the dots: building,
// phase, activity, floor), or the work package of the cost plan. The Gantt
// PDF nests its rows in the same way.

import type { Grouping } from '../../project.js';
import type { Review, ReviewTask } from '../../programme/types.js';
import type { GanttRow } from '../gantt-print.js';
import { PHASE } from './format.js';

/** A way to group the tasks. */
export interface GroupMode {
	id: string;
	label: string;
	/** the positions of the parts of the code */
	parts?: number[];
	/** the name of the group of the tasks with no such part */
	none?: string;
	/** the groups follow the places (floors) */
	place?: boolean;
}

/** The group of a task in a mode. */
export interface TaskGroup {
	id: string;
	code: string;
	/** the name when the mode gives one */
	name: string | null;
}

/** The ways to group the tasks: the programme, the code parts (from the project, else all of them), the work package. */
export function groupModes( m: Review, grouping: Grouping[] | null | undefined ): GroupMode[] {

	const out: GroupMode[] = [ { id: 'programme', label: 'Phase (as planned)' }, { id: 'ifc', label: 'Work schedule of the IFC (original nesting)' } ];
	if ( grouping?.length ) for ( const g of grouping ) out.push( { id: `code:${ g.parts.join( ',' ) }`, label: g.label, parts: g.parts, none: g.none ?? 'Other', place: Boolean( g.place ) } );
	else {

		const n = Math.max( 0, ...m.tasks.map( ( t ) => t.id.split( '.' ).length ) );
		for ( let i = 1; i < n; i ++ ) {

			const values = [ ...new Set( m.tasks.map( ( t ) => t.id.split( '.' )[ i ] ).filter( Boolean ) ) ];
			if ( values.length > 1 && values.length < m.tasks.length / 2 ) out.push( { id: `code:${ i }`, label: `Code part ${ i + 1 } (${ values.slice( 0, 3 ).join( ', ' ) }…)`, parts: [ i ], none: 'Other' } );

		}

	}

	if ( m.tasks.some( ( t ) => t.package ) ) out.push( { id: 'package', label: 'Work package (cost code)' } );
	return out;

}

/** The mode of an id, else the first. */
export function groupMode( m: Review, grouping: Grouping[] | null | undefined, id: string ): GroupMode {

	const modes = groupModes( m, grouping );
	return modes.find( ( g ) => g.id === id ) ?? modes[ 0 ] as GroupMode;

}

/** The group of a task in a mode: its id, the code to show, and its name when the mode gives one. */
export function groupOf( t: ReviewTask, mode: GroupMode ): TaskGroup {

	if ( mode.id === 'package' ) return t.package ? { id: String( t.package ), code: String( t.package ), name: String( t.packageName ?? t.package ) } : { id: '', code: '', name: 'Milestones and work with no cost' };
	// Milestones are dates, not work: they make their own group.
	if ( t.milestone ) return { id: '~', code: '', name: 'Milestones' };
	const parts = t.id.split( '.' );
	const values = ( mode.parts ?? [] ).map( ( i ) => parts[ i ] );
	return values.some( ( v ) => v == null ) ? { id: '', code: '', name: mode.none ?? null } : { id: values.join( '.' ), code: values.join( '.' ), name: null };

}

/** The keys of the groups that hold a task, in a mode (to open them). */
export function groupKeys( t: ReviewTask, mode: GroupMode ): string[] {

	if ( mode.id === 'programme' ) return [ `b:${ t.block }`, `p:${ t.block }|${ t.phase }`, `k:${ t.block }|${ t.phase }|${ t.workPackage }` ];
	if ( mode.id === 'ifc' ) return [ `b:${ t.block }`, `p:${ t.block }|${ t.phase }` ];
	const key = `g:${ mode.id }:${ groupOf( t, mode ).id }`;
	return [ key, `${ key }|${ t.phase }` ];

}

/** The name that the tasks of a group share: "Third Floor" of "Third Floor - Wall tiling", or "Wall tiling". */
export function commonName( list: ReviewTask[], place = false ): string | null {

	// "<place> - <work>": a group by place takes the place, a group by work takes the work.
	const cut = ( t: ReviewTask ): number => t.name.indexOf( ' - ' );
	const heads = new Set( list.map( ( t ) => ( cut( t ) > 0 ? t.name.slice( 0, cut( t ) ) : null ) ) );
	const tails = new Set( list.map( ( t ) => ( cut( t ) > 0 ? t.name.slice( cut( t ) + 3 ) : t.name ) ) );
	const head = heads.size === 1 && ! heads.has( null ) ? [ ...heads ][ 0 ] ?? null : null;
	const tail = tails.size === 1 ? [ ...tails ][ 0 ] ?? null : null;
	return place ? head ?? tail : tail ?? head;

}

/** The name of a task inside a group, without the words of the group's name. */
export function titleIn( t: ReviewTask, groupName: string | null ): string {

	if ( groupName && t.name.startsWith( `${ groupName } - ` ) ) return t.name.slice( groupName.length + 3 );
	if ( groupName && t.name.endsWith( ` - ${ groupName }` ) ) return t.name.slice( 0, - groupName.length - 3 );
	return t.name;

}

export interface PackageNode {
	id: ReviewTask['workPackage'];
	tasks: ReviewTask[];
}

export interface PhaseNode {
	id: string | null;
	packages: Map<unknown, PackageNode>;
	tasks: ReviewTask[];
}

export interface BlockNode {
	id: string;
	name: string;
	phases: Map<string | null, PhaseNode>;
	tasks: ReviewTask[];
}

/** Block, then phase, then work package, then the storey task: the same steps as the cost tree. */
export function scheduleTree( tasks: ReviewTask[] ): Map<string, BlockNode> {

	const blocks = new Map<string, BlockNode>();
	for ( const t of tasks ) {

		let block = blocks.get( t.block );
		if ( ! block ) blocks.set( t.block, block = { id: t.block, name: t.blockName, phases: new Map(), tasks: [] } );
		block.tasks.push( t );
		let phase = block.phases.get( t.phase );
		if ( ! phase ) block.phases.set( t.phase, phase = { id: t.phase, packages: new Map(), tasks: [] } );
		phase.tasks.push( t );
		let pkg = phase.packages.get( t.workPackage );
		if ( ! pkg ) phase.packages.set( t.workPackage, pkg = { id: t.workPackage, tasks: [] } );
		pkg.tasks.push( t );

	}

	return blocks;

}

/** The first start, the last finish and the part done of tasks. */
export function bounds( list: ReviewTask[] ): { start: string, finish: string, done: number } {

	const first = list[ 0 ] as ReviewTask;
	let start = first.start;
	let finish = first.finish;
	let weighted = 0;
	let duration = 0;
	for ( const t of list ) {

		if ( t.start < start ) start = t.start;
		if ( t.finish > finish ) finish = t.finish;
		weighted += t.completion * t.duration;
		duration += t.duration;

	}

	// Milestones have no duration: a group of milestones only counts the ones reached.
	if ( ! duration ) return { start, finish, done: list.filter( ( t ) => t.completion >= 1 ).length / list.length };
	return { start, finish, done: weighted / Math.max( 1, duration ) };

}

/** The cost line of this block, phase or package, taken from a task's WBS code. */
export function wbsUpTo( task: ReviewTask | undefined, token: unknown ): string | null {

	if ( ! task?.wbs || token == null || token === '' ) return null;
	const parts = task.wbs.split( '.' );
	const i = parts.lastIndexOf( String( token ) );
	return i >= 0 ? parts.slice( 0, i + 1 ).join( '.' ) : null;

}

/** The name of a work package of tasks. */
export function packageTitle( list: ReviewTask[] ): string | null {

	const t = list[ 0 ] as ReviewTask;
	const match = t.name.match( /^(.*) L\d{2} (.+)$/ );
	if ( match && match[ 1 ] === t.blockName ) return match[ 2 ] as string;
	if ( t.workPackage === 'INSTALL' ) return 'Installation';
	if ( t.workPackage === 'DISMANTLE' ) return 'Dismantling';
	return t.workPackage == null ? null : String( t.workPackage );

}

/** The storey code of a task: 'L03'. */
export const taskCode = ( t: ReviewTask ): string => ( t.storey == null ? '' : `L${ String( t.storey ).padStart( 2, '0' ) }` );

/** The name of a task without its block and storey. */
export function taskTitle( t: ReviewTask ): string {

	const match = t.name.match( / L\d{2} (.+)$/ );
	return match ? match[ 1 ] as string : t.name;

}

/** The name of a phase in a group of the list. */
export const phaseTitle = ( id: string | null ): string => ( ( id != null ? PHASE[ id ] : null ) ?? id ?? 'Other work' ).replace( /^(Building|Site|Milestones) - /, '' );

/** By start, then by finish. */
export const byStart = ( x: ReviewTask, y: ReviewTask ): number => ( x.start < y.start ? - 1 : x.start > y.start ? 1 : x.finish < y.finish ? - 1 : x.finish > y.finish ? 1 : 0 );

/** The groups of a mode of code parts or work packages, in their order. */
export function codeGroups( tasks: ReviewTask[], mode: GroupMode ): Array<TaskGroup & { tasks: ReviewTask[] }> {

	const groups = new Map<string, TaskGroup & { tasks: ReviewTask[] }>();
	for ( const t of tasks ) {

		const g = groupOf( t, mode );
		let group = groups.get( g.id );
		if ( ! group ) groups.set( g.id, group = { ...g, tasks: [] } );
		group.tasks.push( t );

	}

	const first = ( g: { tasks: ReviewTask[] } ): string => g.tasks.reduce( ( d, t ) => ( t.start < d ? t.start : d ), '9999' );
	const last = ( g: TaskGroup ): number => ( g.id === '' || g.id === '~' ? 1 : 0 );
	return [ ...groups.values() ].sort( ( x, y ) => ( last( x ) - last( y ) ) || ( mode.id === 'package' ? x.id.localeCompare( y.id ) : first( x ) < first( y ) ? - 1 : first( x ) > first( y ) ? 1 : 0 ) );

}

/** The name of a group of a mode of code parts or work packages. */
export function codeGroupName( g: TaskGroup & { tasks: ReviewTask[] }, mode: GroupMode ): string {

	const sameWork = ! mode.place && new Set( g.tasks.map( ( t ) => t.activityName ) ).size === 1 ? g.tasks[ 0 ]?.activityName ?? null : null;
	return g.name ?? commonName( g.tasks, mode.place ) ?? ( sameWork != null ? String( sameWork ) : null ) ?? g.code;

}

/** The phases of tasks, in the order of their first task. */
export function phasesOf( tasks: ReviewTask[] ): Map<string | null, ReviewTask[]> {

	const phases = new Map<string | null, ReviewTask[]>();
	for ( const t of tasks ) {

		let list = phases.get( t.phase );
		if ( ! list ) phases.set( t.phase, list = [] );
		list.push( t );

	}

	return phases;

}

/**
 * The code of the root row (the work schedule): the root of the cost plan,
 * else the first part of the task codes when all the tasks share it, else ''.
 */
export function rootCode( m: Review ): string {

	if ( m.cost?.root ) return m.cost.root;
	const firsts = new Set( m.tasks.map( ( t ) => ( t.id.includes( '.' ) ? t.id.split( '.' )[ 0 ] : '' ) ) );
	return firsts.size === 1 ? [ ...firsts ][ 0 ] ?? '' : '';

}

/** The rows of the Gantt PDF, nested as the schedule list in a mode. */
export function ganttRows( m: Review, mode: GroupMode, scheduleName: string ): GanttRow[] {

	const rows: GanttRow[] = [];
	const group = ( level: number, name: string | null, code: string | null, tasks: ReviewTask[] ): void => {

		rows.push( { kind: 'sum', level, name: name && name !== 'null' ? name : 'Other work', code: code ?? '', tasks } );

	};

	const task = ( level: number, t: ReviewTask, title: string | null = null ): void => {

		rows.push( { kind: 'task', level, task: t, title: title ?? t.name } );

	};

	const tasks = m.tasks.filter( ( t ) => t.start && t.finish );
	if ( mode.id === 'programme' || mode.id === 'ifc' ) {

		for ( const block of scheduleTree( tasks ).values() ) {

			group( 0, block.name, String( block.id ).replace( /^[A-Z]+\./, '' ), block.tasks );
			for ( const phase of block.phases.values() ) {

				// a block of milestones has one phase with the name of the block: no phase row
				const own = phase.id === block.name || phase.id == null;
				if ( ! own ) group( 1, phaseTitle( phase.id ), ( phase.tasks[ 0 ] as ReviewTask ).id.split( '.' ).slice( 1, 3 ).join( '.' ), phase.tasks );
				const d = own ? 1 : 2;
				if ( mode.id === 'ifc' || own ) {

					for ( const t of phase.tasks ) task( d, t );
					continue;

				}

				for ( const pkg of phase.packages.values() ) {

					if ( pkg.tasks.length === 1 ) {

						task( d, pkg.tasks[ 0 ] as ReviewTask );
						continue;

					}

					const name = packageTitle( pkg.tasks );
					if ( ! name || name === 'null' ) {

						for ( const t of pkg.tasks ) task( d, t );
						continue;

					}

					group( d, name, '', pkg.tasks );
					for ( const t of pkg.tasks ) task( d + 1, t, titleIn( t, name ) );

				}

			}

		}

	} else {

		for ( const g of codeGroups( tasks, mode ) ) {

			const name = codeGroupName( g, mode );
			if ( g.tasks.length === 1 ) {

				task( 0, g.tasks[ 0 ] as ReviewTask );
				continue;

			}

			group( 0, name, g.code, g.tasks );
			const phases = phasesOf( g.tasks );
			for ( const [ phase, list ] of phases ) {

				if ( phases.size > 1 ) group( 1, phaseTitle( phase ), '', list );
				for ( const t of [ ...list ].sort( byStart ) ) task( phases.size > 1 ? 2 : 1, t, titleIn( t, name ) );

			}

		}

	}

	for ( const r of rows ) r.level = ( r.level ?? 0 ) + 1;
	rows.unshift( { kind: 'sum', level: 0, name: scheduleName, code: rootCode( m ), tasks } );
	return rows;

}
