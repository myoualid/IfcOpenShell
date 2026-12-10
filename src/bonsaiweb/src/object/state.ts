// This file was generated with the assistance of an AI coding tool.
//
// The changes of context.objects: which elements are visible, and their
// colours, by GlobalId. Each function takes a draft (src/context/draft.ts).
// The engine reads the result with objectState and isObjectVisible
// (src/context/data.ts). The package does not export this file.

import type { ContextData, ObjectState } from '../context/types.js';

function objectsOf( data: ContextData, modelId: string ): ObjectState {

	data.objects[ modelId ] ??= { base: 'shown', except: [], colors: {} };
	return data.objects[ modelId ];

}

/** `guidsByModel`: model id → GlobalIds. */
export function setObjectsVisible( data: ContextData, guidsByModel: Map<string, Iterable<string>>, visible: boolean ): void {

	for ( const [ modelId, guids ] of guidsByModel ) {

		const entry = objectsOf( data, modelId );
		const except = new Set( entry.except );
		const listHidden = entry.base === 'shown';
		for ( const guid of guids ) {

			if ( listHidden !== visible ) except.add( guid );
			else except.delete( guid );

		}

		entry.except = [ ...except ].sort();

	}

}

export function setAllObjectsVisible( data: ContextData, modelIds: Iterable<string>, visible: boolean ): void {

	for ( const modelId of modelIds ) {

		const entry = objectsOf( data, modelId );
		entry.base = visible ? 'shown' : 'hidden';
		entry.except = [];

	}

}

/** Hides everything of these models but the objects given. */
export function isolateObjects( data: ContextData, modelIds: Iterable<string>, guidsByModel: Map<string, Iterable<string>> ): void {

	for ( const modelId of modelIds ) {

		const entry = objectsOf( data, modelId );
		entry.base = 'hidden';
		entry.except = [ ...new Set( guidsByModel.get( modelId ) ?? [] ) ].sort();

	}

}

/** Paints objects with one colour; null takes their colour away. */
export function setObjectsColor( data: ContextData, guidsByModel: Map<string, Iterable<string>>, color: string | null ): void {

	for ( const [ modelId, guids ] of guidsByModel ) {

		const entry = objectsOf( data, modelId );
		const painted = new Set( guids );
		for ( const key of Object.keys( entry.colors ) ) {

			const kept = ( entry.colors[ key ] ?? [] ).filter( ( guid ) => ! painted.has( guid ) );
			if ( kept.length ) entry.colors[ key ] = kept;
			else delete entry.colors[ key ];

		}

		if ( color ) entry.colors[ color ] = [ ...painted ].sort();

	}

}

export function clearColors( data: ContextData ): void {

	for ( const entry of Object.values( data.objects ) ) entry.colors = {};

}
