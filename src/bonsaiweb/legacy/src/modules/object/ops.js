// This file was generated with the assistance of an AI coding tool.

// The object.* operations.

import { Operation } from '../../core/operations.js';
import { BonsaiError } from '../../core/errors.js';
import { clearColors, isolateObjects, setAllObjectsVisible, setObjectsColor, setObjectsVisible } from '../../core/state.js';
import { asList, viewerReady, ViewerOperation } from '../../core/viewer-operation.js';

/**
 * @typedef {object} ObjectDescribeArgs
 * @property {object} [pick] A pick, as bonsai.context.get().active gives it.
 * @property {number} [pick.objectId]
 * @property {string} [pick.guid] IFC GlobalId
 * @property {string} [pick.modelId] the model id
 */
class ObjectDescribe extends Operation {

	static id = 'object.describe';
	static label = 'Describe Element';
	static description = 'Attributes, type, storey, property sets and quantity sets of one element. Without a pick it describes nothing.';
	static kind = 'query';

	/**
	 * @param {ObjectDescribeArgs} args
	 * @returns {ElementState} what the properties panel shows
	 */
	execute( { pick }, { tool } ) {

		return tool.Ifc.describe( pick ?? null );

	}

}

/**
 * @typedef {object} ObjectSummarizeArgs
 * @property {string} [guid] IFC GlobalId. Without it, the active element.
 */
class ObjectSummarize extends Operation {

	static id = 'object.summarize';
	static label = 'Summarize Element';
	static description = 'One element in names only: class, STEP id, Name, ObjectType, Tag, PredefinedType, and the names of its property sets. object.describe gives the values.';
	static kind = 'query';

	/**
	 * @param {ObjectSummarizeArgs} args
	 * @returns {{ guid: string, model: string, class: string, step: number, attrs: Record<string, string>, psets: string[] }} the element in names only
	 */
	execute( { guid }, { tool } ) {

		const target = guid || tool.Ifc.globalId();
		if ( ! target ) throw new BonsaiError( 'NOT_ALLOWED', 'nothing is selected' );
		const found = tool.Ifc.find( target );
		if ( ! found ) throw new BonsaiError( 'NOT_FOUND', `${ target } is not in a live IFC file` );
		return { guid: target, model: found.model.name, ...tool.Element.summary( found.entity ) };

	}

}

// VISIBILITY

/**
 * @typedef {object} ObjectSetHiddenArgs
 * @property {Ids} [ids] objectIds, or GlobalIds
 * @property {boolean} [hidden=true] true hides, false shows
 */
class ObjectSetHidden extends ViewerOperation {

	static id = 'object.setHidden';
	static label = 'Hide Objects';
	static description = 'Hide or show objects, and remember it in the project. Without ids it acts on the selection.';
	static undoable = true;

	/** @param {ObjectSetHiddenArgs} args */
	async execute( { ids, hidden }, { tool, state } ) {

		const targets = this.targets( tool, ids );
		if ( ! targets.length ) throw new BonsaiError( 'INVALID_ARGUMENT', 'no ids and nothing selected' );
		const guids = await tool.Viewer.guidsByModel( targets );
		if ( ! guids.size ) throw new BonsaiError( 'NOT_FOUND', 'those objects belong to no model of the project' );
		state.update( ( draft ) => setObjectsVisible( draft, guids, ! hidden ) );
		await tool.Viewer.settled();

	}

}

class ObjectShowAll extends ViewerOperation {

	static id = 'object.showAll';
	static label = 'Show All';
	static description = 'Make every object visible again. Models hidden in the project stay hidden.';
	static undoable = true;

	async execute( args, { tool, state } ) {

		state.update( ( draft ) => setAllObjectsVisible( draft, tool.Models.ids(), true ) );
		await tool.Viewer.settled();

	}

}

class ObjectHideAll extends ViewerOperation {

	static id = 'object.hideAll';
	static label = 'Hide All';
	static description = 'Hide every object.';
	static undoable = true;

	async execute( args, { tool, state } ) {

		state.update( ( draft ) => setAllObjectsVisible( draft, tool.Models.ids(), false ) );
		await tool.Viewer.settled();

	}

}

/**
 * @typedef {object} ObjectIsolateArgs
 * @property {Ids} [ids] objectIds, or GlobalIds
 */
class ObjectIsolate extends ViewerOperation {

	static id = 'object.isolate';
	static label = 'Isolate';
	static description = 'Hide everything except these objects. Without ids, the selection.';
	static undoable = true;

