// This file was generated with the assistance of an AI coding tool.

import { type Vec3, length, sub } from '../shared/vectors.js';
import type { LoadValues, StructuralMember, StructuralModel, StructuralReaction, StructuralResult } from './model.js';

/** The limits of the checks: a span over a deflection, a height over a drift. */
export interface CheckLimits {
	/** a beam: span / deflection, EN 1993-1-1 NA values are 250 to 360 */
	deflection: number;
	/** a column: storey height / drift, h/300 in most national annexes */
	drift: number;
}

/** The check of one curve member: the largest forces in the ULS combinations, its utilisation, and its deflection or drift in the SLS combinations. */
export interface MemberCheck {
	id: string;
	name: string;
	section: string;
	/** beam, column or brace, by its direction and its hinges */
	role: 'beam' | 'column' | 'brace';
	length: number;
	/** the largest compression (negative) and tension of the ULS combinations */
	compression: number;
	tension: number;
	/** the largest |My|, |Mz| and |Vz| of the ULS combinations */
	momentY: number;
	momentZ: number;
	shear: number;
	/** N/Npl + My/Mpl,y + Mz/Mpl,z, with γM0 = 1: the resistance of the cross-section, no buckling; null with no yield stress */
	utilisation: number | null;
	/** the combination that gives the utilisation */
	utilisationFrom: string;
	/** a beam: span / deflection (relative to its ends), a column: height / drift; null when it does not apply */
	ratio: number | null;
	/** the limit that the ratio must be above */
	limit: number | null;
	/** the combination that gives the ratio */
	ratioFrom: string;
	/** ok, or what fails */
	status: 'ok' | 'utilisation' | 'deflection' | 'drift' | 'no result';
}

/** The ids of the combinations of a purpose; all combinations when no combination has a purpose. */
function purposeIds( model: StructuralModel, purpose: 'ULS' | 'SLS' ): string[] {

	const ids = model.combinations.filter( ( item ) => item.purpose === purpose ).map( ( item ) => item.id );
	return ids.length ? ids : model.combinations.map( ( item ) => item.id );

}

/** For each result, the reaction of a member or node of a kind. */
function resultReactions( results: StructuralResult[], ids: string[], on: string, kind: StructuralReaction[ 'kind' ], along: boolean ): { from: string, reaction: StructuralReaction }[] {

	return results.filter( ( result ) => ids.includes( result.for ) ).flatMap( ( result ) => result.reactions
		.filter( ( reaction ) => reaction.on === on && reaction.kind === kind && ( reaction.at.length > 0 ) === along )
		.map( ( reaction ) => ( { from: result.for, reaction } ) ) );

}

/** The yield stress of a member: its material, or the grade in its name (S355). */
function yieldStress( member: StructuralMember, force: number ): number {

	const given = member.materialProperties?.yieldStress;
	if ( given ) return given;
	const grade = /\bS\s?(\d{3})\b/.exec( member.material );
	return grade ? Number( grade[ 1 ] ) * 1e6 / force : 0;

}

/**
 * Checks each curve member of a model with results: the preliminary
 * utilisation of its cross-section in the ULS combinations (axial force and
 * bending, plastic moduli, γM0 = 1, no buckling and no shear), the deflection
 * of a beam relative to its ends and the drift of a column in the SLS
 * combinations.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { analyseStructure, checkMembers, listAnalysisModels } from 'ifcopenshell/toolkit/structural';
 *
 * const ifc = open( await readFile( 'frame.ifc' ) );
 * const [ model ] = listAnalysisModels( ifc );
 * const checks = checkMembers( model!, analyseStructure( model! ).results );
 * for ( const check of checks.filter( ( item ) => item.status !== 'ok' ) ) console.log( check.name, check.status );
 * ```
 */
