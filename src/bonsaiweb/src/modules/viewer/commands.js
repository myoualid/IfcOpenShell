// This file was generated with the assistance of an AI coding tool.

// Viewer and scene commands. What a project saves (visibility, colours,
// render settings, unit, origin, model placement) is changed in the
// document, and the viewer follows it: those commands are undoable and
// resolve once the viewer shows the change. Camera, selection and tool
// toggles act on the viewer directly and are not saved.

import { Command, cancelled } from '../../core/commands.js';
import {
	clearColors, isolateObjects, setAllObjectsVisible, setObjectsColor, setObjectsVisible,
} from '../../core/document.js';
import { fromViewerTransform } from '../../persistence/ifcfed.js';
import { SNAPSHOT_SIZES } from '../../services/viewer.js';
import { resolvePick } from '../../services/measure.js';

const VIEWS = Object.freeze( { FRONT: 0, BACK: 1, LEFT: 2, RIGHT: 3, TOP: 4, BOTTOM: 5 } );
const NAV_PRESETS = Object.freeze( [ 'blender', 'rhino', 'revit', 'web' ] );
const MEASURE_MODES = Object.freeze( [ 'length', 'area', 'volume' ] );
const RENDER_MODES = Object.freeze( [ 'shaded', 'shadedEdges', 'technical', 'clay', 'xray' ] );

const IDS = { name: 'ids', type: 'ids', description: 'objectIds, or GlobalIds' };
const ON = { name: 'on', type: 'boolean', optional: true, description: 'true or false. Leave out to flip the current value.' };
const SOURCE = { name: 'sourceId', type: 'number', description: 'the model id, as bonsai.models gives it' };
const XYZ = { type: 'array', items: { type: 'number' }, description: '[x, y, z]' };
const asList = ( value ) => ( value == null ? [] : Array.isArray( value ) ? [ ...value ] : [ value ] );

class ViewerCommand extends Command {

	poll() {

		return this.viewer ? true : 'the viewer is not ready';

	}

	get viewer() {

		return this.bonsai.viewer.api;

	}

	// Changes the document, then waits until the viewer shows it.
	async change( recipe ) {

		this.bonsai.state.updateDoc( recipe );
		await this.bonsai.viewer.settled();

	}

	// The ids given, or the selection.
	targets( ids ) {

		const list = asList( ids );
		return list.length ? list : this.viewer.getSelection();

	}

}

// VISIBILITY

class ViewerSetVisible extends ViewerCommand {

	static id = 'viewer.setVisible';
	static label = 'Set Visible';
	static description = 'Show or hide objects, and remember it in the project. Without ids it acts on the selection.';
	static undoable = true;
	static params = [ { ...IDS, optional: true }, { name: 'on', type: 'boolean', description: 'true shows, false hides' } ];

	async execute() {

		const ids = this.targets( this.ids );
		if ( ! ids.length ) return cancelled( 'no ids and nothing selected' );
		const guids = await this.bonsai.viewer.guidsByModel( ids );
		if ( ! guids.size ) return cancelled( 'those objects belong to no model of the project' );
		await this.change( ( doc ) => setObjectsVisible( doc, guids, this.on ) );

	}

}

class ViewerShowAll extends ViewerCommand {

	static id = 'viewer.showAll';
	static label = 'Show All';
	static description = 'Make every object visible again. Models hidden in the project stay hidden.';
	static undoable = true;

	async execute() {

		await this.change( ( doc ) => setAllObjectsVisible( doc, this.bonsai.viewer.loadedModelIds(), true ) );

	}

}

class ViewerHideAll extends ViewerCommand {

	static id = 'viewer.hideAll';
	static label = 'Hide All';
	static description = 'Hide every object.';
	static undoable = true;

	async execute() {

		await this.change( ( doc ) => setAllObjectsVisible( doc, this.bonsai.viewer.loadedModelIds(), false ) );

	}

}

