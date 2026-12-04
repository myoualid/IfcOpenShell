// This file was generated with the assistance of an AI coding tool.
//
// The data of a project. Everything here is plain JSON: structuredClone
// copies it and JSON writes it.
//
//   project.saved      what the files hold: the .ifcfed part (federation)
//                      and the .bonsaiweb.json part (the rest)
//   project.current    what is current and never written: the selection,
//                      the loaded models, the measurement
//
// The engine (viewer, ifcopenshell, worker, open IFC files) is the other
// object of a page, and the only one that is not data.

import type { Engine } from '../engine/types.js';

export type Vec3 = [ number, number, number ];

// THE SAVED BRANCH

export interface Transform {
	aFrame: 'ModelGlobal' | 'ModelLocal';
	a: Vec3;
	b: Vec3;
	rxyzDeg: Vec3;
	pivot: Vec3;
}

/** One model of the federation, as the .ifcfed lists it. */
export interface ModelEntry {
	id: string;
	displayName: string;
	/** 'local' for a file beside the .ifcfed; another connector keeps its own data */
	connector: string;
	/** the file, relative to the .ifcfed ('' for another connector) */
	path: string;
	sourceData: Record<string, unknown>;
	transform: Transform | null;
	visible: boolean;
	groupId: string;
}

export interface Group {
	id: string;
	displayName: string;
	visible: boolean;
	children: Group[];
}

/** An orbit camera: what a view and the home view keep. */
export interface Camera {
	target: Vec3;
	distance: number;
	yaw: number;
	pitch: number;
	[ key: string ]: unknown;
}

export interface Unit {
	name: string;
	prefix: string;
}

export interface FalseOrigin {
	xyz: Vec3;
	rzDeg: number;
}

/** The .ifcfed: the part of a project that BonsaiViewer reads and writes. */
export interface Federation {
	schema: string;
	name: string;
	created: string;
	modified: string;
	unit: Unit;
	/** null until one is set: the viewer guesses it from the first model */
	origin: FalseOrigin | null;
	groups: Group[];
	models: ModelEntry[];
	homeView: Camera | null;
}

/**
 * The visibility and colours of the objects of one model, by GlobalId.
 * base 'shown': `except` lists the hidden objects; base 'hidden': the shown ones.
 */
export interface ObjectState {
	base: 'shown' | 'hidden';
	except: string[];
	colors: Record<string, string[]>;
}

export interface View {
	id: string;
	name: string;
	camera: Camera;
}

export interface Render {
	background: string | null;
	mode: string | null;
	fog: unknown;
	shading: unknown;
	edges: unknown;
	ambientOcclusion: unknown;
}

export interface Saved {
	federation: Federation;
	views: View[];
	/** per model id */
	objects: Record<string, ObjectState>;
	render: Render;
	/** the section planes, as the viewer gives them, or null */
	sections: unknown;
	/** per plugin id: what that plugin saves */
	plugins: Record<string, unknown>;
}

// THE CURRENT BRANCH

/** An element: what a click picked, or the active object. */
export interface Pick {
	/** its GlobalId */
	guid: string;
	/** the model it belongs to, or null when the viewer does not know it */
	modelId?: string | null;
	/** its Name */
	name?: string;
	/** its IFC class */
	type?: string;
}

/** One loaded model. Its open IFC file and its bytes are in the engine. */
export interface LoadedModel {
	/** its id in saved.federation.models */
	id: string;
	/** the file name, .ifc or .ifcview */
	name: string;
	/** true when its IFC file is open (an .ifcview alone has none) */
	live: boolean;
	/** true once the viewer has drawn it */
	drawn: boolean;
	/** true once an edit redraws objects: the .ifcview is out of date */
	viewStale: boolean;
	/** counts the edits of its IFC file */
	revision: number;
}

export interface Measurement {
	mode: 'length' | 'volume' | null;
	points: Vec3[];
	normals: Vec3[];
	/** the volume of the selection in volume mode */
	volume: { total: number, count: number } | null;
}

export interface Current {
	/** the GlobalIds of the selected elements, once each */
	selection: string[];
	active: Pick | null;
	/** what the viewer has on: { fly, section, grid, ortho, … }, or null before it is up */
	viewerFlags: Record<string, boolean> | null;
	/** the mouse preset of the viewer */
	navPreset: string | null;
	/** the size and background of a snapshot */
	snapshot: { size: string, transparent: boolean };
	models: LoadedModel[];
	measure: Measurement | null;
	/** the number of steps on each undo stack (undo/) */
	undo: { undo: number, redo: number };
	/** per plugin id: its working state */
	plugins: Record<string, unknown>;
	/** what the last save or open wrote: the project revision and each model's */
	lastSave: { revision: number, models: Record<string, number> };
}

// THE PROJECT

export interface ProjectData {
	saved: Saved;
	current: Current;
}

/** @internal */
export type Listener = ( payload: never ) => void;

/**
 * What undo/ keeps at project.attached.get( 'undo' ): the shell's undo
 * and redo actions call it.
 *
 * @internal
 */
export interface UndoHooks {
	step<T>( label: string, fn: () => T | Promise<T> ): Promise<T>;
	undo(): string | null;
	redo(): string | null;
}

export interface Project extends ProjectData {
	/** counts the changes of `saved` */
	revision: number;
	/** the engine that draws this project, or null for a headless one */
	engine: Engine | null;
	/** @internal the functions subscribe() added; they run after each change */
	watchers: Set<() => void>;
	/** @internal the functions on() added, by signal name */
	listeners: Map<string, Set<Listener>>;
	/** @internal what a part keeps for this project, by part (undo/ keeps its history) */
	attached: Map<string, unknown>;
}
