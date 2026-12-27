// Port of TestTransaction in ifcopenshell-python/test/test_file.py, on the transactions of the C++ library.
import { beforeAll, beforeEach, afterEach, expect, it } from 'vitest';
import * as ifcopenshell from 'ifcopenshell';
import { createInstance, describeOrSkip } from './_helper.js';

describeOrSkip('Transaction', () => {
  let file: ifcopenshell.File;
  beforeAll(async () => {
    const runtime = await createInstance();
    await runtime.loadPlugin('schema', 'ifc4');
  });
  beforeEach(() => {
    file = new ifcopenshell.File('IFC4');
  });
  afterEach(() => {
    file.dispose();
  });

  it('does nothing without a transaction', () => {
    const wall = file.create('IfcWall');
    expect(file.undo()).toBe(false);
    expect(file.redo()).toBe(false);
    expect(file.byId(wall.id()).isA()).toBe('IfcWall');
  });

  it('undoes and redoes creation', () => {
    const unchanged = file.create('IfcWall');
    file.beginTransaction();
    file.create('IfcWall');
    file.endTransaction();
    file.undo();
    expect(file.byId(unchanged.id()).isA()).toBe('IfcWall');
    expect(() => file.byId(2)).toThrow();
    file.redo();
    expect(file.byId(2).isA()).toBe('IfcWall');
  });

  it('undoes and redoes creation with attributes', () => {
    file.beginTransaction();
    const id = file.create('IfcWall', { GlobalId: 'id', Name: 'foo' }).id();
    expect(file.transactionInstanceIds()).toEqual([id]);
    file.endTransaction();
    file.undo();
    file.redo();
    expect(file.byId(id).Name).toBe('foo');
  });

  it('undoes and redoes editing', () => {
    const element = file.create('IfcWall', { Name: 'foo' });
    file.beginTransaction();
    element.Name = 'bar';
    file.endTransaction();
    file.undo();
    expect(element.Name).toBe('foo');
    file.redo();
    expect(element.Name).toBe('bar');
  });

  it('undoes and redoes editing with set() and type wrappers', () => {
    const wrap = (type: string, value: ifcopenshell.AttributeValueType) => {
      const wrapper = file.createEntityByName(type) as ifcopenshell.EntityInstance;
      wrapper.set(0, value);
      return wrapper;
    };
    const property = file.create('IfcPropertySingleValue', { Name: 'p', NominalValue: wrap('IfcLabel', 'foo') });
    file.beginTransaction();
    property.set('NominalValue', wrap('IfcInteger', 3));
    file.endTransaction();
    file.undo();
    expect(property.NominalValue.isA()).toBe('IfcLabel');
    expect(property.NominalValue.wrappedValue).toBe('foo');
    file.redo();
    expect(property.NominalValue.isA()).toBe('IfcInteger');
    expect(property.NominalValue.wrappedValue).toBe(3);
  });

  it('undoes and redoes deletion', () => {
    const element = file.create('IfcWall', { GlobalId: 'id', Name: 'foo' });
    file.beginTransaction();
    file.remove(element);
    file.endTransaction();
    file.undo();
    expect(file.byId(1).Name).toBe('foo');
    file.redo();
    expect(() => file.byId(1)).toThrow();
  });

  it('undoes and redoes deletion with inverse relationships', () => {
    const element = file.create('IfcWall', { GlobalId: 'id' });
    const rel = file.create('IfcRelAggregates');
    rel.RelatingObject = element;
    file.beginTransaction();
    file.remove(element);
    file.endTransaction();
    file.undo();
    expect(rel.RelatingObject.id()).toBe(1);
    file.redo();
    expect(rel.RelatingObject).toBeNull();
  });

  it('undoes and redoes batched deletion with inverse relationships', () => {
    const element = file.create('IfcWall', { GlobalId: 'id' });
    const rel = file.create('IfcRelAggregates');
    rel.RelatingObject = element;
    file.beginTransaction();
    file.batch();
    file.remove(element);
    file.unbatch();
    file.endTransaction();
    file.undo();
    expect(rel.RelatingObject.id()).toBe(1);
    file.redo();
    expect(rel.RelatingObject).toBeNull();
  });

  it('undoes and redoes batched deletion of an aggregate and its members', () => {
    const elements = [0, 1, 2].map(i => file.create('IfcWall', { GlobalId: String(i) }));
    const rel = file.create('IfcRelAggregates', { RelatedObjects: elements });
    const ids = elements.map(element => element.id());
    const relId = rel.id();
    file.beginTransaction();
    file.batch();
    for (const element of [...elements, rel]) file.remove(element);
    file.unbatch();
    file.endTransaction();
    expect(file.entityCount).toBe(0);
    file.undo();
    expect(file.byId(relId).RelatedObjects.map((e: ifcopenshell.EntityInstance) => e.id())).toEqual(ids);
    file.redo();
    expect(file.entityCount).toBe(0);
  });

  it('restores every attribute of a shared inverse after a batched deletion', () => {
    const wall = file.create('IfcWall', { GlobalId: 'wall' });
    const pset = file.create('IfcPropertySet', { GlobalId: 'pset' });
    const rel = file.create('IfcRelDefinesByProperties', { RelatedObjects: [wall], RelatingPropertyDefinition: pset });
    const wallId = wall.id();
    const psetId = pset.id();
    file.beginTransaction();
    file.batch();
    file.remove(wall);
    file.remove(pset);
    file.unbatch();
    file.endTransaction();
    expect(rel.RelatedObjects).toEqual([]);
    expect(rel.RelatingPropertyDefinition).toBeNull();
    file.undo();
    expect(rel.RelatedObjects.map((e: ifcopenshell.EntityInstance) => e.id())).toEqual([wallId]);
    expect(rel.RelatingPropertyDefinition.id()).toBe(psetId);
  });

  it('undoes and redoes deletion with aggregated inverse relationships', () => {
    const element = file.create('IfcWall', { GlobalId: 'id' });
    const rel = file.create('IfcRelAggregates');
    rel.RelatedObjects = [element];
    file.beginTransaction();
    file.remove(element);
    file.endTransaction();
    file.undo();
    expect(rel.RelatedObjects.map((e: ifcopenshell.EntityInstance) => e.id())).toEqual([1]);
    file.redo();
    expect(rel.RelatedObjects).toHaveLength(0);
  });

  it('undoes the editing of invalid default values', () => {
    const element = file.create('IfcWall'); // Invalid, as GlobalId is null.
    file.beginTransaction();
    element.GlobalId = 'id';
    file.endTransaction();
    file.undo();
  });

  it('discards the active transaction', () => {
    file.beginTransaction();
    file.discardTransaction();
    file.endTransaction();
    expect(file.undo()).toBe(false);
  });

  it('reverts the changes of a discarded transaction', () => {
    const wall = file.create('IfcWall', { GlobalId: 'id', Name: 'foo' });
    file.beginTransaction();
    wall.Name = 'bar';
    file.create('IfcWall', { GlobalId: 'other' });
    file.discardTransaction();
    expect(wall.Name).toBe('foo');
    expect(file.entityCount).toBe(1);
    expect(file.undo()).toBe(false);
  });

  it('clears the redo steps when a transaction with a change ends, not when one is discarded', () => {
    const wall = file.create('IfcWall', { GlobalId: 'id', Name: 'foo' });
    const rename = (name: string) => {
      file.beginTransaction();
      wall.Name = name;
    };
    rename('bar');
    file.endTransaction();
    file.undo();
    rename('baz');
    file.discardTransaction();
    expect(file.redo()).toBe(true);
    expect(wall.Name).toBe('bar');
    file.undo();
    rename('baz');
    file.endTransaction();
    expect(file.redo()).toBe(false);
  });

  it('discards a transaction that stopped inside a deletion batch', () => {
    const wall = file.create('IfcWall', { GlobalId: 'id', Name: 'foo' });
    file.beginTransaction();
    file.batch();
    file.remove(wall);
    file.discardTransaction();
    expect(wall.Name).toBe('foo');
    file.beginTransaction();
    file.endTransaction();
  });

  it('makes no step of a transaction without a change', () => {
    const wall = file.create('IfcWall', { GlobalId: 'id', Name: 'foo' });
    file.beginTransaction();
    wall.Name = 'bar';
    file.endTransaction();
    file.beginTransaction();
    expect(file.transactionOperationCount()).toBe(0);
    file.endTransaction();
    file.undo();
    expect(wall.Name).toBe('foo');
  });

  it('clears the steps when something changes outside a transaction', () => {
    const wall = file.create('IfcWall', { GlobalId: 'id', Name: 'foo' });
    file.beginTransaction();
    wall.Name = 'bar';
    file.endTransaction();
    wall.Name = 'baz';
    expect(file.undo()).toBe(false);
    expect(wall.Name).toBe('baz');
  });

  it('refuses a transaction inside a transaction', () => {
    file.beginTransaction();
    expect(() => file.beginTransaction()).toThrow('nested');
    file.discardTransaction();
  });

  it('brings the same entity back', () => {
    const wall = file.create('IfcWall', { GlobalId: 'id', Name: 'foo' });
    const id = wall.id();
    file.beginTransaction();
    file.remove(wall);
    const other = file.create('IfcWall', { GlobalId: 'other' });
    const otherId = other.id();
    file.endTransaction();
    expect(() => wall.Name).toThrow('deleted');
    file.undo();
    expect(file.byId(id)).toBe(wall);
    expect(wall.Name).toBe('foo');
    expect(() => other.GlobalId).toThrow('deleted');
    file.redo();
    expect(file.byId(otherId)).toBe(other);
  });

  it('undoes and redoes the editing of a type wrapper itself', () => {
    const wrapper = file.createEntityByName('IfcLabel') as ifcopenshell.EntityInstance;
    wrapper.set(0, 'foo');
    const property = file.create('IfcPropertySingleValue', { Name: 'p', NominalValue: wrapper });
    file.beginTransaction();
    property.NominalValue.wrappedValue = 'bar';
    file.endTransaction();
    file.undo();
    expect(property.NominalValue.wrappedValue).toBe('foo');
    file.redo();
    expect(property.NominalValue.wrappedValue).toBe('bar');
  });

  it('gives the ids of what a transaction created, edited and deleted', () => {
    const wall = file.create('IfcWall', { GlobalId: 'wall' });
    const rel = file.create('IfcRelAggregates', { GlobalId: 'rel', RelatedObjects: [wall] });
    const [wallId, relId] = [wall.id(), rel.id()];
    expect(file.transactionInstanceIds()).toEqual([]);
    file.beginTransaction();
    const slab = file.create('IfcSlab', { GlobalId: 'slab' });
    file.remove(wall);
    expect(file.transactionInstanceIds()).toEqual([wallId, relId, slab.id()]);
    file.endTransaction();
    expect(file.transactionInstanceIds()).toEqual([wallId, relId, slab.id()]);
  });

  it('undoes and redoes added elements', () => {
    using other = new ifcopenshell.File('IFC4');
    const element = other.create('IfcWall');
    file.beginTransaction();
    file.add(element);
    file.endTransaction();
    file.undo();
    expect(file.entityCount).toBe(0);
    file.redo();
    expect(file.entityCount).toBe(1);
  });

  it('undoes and redoes added subelements', () => {
    using other = new ifcopenshell.File('IFC4');
    const owner = other.create('IfcOwnerHistory');
    const element = other.create('IfcWall', { OwnerHistory: owner });
    file.beginTransaction();
    file.add(element);
    file.endTransaction();
    file.undo();
    expect(file.entityCount).toBe(0);
    file.redo();
    expect(file.entityCount).toBe(2);
  });

  it('adds an element again after its addition was undone', () => {
    using other = new ifcopenshell.File('IFC4');
    const element = other.create('IfcWall', { GlobalId: 'id', Name: 'foo' });
    file.beginTransaction();
    file.add(element);
    file.endTransaction();
    file.undo();
    expect(file.add(element).Name).toBe('foo');
    expect(file.entityCount).toBe(1);
  });

  // The entity goes together with a new one that it used, so nothing of the new one may stay behind in it.
  for (const [name, remove] of Object.entries({
    'the entity first': (entity, made) => { file.remove(entity); file.remove(made); },
    'the new one first': (entity, made) => { file.remove(made); file.remove(entity); },
    'both in a batch': (entity, made) => { file.batch(); file.remove(entity); file.remove(made); file.unbatch(); },
  } as Record<string, (entity: ifcopenshell.EntityInstance, made: ifcopenshell.EntityInstance) => void>)) {
    it(`brings back an entity that used a new one, removed with ${name}`, () => {
      const point = file.create('IfcCartesianPoint', { Coordinates: [0, 0, 0] });
      const placement = file.create('IfcAxis2Placement3D', { Location: point });
      const edit = () => {
        file.beginTransaction();
        const made = file.create('IfcCartesianPoint', { Coordinates: [1, 1, 1] });
        placement.set('Location', made);
        remove(placement, made);
      };
      const check = () => {
        expect(placement.get('Location').id()).toBe(point.id());
        expect([...file.getInverse(point)].map((user) => user.id())).toEqual([placement.id()]);
      };
      edit();
      file.discardTransaction();
      check();
      edit();
      file.endTransaction();
      for (let i = 0; i < 2; i++) {
        expect(file.undo()).toBe(true);
        check();
        expect(file.redo()).toBe(true);
        expect(() => file.byId(placement.id())).toThrow();
        expect(file.getInverse(point).size).toBe(0);
      }
    });
  }
});