class ViewerIsolate extends ViewerCommand {

	static id = 'viewer.isolate';
	static label = 'Isolate';
	static description = 'Hide everything except these objects. Without ids, the selection.';
	static undoable = true;
	static params = [ { ...IDS, optional: true } ];

	async execute() {

		const ids = this.targets( this.ids );
		if ( ! ids.length ) return cancelled( 'no ids and nothing selected' );
		const guids = await this.bonsai.viewer.guidsByModel( ids );
		await this.change( ( doc ) => isolateObjects( doc, this.bonsai.viewer.loadedModelIds(), guids ) );

	}

}

// SELECTION

class ViewerSelect extends ViewerCommand {

	static id = 'viewer.select';
	static label = 'Select';
	static description = 'Replace the selection with these objects. An empty list clears it.';
	static params = [ IDS ];

	execute() {

		this.viewer.setSelection( asList( this.ids ) );

	}

}

class ViewerSelectByClass extends ViewerCommand {

	static id = 'viewer.selectByClass';
	static label = 'Select By Class';
	static description = 'Select every element of one IFC class in the loaded models. Needs a live IFC file. Returns { class, matched, selected }.';
	static params = [ { name: 'ifcClass', type: 'string', description: 'IfcWindow, or Window' } ];

	poll() {

		const ready = super.poll();
		if ( ready !== true ) return ready;
		return this.bonsai.ifc.className( this.ifcClass ) ? true : 'an IFC class is required';

	}

	async execute() {

		const { ifc, viewer } = this.bonsai;
		const ifcClass = ifc.className( this.ifcClass );
		const ids = [];
		let matched = 0;
		for ( const record of ifc.models() ) {

			const guids = ifc.byType( record.sourceId, ifcClass ).map( ( entity ) => ifc.guidOf( entity ) ).filter( Boolean );
			matched += guids.length;
			ids.push( ...( await viewer.objectIds( record.sourceId, guids ) ) );

		}

		if ( ids.length ) this.viewer.setSelection( ids );
		return { class: ifcClass, matched, selected: ids.length };

	}

}

class ViewerAddToSelection extends ViewerCommand {

	static id = 'viewer.addToSelection';
	static label = 'Add To Selection';
	static description = 'Add these objects to the selection.';
	static params = [ IDS ];

	execute() {

		this.viewer.addToSelection( asList( this.ids ) );

	}

}

class ViewerRemoveFromSelection extends ViewerCommand {

	static id = 'viewer.removeFromSelection';
	static label = 'Remove From Selection';
	static description = 'Take these objects out of the selection.';
	static params = [ IDS ];

	execute() {

		this.viewer.removeFromSelection( asList( this.ids ) );

	}

}

class ViewerClearSelection extends ViewerCommand {

	static id = 'viewer.clearSelection';
	static label = 'Clear Selection';
	static description = 'Deselect everything.';

	execute() {

		this.viewer.clearSelection();

	}

}

class ViewerSelectGlobalId extends ViewerCommand {

	static id = 'viewer.selectGlobalId';
	static label = 'Select GlobalId';
	static description = 'Show, select and frame the element with this IFC GlobalId.';
	static params = [ { name: 'guid', type: 'string', description: 'IFC GlobalId' } ];

	async execute() {

		const guid = String( this.guid ?? '' ).trim();
		if ( ! guid ) return cancelled( 'a GlobalId is required' );
		const rows = ( await this.bonsai.viewer.objects() ).filter( ( row ) => row.guid === guid );
		if ( ! rows.length ) return cancelled( `no element with GlobalId ${ guid }` );
		const guids = await this.bonsai.viewer.guidsByModel( [ guid ] );
		if ( guids.size ) await this.change( ( doc ) => setObjectsVisible( doc, guids, true ) );
		this.viewer.setSelection( rows.map( ( row ) => row.objectId ) );
		this.viewer.frameSelection();

	}

}

