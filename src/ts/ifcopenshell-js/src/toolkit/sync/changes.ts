// This file was generated with the assistance of an AI coding tool.

import type { EntityInstance, File } from '../../core.js';
import { assignCostItemQuantity, unassignCostItemQuantity } from '../../api/cost/index.js';
import { unassignDocument } from '../../api/document/index.js';
import { removeProduct } from '../../api/root/index.js';
import { assignProduct, unassignProduct } from '../../api/sequence/index.js';
import { getReferencedElements } from '../../util/element.js';
import { filterElements } from '../../util/selector.js';
import { type ElementChanges, diff } from '../diff/index.js';
import { type Link, byGuid, findLinks, findRules, linkElements, listLinks, readCopied } from './links.js';

/** Something that uses a stand-in: a cost item, a task, a structural member… */
export interface LinkUser { id: string; ifcClass: string; name: string }

/** One element of another model that is not as this file knows it. */
export interface LinkChange {
	guid: string;
	ifcClass: string;
	name: string;
	change: 'added' | 'changed' | 'deleted';
	/** what this file has, and what the model has now */
	attributes: Record<string, [ old: string | null, now: string | null ]>;
	/** by set and name, such as Qto_WallBaseQuantities.NetVolume, in the units of this file */
	quantities: Record<string, [ old: number | null, now: number | null ]>;
	/** how far its origin went, in metres; 0 when it only turned */
	moved?: number;
	/** what else is new since the older version that you gave: the shape, the properties… */
	since?: ElementChanges;
	usedBy: LinkUser[];
	/** the users that take it in or let it go by their rule */
	joins: LinkUser[];
	leaves: LinkUser[];
}

const asUser = ( user: EntityInstance ): LinkUser => ( { id: user.GlobalId, ifcClass: user.isA(), name: user.Name ?? '' } );
// attribute 6 of each IfcRelAssigns… is what the objects are assigned to
const usersOf = ( standIn: EntityInstance ): EntityInstance[] => [ ...new Set( [ ...standIn.HasAssignments.map( ( rel: EntityInstance ) => rel.get( 6 ) ), ...standIn.ReferencedBy.flatMap( ( rel: EntityInstance ) => rel.RelatedObjects ) ] ) ];

/**
 * Compares the stand-ins of a file with the model that they come from, as it is
 * now. It writes nothing. `unlinked` are the GlobalIds of the elements that the
 * file knows nothing of. The stand-ins hold what the file last knew, so no
 * older version of the model is needed. With one, as `since`, you also hear of
 * a shape or a property that changed and left the quantities as they were.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { compareLinks, listLinks } from 'ifcopenshell/toolkit/sync';
 *
 * const costs = open( await readFile( 'costs.ifc' ) );
 * for ( const link of listLinks( costs ) ) {
 *
 *     const { changes, unlinked } = compareLinks( costs, link, open( await readFile( link.path ) ) );
 *     for ( const { change, name, usedBy } of changes ) console.log( change, name, 'for', usedBy.map( ( user ) => user.name ) );
 *     console.log( `${ unlinked.length } elements are not in the costs` );
 *
 * }
 * ```
 */
