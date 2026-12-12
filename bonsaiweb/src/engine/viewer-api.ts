// This file was generated with the assistance of an AI coding tool.
//
// What the engine and the domains call on the IfcViewer of @aeco-dev/viewer.
// A test gives an object with the same methods (createEngine's viewerApi).

import type { Georef } from '../ifc/georef.js';
import type { Shape } from '../ifc/stream.js';
import type { FalseOrigin, Unit, Vec3 } from '../context/types.js';

export type { Georef, Shape };

/** One element row of the viewer's element table. */
export interface ObjectRow {
	objectId: number;
	guid: string;
	name?: string;
	type?: string;
	sourceId: number;
}

/** What a click gives. */
export interface ViewerPick {
	objectId?: number;
	guid?: string;
	sourceId?: number;
	[ key: string ]: unknown;
}

/** A model placement in the form the viewer takes. */
export interface ViewerTransform {
	aFrame: 'global' | 'local';
	a: Vec3;
	b: Vec3;
	rotationDeg: Vec3;
	pivot: Vec3;
}

/**
 * The camera of the viewer: the point it looks at, its distance from that
 * point, and its angles in degrees (`yaw` about Z, `pitch` above the XY plane).
 */
export interface ViewerCamera {
	target: Vec3;
	distance: number;
	yaw: number;
	pitch: number;
	[ key: string ]: unknown;
}

/** A surface under a canvas point. */
export interface SurfaceHit {
	objectId: number;
	point: Vec3;
	normal: Vec3;
}

/**
 * A line of a measurement, with the position of its label at the middle of the
 * line.
 */
export interface MeasureSegment {
	a: Vec3;
	b: Vec3;
	color: string;
	dashed: boolean;
	label: string;
}

export interface ViewerApi {
	/** models */
	addFile( file: File, options?: { replace?: boolean } ): Promise<number>;
	/** a model baked into the viewer, 'sample' or 'bunny', as a File; null when the build has none */
	sampleFile( name: string ): File | null;
	/** reserves a source id for a model that streams nothing yet */
	registerFileSource( blob: Blob ): number;
	setAssemblies( sourceId: number, assemblies: unknown[] ): void;
	getModelGeoref( sourceId: number ): unknown;
	streamBegin( options?: { name?: string, sourceId?: number } ): { sourceId: number, sessionModelId: number };
	streamShapes( sessionModelId: number, shapes: Shape[] ): void;
	streamEnd( sessionModelId: number, options?: { georef?: Georef, sidecar?: boolean } ): Promise<Uint8Array | null>;
	streamCancel( sessionModelId: number ): void;
	removeObjects( ids: number[] ): void;
	clearScene(): void;
	clearAssemblies( sourceId?: number ): void;

	/** objects */
	getObjects(): Promise<ObjectRow[]>;
	getSelectedObjects(): ObjectRow[];
	getActiveObject(): number;
	getSelection(): number[];
	setSelection( ids: Array<number | string> ): void;
	addToSelection( ids: Array<number | string> ): void;
	removeFromSelection( ids: Array<number | string> ): void;
	clearSelection(): void;
	setVisible( ids: number[], visible: boolean ): void;
	getHidden(): number[];
	showAll(): void;
	setColor( ids: number[], color: string | null ): void;

	/** placement */
	setFederationUnit( unit: Unit ): void;
	setFalseOrigin( origin: FalseOrigin ): void;
	clearFalseOrigin(): void;
	/** the false origin, with the unit of its numbers and whether it was set rather than guessed */
	getFalseOrigin(): ( FalseOrigin & { unit?: string, explicit?: boolean } ) | null;
	/** the survey marker and the world origin, in metres */
	surveyPoint(): Vec3;
	worldOrigin(): Vec3;
	setModelTransform( sourceId: number, transform: ViewerTransform ): void;
	clearModelTransform( sourceId: number ): void;

	/** camera */
	getCamera(): ViewerCamera;
	setCamera( camera: Partial<ViewerCamera> ): void;
	viewAll(): void;
	frameSelection(): void;
	setStandardView( side: number ): void;
	projectWorld( xyz: Vec3 ): { x: number, y: number } | null;
	navPreset(): string;
	setNavPreset( preset: string ): void;
	flyActive(): boolean;
	toggleFly(): void;

	/** render */
	setBackground( color: unknown ): void;
	setRenderMode( mode: unknown ): void;
	fog(): Record<string, unknown>;
	fogVisible(): boolean;
	setFog( fog: unknown ): void;
	getShading(): Record<string, unknown>;
	setShading( shading: unknown ): void;
	getEdges(): Record<string, unknown>;
	setEdges( edges: unknown ): void;
	getAmbientOcclusion(): Record<string, unknown>;
	setAmbientOcclusion( settings: unknown ): void;
	getSky(): Record<string, unknown>;
	setSky( settings: unknown ): void;
	getGround(): Record<string, unknown>;
	setGround( settings: unknown ): void;
	getShadows(): Record<string, unknown>;
	setShadows( settings: unknown ): void;
	orderIndependentTransparency(): boolean;
	setOrderIndependentTransparency( on: boolean ): void;
	backfaceCullingEnabled(): boolean;
	setBackfaceCulling( on: boolean ): void;
	sectionCapsEnabled(): boolean;
	setSectionCaps( on: boolean ): void;
	getSectionCapStyle(): Record<string, unknown>;
	setSectionCapStyle( style: unknown ): void;
	xrayActive(): boolean;
	toggleXray(): void;
	snapshot( options: Record<string, unknown> ): Promise<Blob>;
	requestRedraw(): void;

	/** overlays and sections */
	setGridVisible( visible: boolean ): void;
	setOriginAxesVisible( visible: boolean ): void;
	setSelectionOutline( enabled: boolean ): void;
	sectionActive(): boolean;
	toggleSection(): void;
	clearSection(): void;
	getSectionPlanes(): unknown;
	setSectionPlanes( planes: unknown ): void;

	/** measure */
	pickSurface( x: number, y: number ): Promise<SurfaceHit | null>;
	measure( points: Vec3[], normals: Vec3[] ): { lines: string[], segments: MeasureSegment[] };
	volumeOf( ids: number[] ): number;

	/** lifecycle and events */
	destroy(): void;
	onSelect( fn: ( pick: ViewerPick ) => void ): void;
	onSelectionChange( fn: ( ids: number[] ) => void ): void;
	onModelLoaded( fn: ( payload: { sourceId: number } ) => void ): void;
}