// A pick a panel makes, for example a row of the spatial tree.
class ViewerPick extends ViewerCommand {

	static id = 'viewer.pick';
	static label = 'Pick Object';
	static description = 'Make an object the active one, as if it had been clicked: panels such as Properties follow it. Does not change the selection.';
	static params = [ {
		name: 'pick',
		type: 'object',
		description: 'objectId, or guid with sourceId. The viewer fills in the name and class when it can.',
		properties: {
			objectId: { type: 'number' },
			guid: { type: 'string', description: 'IFC GlobalId' },
			sourceId: { type: 'number', description: 'the model id' },
			type: { type: 'string', description: 'IFC class, used when the viewer has none' },
			name: { type: 'string', description: 'used when the viewer has none' },
		},
	} ];

	poll() {

		const ready = super.poll();
		if ( ready !== true ) return ready;
		return Boolean( this.pick?.objectId || this.pick?.guid ) || 'an objectId or a guid is required';

	}

	async execute() {

		const rows = this.pick.objectId ? await this.bonsai.viewer.objects() : [];
		const row = rows.find( ( object ) => object.objectId === this.pick.objectId );
		await this.bonsai.viewer.publishPick( row ?? this.pick );

	}

}

// QUERIES

class ViewerListObjects extends ViewerCommand {

	static id = 'viewer.listObjects';
	static label = 'List Objects';
	static description = 'Every object in the viewer: { objectId, guid, name, type, sourceId }. Empty until a model is drawn.';
	static kind = 'query';

	execute() {

		return this.bonsai.viewer.objects();

	}

}

class ViewerListHidden extends ViewerCommand {

	static id = 'viewer.listHidden';
	static label = 'List Hidden';
	static description = 'The objectIds that are hidden now. Empty until a model is drawn.';
	static kind = 'query';

	execute() {

		try {

			return this.viewer.getHidden();

		} catch {

			return [];

		}

	}

}

// CAMERA

class ViewerViewAll extends ViewerCommand {

	static id = 'viewer.viewAll';
	static label = 'View All';
	static description = 'Move the camera to fit every model.';

	execute() {

		this.viewer.viewAll();

	}

}

class ViewerFrameSelection extends ViewerCommand {

	static id = 'viewer.frameSelection';
	static label = 'Frame Selection';
	static description = 'Move the camera to fit the selection.';

	execute() {

		this.viewer.frameSelection();

	}

}

class ViewerSetStandardView extends ViewerCommand {

	static id = 'viewer.setStandardView';
	static label = 'Standard View';
	static description = 'Look at the models from one side.';
	static params = [ { name: 'view', type: 'enum', options: Object.keys( VIEWS ), description: 'a side, or its number 0 to 5' } ];

	execute() {

		const id = typeof this.view === 'number' ? this.view : VIEWS[ this.view ];
		if ( id == null ) return cancelled( `unknown view "${ this.view }"` );
		this.viewer.setStandardView( id );

	}

}

class ViewerSetCamera extends ViewerCommand {

	static id = 'viewer.setCamera';
	static label = 'Set Camera';
	static description = 'Move the camera. Fields left out keep their value. viewer.getCamera gives the current one.';
	static params = [ {
		name: 'camera',
		type: 'object',
		description: 'A camera state.',
		properties: { target: XYZ, distance: { type: 'number' }, yaw: { type: 'number' }, pitch: { type: 'number' }, ortho: { type: 'boolean' } },
	} ];

	execute() {

		this.viewer.setCamera( { ...this.viewer.getCamera(), ...this.camera } );

	}

}

class ViewerGetCamera extends ViewerCommand {

	static id = 'viewer.getCamera';
	static label = 'Get Camera';
	static description = 'The camera now: { target, distance, yaw, pitch, eye, ortho }.';
	static kind = 'query';

	execute() {

		return this.viewer.getCamera();

	}

}