export function compareLinks( file: File, link: Pick<Link, 'id'>, model: File, { since }: { since?: File } = {} ): { changes: LinkChange[], unlinked: string[] } {

	const reference = findLinks( file ).find( ( known ) => known.link.id === link.id )?.reference;
	const standIns = new Map( ( reference ? [ ...getReferencedElements( reference ) ] : [] ).map( ( standIn ) => [ standIn.GlobalId as string, standIn ] ) );
	// what the model only has a stand-in for belongs to a third one, and what this file has itself is not of the model
	const others = new Set( [ ...listLinks( model ).flatMap( ( { elements } ) => elements ), ...file.byType( 'IfcElement' ).map( ( { GlobalId } ) => GlobalId as string ).filter( ( guid ) => ! standIns.has( guid ) ) ] );
	const rules = findRules( file ).filter( ( { rule } ) => ! rule.Model || rule.Model === link.id ).map( ( { holder, rule } ) => ( { holder, ids: new Set( [ ...filterElements( model, rule.Query ) ].map( ( { GlobalId } ) => GlobalId as string ).filter( ( guid ) => ! others.has( guid ) ) ) } ) );
	const older = since && diff( since, model, { relationships: [ 'geometry', 'property', 'type' ] } );
	const elements = model.byType( 'IfcElement' ).filter( ( element ) => ! element.isA( 'IfcFeatureElement' ) ).map( ( { GlobalId } ) => GlobalId as string );
	const guids = new Set( [ ...standIns.keys(), ...rules.flatMap( ( { ids } ) => [ ...ids ] ) ] );
	const changes = [ ...guids ].flatMap( ( guid ): LinkChange[] => {

		const [ standIn, element ] = [ standIns.get( guid ), byGuid( model, guid ) ];
		const users = standIn ? usersOf( standIn ) : [];
		const found: LinkChange = {
			guid, ifcClass: ( element ?? standIn )!.isA(), name: ( element ?? standIn )!.Name ?? '', change: ! element ? 'deleted' : standIn ? 'changed' : 'added',
			attributes: {}, quantities: {}, usedBy: users.map( asUser ),
			joins: rules.filter( ( { holder, ids } ) => ids.has( guid ) && ! users.includes( holder ) ).map( ( { holder } ) => asUser( holder ) ),
			leaves: element ? rules.filter( ( { holder, ids } ) => ! ids.has( guid ) && users.includes( holder ) ).map( ( { holder } ) => asUser( holder ) ) : [],
		};
		if ( ! standIn || ! element ) return [ found ];
		const [ old, now ] = [ readCopied( standIn ), readCopied( element ) ];
		for ( const [ name, value ] of Object.entries( now.attributes ) ) if ( value !== old.attributes[ name ] ) found.attributes[ name ] = [ old.attributes[ name ] ?? null, value ];
		for ( const key of new Set( [ ...Object.keys( old.quantities ), ...Object.keys( now.quantities ) ] ) ) {

			const [ a, b ] = [ old.quantities[ key ], now.quantities[ key ] ];
			const scale = ( a ?? b )!.scale;
			if ( ! a || ! b || Math.abs( a.value - b.value ) > 1e-6 * Math.max( Math.abs( a.value ), Math.abs( b.value ) ) ) found.quantities[ key ] = [ a ? a.value / scale : null, b ? b.value / scale : null ];

		}

		if ( old.placement && now.placement ) {

			const steps = old.placement.map( ( row, i ) => row.map( ( value, j ) => now.placement![ i ]![ j ]! - value ) );
			const [ far, turn ] = [ Math.hypot( ...steps.map( ( row ) => row[ 3 ]! ) ), Math.max( ...steps.flatMap( ( row ) => row.slice( 0, 3 ).map( Math.abs ) ) ) ];
			if ( far > 1e-4 || turn > 1e-6 ) found.moved = far > 1e-4 ? far : 0;

		}

		if ( older?.changed[ guid ] ) found.since = older.changed[ guid ];
		const isSame = found.moved === undefined && ! found.since && ! [ found.attributes, found.quantities, found.joins, found.leaves ].some( ( part ) => Object.keys( part ).length );
		return isSame ? [] : [ found ];

	} );
	return { changes, unlinked: elements.filter( ( guid ) => ! guids.has( guid ) && ! others.has( guid ) ) };

}

