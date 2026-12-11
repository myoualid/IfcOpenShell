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
import type { Geo } from '../geo/types.js';

/** A point or a direction: x, y, z. */
export type Vec3 = [ number, number, number ];

// THE FEDERATION

/**
 * The placement of a model in the federation, as the .ifcfed stores it. It
 * turns the model by `rxyzDeg` (degrees, about X, Y and Z) about `pivot`, then
 * moves it so that point `a` of the model goes to point `b`.
 */
export interface Transform {
	/**
	 * the coordinates of `a`: 'ModelGlobal' is after the map conversion of the
	 * model (real-world coordinates); 'ModelLocal' is before it, in the project
	 * unit of the model
	 */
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
	/**
	 * 'local' for a file in the folder of the .ifcfed. Another connector stores
	 * the model in a different place and keeps its own fields.
	 */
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

/**
 * A camera position, as a saved view and the home view store it: the point it
 * looks at (`target`), its distance from that point, and its angles in degrees:
 * `yaw` about Z, `pitch` above the XY plane.
 */
export interface Camera {
	target: Vec3;
	distance: number;
	yaw: number;
	pitch: number;
	[ key: string ]: unknown;
}

/**
 * The length unit of the federation, with IFC names: for example name 'METRE'
 * and prefix 'MILLI'.
 */
export interface Unit {
	name: string;
	prefix: string;
}

/**
 * The false origin of the federation: the point `xyz` where its coordinates
 * start, and its rotation `rzDeg` about Z, in degrees.
 */
export interface FalseOrigin {
	xyz: Vec3;
	rzDeg: number;
}

/**
 * The data of the .ifcfed file: the part of a context that the desktop
 * BonsaiViewer also reads and writes.
 */
export interface Federation {
	schema: string;
	name: string;
	created: string;
	modified: string;
	unit: Unit;
	/**
	 * the false origin, or null when none is set. With null, the viewer
	 * calculates one from the first model.
	 */
	origin: FalseOrigin | null;
	groups: Group[];
	models: ModelEntry[];
	homeView: Camera | null;
}

/**
 * The visibility and colours of the objects of one model, by GlobalId. When
 * `base` is 'shown', `except` lists the hidden objects. When `base` is
 * 'hidden', `except` lists the shown objects.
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
 * How the viewer draws: the background, the render mode and the effects, in the
 * form the viewer gives them. A null field uses the default of the viewer.
 * The render mode sets shading, edges and ambientOcclusion to its own look.
 */
export interface Render {
	background: string | null;
	mode: string | null;
	fog: unknown;
	shading: unknown;
	edges: unknown;
	ambientOcclusion: unknown;
	sky: unknown;
	ground: unknown;
	shadows: unknown;
	/** order-independent transparency for overlapping translucent layers */
	transparency: boolean | null;
	backfaceCulling: boolean | null;
	sectionCaps: boolean | null;
	sectionCapStyle: unknown;
}

// THE ELEMENTS AND THE PAGE

/** An element that a click picked, or the active element. */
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
	/**
	 * true after an edit changed the geometry: the .ifcview no longer matches
	 * the IFC file
	 */
	viewStale: boolean;
	/** increases by 1 at each edit of its IFC file */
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
 * The data of a context. Change it with update(). Each change of a key that is
 * not a page fact increases `revision`, is one undo step when undo is attached,
 * and makes the context dirty.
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
	/**
	 * the mouse controls of the viewer (a NavPreset), or null for the default
	 */
	navPreset: string | null;
	/**
	 * what snapshot() uses with no options: the size name, and if the
	 * background is transparent
	 */
	snapshot: { size: string, transparent: boolean };
	measure: Measurement | null;
	/** the globe, its tilesets and pins, or null for no globe */
	geo: Geo | null;
	/** per plugin id: its data, with the version of the plugin that wrote it */
	plugins: Record<string, unknown>;
	/** page fact: the models loaded in this page */
	models: LoadedModel[];
	/** page fact: how many steps undo() and redo() can do now */
	undo: { undo: number, redo: number };
	/**
	 * page fact: the revision of the context and of each model at the last save
	 * or open
	 */
	lastSave: { revision: number, models: Record<string, number> };
}

/**
 * The keys of ContextData that the page sets itself, not the user. A save does
 * not write them, an open sets them again, and undo does not change them.
 */
export type PageFact = 'models' | 'undo' | 'lastSave';

/** @internal */
export type Listener = ( payload: never ) => void;

/**
 * A context: plain data the functions read and change. createContext()
 * makes one. A panel or a plugin watches it with subscribe() and on().
 */
export interface Context extends ContextData {
	/** increases by 1 at each change of a key that is not a page fact */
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