class ViewerSetNavPreset extends ViewerCommand {

	static id = 'viewer.setNavPreset';
	static label = 'Navigation Preset';
	static description = 'Choose which mouse buttons orbit, pan and select.';
	static params = [ { name: 'preset', type: 'enum', options: NAV_PRESETS, description: 'the program whose controls to copy' } ];

	execute() {

		if ( ! NAV_PRESETS.includes( this.preset ) ) return cancelled( `unknown preset "${ this.preset }"` );
		this.viewer.setNavPreset( this.preset );
		this.bonsai.state.setSession( { navPreset: this.preset } );

	}

}

// TOOLS: viewport state that is not saved.

function toggle( id, label, description, method, read ) {

	return class extends ViewerCommand {

		static id = id;
		static label = label;
		static description = description;
		static params = read ? [ ON ] : [];

		execute() {

			if ( ! read ) return void this.viewer[ method ]();
			this.viewer[ method ]( typeof this.on === 'boolean' ? this.on : ! this.viewer[ read ]() );

		}

	};

}

const ViewerToggleXray = toggle( 'viewer.toggleXray', 'Toggle X-ray', 'Turn x-ray display on or off.', 'toggleXray' );
const ViewerToggleSection = toggle( 'viewer.toggleSection', 'Toggle Section', 'Turn the section tool on or off.', 'toggleSection' );
const ViewerClearSection = toggle( 'viewer.clearSection', 'Clear Section Cuts', 'Remove every section cut.', 'clearSection' );
const ViewerToggleFly = toggle( 'viewer.toggleFly', 'Toggle Fly', 'Turn fly navigation on or off.', 'toggleFly' );
const ViewerToggleProjection = toggle( 'viewer.toggleProjection', 'Toggle Orthographic', 'Switch the camera between perspective and orthographic.', 'toggleProjection' );
const ViewerToggleGrid = toggle( 'viewer.toggleGrid', 'Toggle Grid', 'Show or hide the ground grid.', 'setGridVisible', 'gridVisible' );
const ViewerToggleAxes = toggle( 'viewer.toggleAxes', 'Toggle Axes', 'Show or hide the axes at the origin.', 'setOriginAxesVisible', 'originAxesVisible' );
const ViewerToggleSelectionOutline = toggle( 'viewer.toggleSelectionOutline', 'Toggle Selection Outline', 'Show or hide the outline around selected objects.', 'setSelectionOutline', 'selectionOutlineEnabled' );

// COLOUR AND RENDER: saved

class ViewerSetColor extends ViewerCommand {

	static id = 'viewer.setColor';
	static label = 'Set Color';
	static description = 'Paint objects with one colour, and remember it in the project. viewer.clearColors removes every colour.';
	static undoable = true;
	static params = [ { ...IDS, optional: true, description: 'objectIds, or GlobalIds. Without them, the selection.' }, { name: 'color', type: 'color', description: '#rrggbb' } ];

	async execute() {

		const ids = this.targets( this.ids );
		if ( ! ids.length ) return cancelled( 'no ids and nothing selected' );
		const guids = await this.bonsai.viewer.guidsByModel( ids );
		await this.change( ( doc ) => setObjectsColor( doc, guids, this.color ) );

	}

}

class ViewerClearColors extends ViewerCommand {

	static id = 'viewer.clearColors';
	static label = 'Clear Colors';
	static description = 'Remove every colour set with viewer.setColor.';
	static undoable = true;

	async execute() {

		await this.change( ( doc ) => clearColors( doc ) );

	}

}

class ViewerSetRenderMode extends ViewerCommand {

	static id = 'viewer.setRenderMode';
	static label = 'Render Mode';
	static description = 'Choose how surfaces are drawn.';
	static undoable = true;
	static params = [ { name: 'mode', type: 'enum', options: RENDER_MODES, description: 'how surfaces are drawn' } ];

