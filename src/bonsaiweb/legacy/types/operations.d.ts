// Written by `npm run docs` from the code (scripts/docs.mjs). Do not edit.

import type { Camera, ElementState, MeasureReadout, ModelSummary, Opened } from './index.js';

// The arguments of each built-in operation, by id. types/index.d.ts extends
// these into Operations, which plugins add to.
export interface CoreOperations {
	/** Redo. Make the last undone step again. Returns the id of the operation done again. */
	"history.redo": Record<string, never>;
	/** Undo. Undo the last step: a change of the project, of an IFC file or of a plugin. Returns the id of the operation undone. */
	"history.undo": Record<string, never>;
	/** Measure Click. Add a length measure point on the surface where the user clicked on the canvas. */
	"measure.addPoint": {
		/** A click in canvas pixels. */
		"click": { "x"?: number; "y"?: number };
	};
	/** Clear Measure. Remove every measure point. */
	"measure.clear": Record<string, never>;
	/** Undo Measure Point. Remove the last measure point. */
	"measure.undoPoint": Record<string, never>;
	/** Export Model. One model as a File: its .ifc (with every edit), its .ifcview, or both in one zip. */
	"model.export": {
		/** the model id, as model.list gives it */
		"modelId": string;
		/** which file */
		"format": "ifc" | "view" | "zip";
	};
	/** List Models. The loaded models: { modelId, name, visible, live, edited }. visible is the project setting; live means an IFC file is open. */
	"model.list": Record<string, never>;
	/** Load Model. Load a model or a project from a File or a URL: .ifc, .ifcview, .ifcfed or .zip. A model is added to the scene; a project replaces it. Resolves when it is drawn. */
	"model.load": {
		/** a File, or an http(s) URL or a path that the page can fetch */
		"source": File | Blob | string | Uint8Array;
	};
	/** Load Sample. Load the sample model, a small house with a window and a wall. */
	"model.loadSample": Record<string, never>;
	/** New Model. Add an empty IFC4 model (project, site, building, storey) to the project. */
	"model.new": Record<string, never>;
	/** Hide Model. Hide or show one whole model, and remember it in the project. */
	"model.setHidden": {
		/** the model id, as model.list gives it */
		"modelId": string;
		/** true hides the model, false shows it */
		"hidden"?: boolean;
	};
	/** Set Model Transform. Move, rotate or re-pivot one model: rotate about pivot, then slide so point a lands on b. Without a transform, the model goes back where its file puts it. */
	"model.setTransform": {
		/** the model id, as model.list gives it */
		"modelId": string;
		/** The placement of the model. null puts it back where its file puts it. */
		"transform"?: { "aFrame"?: string; "a"?: Array<unknown>; "b"?: Array<unknown>; "rotationDeg"?: Array<unknown>; "pivot"?: Array<unknown> };
	};
	/** Clear Colors. Remove every colour set with object.setColor. */
	"object.clearStyle": Record<string, never>;
	/** Describe Element. Attributes, type, storey, property sets and quantity sets of one element. Without a pick it describes nothing. */
	"object.describe": {
		/** A pick, as bonsai.context.get().active gives it. */
		"pick"?: { "objectId"?: number; "guid"?: string; "modelId"?: string };
	};
	/** Hide All. Hide every object. */
	"object.hideAll": Record<string, never>;
	/** Isolate. Hide everything except these objects. Without ids, the selection. */
	"object.isolate": {
		/** objectIds, or GlobalIds */
		"ids"?: Array<number | string>;
	};
	/** List Objects. The objects in the viewer: { objectId, guid, name, type, modelId }. hidden: true lists only the hidden ones. Empty until a model is drawn. */
	"object.list": {
		/** true lists only the objects that are hidden now */
		"hidden"?: boolean;
	};
	/** Reveal GlobalId. Show, select and frame the element with this IFC GlobalId. */
	"object.reveal": {
		/** IFC GlobalId */
		"guid": string;
	};
	/** Select. Change the selection: set replaces it with these objects (an empty list clears it), add adds them, remove takes them out. */
	"object.select": {
		/** objectIds, or GlobalIds */
		"ids": Array<number | string>;
		/** how the ids change the selection */
		"mode"?: "set" | "add" | "remove";
	};
	/** Select All. Select every object in the viewer, or deselect everything. */
	"object.selectAll": {
		/** select or deselect everything */
		"action"?: "select" | "deselect";
	};
	/** Select By Class. Select every element of one IFC class in the loaded models. Needs a live IFC file. Returns { class, matched, selected }. */
	"object.selectByClass": {
		/** IfcWindow, or Window */
		"ifcClass": string;
	};
	/** Set Active Object. Make an object the active one, as if it had been clicked: panels such as Properties follow it. Does not change the selection. */
	"object.setActive": {
		/** objectId, or guid with modelId. The viewer fills in the name and class when it can. */
		"pick": { "objectId"?: number; "guid"?: string; "modelId"?: string; "type"?: string; "name"?: string };
	};
	/** Set Color. Paint objects with one colour, and remember it in the project. object.clearStyle removes every colour. */
	"object.setColor": {
		/** objectIds, or GlobalIds. Without them, the selection. */
		"ids"?: Array<number | string>;
		/** #rrggbb */
		"color": string;
	};
	/** Hide Objects. Hide or show objects, and remember it in the project. Without ids it acts on the selection. */
	"object.setHidden": {
		/** objectIds, or GlobalIds */
		"ids"?: Array<number | string>;
		/** true hides, false shows */
		"hidden"?: boolean;
	};
	/** Show All. Make every object visible again. Models hidden in the project stay hidden. */
	"object.showAll": Record<string, never>;
	/** Summarize Element. One element in names only: class, STEP id, Name, ObjectType, Tag, PredefinedType, and the names of its property sets. object.describe gives the values. */
	"object.summarize": {
		/** IFC GlobalId. Without it, the active element. */
		"guid"?: string;
	};
	/** Set Pointer Mode. Choose what a click in the viewport does: select, fly, measure (lengths, angles and areas from the points clicked) or the volume of the selection. Returns the measure readout. */
	"pointer.set": {
		/** what a click does */
		"mode": "select" | "fly" | "measure.length" | "measure.volume";
	};
	/** Set Preferences. Change the preferences of this session. Only the keys given change. Returns { navPreset, snapshot }. */
	"preferences.set": {
		/** which mouse buttons orbit, pan and select: the program whose controls to copy */
		"navPreset"?: "blender" | "rhino" | "revit" | "web";
		/** The size and background that view.snapshot uses when it is called without options. */
		"snapshot"?: { "size"?: string; "transparent"?: boolean };
	};
	/** New Project. Remove every model and start an empty, untitled project. Forgets the undo history, unless keepHistory: a view that reloads its own model (the library preview) keeps it. */
	"project.clear": {
		/** keep the undo history */
		"keepHistory"?: boolean;
	};
	/** Describe Project. What is loaded, in counts and names: each model with its schema, project name and product classes, the size of the selection, and the active element. Call it first. */
	"project.describe": Record<string, never>;
	/** Open Project Files. Open a project (.ifcfed) from the files of a dropped folder or an archive. Replaces the scene. */
	"project.open": {
		/** the files, as [ { path, bytes } ] */
		"entries": Array<Record<string, unknown>>;
		/** the project name */
		"label"?: string;
	};
	/** Save Project. Save the project (every model, its placement, visibility, colours and views) as one zip, to the storage the page set. Returns { filename, warnings }. */
	"project.save": Record<string, never>;
	/** Set False Origin. Move the false origin that large coordinates are drawn relative to. */
	"scene.setGeoreference": {
		/** The new false origin. */
		"origin": { "xyz"?: Array<unknown>; "rzDeg"?: number };
	};
	/** Set Units. Set the length unit of the federation. */
	"scene.setUnits": {
		/** The IFC length unit. */
		"length": { "name"?: string; "prefix"?: string };
	};
	/** Set World. Set the viewport background and the fog. The fog changes only the keys given. Returns { background, fog }. */
	"scene.setWorld": {
		/** #rrggbb */
		"background"?: string;
		/** The fog keys to change. */
		"fog"?: { "enabled"?: boolean; "mode"?: string; "near"?: number; "far"?: number; "density"?: number };
	};
	/** Fit All. Move the camera to fit every model. */
	"view.fit": Record<string, never>;
	/** Frame Selection. Move the camera to fit the selection. */
	"view.frame": Record<string, never>;
	/** Get Camera. The camera now: { target, distance, yaw, pitch, eye, ortho }. */
	"view.getCamera": Record<string, never>;
	/** Look From Side. Look at the models from one side. */
	"view.look": {
		/** a side, or its number 0 to 5 */
		"side": "FRONT" | "BACK" | "LEFT" | "RIGHT" | "TOP" | "BOTTOM";
	};
	/** Set Camera. Move the camera, or switch it between perspective and orthographic. Only the keys given change. view.getCamera gives the current one. */
	"view.setCamera": {
		/** the point the camera looks at, [x, y, z] */
		"target"?: Array<number>;
		/** from the target */
		"distance"?: number;
		/** degrees */
		"yaw"?: number;
		/** degrees */
		"pitch"?: number;
		/** true is orthographic, false is perspective */
		"ortho"?: boolean;
	};
	/** Set Clipping. Turn the section tool on or off, and set or remove the section cuts. Only the keys given change. */
	"view.setClipping": {
		/** true turns the section tool on */
		"enabled"?: boolean;
		/** the section cuts, as the viewer gives them. [] removes every cut. */
		"planes"?: Array<Record<string, unknown>>;
	};
	/** Set Overlays. Show or hide what the viewport draws over the models. Only the keys given change. */
	"view.setOverlay": {
		/** the ground grid */
		"grid"?: boolean;
		/** the axes at the origin */
		"originAxes"?: boolean;
		/** the outline around selected objects */
		"selectionOutline"?: boolean;
	};
	/** Set Shading. Choose how surfaces are drawn, and change the shading, feature-line and ambient occlusion settings. Only the keys given change. The project remembers all but xray. */
	"view.setShading": {
		/** how surfaces are drawn */
		"mode"?: "shaded" | "shadedEdges" | "technical" | "clay" | "xray";
		/** partial settings, as the setShading() of the viewer takes them */
		"shading"?: Record<string, unknown>;
		/** partial feature-line settings. { antialias } smooths the lines. */
		"edges"?: Record<string, unknown>;
		/** partial ambient occlusion settings */
		"ambientOcclusion"?: Record<string, unknown>;
		/** x-ray display, for this session */
		"xray"?: boolean;
	};
	/** Snapshot. Render the view offscreen and return the image Blob. Without options, the size and background chosen in Settings apply. */
	"view.snapshot": {
		/** The image to render. */
		"options"?: { "width"?: number; "height"?: number; "scale"?: number; "transparent"?: boolean; "background"?: string; "type"?: string; "quality"?: number };
	};
	/** Save View. Remember the camera as a named view in the project. Returns the view. */
	"viewpoint.new": {
		/** the view name */
		"name"?: string;
	};
	/** Remove View. Forget a named view. */
	"viewpoint.remove": {
		/** the view id */
		"id": string;
	};
	/** Restore View. Move the camera to a named view, or to the home view with "home". */
	"viewpoint.restore": {
		/** a view id, or home */
		"id": string;
	};
	/** Set Home View. Make the camera the home view of the project, the one it opens with. */
	"viewpoint.setHome": Record<string, never>;
}

