// This file was generated with the assistance of an AI coding tool.
//
// The data of a context: one record of plain JSON. A save writes it: the
// federation to the .ifcfed, the rest to the .bonsaiweb.json. An open puts
// it back, so the same session opens again. The page facts (models, undo,
// lastSave) are what this page computes: an open starts them again.
//
// The engine (viewer, ifcopenshell, worker, open IFC files) is the other
// object of a page, and the only one that is not data.

import type { Engine } from '../engine/types.js';

/** A point or a direction: x, y, z. */
export type Vec3 = [ number, number, number ];

// THE FEDERATION

/**
 * The placement of a model in the federation, as the .ifcfed keeps it: it moves
 * point `a` of the model to point `b`, then turns it by `rxyzDeg` about `pivot`.
 */
export interface Transform {
	/** the frame of `a`: the model's global axes or its local ones */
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

/** A folder of models in the federation. Groups nest. */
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

/** The length unit of the federation, as IFC names it: name METRE, prefix MILLI. */
export interface Unit {
	name: string;
	prefix: string;
}

/**
 * The false origin of the federation: where its coordinates start, and its
 * turn about Z in degrees.
 */
export interface FalseOrigin {
	xyz: Vec3;
	rzDeg: number;
}

/** The .ifcfed: the part of a context that BonsaiViewer reads and writes. */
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

/** A saved view: a named camera. */
export interface View {
	id: string;
	name: string;
	camera: Camera;
}

/**
 * How the viewer draws: background, render mode and effects, as the viewer gives
 * them. null keeps the default of the viewer.
 */
export interface Render {
	background: string | null;
	mode: string | null;
	fog: unknown;
	shading: unknown;
	edges: unknown;
	ambientOcclusion: unknown;
}

// THE ELEMENTS AND THE PAGE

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
	/** its id in federation.models */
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

/** The measurement in progress: the points picked so far. */
export interface Measurement {
	mode: 'length' | 'volume' | null;
	points: Vec3[];
	normals: Vec3[];
	/** the volume of the selection in volume mode */
	volume: { total: number, count: number } | null;
}

/**
 * The data of a context. Change it with update(). Each change of a key
 * that is not a page fact counts a revision, is one undo step, and makes
 * the context dirty.
 */
export interface ContextData {
	/** the .ifcfed: the models, their groups and placement, the unit, the false origin, the home view */
	federation: Federation;
	views: View[];
	/** per model id: the visibility and colours of its objects */
	objects: Record<string, ObjectState>;
	render: Render;
	/** the section planes, as the viewer gives them, or null */
	sections: unknown;
	/** the GlobalIds of the selected elements, once each */
	selection: string[];
	/** the element the properties panel shows, or null */
	active: Pick | null;
	/** what the viewer has on: { fly, section, grid, ortho, … }, or null before it is up */
	viewerFlags: Record<string, boolean> | null;
	/** the mouse preset of the viewer */
	navPreset: string | null;
	/** the size and background of a snapshot */
	snapshot: { size: string, transparent: boolean };
	measure: Measurement | null;
	/** per plugin id: its data, with the version of the plugin that wrote it */
	plugins: Record<string, unknown>;
	/** page fact: the models loaded in this page */
	models: LoadedModel[];
	/** page fact: the number of steps on each undo stack (undo/) */
	undo: { undo: number, redo: number };
	/** page fact: what the last save or open wrote: the context revision and each model's */
	lastSave: { revision: number, models: Record<string, number> };
}

/** The keys of ContextData that this page computes. A save does not write them, an open starts them again, and undo keeps them. */
export type PageFact = 'models' | 'undo' | 'lastSave';

/** @internal */
export type Listener = ( payload: never ) => void;

/**
 * A context: plain data the functions read and change. createContext()
 * makes one. A panel or a plugin watches it with subscribe() and on().
 */
export interface Context extends ContextData {
	/** counts the changes of the data that are not page facts */
	revision: number;
	/** the engine that draws this context, or null for a headless one */
	engine: Engine | null;
	/** @internal the functions subscribe() added; they run after each change */
	watchers: Set<() => void>;
	/** @internal the functions on() added, by signal name */
	listeners: Map<string, Set<Listener>>;
	/** @internal the undo history that attachUndo() made, or null: only src/undo/ reads it */
	history: object | null;
}