	poll() {

		const ready = super.poll();
		if ( ready !== true ) return ready;
		if ( typeof this.viewer.setRenderMode !== 'function' ) return 'this viewer build has no setRenderMode(); it needs a newer @aeco-dev/viewer';
		return RENDER_MODES.includes( this.mode ) || `unknown mode "${ this.mode }"`;

	}

	async execute() {

		await this.change( ( doc ) => {

			doc.render.mode = this.mode;

		} );

	}

}

// A render setting that merges its keys into the saved one.
function renderSetting( id, label, description, key, method, getter ) {

	return class extends ViewerCommand {

		static id = id;
		static label = label;
		static description = description;
		static undoable = true;
		static params = [ { name: 'settings', type: 'object', description: `Partial settings, as viewer.${ method } takes them.` } ];

		poll() {

			const ready = super.poll();
			if ( ready !== true ) return ready;
			return typeof this.viewer[ method ] === 'function' || `this viewer build has no ${ method }(); it needs a newer @aeco-dev/viewer`;

		}

		async execute() {

			const current = this.bonsai.state.get().doc.render[ key ] ?? this.viewer[ getter ]?.() ?? {};
			await this.change( ( doc ) => {

				doc.render[ key ] = { ...current, ...this.settings };

			} );

		}

	};

}

const ViewerSetShading = renderSetting( 'viewer.setShading', 'Set Shading', 'Change shading settings. Only the keys given change.', 'shading', 'setShading', 'getShading' );
const ViewerSetEdges = renderSetting( 'viewer.setEdges', 'Set Edges', 'Change feature-line settings. Only the keys given change. { antialias } smooths the lines.', 'edges', 'setEdges', 'getEdges' );
const ViewerSetAmbientOcclusion = renderSetting( 'viewer.setAmbientOcclusion', 'Set Ambient Occlusion', 'Change ambient occlusion settings. Only the keys given change.', 'ambientOcclusion', 'setAmbientOcclusion', 'getAmbientOcclusion' );

class ViewerSnapshot extends ViewerCommand {

	static id = 'viewer.snapshot';
	static label = 'Snapshot';
	static description = 'Render the view offscreen and return the image Blob. Without options, the size and background chosen in Settings apply.';
	static params = [ {
		name: 'options',
		type: 'object',
		optional: true,
		description: 'The image to render.',
		properties: {
			width: { type: 'number' },
			height: { type: 'number' },
			scale: { type: 'number' },
			transparent: { type: 'boolean' },
			background: { type: 'string', description: '#rrggbb' },
			type: { type: 'string', description: 'image MIME type' },
			quality: { type: 'number' },
		},
	} ];

	poll() {

		const ready = super.poll();
		if ( ready !== true ) return ready;
		return typeof this.viewer.snapshot === 'function' || 'this viewer build has no snapshot(); it needs a newer @aeco-dev/viewer';

	}

	execute() {

		const prefs = this.bonsai.state.get().session.snapshot ?? { size: 'viewport', transparent: false };
		return this.viewer.snapshot( this.options ?? { ...SNAPSHOT_SIZES[ prefs.size ], transparent: prefs.transparent } );

	}

}

// MEASURE: a tool of this session, not saved.

class MeasureCommand extends ViewerCommand {

	get measure() {

		return this.bonsai.measure;

	}

	publish() {

		const state = this.measure.snapshot();
		this.bonsai.emit( 'measureChanged', state );
		return state;

	}

}

class ViewerMeasure extends MeasureCommand {

	static id = 'viewer.measure';
	static label = 'Measure';
	static description = 'Start measuring, or stop when the mode is already on. Returns the measure state.';
	static params = [ { name: 'mode', type: 'enum', options: MEASURE_MODES, description: 'what to measure' } ];