	/** @param {ObjectIsolateArgs} args */
	async execute( { ids }, { tool, state } ) {

		const targets = this.targets( tool, ids );
		if ( ! targets.length ) throw new BonsaiError( 'INVALID_ARGUMENT', 'no ids and nothing selected' );
		const guids = await tool.Viewer.guidsByModel( targets );
		state.update( ( draft ) => isolateObjects( draft, tool.Models.ids(), guids ) );
		await tool.Viewer.settled();

	}

}

// SELECTION

/**
 * @typedef {object} ObjectSelectArgs
 * @property {Ids} ids objectIds, or GlobalIds
 * @property {'set'|'add'|'remove'} [mode='set'] how the ids change the selection
 */
class ObjectSelect extends ViewerOperation {

	static id = 'object.select';
	static label = 'Select';
	static description = 'Change the selection: set replaces it with these objects (an empty list clears it), add adds them, remove takes them out.';

	/** @param {ObjectSelectArgs} args */
	poll( { mode }, { tool } ) {

		const ready = viewerReady( tool );
		if ( ready !== true ) return ready;
		return [ 'set', 'add', 'remove' ].includes( mode ) || `unknown mode "${ mode }"`;

	}

	/** @param {ObjectSelectArgs} args */
	execute( { ids, mode }, { tool } ) {

		const list = asList( ids );
		const api = tool.Viewer.api();
		if ( mode === 'add' ) api.addToSelection( list );
		else if ( mode === 'remove' ) api.removeFromSelection( list );
		else api.setSelection( list );

	}

}

/**
 * @typedef {object} ObjectSelectAllArgs
 * @property {'select'|'deselect'} [action='select'] select or deselect everything
 */
class ObjectSelectAll extends ViewerOperation {

	static id = 'object.selectAll';
	static label = 'Select All';
	static description = 'Select every object in the viewer, or deselect everything.';

	/** @param {ObjectSelectAllArgs} args */
	poll( { action }, { tool } ) {

		const ready = viewerReady( tool );
		if ( ready !== true ) return ready;
		return [ 'select', 'deselect' ].includes( action ) || `unknown action "${ action }"`;

	}

	/** @param {ObjectSelectAllArgs} args */
	async execute( { action }, { tool } ) {

		if ( action === 'deselect' ) return void tool.Viewer.api().clearSelection();
		const ids = ( await tool.Viewer.objects() ).map( ( row ) => row.objectId );
		tool.Viewer.api().setSelection( ids );

	}

}

/**
 * @typedef {object} ObjectSelectByClassArgs
 * @property {string} ifcClass IfcWindow, or Window
 */
class ObjectSelectByClass extends ViewerOperation {

	static id = 'object.selectByClass';
	static label = 'Select By Class';
	static description = 'Select every element of one IFC class in the loaded models. Needs a live IFC file. Returns { class, matched, selected }.';

	/** @param {ObjectSelectByClassArgs} args */
	poll( { ifcClass }, { tool } ) {

		const ready = viewerReady( tool );
		if ( ready !== true ) return ready;
		return tool.Ifc.className( ifcClass ) ? true : 'an IFC class is required';

	}

	/**
	 * @param {ObjectSelectByClassArgs} args
	 * @returns {Promise<{ class: string, matched: number, selected: number }>} the IFC class, the elements of that class and those selected
	 */
	async execute( { ifcClass }, { tool } ) {

		const name = tool.Ifc.className( ifcClass );
		const ids = [];
		let matched = 0;
		for ( const record of tool.Models.list() ) {

			const guids = tool.Ifc.byType( record.modelId, name ).map( ( entity ) => entity.GlobalId ).filter( Boolean );
			matched += guids.length;
			ids.push( ...( await tool.Viewer.objectIds( record.modelId, guids ) ) );

		}

		if ( ids.length ) tool.Viewer.api().setSelection( ids );
		return { class: name, matched, selected: ids.length };

	}

}

/**
 * @typedef {object} ObjectRevealArgs
 * @property {string} guid IFC GlobalId
 */
class ObjectReveal extends ViewerOperation {

	static id = 'object.reveal';
	static label = 'Reveal GlobalId';
	static description = 'Show, select and frame the element with this IFC GlobalId.';

