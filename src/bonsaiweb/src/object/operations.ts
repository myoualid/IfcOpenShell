// This file was generated with the assistance of an AI coding tool.
//
// The operations of the object domain (object.*): its functions by name, for the
// ribbon, a terminal and an agent.

import { defineOperation, needsViewer } from '../catalog/operation.js';
import { p } from '../catalog/params.js';
import { describeObject, summarizeObject } from './describe.js';
import { listObjects, reveal, select, selectAll, selectByClass, setActive } from './selection.js';
import { clearStyle, hideAll, isolate, setColor, setHidden, showAll } from './visibility.js';

const ids = () => p.ids().optional().describe( 'objectIds, or GlobalIds. Without them, the selection.' );
const pick = () => p.object( {
	objectId: p.number().optional(),
	guid: p.string().optional().describe( 'IFC GlobalId' ),
	modelId: p.string().optional().describe( 'the model id' ),
	type: p.string().optional().describe( 'IFC class, used when the viewer has none' ),
	name: p.string().optional().describe( 'used when the viewer has none' ),
} );

export default [
	defineOperation( {
		id: 'object.describe',
		label: 'Describe Element',
		description: 'Attributes, type, storey, property sets and quantity sets of one element. Without a pick, the active element.',
		kind: 'query',
		params: { pick: pick().optional().describe( 'a pick, as project.current.active gives it' ) },
		run: ( project, args ) => describeObject( project, args.pick ?? project.current.active ),
	} ),
	defineOperation( {
		id: 'object.summarize',
		label: 'Summarize Element',
		description: 'One element in names only: class, STEP id, Name, ObjectType, Tag, PredefinedType, and the names of its property sets. object.describe gives the values.',
		kind: 'query',
		params: { guid: p.string().optional().describe( 'IFC GlobalId. Without it, the active element.' ) },
		run: ( project, { guid } ) => summarizeObject( project, guid ),
	} ),
	defineOperation( {
		id: 'object.setHidden',
		label: 'Hide Objects',
		description: 'Hide or show objects, and remember it in the project. Without ids it acts on the selection.',
		undoable: true,
		params: { ids: ids(), hidden: p.boolean().default( true ).describe( 'true hides, false shows' ) },
		available: needsViewer,
		run: ( project, args ) => setHidden( project, args.ids, args.hidden ),
	} ),
	defineOperation( {
		id: 'object.showAll',
		label: 'Show All',
		description: 'Make every object visible again. Models hidden in the project stay hidden.',
		undoable: true,
		available: needsViewer,
		run: ( project ) => showAll( project ),
	} ),
	defineOperation( {
		id: 'object.hideAll',
		label: 'Hide All',
		description: 'Hide every object.',
		undoable: true,
		available: needsViewer,
		run: ( project ) => hideAll( project ),
	} ),
	defineOperation( {
		id: 'object.isolate',
		label: 'Isolate',
		description: 'Hide everything except these objects. Without ids, the selection.',
		undoable: true,
		params: { ids: ids() },
		available: needsViewer,
		run: ( project, args ) => isolate( project, args.ids ),
	} ),
	defineOperation( {
		id: 'object.select',
		label: 'Select',
		description: 'Change the selection: set replaces it with these objects (an empty list clears it), add adds them, remove takes them out.',
		params: {
			ids: p.ids().describe( 'objectIds, or GlobalIds' ),
			mode: p.enum( [ 'set', 'add', 'remove' ] ).default( 'set' ).describe( 'how the ids change the selection' ),
		},
		available: needsViewer,
		run: ( project, args ) => select( project, args.ids, args.mode ),
	} ),
	defineOperation( {
		id: 'object.selectAll',
		label: 'Select All',
		description: 'Select every object in the viewer, or deselect everything.',
		params: { action: p.enum( [ 'select', 'deselect' ] ).default( 'select' ) },
		available: needsViewer,
		run: ( project, { action } ) => selectAll( project, action === 'select' ),
	} ),
	defineOperation( {
		id: 'object.selectByClass',
		label: 'Select By Class',
		description: 'Select every element of one IFC class in the loaded models. Needs a live IFC file. Returns { class, matched, selected }.',
		params: { ifcClass: p.string().describe( 'IfcWindow, or Window' ) },
		available: needsViewer,
		run: ( project, { ifcClass } ) => selectByClass( project, ifcClass ),
	} ),
	defineOperation( {
		id: 'object.reveal',
		label: 'Reveal GlobalId',
		description: 'Show, select and frame the element with this IFC GlobalId.',
		params: { guid: p.string().describe( 'IFC GlobalId' ) },
		available: needsViewer,
		run: ( project, { guid } ) => reveal( project, guid ),
	} ),
	defineOperation( {
		id: 'object.setActive',
		label: 'Set Active Object',
		description: 'Make an object the active one, as if it had been clicked: panels such as Properties follow it. Does not change the selection.',
		params: { pick: pick().describe( 'objectId, or guid with modelId' ) },
		available: needsViewer,
		run: ( project, args ) => setActive( project, args.pick ),
	} ),
	defineOperation( {
		id: 'object.list',
		label: 'List Objects',
		description: 'The objects in the viewer: { objectId, guid, name, type, modelId }. hidden: true lists only the hidden ones. Empty until a model is drawn.',
		kind: 'query',
		params: { hidden: p.boolean().default( false ).describe( 'true lists only the objects that are hidden now' ) },
		run: ( project, { hidden } ) => listObjects( project, { hidden } ),
	} ),
	defineOperation( {
		id: 'object.setColor',
		label: 'Set Color',
		description: 'Paint objects with one colour, and remember it in the project. object.clearStyle removes every colour.',
		undoable: true,
		params: { ids: ids(), color: p.color().describe( '#rrggbb' ) },
		available: needsViewer,
		run: ( project, args ) => setColor( project, args.ids, args.color ),
	} ),
	defineOperation( {
		id: 'object.clearStyle',
		label: 'Clear Colors',
		description: 'Remove every colour set with object.setColor.',
		undoable: true,
		run: ( project ) => clearStyle( project ),
	} ),
];