export function checkMembers( model: StructuralModel, results: StructuralResult[], limits: CheckLimits = { deflection: 250, drift: 300 } ): MemberCheck[] {

	const uls = purposeIds( model, 'ULS' ), sls = purposeIds( model, 'SLS' );
	const force = model.units.force === 'kN' ? 1000 : 1;
	return model.members.filter( ( member ) => member.kind === 'curve' ).map( ( member ): MemberCheck => {

		const [ a, b ] = [ member.points[ 0 ]!, member.points.at( - 1 )! ];
		const axis = sub( b, a );
		const L = length( axis );
		const vertical = Math.abs( axis[ 2 ] ) / L;
		const role = member.releases[ 0 ] && member.releases[ 1 ] && vertical < 0.99 && vertical > 0.01 ? 'brace' : vertical > 0.99 ? 'column' : 'beam';
		const forces = resultReactions( results, uls, member.id, 'force', true );
		const check: MemberCheck = {
			id: member.id, name: member.name, section: member.section, role, length: L,
			compression: 0, tension: 0, momentY: 0, momentZ: 0, shear: 0, utilisation: null, utilisationFrom: '', ratio: null, limit: null, ratioFrom: '', status: 'ok',
		};
		if ( ! forces.length ) return { ...check, status: 'no result' };

		const section = member.sectionProperties;
		const fy = yieldStress( member, force );
		let worst = - 1;
		for ( const { from, reaction } of forces ) {

			for ( const values of reaction.values ) {

				const [ n, my, mz, vz ] = [ values.ForceX ?? 0, Math.abs( values.MomentY ?? 0 ), Math.abs( values.MomentZ ?? 0 ), Math.abs( values.ForceZ ?? 0 ) ];
				check.compression = Math.min( check.compression, n );
				check.tension = Math.max( check.tension, n );
				check.momentY = Math.max( check.momentY, my );
				check.momentZ = Math.max( check.momentZ, mz );
				check.shear = Math.max( check.shear, vz );
				if ( section && fy ) {

					const u = Math.abs( n ) / ( section.area * fy ) + my / ( section.plasticY * fy ) + mz / ( section.plasticZ * fy );
					if ( u > worst ) [ worst, check.utilisationFrom ] = [ u, from ];

				}

			}

		}

		if ( worst >= 0 ) check.utilisation = worst;

		// the deflection of a beam relative to the line between its ends; the drift of a column between its ends
		const moves = resultReactions( results, sls, member.id, 'displacement', true );
		let smallest = Infinity;
		for ( const { from, reaction } of moves ) {

			const d = reaction.values.map( ( values: LoadValues ): Vec3 => [ values.DisplacementX ?? 0, values.DisplacementY ?? 0, values.DisplacementZ ?? 0 ] );
			const [ first, last ] = [ d[ 0 ]!, d.at( - 1 )! ];
			let gap = 0;
			if ( role === 'beam' ) {

				reaction.at.forEach( ( at, i ) => {

					const t = at / L;
					gap = Math.max( gap, Math.abs( d[ i ]![ 2 ] - ( first[ 2 ] * ( 1 - t ) + last[ 2 ] * t ) ) );

				} );

			} else if ( role === 'column' ) gap = Math.hypot( last[ 0 ] - first[ 0 ], last[ 1 ] - first[ 1 ] );
			const ratio = gap > 1e-9 ? L / gap : Infinity;
			if ( ratio < smallest ) [ smallest, check.ratioFrom ] = [ ratio, from ];

		}

		if ( role !== 'brace' && moves.length ) {

			check.ratio = smallest;
			check.limit = role === 'beam' ? limits.deflection : limits.drift;

		}

		check.status = check.utilisation !== null && check.utilisation > 1 ? 'utilisation'
			: check.ratio !== null && check.limit !== null && check.ratio < check.limit ? ( role === 'beam' ? 'deflection' : 'drift' ) : 'ok';
		return check;

	} );

}

/** The take-off of the curve members of one section and material. */
export interface TakeOffRow {
	section: string;
	material: string;
	count: number;
	/** in metres */
	length: number;
	/** in kg, from the area of the section and the density of the material; 0 with no density */
	mass: number;
	/** the outside of the members, in m² */
	paint: number;
}

/**
 * The take-off of the curve members: for each section and material, the
 * count, the length, the mass and the area to paint.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { listAnalysisModels, structuralQuantities } from 'ifcopenshell/toolkit/structural';
 *
 * const ifc = open( await readFile( 'frame.ifc' ) );
 * const [ model ] = listAnalysisModels( ifc );
 * for ( const row of structuralQuantities( model! ) ) console.log( row.section, row.count, Math.round( row.mass ), 'kg' );
 * ```
 */
export function structuralQuantities( model: StructuralModel ): TakeOffRow[] {

	const force = model.units.force === 'kN' ? 1000 : 1;
	const rows = new Map<string, TakeOffRow>();
	for ( const member of model.members.filter( ( item ) => item.kind === 'curve' ) ) {

		const key = `${ member.section }\u0000${ member.material }`;
		const row = rows.get( key ) ?? { section: member.section || '–', material: member.material || '–', count: 0, length: 0, mass: 0, paint: 0 };
		row.count ++;
		row.length += member.size;
		row.mass += ( member.sectionProperties?.area ?? 0 ) * member.size * ( member.materialProperties?.weight ?? 0 ) * force / 9.81;
		row.paint += ( member.sectionProperties?.perimeter ?? 0 ) * member.size;
		rows.set( key, row );

	}

	return [ ...rows.values() ].sort( ( a, b ) => b.mass - a.mass || a.section.localeCompare( b.section ) );

}

