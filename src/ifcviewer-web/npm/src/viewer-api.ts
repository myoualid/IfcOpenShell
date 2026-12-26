// This file was generated with the assistance of an AI coding tool.
//
// What a page calls on the IfcViewer: the API of the engine, and the data
// that it draws. A test gives an object with the same methods.

import type { IfcView, LoadOptions, LoadSource } from './ifc-view.js';

/** A point or a direction: x, y, z. */
export type Vec3 = [ number, number, number ];

/**
 * The length unit of a federation, with IFC names: for example name 'METRE'
 * and prefix 'MILLI'.
 */
export interface Unit {
	name: string;
	prefix: string;
}

/**
 * The false origin of a federation: the point `xyz` where its coordinates
 * start, and its rotation `rzDeg` about Z, in degrees.
 */
export interface FalseOrigin {
	xyz: Vec3;
	rzDeg: number;
}

/**
 * One shape in the form that streamShapes of the engine takes: load() makes
 * them from meshes and instances. When an earlier shape had
 * the same geometry id, the arrays are empty: the viewer uses the earlier
 * geometry.
 */
export interface StreamedShape {
	geometryId: string;
	verts: Float64Array;
	faces: Int32Array;
	materialIds: Int32Array;
	/** rgba per material */
	materials: Float32Array;
	/** 4x4, column-major */
	placement: Float64Array;
	id: number;
	guid: string;
	name: string;
	type: string;
}

/** Where an IFC file is on the map: its map conversion as a matrix, and its units. */
export interface Georef {
	hasCoordinateOperation: boolean;
	/** 4x4, column-major, in metres */
	matrix: Float64Array;
	projectLengthToMeters: number;
	mapUnitToMeters: number;
}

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
	eye: Vec3;
	ortho: boolean;
	/** vertical, in degrees */
	fov: number;
	[ key: string ]: unknown;
}

/** A surface under a canvas point. */
interface SurfaceHit {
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

/**
 * The calls that the engine does not have yet. A viewer has them as stubs
 * that throw: comingSoon( viewer, name ) tells a page to show the control
 * as "Coming soon" and not to call it.
 */
export const COMING_SOON = [ 'getVolume', 'getFog', 'getNavPreset', 'getBackfaceCulling', 'getOrderIndependentTransparency', 'getSectionCaps' ] as const;

/** A call of COMING_SOON. */
export type ComingSoon = ( typeof COMING_SOON )[ number ];

const STUB = Symbol( 'coming soon' );

/** Gives each call of COMING_SOON that the engine does not have a stub that throws. */
export function addComingSoon<T extends object>( engine: T ): T {

	for ( const name of COMING_SOON ) {

		if ( typeof ( engine as Record<string, unknown> )[ name ] === 'function' ) continue;
		const stub = (): never => {

			throw new Error( `${ name } of the viewer is coming soon` );

		};
		( engine as Record<string, unknown> )[ name ] = Object.assign( stub, { [ STUB ]: true } );

	}

	return engine;

}

/** Whether `name` is a stub of the viewer: its control shows "Coming soon" and does nothing. */
export const comingSoon = ( viewer: object, name: ComingSoon ): boolean => STUB in ( ( viewer as Record<string, object> )[ name ] ?? { [ STUB ]: true } );

export interface ViewerApi {
	/** shows a file: an .ifcview blob, or a stream of shapes from a streamer. Resolves when all of it is drawn */
	load( source: LoadSource, options?: LoadOptions ): Promise<IfcView>;

	/** models */
	/** a model baked into the viewer, 'sample' or 'bunny', as a File; null when the build has none */
	sampleFile( name: string ): File | null;
	setAssemblies( sourceId: number, assemblies: unknown[] ): void;
	getModelGeoref( sourceId: number ): unknown;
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
	/** moves objects for good, with no new mesh: `matrix` (4x4, column-major, metres) goes before the placement of each one */
	moveObjects( ids: number[], matrix: ArrayLike<number> ): void;

	/** placement */
	setFederationUnit( unit: Unit ): void;
	setFalseOrigin( origin: FalseOrigin ): void;
	clearFalseOrigin(): void;
	/** the false origin, with the unit of its numbers and whether it was set rather than guessed */
	getFalseOrigin(): ( FalseOrigin & { unit?: string, explicit?: boolean } ) | null;
	/** the survey marker and the world origin, in metres */
	surveyPoint(): Vec3;
	worldOrigin(): Vec3;

	/** camera */
	getCamera(): ViewerCamera;
	setCamera( camera: Partial<ViewerCamera> ): void;
	viewAll(): void;
	frameSelection(): void;
	setStandardView( side: number ): void;
	projectWorld( xyz: Vec3 ): { x: number, y: number } | null;
	getNavPreset(): string;
	setNavPreset( preset: string ): void;
	flyActive(): boolean;
	toggleFly(): void;

	/** render */
	setBackground( color: unknown ): void;
	setRenderMode( mode: unknown ): void;
	getFog(): Record<string, unknown>;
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
	getOrderIndependentTransparency(): boolean;
	setOrderIndependentTransparency( on: boolean ): void;
	getBackfaceCulling(): boolean;
	setBackfaceCulling( on: boolean ): void;
	getSectionCaps(): boolean;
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
	getVolume( ids: number[] ): number;

	/** lifecycle and events */
	canvas(): HTMLCanvasElement;
	destroy(): void;
	onSelect( fn: ( pick: ViewerPick ) => void ): void;
	onSelectionChange( fn: ( ids: number[] ) => void ): void;
	onModelLoaded( fn: ( payload: { sourceId: number } ) => void ): () => void;
}
