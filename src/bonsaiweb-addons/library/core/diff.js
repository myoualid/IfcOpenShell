// This file was generated with the assistance of an AI coding tool.
// SPDX-License-Identifier: LGPL-3.0-or-later
//
// Comparing two libraries type by type (matched by GlobalId, then by class
// and name), and merging chosen differences from one into the other.

import { tool } from '@aeco-dev/bonsaiweb';

import { byType } from './graph.js';
import { describeType } from './types.js';
import { copyAsset, declareAssets, fresh, swapType } from './assets.js';

const { Element } = tool;

const round = ( v ) => ( typeof v === 'number' ? Math.round( v * 1e6 ) / 1e6 : v );

function strip( value ) {

	if ( Array.isArray( value ) ) return value.map( strip );
	if ( value && typeof value === 'object' ) {

		return Object.fromEntries( Object.entries( value )
			.filter( ( [ k ] ) => ! [ 'id', 'map', 'representation', 'style', 'source', 'sourceType', 'occurrences' ].includes( k ) )
			.map( ( [ k, v ] ) => [ k, strip( v ) ] ) );

	}

	return round( value );

}

/** A comparable summary of a type: what it is, not where it sits in the file. */
export function signature( file, type ) {

	const d = describeType( file, type );
	return strip( {
		type: d.type, name: d.name, attributes: d.attributes,
		psets: Object.fromEntries( d.psets.map( ( p ) => [ p.name, p.properties ] ) ),
		material: d.material,
		geometry: d.geometry.map( ( g ) => ( { context: g.context, items: g.items } ) ),
	} );

}

function changedKeys( a, b ) {

	return Object.keys( { ...a, ...b } ).filter( ( k ) => JSON.stringify( a[ k ] ) !== JSON.stringify( b[ k ] ) );

}

export function diffLibraries( ours, theirs ) {

	const index = ( file ) => {

		const byGuid = new Map(), byName = new Map();
		for ( const t of byType( file, 'IfcTypeProduct' ) ) {

			byGuid.set( t.GlobalId, t );
			byName.set( `${ t.isA() }:${ t.Name }`, t );

		}

		return { byGuid, byName };

	};

	const a = index( ours ), b = index( theirs );
	const added = [], removed = [], changed = [], same = [];
	const matched = new Set();
	for ( const [ guid, t ] of b.byGuid ) {

		const mine = a.byGuid.get( guid ) ?? a.byName.get( `${ t.isA() }:${ t.Name }` );
		if ( ! mine ) {

			added.push( { guid, type: t.isA(), name: t.Name } );
			continue;

		}

		matched.add( mine.GlobalId );
		const sa = signature( ours, mine ), sb = signature( theirs, t );
		const keys = changedKeys( sa, sb );
		( keys.length ? changed : same ).push( { guid, ours: mine.GlobalId, type: t.isA(), name: t.Name, changes: keys } );

	}

	for ( const [ guid, t ] of a.byGuid ) if ( ! matched.has( guid ) ) removed.push( { guid, type: t.isA(), name: t.Name } );
	return { added, removed, changed, same: same.length };

}

/**
 * Bring types from `theirs` into `ours`: `guids` lists the types of `theirs`
 * to take (default: every added and changed type). Changed types replace ours
 * and keep our occurrences.
 */
export async function mergeLibraries( ours, theirs, { guids = null } = {} ) {

	const diff = diffLibraries( ours, theirs );
	const wanted = new Set( guids ?? [ ...diff.added, ...diff.changed ].map( ( e ) => e.guid ) );
	const src = await fresh( theirs );
	const merged = [];
	for ( const entry of [ ...diff.added, ...diff.changed ] ) {

		if ( ! wanted.has( entry.guid ) ) continue;
		const theirsType = src.byGuid( entry.guid );
		const copy = copyAsset( ours, src, theirsType, { newGuid: true } );
		if ( entry.ours ) {

			const mine = ours.byGuid( entry.ours );
			swapType( ours, mine, copy );

		} else {

			copy.GlobalId = entry.guid;
			declareAssets( ours, [ copy ] );

		}

		merged.push( { guid: entry.guid, name: Element.get( copy, 'Name' ), replaced: Boolean( entry.ours ) } );

	}

	return merged;

}
