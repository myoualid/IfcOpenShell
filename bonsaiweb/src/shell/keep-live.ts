// This file was generated with the assistance of an AI coding tool.
//
// The keepLive option of the shell: one model stays live, for viewing and
// editing. When no model is live, the first model with an .ifc opens its
// live file. The Federation panel does not close the last one.

import { subscribe } from '../context/context.js';
import type { Context } from '../context/types.js';
import { listModels } from '../model/models.js';
import { openLiveFile } from '../model/load.js';

/** Keeps one model of the context live. Returns a function that stops it. */
export function keepOneLive( context: Context ): () => void {

	// a model whose file does not open is not tried again: openLiveFile reports why
	const failed = new Set<string>();
	const state = { opening: false };
	const check = async (): Promise<void> => {

		const models = listModels( context );
		const next = models.find( ( model ) => model.ifc && ! failed.has( model.modelId ) );
		if ( state.opening || models.some( ( model ) => model.live ) || ! next ) return;
		state.opening = true;
		const opened = await Promise.resolve( openLiveFile( context, next.modelId ) ).catch( () => false );
		state.opening = false;
		if ( ! opened ) failed.add( next.modelId );
		void check();

	};

	return subscribe( context, ( current ) => current.models, () => void check(), { immediate: true } );

}
