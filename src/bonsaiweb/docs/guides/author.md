<!-- This file was generated with the assistance of an AI coding tool. -->

# Authoring

The authoring functions make and edit types and their elements, as Bonsai does. A wall or slab type has a layer set. A column, beam or member type has a profile set. A door or window type has a constituent set and its dimensions. The elements of a type get their shape from it: when you edit the type, its elements change. The functions use `api/material`, `api/geometry`, `api/root` and other modules of IfcOpenShell. They work on any IFC file, also in Node. Lengths are in metres.

The app **Model** (`apps/model`) is an example: read `apps/model/src/main.ts`.

## The app

1. The app starts with an example house and a library of types. To start again, click **New model**. To edit your own file, click **Open an IFC file**.
2. Click a tool, or push its key: **V** select, **W** wall, **S** slab, **C** column, **B** beam, **D** door, **N** window, **J** join.
3. In the library, click a type. The type becomes the type of its tool, and the editor at the right shows it.
4. Draw on the storey that **Storey** shows:
   - Wall: click the start, then each corner. Each new wall joins the wall before it. Push **Esc** to stop.
   - Slab: click each corner. Click the first point, or push **Enter**, to close the outline.
   - Column: click a point. Beam: click the start and the end.
   - Door, window: click a wall. The opening goes through the wall.
   - Join: click two walls. Their axes meet in an L, or one wall stops at the face of the other (a T).
   Points snap to 100 mm and to the ends of walls. Hold **Shift** to stop the snap.
5. Click an element to select it. The panel at the right shows its type, its ends and its height: type new values to change them. Push **Delete** to remove it. A wall goes with its doors and windows.
6. In the type editor, change the layers (material, thickness, order), the profile (shape, dimensions, material), or the door and window dimensions and constituents. The materials table at the left changes the name, category and colour of a material.
7. Click the save button: it writes the IFC file.

Each edit is one undo step: **Ctrl+Z** and **Ctrl+Y**.

## The functions

`loadAuthoring()` loads the functions on the first call. Each function takes an IfcOpenShell `File`. In an app, `authorStep( context, modelId, label, edit )` puts an edit of a live model in one undo step. It draws again the elements that the edit changed, also on undo and redo.

| Functions | What they do |
| --- | --- |
| `addType`, `duplicateType`, `editType`, `removeType`, `readTypes` | Types of the classes in `author.TYPE_CLASSES`, with their material sets |
| `addLayer`, `editLayer`, `moveLayer`, `removeLayer` | The layers of a wall or slab type |
| `setProfile` | The profile of a column, beam or member type: a class of `author.PROFILE_PARAMS` and its dimensions |
| `addConstituentOf`, `editConstituentOf`, `removeConstituentOf`, `setOpening` | The constituents and the dimensions of a door or window type |
| `addMaterial`, `editMaterial`, `removeMaterial`, `readMaterials` | Materials, with a colour |
| `addStorey`, `readStoreys` | Storeys |
| `addWall`, `editWall`, `joinWalls`, `addSlab`, `addColumn`, `addBeam` | Elements on the plan of a storey |
| `addFilling`, `moveFilling` | A door or a window in a wall, with its opening |
| `setElementType`, `setHeight`, `removeElement`, `readElement` | Any of these elements |

A function that changes elements gives an `AuthorEdit`: the element it made, the elements whose shape changed, and the elements it removed.

<!-- example: author/house -->
```ts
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
```

The module makes the elements with the functions of IfcOpenShell that Bonsai uses. [src/author/README.md](../../src/author/README.md) lists them.
