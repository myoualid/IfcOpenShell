// This file was generated with the assistance of an AI coding tool.
// tag::example
import { attachUndo, authorStep, createContext, createEngine, loadAuthoring, newModel, runOperation, undo } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
attachUndo( context );
const { modelId } = await runOperation( context, newModel );

// the types: a wall type with three layers, outside first, and a door type
const wallType = await authorStep( context, modelId, 'Add a wall type', ( author, ifc ) => author.addType( ifc, { ifcClass: 'IfcWallType', name: 'Cavity wall', layers: [
	{ name: 'Outer leaf', material: 'Brick', thickness: 0.1 },
	{ name: 'Insulation', material: 'Insulation', thickness: 0.1 },
	{ name: 'Inner leaf', material: 'Block', thickness: 0.1 },
] } ) );
const doorType = await authorStep( context, modelId, 'Add a door type', ( author, ifc ) => author.addType( ifc, { ifcClass: 'IfcDoorType', name: 'Door 900', opening: { width: 0.9, height: 2.1 } } ) );

// two walls joined in an L, and a door in the first wall, 1 m from its start
const first = await authorStep( context, modelId, 'Add a wall', ( author, ifc ) => author.addWall( ifc, { type: wallType, start: [ 0, 0 ], end: [ 5, 0 ], height: 3 } ) );
const second = await authorStep( context, modelId, 'Add a wall', ( author, ifc ) => author.addWall( ifc, { type: wallType, start: [ 5, 0 ], end: [ 5, 4 ], height: 3 } ) );
await authorStep( context, modelId, 'Join the walls', ( author, ifc ) => author.joinWalls( ifc, first.guid!, second.guid! ) );
await authorStep( context, modelId, 'Add a door', ( author, ifc ) => author.addFilling( ifc, { type: doorType, wall: first.guid!, offset: 1 } ) );

// an edit of the type changes its walls: the view draws them again
await authorStep( context, modelId, 'Thicker insulation', ( author, ifc ) => author.editLayer( ifc, wallType, 1, { thickness: 0.15 } ) );
await undo( context );   // the insulation is 100 mm again, and so are the walls

// the functions also read and work on any File, with no engine
const author = await loadAuthoring();
const ifc = engine.models.get( modelId )!.file!;
console.log( author.readTypes( ifc ).map( ( type ) => `${ type.name }: ${ type.count }` ), author.readElement( ifc, first.guid! ) );
// end::example
