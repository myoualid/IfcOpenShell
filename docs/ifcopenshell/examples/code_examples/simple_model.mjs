// This file was generated with the assistance of an AI coding tool.
//
// Code examples (JavaScript): creating a simple model from scratch.

import { readFile, writeFile } from 'node:fs/promises';
import * as ifcopenshell from 'ifcopenshell';

const runtime = await ifcopenshell.init();
await runtime.loadPlugin('schema', 'ifc4');

// tag::example
const model = new ifcopenshell.File('IFC4');
const origin = model.create('IfcCartesianPoint', {
  Coordinates: [0, 0, 0],
});
const axes = model.create('IfcAxis2Placement3D', { Location: origin });
const placement = model.create('IfcLocalPlacement', {
  RelativePlacement: axes,
});

const project = model.create('IfcProject', {
  GlobalId: '0YvctVUKr0kugbFTf53O9P',
  Name: 'My Project',
});
const metre = model.create('IfcSIUnit', {
  UnitType: 'LENGTHUNIT',
  Name: 'METRE',
});
project.UnitsInContext = model.create('IfcUnitAssignment', {
  Units: [metre],
});

const context = model.create('IfcGeometricRepresentationContext', {
  ContextType: 'Model',
  CoordinateSpaceDimension: 3,
  Precision: 1e-5,
  WorldCoordinateSystem: axes,
});
const body = model.create('IfcGeometricRepresentationSubContext', {
  ContextIdentifier: 'Body',
  ContextType: 'Model',
  ParentContext: context,
  TargetView: 'MODEL_VIEW',
});
project.RepresentationContexts = [context];

const site = model.create('IfcSite', {
  GlobalId: '0YvctVUKr0kugbFTf53O9S',
  Name: 'My Site',
  ObjectPlacement: placement,
});
const building = model.create('IfcBuilding', {
  GlobalId: '0YvctVUKr0kugbFTf53O9B',
  Name: 'Building A',
  ObjectPlacement: placement,
});
const storey = model.create('IfcBuildingStorey', {
  GlobalId: '0YvctVUKr0kugbFTf53O9T',
  Name: 'Ground Floor',
  ObjectPlacement: placement,
});
model.create('IfcRelAggregates', {
  GlobalId: '0YvctVUKr0kugbFTf53O91',
  RelatingObject: project,
  RelatedObjects: [site],
});
model.create('IfcRelAggregates', {
  GlobalId: '0YvctVUKr0kugbFTf53O92',
  RelatingObject: site,
  RelatedObjects: [building],
});
model.create('IfcRelAggregates', {
  GlobalId: '0YvctVUKr0kugbFTf53O93',
  RelatingObject: building,
  RelatedObjects: [storey],
});

// A wall 5 metres long, 3 metres high, and 200mm thick.
const profile = model.create('IfcRectangleProfileDef', {
  ProfileType: 'AREA',
  XDim: 5,
  YDim: 0.2,
});
const up = model.create('IfcDirection', { DirectionRatios: [0, 0, 1] });
const solid = model.create('IfcExtrudedAreaSolid', {
  SweptArea: profile,
  Position: axes,
  ExtrudedDirection: up,
  Depth: 3,
});
const representation = model.create('IfcShapeRepresentation', {
  ContextOfItems: body,
  RepresentationIdentifier: 'Body',
  RepresentationType: 'SweptSolid',
  Items: [solid],
});
const wall = model.create('IfcWall', {
  GlobalId: '0YvctVUKr0kugbFTf53O9W',
  Name: 'Wall',
  ObjectPlacement: placement,
  Representation: model.create('IfcProductDefinitionShape', {
    Representations: [representation],
  }),
});
model.create('IfcRelContainedInSpatialStructure', {
  GlobalId: '0YvctVUKr0kugbFTf53O94',
  RelatedElements: [wall],
  RelatingStructure: storey,
});

await writeFile('model.ifc', model.toString(), 'utf8');
model.dispose();
// end::example

const written = ifcopenshell.open(await readFile('model.ifc'));
const walls = written.byType('IfcWall');
const hasBody = walls.length === 1 && walls[0].Representation;
if (!hasBody) {
  console.error('expected one wall with a representation');
  written.dispose();
  process.exit(1);
}
written.dispose();