/**
 * Brings a file up to date with a model that it links: all that compareLinks()
 * found, or only the `changes` that you give. The stand-ins take the new
 * values. What is gone from the model leaves its cost items and tasks. What a
 * rule asks for joins them, and the cost items count again.
 *
 * @example
 * ```ts
 * import { readFile, writeFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { listLinks, syncLinks } from 'ifcopenshell/toolkit/sync';
 *
 * const costs = open( await readFile( 'costs.ifc' ) );
 * for ( const link of listLinks( costs ) ) syncLinks( costs, link, open( await readFile( link.path ) ) );
 * await writeFile( 'costs.ifc', costs.toString() );
 * ```
 */
export function syncLinks( file: File, link: Link, model: File, changes: readonly LinkChange[] = compareLinks( file, link, model ).changes ): void {

	const rules = new Map( findRules( file ).map( ( { holder, rule } ) => [ holder, rule ] ) );
	const here = new Map( linkElements( file, link, changes.flatMap( ( { guid } ) => byGuid( model, guid ) ?? [] ) ).map( ( standIn ) => [ standIn.GlobalId as string, standIn ] ) );
	const items = new Set<EntityInstance>(); // the cost items that count again
	const leaving = new Map<EntityInstance, EntityInstance[]>();
	const met = changes.flatMap( ( change ) => {

		const standIn = here.get( change.guid ) ?? byGuid( file, change.guid );
		return standIn ? [ { ...change, standIn } ] : [];

	} );
	for ( const { change, standIn, leaves } of met ) for ( const user of usersOf( standIn ) ) {

		if ( user.isA( 'IfcCostItem' ) ) items.add( user );
		if ( change === 'deleted' || leaves.some( ( { id } ) => id === user.GlobalId ) ) leaving.set( user, [ ...leaving.get( user ) ?? [], standIn ] );

	}

	for ( const [ user, standIns ] of leaving ) {

		if ( user.isA( 'IfcCostItem' ) ) unassignCostItemQuantity( file, user, standIns );
		else if ( user.isA( 'IfcTask' ) ) for ( const standIn of standIns ) unassignProduct( file, standIn, user );

	}

	for ( const { standIn, joins } of met ) for ( const { id } of joins ) {

		const user = byGuid( file, id );
		if ( user?.isA( 'IfcTask' ) ) assignProduct( file, standIn, user );
		else if ( user?.isA( 'IfcCostItem' ) ) {

			assignCostItemQuantity( file, user, [ standIn ], { propName: rules.get( user )?.Property } );
			items.add( user );

		}

	}

	const gone = met.filter( ( { change, standIn, leaves } ) => change === 'deleted' || leaves.length && ! usersOf( standIn ).length ).map( ( { standIn } ) => standIn );
	if ( gone.length ) unassignDocument( file, gone, findLinks( file ).find( ( known ) => known.link.id === link.id )!.reference );
	for ( const standIn of gone ) removeProduct( file, standIn );

	for ( const item of items ) {

		const products = ( item.Controls as EntityInstance[] ).flatMap( ( rel ) => rel.RelatedObjects as EntityInstance[] );
		const all: EntityInstance[] = item.CostQuantities ?? [];
		const own = all.filter( ( quantity ) => ! [ ...file.getInverse( quantity ) ].some( ( user ) => user.isA( 'IfcElementQuantity' ) ) );
		const formulas = new Map( own.filter( ( { Formula } ) => Formula ).map( ( quantity ) => [ quantity.Formula as string, quantity.isA() ] ) );
		for ( const quantity of own ) if ( quantity.Formula ) file.remove( quantity );
		for ( const [ formula, ifcClass ] of formulas ) assignCostItemQuantity( file, item, products, { formula, ifcClass } );
		const property = rules.get( item )?.Property ?? all.find( ( quantity ) => ! own.includes( quantity ) )?.Name;
		if ( property ) assignCostItemQuantity( file, item, products, { propName: property } ); // a quantity that is new in the model
		else if ( ! formulas.size && own[ 0 ]?.isA( 'IfcQuantityCount' ) ) assignCostItemQuantity( file, item, [] ); // how many there are

	}

}
