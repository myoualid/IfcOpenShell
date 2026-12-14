<!-- This file was generated with the assistance of an AI coding tool. -->

# author

Authoring, as in Bonsai: types, their material sets, materials, storeys, and the elements of the types. The IFC code is in `src/ifc/author.ts`. It works on any IFC file, also in Node. Lengths are in metres; the file keeps its own units.

- Types: `addType`, `duplicateType`, `editType`, `removeType`, `readTypes`. A wall or slab type has a layer set, a column, beam or member type has a profile set, and a door or window type has a constituent set and its dimensions.
- Layers: `addLayer`, `editLayer`, `moveLayer`, `removeLayer`. Profiles: `setProfile`. Constituents: `addConstituentOf`, `editConstituentOf`, `removeConstituentOf`. Doors and windows: `setOpening`. The elements of the type change with it.
- Materials: `addMaterial`, `editMaterial` (name, category, colour), `removeMaterial`, `readMaterials`.
- Storeys: `addStorey`, `readStoreys`.
- Elements: `addWall`, `editWall`, `joinWalls`, `addSlab`, `addColumn`, `addBeam`, `addFilling` (a door or a window in a wall), `moveFilling`, `setElementType`, `setHeight`, `removeElement`, `readElement`.

The package gives the functions through `loadAuthoring()`, which loads the IFC layer on the first call. `authorStep( context, modelId, label, edit )` runs an edit of a live model in one undo step, and draws again the elements that the edit changed, also on undo and redo.

The elements are made as Bonsai makes them, with the functions of ifcopenshell:

| Element | ifcopenshell |
| --- | --- |
| The type and its material set | `api.type.assign_type`, `api.material.assign_material` (the set usage) |
| Wall | `api.geometry.create_2pt_wall`, `regenerate_wall_representation`. The layers are centred on the axis |
| Join of two walls | The axis ends go to the point where the axes cross, then `api.geometry.connect_wall` and `regenerate_wall_representation`. An edit of a wall makes the walls joined to it again |
| Slab | `api.geometry.add_slab_representation` |
| Column, beam | `api.geometry.add_profile_representation`, cardinal point 5 |
| Door, window | `api.geometry.add_door_representation`, `add_window_representation`. The lining fills the depth of the wall. The items of the Glazing shape aspect get a glass style |
| Opening | `util.shape_builder.ShapeBuilder` |
| Storey | `api.aggregate.assign_object` |
| Placements | `util.placement.get_placement`, `api.geometry.edit_object_placement` |

`DOOR_OPERATIONS` and `WINDOW_PARTITIONS` list the operation and partitioning types that these functions draw.

## Local code

`writeOpening` writes the property set of a door or window type. It replaces `api.pset.add_pset` and `edit_pset`, which read the Pset templates of IFC from a file, and a browser has none.

IfcOpenShell keeps the dimensions of a door or window type in the parameters of Bonsai (`BBIM_Door`, `BBIM_Window`, JSON). The module keeps them in the property set `BonsaiWeb_Opening`: `OverallWidth`, `OverallHeight`, `SillHeight`.
