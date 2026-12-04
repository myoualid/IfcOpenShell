// This file was generated with the assistance of an AI coding tool.
//
// What the engine and the domains call on the IfcViewer of @aeco-dev/viewer.
// A test gives an object with the same methods (createEngine's viewerApi).

import type { Georef } from '../ifc/georef.js';
import type { Shape } from '../ifc/stream.js';
import type { FalseOrigin, Unit, Vec3 } from '../project/index.js';

export type { Georef, Shape };

// One element row of the viewer's element table.
export interface ObjectRow {
	objectId: number;
	guid: string;
	name?: string;
	type?: string;
	sourceId: number;
}

// What a click gives.
export interface ViewerPick {
	objectId?: number;
	guid?: string;
	sourceId?: number;
	[ key: string ]: unknown;
}

// A model placement in the form the viewer takes.
export interface ViewerTransform {
	aFrame: 'global' | 'local';
	a: Vec3;
	b: Vec3;
	rotationDeg: Vec3;
	pivot: Vec3;
}

export interface ViewerCamera {
	target: Vec3;
	distance: number;
	yaw: number;
	pitch: number;
	[ key: string ]: unknown;
}

export interface ViewerApi {
	// models
	addFile( file: File, options?: { replace?: boolean } ): Promise<number>;
	streamBegin( options?: { name?: string, sourceId?: number } ): { sourceId: number, sessionModelId: number };
	streamShapes( sessionModelId: number, shapes: Shape[] ): void;
	streamEnd( sessionModelId: number, options?: { georef?: Georef, sidecar?: boolean } ): Promise<Uint8Array | null>;
	streamCancel( sessionModelId: number ): void;
	removeObjects( ids: number[] ): void;
	clearScene(): void;
	clearAssemblies( sourceId?: number ): void;

	// objects
	getObjects(): Promise<ObjectRow[]>;
	getSelectedObjects(): ObjectRow[];
	getActiveObject(): number;
	setSelection( ids: Array<number | string> ): void;
	addToSelection( ids: Array<number | string> ): void;
	setVisible( ids: number[], visible: boolean ): void;
	showAll(): void;
	setColor( ids: number[], color: string | null ): void;

	// placement
	setFederationUnit( unit: Unit ): void;
	setFalseOrigin( origin: FalseOrigin ): void;
	clearFalseOrigin(): void;
	getFalseOrigin(): FalseOrigin | null;
	setModelTransform( sourceId: number, transform: ViewerTransform ): void;
	clearModelTransform( sourceId: number ): void;

	// camera and render
	getCamera(): ViewerCamera;
	setCamera( camera: Partial<ViewerCamera> ): void;
	setBackground( color: unknown ): void;
	setRenderMode( mode: unknown ): void;
	setFog( fog: unknown ): void;
	setShading( shading: unknown ): void;
	setEdges( edges: unknown ): void;
	setAmbientOcclusion( settings: unknown ): void;
	sectionActive(): boolean;
	getSectionPlanes(): unknown;
	setSectionPlanes( planes: unknown ): void;
	requestRedraw(): void;
	navPreset(): string;

	// lifecycle and events
	destroy(): void;
	onSelect( fn: ( pick: ViewerPick ) => void ): void;
	onSelectionChange( fn: ( ids: number[] ) => void ): void;
	onModelLoaded( fn: ( payload: { sourceId: number } ) => void ): void;
}