/** The reactions of one support: for each load case, and the largest and smallest of the combinations of each purpose. */
export interface ReactionRow {
	node: string;
	name: string;
	at: Vec3;
	/** by the id of a load case: the reaction */
	cases: Record<string, LoadValues>;
	/** by purpose (ULS, SLS): the largest and the smallest value of each force and moment */
	max: Record<string, LoadValues>;
	min: Record<string, LoadValues>;
}

/**
 * The schedule of the support reactions: for each support, the reaction of
 * each load case, and the largest and smallest of the ULS and the SLS
 * combinations.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { analyseStructure, listAnalysisModels, reactionSchedule } from 'ifcopenshell/toolkit/structural';
 *
 * const ifc = open( await readFile( 'frame.ifc' ) );
 * const [ model ] = listAnalysisModels( ifc );
 * for ( const row of reactionSchedule( model!, analyseStructure( model! ).results ) ) console.log( row.name, row.max.ULS?.ForceZ );
 * ```
 */
export function reactionSchedule( model: StructuralModel, results: StructuralResult[] ): ReactionRow[] {

	return model.nodes.filter( ( node ) => node.support?.fixity.some( ( value ) => value !== false ) ).map( ( node ) => {

		const row: ReactionRow = { node: node.id, name: node.name, at: node.at, cases: {}, max: {}, min: {} };
		for ( const item of model.cases ) {

			const found = resultReactions( results, [ item.id ], node.id, 'force', false )[ 0 ];
			if ( found ) row.cases[ item.id ] = found.reaction.values[ 0 ] ?? {};

		}

		for ( const purpose of [ 'ULS', 'SLS' ] as const ) {

			const ids = model.combinations.filter( ( item ) => item.purpose === purpose ).map( ( item ) => item.id );
			for ( const { reaction } of resultReactions( results, ids, node.id, 'force', false ) ) {

				const values = reaction.values[ 0 ] ?? {};
				const [ max, min ] = [ row.max[ purpose ] ??= {}, row.min[ purpose ] ??= {} ];
				for ( const [ key, v ] of Object.entries( values ) ) {

					max[ key ] = Math.max( max[ key ] ?? - Infinity, v );
					min[ key ] = Math.min( min[ key ] ?? Infinity, v );

				}

			}

		}

		return row;

	} );

}

/** The axial force of a column line at each level: the load takedown. */
export interface TakedownRow {
	/** the column line: its position in plan, in metres */
	line: [ number, number ];
	/** the name of the lowest column of the line */
	name: string;
	/** by level (the height of the top of a column, in metres): the axial force at its bottom, compression negative */
	levels: Record<string, number>;
}

/**
 * The load takedown of a result: for each line of columns, the axial force at
 * the bottom of each column, by the level of its top.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { analyseStructure, listAnalysisModels, loadTakedown } from 'ifcopenshell/toolkit/structural';
 *
 * const ifc = open( await readFile( 'frame.ifc' ) );
 * const [ model ] = listAnalysisModels( ifc );
 * const [ first ] = analyseStructure( model! ).results;
 * if ( first ) for ( const row of loadTakedown( model!, first ) ) console.log( row.name, row.levels );
 * ```
 */
export function loadTakedown( model: StructuralModel, result: StructuralResult ): TakedownRow[] {

	const lines = new Map<string, TakedownRow & { lowest: number }>();
	for ( const member of model.members ) {

		if ( member.kind !== 'curve' ) continue;
		const [ a, b ] = [ member.points[ 0 ]!, member.points.at( - 1 )! ];
		if ( Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ) > 1e-3 * member.size ) continue;
		const forces = result.reactions.find( ( reaction ) => reaction.on === member.id && reaction.kind === 'force' && reaction.at.length );
		if ( ! forces ) continue;
		const bottomFirst = a[ 2 ] <= b[ 2 ];
		const n = ( bottomFirst ? forces.values[ 0 ] : forces.values.at( - 1 ) )?.ForceX ?? 0;
		const key = `${ a[ 0 ].toFixed( 3 ) },${ a[ 1 ].toFixed( 3 ) }`;
		const bottom = Math.min( a[ 2 ], b[ 2 ] ), top = Math.max( a[ 2 ], b[ 2 ] );
		const line = lines.get( key ) ?? { line: [ a[ 0 ], a[ 1 ] ] as [ number, number ], name: member.name, levels: {}, lowest: Infinity };
		line.levels[ top.toFixed( 3 ) ] = n;
		if ( bottom < line.lowest ) [ line.lowest, line.name ] = [ bottom, member.name ];
		lines.set( key, line );

	}

	return [ ...lines.values() ].map( ( { line, name, levels } ) => ( { line, name, levels } ) ).sort( ( a, b ) => a.line[ 1 ] - b.line[ 1 ] || a.line[ 0 ] - b.line[ 0 ] );

}