	execute() {

		if ( ! MEASURE_MODES.includes( this.mode ) ) return cancelled( `unknown mode "${ this.mode }"` );
		const next = this.measure.mode() === this.mode ? null : this.mode;
		this.measure.setMode( next );
		if ( next === 'volume' ) this.measure.syncVolume( this.viewer, this.viewer.getSelection() );
		return this.publish();

	}

}

class ViewerAddMeasurePoint extends MeasureCommand {

	static id = 'viewer.addMeasurePoint';
	static label = 'Measure Click';
	static description = 'Add a measure point where the user clicked on the canvas (length and area modes).';
	static params = [ {
		name: 'click',
		type: 'object',
		description: 'A click in canvas pixels.',
		properties: { x: { type: 'number' }, y: { type: 'number' }, alt: { type: 'boolean', description: 'Alt was held' } },
	} ];

	async execute() {

		const mode = this.measure.mode();
		if ( mode !== 'length' && mode !== 'area' ) return cancelled( 'measure length or area first' );
		const hit = await resolvePick( this.viewer, this.click, this.measure.snapshot().points );
		if ( ! hit?.point ) return cancelled( 'nothing under the click' );
		this.measure.add( hit );
		return this.publish();

	}

}

class ViewerUndoMeasurePoint extends MeasureCommand {

	static id = 'viewer.undoMeasurePoint';
	static label = 'Undo Measure Point';
	static description = 'Remove the last measure point.';

	execute() {

		if ( ! this.measure.mode() ) return cancelled( 'not measuring' );
		this.measure.undo();
		return this.publish();

	}

}

class ViewerClearMeasure extends MeasureCommand {

	static id = 'viewer.clearMeasure';
	static label = 'Clear Measure';
	static description = 'Remove every measure point.';

	execute() {

		if ( ! this.measure.mode() ) return cancelled( 'not measuring' );
		this.measure.clear();
		return this.publish();

	}

}

// SCENE: saved

class SceneSetBackground extends ViewerCommand {

	static id = 'scene.setBackground';
	static label = 'Set Background';
	static description = 'Set the viewport background colour.';
	static undoable = true;
	static params = [ { name: 'color', type: 'color', description: '#rrggbb' } ];

	async execute() {

		await this.change( ( doc ) => {

			doc.render.background = this.color;

		} );

	}

}

class SceneToggleFog extends ViewerCommand {

	static id = 'scene.toggleFog';
	static label = 'Toggle Fog';
	static description = 'Turn fog on or off.';
	static undoable = true;
	static params = [ ON ];

	async execute() {

		const fog = this.bonsai.state.get().doc.render.fog ?? this.viewer.fog?.() ?? {};
		const enabled = typeof this.on === 'boolean' ? this.on : ! ( fog.enabled ?? this.viewer.fogVisible() );
		await this.change( ( doc ) => {

			doc.render.fog = { ...fog, enabled };

		} );

	}

}

class SceneSetFog extends ViewerCommand {

	static id = 'scene.setFog';
	static label = 'Set Fog';
	static description = 'Change fog settings. Only the keys given change. Returns the fog now.';
	static undoable = true;
	static params = [ {
		name: 'options',
		type: 'object',
		description: 'The fog keys to change.',
		properties: { enabled: { type: 'boolean' }, mode: { type: 'string' }, near: { type: 'number' }, far: { type: 'number' }, density: { type: 'number' } },
	} ];

	async execute() {

		const fog = { ...( this.bonsai.state.get().doc.render.fog ?? this.viewer.fog?.() ?? {} ), ...this.options };
		await this.change( ( doc ) => {

			doc.render.fog = fog;

		} );
		return fog;

	}

}

class SceneSetFederationUnit extends ViewerCommand {

	static id = 'scene.setFederationUnit';
	static label = 'Set Federation Unit';
	static description = 'Set the length unit of the federation.';
	static undoable = true;
	static params = [ {
		name: 'unit',
		type: 'object',
		description: 'The IFC length unit.',
		properties: { name: { type: 'string', description: 'for example METRE' }, prefix: { type: 'string', description: 'for example MILLI, or empty' } },
	} ];