	/** @param {ObjectRevealArgs} args */
	async execute( { guid }, { tool, state } ) {

		const globalId = String( guid ?? '' ).trim();
		if ( ! globalId ) throw new BonsaiError( 'INVALID_ARGUMENT', 'a GlobalId is required' );
		const rows = ( await tool.Viewer.objects() ).filter( ( row ) => row.guid === globalId );
		if ( ! rows.length ) throw new BonsaiError( 'NOT_FOUND', `no element with GlobalId ${ globalId }` );
		const guids = await tool.Viewer.guidsByModel( [ globalId ] );
		if ( guids.size ) {

			state.update( ( draft ) => setObjectsVisible( draft, guids, true ) );
			await tool.Viewer.settled();

		}

		tool.Viewer.api().setSelection( rows.map( ( row ) => row.objectId ) );
		tool.Viewer.api().frameSelection();

	}

}

// A pick a panel makes, for example a row of the spatial tree.
/**
 * @typedef {object} ObjectSetActiveArgs
 * @property {object} pick objectId, or guid with modelId. The viewer fills in the name and class when it can.
 * @property {number} [pick.objectId]
 * @property {string} [pick.guid] IFC GlobalId
 * @property {string} [pick.modelId] the model id
 * @property {string} [pick.type] IFC class, used when the viewer has none
 * @property {string} [pick.name] used when the viewer has none
 */
class ObjectSetActive extends ViewerOperation {

	static id = 'object.setActive';
	static label = 'Set Active Object';
	static description = 'Make an object the active one, as if it had been clicked: panels such as Properties follow it. Does not change the selection.';

	/** @param {ObjectSetActiveArgs} args */
	poll( { pick }, { tool } ) {

		const ready = viewerReady( tool );
		if ( ready !== true ) return ready;
		return Boolean( pick?.objectId || pick?.guid ) || 'an objectId or a guid is required';

	}

	/** @param {ObjectSetActiveArgs} args */
	async execute( { pick }, { tool } ) {

		await tool.Viewer.publishPick( pick );

	}

}

// QUERIES

/**
 * @typedef {object} ObjectListArgs
 * @property {boolean} [hidden=false] true lists only the objects that are hidden now
 */
class ObjectList extends ViewerOperation {

	static id = 'object.list';
	static label = 'List Objects';
	static description = 'The objects in the viewer: { objectId, guid, name, type, modelId }. hidden: true lists only the hidden ones. Empty until a model is drawn.';
	static kind = 'query';

	/**
	 * @param {ObjectListArgs} args
	 * @returns {Promise<Array<{ objectId: number, guid: string, name: string, type: string, modelId: string | null }>>} one row per element
	 */
	async execute( { hidden }, { tool } ) {

		const rows = ( await tool.Viewer.objects() ).map( ( { sourceId, ...row } ) => ( { ...row, modelId: tool.Models.modelIdOf( sourceId ) } ) );
		if ( ! hidden ) return rows;
		const ids = new Set( tool.Viewer.api().getHidden() );
		return rows.filter( ( row ) => ids.has( row.objectId ) );

	}

}

// COLOUR AND RENDER: saved

/**
 * @typedef {object} ObjectSetColorArgs
 * @property {Ids} [ids] objectIds, or GlobalIds. Without them, the selection.
 * @property {Color} color #rrggbb
 */
class ObjectSetColor extends ViewerOperation {

	static id = 'object.setColor';
	static label = 'Set Color';
	static description = 'Paint objects with one colour, and remember it in the project. object.clearStyle removes every colour.';
	static undoable = true;

	/** @param {ObjectSetColorArgs} args */
	async execute( { ids, color }, { tool, state } ) {

		const targets = this.targets( tool, ids );
		if ( ! targets.length ) throw new BonsaiError( 'INVALID_ARGUMENT', 'no ids and nothing selected' );
		const guids = await tool.Viewer.guidsByModel( targets );
		state.update( ( draft ) => setObjectsColor( draft, guids, color ) );
		await tool.Viewer.settled();

	}

}

class ObjectClearStyle extends ViewerOperation {

	static id = 'object.clearStyle';
	static label = 'Clear Colors';
	static description = 'Remove every colour set with object.setColor.';
	static undoable = true;

	async execute( args, { tool, state } ) {

		state.update( ( draft ) => clearColors( draft ) );
		await tool.Viewer.settled();

	}

}

export default [ ObjectDescribe, ObjectSummarize, ObjectSetHidden, ObjectShowAll, ObjectHideAll, ObjectIsolate, ObjectSelect, ObjectSelectAll, ObjectSelectByClass, ObjectReveal, ObjectSetActive, ObjectList, ObjectSetColor, ObjectClearStyle ];
