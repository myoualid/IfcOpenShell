// This file was generated with the assistance of an AI coding tool.
//
// The viewer calls that the globe uses, besides those of ViewerApi.

import { bonsaiError } from '../context/errors.js';
import type { Vec3 } from '../context/types.js';
import type { ViewerApi } from '../engine/viewer-api.js';
import type { Matrix4 } from './geodesy.js';

/** @internal */
export interface GeoViewerApi extends ViewerApi {
	canvas(): HTMLCanvasElement;
	isLive(): boolean;
	/** runs fn after each drawn frame; returns the function that stops it */
	onFrame( fn: () => void ): () => void;
	addUrl( url: string ): Promise<number>;
	/** false while the model still loads */
	removeModel( sourceId: number ): boolean;
	setModelHidden( sourceId: number, hidden: boolean ): void;
	setModelPrefetch( sourceId: number, on: boolean ): void;
	modelChunks( sourceId: number ): { resident: number, total: number };
	setModelMatrix( sourceId: number, matrix: Matrix4 | null ): void;
	setFalseOriginMatrix( matrix: Matrix4 ): void;
	setModelFade( sourceId: number, share: number | null, otherHalf?: boolean ): void;
	setAtmosphere( settings: { center?: Vec3, radius: number, thickness?: number, strength?: number, color?: string } ): void;
}

const NEEDED = [ 'canvas', 'isLive', 'onFrame', 'addUrl', 'removeModel', 'setModelHidden', 'setModelPrefetch', 'modelChunks', 'setModelMatrix', 'setFalseOriginMatrix', 'setModelFade', 'setAtmosphere' ] as const;

/** The viewer as a GeoViewerApi, or an error when it has not the globe calls. @internal */
export function geoViewer( api: ViewerApi ): GeoViewerApi {

	const missing = NEEDED.filter( ( name ) => typeof ( api as unknown as Record<string, unknown> )[ name ] !== 'function' );
	if ( missing.length ) throw bonsaiError( 'NOT_SUPPORTED', `the viewer has no globe calls: ${ missing.join( ', ' ) }` );
	return api as GeoViewerApi;

}