	async execute() {

		await this.change( ( doc ) => {

			doc.project.unit = { name: this.unit?.name || 'METRE', prefix: this.unit?.prefix || '' };

		} );

	}

}

class SceneSetFalseOrigin extends ViewerCommand {

	static id = 'scene.setFalseOrigin';
	static label = 'Set False Origin';
	static description = 'Move the false origin that large coordinates are drawn relative to.';
	static undoable = true;
	static params = [ {
		name: 'origin',
		type: 'object',
		description: 'The new false origin.',
		properties: { xyz: XYZ, rzDeg: { type: 'number', description: 'rotation about Z, in degrees' } },
	} ];

	async execute() {

		const xyz = Array.isArray( this.origin?.xyz ) && this.origin.xyz.length === 3 ? this.origin.xyz.map( Number ) : [ 0, 0, 0 ];
		await this.change( ( doc ) => {

			doc.project.origin = { xyz, rzDeg: Number( this.origin?.rzDeg ) || 0 };

		} );

	}

}

class SceneSetModelTransform extends ViewerCommand {

	static id = 'scene.setModelTransform';
	static label = 'Set Model Transform';
	static description = 'Move, rotate or re-pivot one model: rotate about pivot, then slide so point a lands on b.';
	static undoable = true;
	static params = [
		SOURCE,
		{
			name: 'transform',
			type: 'object',
			description: 'The placement of the model. null puts it back where its file puts it.',
			properties: {
				aFrame: { type: 'string', enum: [ 'local', 'global' ] },
				a: XYZ,
				b: XYZ,
				rotationDeg: { ...XYZ, description: 'degrees about X, then Y, then Z' },
				pivot: XYZ,
			},
		},
	];

	poll() {

		const ready = super.poll();
		if ( ready !== true ) return ready;
		return Boolean( this.bonsai.models.modelIdOf( this.sourceId ) ) || `no model with source id ${ this.sourceId }`;

	}

	async execute() {

		const modelId = this.bonsai.models.modelIdOf( this.sourceId );
		await this.change( ( doc ) => {

			const model = doc.project.models.find( ( item ) => item.id === modelId );
			if ( model ) model.transform = fromViewerTransform( this.transform );

		} );

	}

}

class SceneClearModelTransform extends SceneSetModelTransform {

	static id = 'scene.clearModelTransform';
	static label = 'Clear Model Transform';
	static description = 'Put one model back where its file puts it.';
	static params = [ SOURCE ];

}

export default [
	ViewerSetVisible, ViewerShowAll, ViewerHideAll, ViewerIsolate,
	ViewerSelect, ViewerSelectByClass, ViewerAddToSelection, ViewerRemoveFromSelection, ViewerClearSelection, ViewerSelectGlobalId, ViewerPick,
	ViewerListObjects, ViewerListHidden,
	ViewerViewAll, ViewerFrameSelection, ViewerSetStandardView, ViewerSetCamera, ViewerGetCamera, ViewerSetNavPreset,
	ViewerToggleXray, ViewerToggleSection, ViewerClearSection, ViewerToggleFly, ViewerToggleProjection, ViewerToggleGrid, ViewerToggleAxes, ViewerToggleSelectionOutline,
	ViewerSetColor, ViewerClearColors, ViewerSetRenderMode, ViewerSetShading, ViewerSetEdges, ViewerSetAmbientOcclusion, ViewerSnapshot,
	ViewerMeasure, ViewerAddMeasurePoint, ViewerUndoMeasurePoint, ViewerClearMeasure,
	SceneSetBackground, SceneToggleFog, SceneSetFog, SceneSetFederationUnit, SceneSetFalseOrigin, SceneSetModelTransform, SceneClearModelTransform,
];