// What each built-in operation resolves with, by id: the @returns of its
// execute(). types/index.d.ts extends these into Results.
export interface CoreResults {
	/** the id of the operation made again */
	"history.redo": string | null;
	/** the id of the operation undone */
	"history.undo": string | null;
	/** the measurement now */
	"measure.addPoint": MeasureReadout;
	/** the measurement now */
	"measure.clear": MeasureReadout;
	/** the measurement now */
	"measure.undoPoint": MeasureReadout;
	/** the .ifc, the .ifcview or the zip */
	"model.export": File;
	/** one entry per loaded model */
	"model.list": Array<{ modelId: string, name: string, visible: boolean, live: boolean, edited: boolean }>;
	/** the ids of the models added */
	"model.load": Opened;
	/** the id of the model added */
	"model.loadSample": Opened;
	/** the new model */
	"model.new": { modelId: string, name: string };
	"model.setHidden": void;
	"model.setTransform": void;
	"object.clearStyle": void;
	/** what the properties panel shows */
	"object.describe": ElementState;
	"object.hideAll": void;
	"object.isolate": void;
	/** one row per element */
	"object.list": Array<{ objectId: number, guid: string, name: string, type: string, modelId: string | null }>;
	"object.reveal": void;
	"object.select": void;
	"object.selectAll": void;
	/** the IFC class, the elements of that class and those selected */
	"object.selectByClass": { class: string, matched: number, selected: number };
	"object.setActive": void;
	"object.setColor": void;
	"object.setHidden": void;
	"object.showAll": void;
	/** the element in names only */
	"object.summarize": { guid: string, model: string, class: string, step: number, attrs: Record<string, string>, psets: string[] };
	/** the measurement now */
	"pointer.set": MeasureReadout;
	/** the preferences now */
	"preferences.set": { navPreset: string | null, snapshot: { size: string, transparent: boolean } };
	"project.clear": void;
	/** the project in names and counts */
	"project.describe": { project: string, dirty: boolean, models: ModelSummary[], views: Array<{ id: string, name: string }>, selected: number, active: { guid: string, type: string | null, name: string | null } | null };
	/** the name of the project, and what could not be read */
	"project.open": { name: string, warnings: string[] };
	/** the file written */
	"project.save": { filename: string, warnings: string[] };
	"scene.setGeoreference": void;
	"scene.setUnits": void;
	/** the background and the fog now */
	"scene.setWorld": { background: string | null, fog: Record<string, unknown> | null };
	"view.fit": void;
	"view.frame": void;
	/** the camera */
	"view.getCamera": Camera;
	"view.look": void;
	"view.setCamera": void;
	"view.setClipping": void;
	"view.setOverlay": void;
	"view.setShading": void;
	/** the image */
	"view.snapshot": Blob;
	/** the new view */
	"viewpoint.new": { id: string, name: string, camera: Camera };
	"viewpoint.remove": void;
	"viewpoint.restore": void;
	"viewpoint.setHome": void;
}

// The core signals and their payloads.
export interface CoreSignals {
	/** bonsai.destroy() ran; release what you hold */
	"destroyed": void;
	/** something failed with no caller to throw to: an operation that the GUI or a drop started, the viewer that could not show a document change, a live IFC that did not open */
	"error": { source: string; message: string };
	/** the live IFC of a model is open */
	"liveIfcReady": { modelId: string; name: string; file: object };
	/** a model or project started loading, or conversion progressed */
	"modelLoadStarted": { source: 'file' | 'url' | 'project' | 'convert'; name?: string; phase?: string; ratio?: number; message?: string };
	/** the geometry of a model is drawn */
	"modelLoaded": { modelId: string };
	/** an operation asks the shell, if there is one, to show a panel: shell.panels.request( panel, data ) */
	"panelRequested": { panel: string; show?: boolean; [ key: string ]: unknown };
	/** a project replaced the scene */
	"projectOpened": { name: string; warnings: string[] };
	/** the project was written */
	"projectSaved": { name: string; warnings: string[] };
	/** the viewer and ifcopenshell are up */
	"ready": void;
	/** the viewer is created; the payload is its api */
	"viewerReady": object;
}
