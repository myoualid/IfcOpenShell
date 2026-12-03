// This file was generated with the assistance of an AI coding tool.
// SPDX-License-Identifier: LGPL-3.0-or-later
//
// Every library action as a named command over plain JSON: entities go in as
// STEP ids and come out as { id, type, name }. One registry serves the Bonsai
// Web operators (Library.*), the ifclib CLI, agents and custom UIs.
//
//   run( file, 'layer.add', { set: 120, material: 45, thickness: 0.2 } )
//
// `mutates` commands change the file (the document snapshots it for undo);
// `geometry` ones change what the viewer shows.

import * as A from './assets.js';
import * as D from './diff.js';
import * as G from './geometry.js';
import * as M from './materials.js';
import * as P from './profiles.js';
import * as C from './constraints.js';
import * as R from './parametric.js';
import * as T from './types.js';
import * as V from './validate.js';
import { CONTEXT_KEYS, LEVELS_OF_DETAIL, contextKey } from './contexts.js';
import { byType, isEntity, need, ref } from './graph.js';
import { openIfc, schemaOf } from './runtime.js';
import { unitScale } from './units.js';

const out = ( value ) => {

	if ( isEntity( value ) ) return ref( value );
	if ( Array.isArray( value ) ) return value.map( out );
	return value ?? null;

};

const ids = ( file, list, cls ) => ( Array.isArray( list ) ? list : [ list ] ).map( ( id ) => need( file, id, cls ) );

// name: { label, mutates, geometry, args: 'documentation of the args object', run( file, args ) }
export const COMMANDS = {

	// --- Overview and reading ------------------------------------------------------
	'overview': { label: 'Library overview', run: ( f ) => overview( f ) },
	'types.list': { label: 'List types', args: '{ ifcClass? }', run: ( f, a ) => T.listTypes( f, a ) },
	'psets.get': { label: 'Property sets of an entity', args: '{ entity }', run: ( f, a ) => T.psetsOf( need( f, a.entity ), { psetsOnly: true } ) },
	'type.describe': { label: 'Describe type', args: '{ type }', run: ( f, a ) => T.describeType( f, need( f, a.type, 'IfcTypeObject' ) ) },
	'profiles.list': { label: 'List profiles', run: ( f ) => P.listProfiles( f ) },
	'profile.describe': { label: 'Describe profile', args: '{ profile }', run: ( f, a ) => P.describeProfile( f, need( f, a.profile, 'IfcProfileDef' ) ) },
	'profile.classes': { label: 'Profile classes', run: () => P.PROFILE_CLASSES },
	'profile.catalogue': { label: 'Profile catalogue', args: '{ family? }', run: ( f, a = {} ) => P.CATALOGUE.filter( ( e ) => ! a.family || e.family === a.family ) },
	'materials.list': { label: 'List materials', run: ( f ) => M.listMaterials( f ) },
	'sets.list': { label: 'List material sets', run: ( f ) => M.listMaterialSets( f ) },
	'set.describe': { label: 'Describe material set', args: '{ set }', run: ( f, a ) => M.describeSet( f, need( f, a.set ) ) },
	'contexts.list': { label: 'Representation contexts', run: ( f ) => byType( f, 'IfcGeometricRepresentationSubContext' ).map( ( c ) => ( { ...ref( c ), key: contextKey( c ), targetView: c.TargetView } ) ) },
	'psetTemplates.list': { label: 'List pset templates', run: ( f ) => T.listPsetTemplates( f ) },
	'classifications.list': { label: 'List classifications', run: ( f ) => T.listClassifications( f ) },
	'libraries.list': { label: 'List project libraries', run: ( f ) => A.listLibraries( f ) },
	'unused': { label: 'Unused entities', run: ( f ) => V.unused( f ) },
	'validate': { label: 'Validate library', args: '{ flex? }', run: ( f, a = {} ) => V.validate( f, a ) },

	// --- Types ------------------------------------------------------------------------
	'type.create': { label: 'New type', mutates: true, args: '{ ifcClass, name, predefinedType? }', run: ( f, a ) => {

		const type = T.createType( f, a );
		if ( a.declare !== false ) A.declareAssets( f, [ type ] );
		return out( type );

	} },
	'type.duplicate': { label: 'Duplicate type', mutates: true, args: '{ type, name? }', run: ( f, a ) => {

		const copy = T.duplicateType( f, need( f, a.type, 'IfcTypeObject' ), a );
		A.declareAssets( f, [ copy ] );
		return out( copy );

	} },
	'type.rename': { label: 'Rename type', mutates: true, args: '{ type, name }', run: ( f, a ) => out( T.editAttributes( f, need( f, a.type ), { Name: a.name } ) ) },
	'type.attributes': { label: 'Edit attributes', mutates: true, args: '{ type, attributes }', run: ( f, a ) => out( T.editAttributes( f, need( f, a.type ), a.attributes ) ) },
	'type.reassign': { label: 'Change class', mutates: true, geometry: true, args: '{ type, ifcClass, predefinedType? }', run: ( f, a ) => out( T.reassignClass( f, need( f, a.type ), a ) ) },
	'type.remove': { label: 'Delete type', mutates: true, geometry: true, args: '{ type, removeOccurrences? }', run: ( f, a ) => T.removeType( f, need( f, a.type, 'IfcTypeObject' ), a ) },
	'type.replace': { label: 'Replace type of occurrences', mutates: true, geometry: true, args: '{ from, to }', run: ( f, a ) => T.replaceType( f, need( f, a.from ), need( f, a.to ) ) },

	// --- Property sets ------------------------------------------------------------------
	'pset.set': { label: 'Set properties', mutates: true, args: '{ entity, name, properties }', run: ( f, a ) => out( T.setPset( f, need( f, a.entity ), a.name, a.properties ) ) },
	'pset.remove': { label: 'Remove pset', mutates: true, args: '{ entity, name }', run: ( f, a ) => T.removePset( f, need( f, a.entity ), a.name ) },
	'pset.rename': { label: 'Rename pset', mutates: true, args: '{ entity, name, newName }', run: ( f, a ) => T.renamePset( f, need( f, a.entity ), a.name, a.newName ) },
	'pset.batch': { label: 'Set properties on many', mutates: true, args: '{ entities, name, properties }', run: ( f, a ) => out( T.batchSetPset( f, ids( f, a.entities ), a.name, a.properties ) ) },
	'qto.set': { label: 'Set quantities', mutates: true, args: '{ entity, name, properties }', run: ( f, a ) => out( T.setQto( f, need( f, a.entity ), a.name, a.properties ) ) },
	'psetTemplate.create': { label: 'New pset template', mutates: true, args: '{ name, applicableEntity?, properties: [{ name, measure }] }', run: ( f, a ) => out( T.createPsetTemplate( f, a ) ) },
	'psetTemplate.addProperty': { label: 'Add property template', mutates: true, args: '{ template, name, measure? }', run: ( f, a ) => out( T.addPropertyTemplate( f, need( f, a.template ), a ) ) },
	'psetTemplate.apply': { label: 'Apply pset template', mutates: true, args: '{ template, entities }', run: ( f, a ) => ids( f, a.entities ).map( ( e ) => out( T.applyPsetTemplate( f, e, need( f, a.template ) ) ) ) },
	'classification.add': { label: 'New classification', mutates: true, args: '{ name, edition?, source? }', run: ( f, a ) => out( T.addClassification( f, a ) ) },
	'classify': { label: 'Classify', mutates: true, args: '{ entities, classification, identification, name? }', run: ( f, a ) => out( T.classify( f, ids( f, a.entities ), a ) ) },
	'unclassify': { label: 'Remove classification', mutates: true, args: '{ entities, reference }', run: ( f, a ) => T.unclassify( f, ids( f, a.entities ), need( f, a.reference ) ) },

	// --- Materials -----------------------------------------------------------------------
	'material.create': { label: 'New material', mutates: true, args: '{ name, category?, colour?: [r, g, b], transparency? }', run: ( f, a ) => out( M.createMaterial( f, a ) ) },
	'material.edit': { label: 'Edit material', mutates: true, args: '{ material, name?, category?, description? }', run: ( f, a ) => out( M.editMaterial( f, need( f, a.material, 'IfcMaterial' ), a ) ) },
	'material.colour': { label: 'Material colour', mutates: true, geometry: true, args: '{ material, colour: [r, g, b], transparency? }', run: ( f, a ) => out( M.setMaterialColour( f, need( f, a.material, 'IfcMaterial' ), a ) ) },
	'material.copy': { label: 'Duplicate material', mutates: true, args: '{ material, name? }', run: ( f, a ) => out( M.copyMaterial( f, need( f, a.material, 'IfcMaterial' ), a ) ) },
	'material.remove': { label: 'Delete material', mutates: true, args: '{ material, force? }', run: ( f, a ) => M.removeMaterial( f, need( f, a.material, 'IfcMaterial' ), a ) },
	'material.assign': { label: 'Assign material', mutates: true, geometry: true, args: '{ products, material (or null) }', run: ( f, a ) => out( M.assignMaterial( f, ids( f, a.products ), a.material ? need( f, a.material ) : null ) ) },
	'set.create': { label: 'New material set', mutates: true, args: '{ setType, name? }', run: ( f, a ) => out( M.createSet( f, a ) ) },
	'set.rename': { label: 'Rename material set', mutates: true, args: '{ set, name }', run: ( f, a ) => out( M.renameSet( f, need( f, a.set ), a.name ) ) },
	'set.remove': { label: 'Delete material set', mutates: true, args: '{ set, force? }', run: ( f, a ) => M.removeSet( f, need( f, a.set ), a ) },
	'layer.add': { label: 'Add layer', mutates: true, geometry: true, args: '{ set, material, thickness, name?, isVentilated?, category? }', run: ( f, a ) => out( M.addLayer( f, need( f, a.set, 'IfcMaterialLayerSet' ), a ) ) },
	'layer.edit': { label: 'Edit layer', mutates: true, geometry: true, args: '{ layer, material?, thickness?, name?, isVentilated?, category? }', run: ( f, a ) => out( M.editLayer( f, need( f, a.layer, 'IfcMaterialLayer' ), a ) ) },
	'setProfile.add': { label: 'Add profile to set', mutates: true, args: '{ set, material?, profile?, name? }', run: ( f, a ) => out( M.addSetProfile( f, need( f, a.set, 'IfcMaterialProfileSet' ), a ) ) },
	'setProfile.edit': { label: 'Edit set profile', mutates: true, args: '{ item, material?, profile?, name? }', run: ( f, a ) => out( M.editSetProfile( f, need( f, a.item, 'IfcMaterialProfile' ), a ) ) },
	'constituent.add': { label: 'Add constituent', mutates: true, args: '{ set, material, name?, fraction?, category? }', run: ( f, a ) => out( M.addConstituent( f, need( f, a.set, 'IfcMaterialConstituentSet' ), a ) ) },
	'constituent.edit': { label: 'Edit constituent', mutates: true, args: '{ item, material?, name?, fraction?, category? }', run: ( f, a ) => out( M.editConstituent( f, need( f, a.item, 'IfcMaterialConstituent' ), a ) ) },
	'setItem.remove': { label: 'Remove set item', mutates: true, geometry: true, args: '{ set, item }', run: ( f, a ) => M.removeSetItem( f, need( f, a.set ), need( f, a.item ) ) },
	'setItem.move': { label: 'Move set item', mutates: true, geometry: true, args: '{ set, item, delta }', run: ( f, a ) => M.moveSetItem( f, need( f, a.set ), need( f, a.item ), Number( a.delta ) ) },
	'layerUsage.edit': { label: 'Edit layer usage', mutates: true, geometry: true, args: '{ usage, direction?, sense?, offset? }', run: ( f, a ) => out( M.editLayerUsage( f, need( f, a.usage, 'IfcMaterialLayerSetUsage' ), a ) ) },
	'profileUsage.edit': { label: 'Edit profile usage', mutates: true, geometry: true, args: '{ usage, cardinalPoint }', run: ( f, a ) => out( M.editProfileUsage( f, need( f, a.usage, 'IfcMaterialProfileSetUsage' ), a ) ) },

	// --- Profiles --------------------------------------------------------------------------
	'profile.create': { label: 'New parameterized profile', mutates: true, args: '{ ifcClass, name?, values? }', run: ( f, a ) => out( P.createParameterized( f, a ) ) },
	'profile.fromCatalogue': { label: 'Profile from catalogue', mutates: true, args: '{ key }', run: ( f, a ) => out( P.createFromCatalogue( f, a.key ) ) },
	'profile.arbitrary': { label: 'New sketched profile', mutates: true, args: '{ name?, points: [[x, y]…], voids?: [[[x, y]…]] }', run: ( f, a ) => out( P.createArbitrary( f, a ) ) },
	'profile.editArbitrary': { label: 'Edit sketched profile', mutates: true, geometry: true, args: '{ profile, points, voids? }', run: ( f, a ) => out( P.editArbitrary( f, need( f, a.profile ), a ) ) },
	'profile.derived': { label: 'New derived profile', mutates: true, args: '{ parent, name?, offset?, rotation?, scale?, mirror? }', run: ( f, a ) => out( P.createDerived( f, a ) ) },
	'profile.composite': { label: 'New composite profile', mutates: true, args: '{ name?, profiles }', run: ( f, a ) => out( P.createComposite( f, a ) ) },
	'profile.edit': { label: 'Edit profile', mutates: true, geometry: true, args: '{ profile, name?, values? }', run: ( f, a ) => out( P.editProfile( f, need( f, a.profile, 'IfcProfileDef' ), a ) ) },
	'profile.copy': { label: 'Duplicate profile', mutates: true, args: '{ profile, name? }', run: ( f, a ) => out( P.copyProfile( f, need( f, a.profile, 'IfcProfileDef' ), a ) ) },
	'profile.replace': { label: 'Swap profile everywhere', mutates: true, geometry: true, args: '{ from, to }', run: ( f, a ) => P.replaceProfile( f, need( f, a.from, 'IfcProfileDef' ), need( f, a.to, 'IfcProfileDef' ) ) },
	'profile.remove': { label: 'Delete profile', mutates: true, args: '{ profile, force? }', run: ( f, a ) => P.removeProfile( f, need( f, a.profile, 'IfcProfileDef' ), a ) },

	// --- Geometry ----------------------------------------------------------------------------
	'geometry.describe': { label: 'Type geometry', args: '{ type }', run: ( f, a ) => G.describeGeometry( f, need( f, a.type ) ) },
	'item.add': { label: 'Add item', mutates: true, geometry: true, args: '{ type, kind, context?, …item values, material?, style? }', run: ( f, a ) => out( G.addItem( f, need( f, a.type, 'IfcTypeProduct' ), a ) ) },
	'item.edit': { label: 'Edit item', mutates: true, geometry: true, args: '{ item, depth?, profile?, position?, angle?, radius?, path?, origin?, points?, material?, style? }', run: ( f, a ) => out( G.editItem( f, need( f, a.item ), a ) ) },
	'item.transform': { label: 'Move item', mutates: true, geometry: true, args: '{ item, translate?, rotate? }', run: ( f, a ) => out( G.transformItem( f, need( f, a.item ), a ) ) },
	'item.reshape': { label: 'Reshape item', mutates: true, geometry: true, args: '{ item, points? (profile corners) | values? (profile sizes) }', run: ( f, a ) => out( G.reshapeItem( f, need( f, a.item ), a ) ) },
	'item.stretchable': { label: 'Stretchable item faces', args: '{ item }', run: ( f, a ) => G.stretchableFaces( need( f, a.item ) ) },
	'item.stretch': { label: 'Stretch item', mutates: true, geometry: true, args: '{ item, axis (0 x, 1 y, 2 z), side (1 or -1), delta }', run: ( f, a ) => out( G.stretchItem( f, need( f, a.item ), a ) ) },
	'item.copy': { label: 'Duplicate item', mutates: true, geometry: true, args: '{ type, item, offset? }', run: ( f, a ) => out( G.copyItem( f, need( f, a.type ), need( f, a.item ), a ) ) },
	'item.remove': { label: 'Remove item', mutates: true, geometry: true, args: '{ type, item }', run: ( f, a ) => {

		G.removeItem( f, need( f, a.type ), need( f, a.item ) );

	} },
	'item.style': { label: 'Item style', mutates: true, geometry: true, args: '{ item, material? | style? }', run: ( f, a ) => out( G.styleItem( f, need( f, a.item ), a ) ) },
	'boolean.add': { label: 'Boolean', mutates: true, geometry: true, args: '{ type, first, second (id or item spec), operator? }', run: ( f, a ) => out( G.addBoolean( f, need( f, a.type ), a ) ) },
	'boolean.remove': { label: 'Remove boolean', mutates: true, geometry: true, args: '{ type, result }', run: ( f, a ) => {

		G.removeBoolean( f, need( f, a.type ), need( f, a.result ) );

	} },
	'aspect.add': { label: 'Shape aspect', mutates: true, args: '{ type, name, items, context? }', run: ( f, a ) => out( G.addShapeAspect( f, need( f, a.type ), a ) ) },
	'context.copy': { label: 'Copy to detail level', mutates: true, geometry: true, args: '{ type, from?, to }', run: ( f, a ) => out( G.copyContext( f, need( f, a.type ), a ) ) },
	'context.remove': { label: 'Remove representation', mutates: true, geometry: true, args: '{ type, context }', run: ( f, a ) => G.removeContext( f, need( f, a.type ), a.context ) },
	'context.keys': { label: 'Context keys', run: () => ( { keys: Object.keys( CONTEXT_KEYS ), levelsOfDetail: LEVELS_OF_DETAIL } ) },

	// --- Parameters ------------------------------------------------------------------------
	'parametric.get': { label: 'Parametric definition', args: '{ type }', run: ( f, a ) => {

		const type = need( f, a.type );
		return { definition: R.readDefinition( type ), values: R.storedValues( type ) };

	} },
	'parametric.set': { label: 'Set definition', mutates: true, geometry: true, args: '{ type, definition, values? }', run: ( f, a ) => R.makeParametric( f, need( f, a.type, 'IfcTypeProduct' ), a.definition, a.values ) },
	'parametric.parameter': { label: 'Define parameter', mutates: true, args: '{ type, name, spec (null removes) }', run: ( f, a ) => R.setParameter( f, need( f, a.type ), a.name, a.spec ) },
	'parametric.regenerate': { label: 'Apply parameter values', mutates: true, geometry: true, args: '{ type, values? }', run: ( f, a ) => R.regenerate( f, need( f, a.type, 'IfcTypeProduct' ), a ) },
	'parametric.parts': { label: 'Movable parts', args: '{ type }', run: ( f, a ) => R.partsOf( need( f, a.type, 'IfcTypeProduct' ) ) },
	'parametric.move': { label: 'Move part', mutates: true, geometry: true, args: '{ type, part, translate }', run: ( f, a ) => R.movePart( f, need( f, a.type, 'IfcTypeProduct' ), a ) },
	'parametric.reshape': { label: 'Reshape part', mutates: true, geometry: true, args: '{ type, item (a built item), corner, to [x, y, z], insert? }', run: ( f, a ) => R.reshapePart( f, need( f, a.type, 'IfcTypeProduct' ), a ) },
	'parametric.stretchable': { label: 'Stretchable part faces', args: '{ type, part }', run: ( f, a ) => R.stretchOptions( need( f, a.type, 'IfcTypeProduct' ), a ) },
	'parametric.stretch': { label: 'Stretch part', mutates: true, geometry: true, args: '{ type, part, axis (0 x, 1 y, 2 z), side (1 or -1), delta }', run: ( f, a ) => R.stretchPart( f, need( f, a.type, 'IfcTypeProduct' ), a ) },
	'parametric.constraints': { label: 'Part constraints', args: '{ type, part }', run: ( f, a ) => C.constraintsOf( need( f, a.type, 'IfcTypeProduct' ), a ) },
	'parametric.link': { label: 'Link slider', mutates: true, geometry: true, args: '{ type, parameter, formula }', run: ( f, a ) => C.linkParameter( f, need( f, a.type, 'IfcTypeProduct' ), a ) },
	'parametric.unlink': { label: 'Unlink slider', mutates: true, geometry: true, args: '{ type, parameter }', run: ( f, a ) => C.unlinkParameter( f, need( f, a.type, 'IfcTypeProduct' ), a ) },
	'parametric.lift': { label: 'Make parametric', mutates: true, args: '{ type }', run: ( f, a ) => R.liftType( f, need( f, a.type, 'IfcTypeProduct' ) ) },
	'parametric.instance': { label: 'Instance values', mutates: true, args: '{ occurrence, values }', run: ( f, a ) => R.applyInstanceValues( f, need( f, a.occurrence ), a.values ) },
	'parametric.flex': { label: 'Flex test', args: '{ type, steps? }', run: ( f, a ) => {

		const type = need( f, a.type );
		const def = R.readDefinition( type );
		if ( ! def ) throw new Error( `${ type.Name } has no parametric definition` );
		return R.flexTest( def, { steps: a.steps ?? 3, stored: R.storedValues( type ) } );

	} },
	'catalogue.apply': { label: 'Build catalogue types', mutates: true, geometry: true, args: '{ type, catalogue? }', run: ( f, a ) => R.applyCatalogue( f, need( f, a.type ), a ) },
	'catalogue.row': { label: 'Save a catalogue row', mutates: true, args: '{ type, name, values? (null removes) }', run: ( f, a ) => {

		const type = need( f, a.type );
		const def = R.readDefinition( type );
		if ( ! def ) throw new Error( `${ type.Name } has no parametric definition` );
		def.catalogue ??= {};
		if ( a.values === null ) delete def.catalogue[ a.name ];
		else def.catalogue[ a.name ] = a.values ?? R.storedValues( type );
		R.writeDefinition( f, type, def );
		return def.catalogue;

	} },
	'catalogue.csv': { label: 'Catalogue as CSV', args: '{ type }', run: ( f, a ) => R.catalogueToCsv( R.readDefinition( need( f, a.type ) ) ?? {} ) },
	'catalogue.importCsv': { label: 'Catalogue from CSV', mutates: true, args: '{ type, csv }', run: ( f, a ) => {

		const type = need( f, a.type );
		const def = R.readDefinition( type );
		if ( ! def ) throw new Error( `${ type.Name } has no parametric definition` );
		def.catalogue = R.csvToCatalogue( a.csv, def );
		R.writeDefinition( f, type, def );
		return def.catalogue;

	} },
	'equipment.import': { label: 'Import ConstructionProtocol equipment', mutates: true, geometry: true, args: '{ equipment (definition JSON), components? ({ id: component JSON }), ifcClass?, catalogue? }', run: ( f, a ) => {

		const { definition, skipped, name } = R.fromEquipment( a.equipment, a.components ?? {} );
		const type = T.createType( f, { ifcClass: a.ifcClass ?? 'IfcBuildingElementProxyType', name } );
		A.declareAssets( f, [ type ] );
		R.makeParametric( f, type, definition );
		const catalogue = a.catalogue ? R.applyCatalogue( f, type ) : [];
		return { type: out( type ), skipped, catalogue, metresPerUnit: unitScale( f ) };

	} },

	// --- Library ------------------------------------------------------------------------------
	'library.ensure': { label: 'Project library', mutates: true, args: '{ name? }', run: ( f, a = {} ) => out( A.ensureLibrary( f, a.name ) ) },
	'library.declare': { label: 'Declare assets', mutates: true, args: '{ elements, library? }', run: ( f, a ) => out( A.declareAssets( f, ids( f, a.elements ), a ) ) },
	'library.declareAll': { label: 'Declare every type', mutates: true, run: ( f ) => out( A.declareAssets( f, byType( f, 'IfcTypeProduct' ) ) ) },
	'library.undeclare': { label: 'Undeclare assets', mutates: true, args: '{ elements, library }', run: ( f, a ) => A.undeclareAssets( f, ids( f, a.elements ), a.library ) },
	'library.info': { label: 'Library information', mutates: true, args: '{ name?, version?, description?, publisher? }', run: ( f, a ) => out( A.editLibraryInformation( f, a ) ) },
	'purge': { label: 'Purge unused', mutates: true, args: '{ kinds? }', run: ( f, a = {} ) => V.purge( f, a.kinds ) },
	'assets.browse': { label: 'Browse library file', async: true, args: '{ library (IFC text) }', run: async ( f, a ) => A.browseLibrary( a.library ) },
	'assets.import': { label: 'Import from library file', async: true, mutates: true, geometry: true, args: '{ library (IFC text), guids? | ids? | all? }', run: async ( f, a ) => out( await A.importAssets( f, a.library, a ) ) },
	'library.diff': { label: 'Compare with library file', async: true, args: '{ library (IFC text) }', run: async ( f, a ) => D.diffLibraries( f, await openIfc( a.library, 'theirs.ifc' ) ) },
	'library.merge': { label: 'Merge from library file', async: true, mutates: true, geometry: true, args: '{ library (IFC text), guids? }', run: async ( f, a ) => D.mergeLibraries( f, await openIfc( a.library, 'theirs.ifc' ), a ) },
	'library.showroom': { label: 'Library with one of each thing placed', async: true, args: '{ gap? }', run: async ( f, a = {} ) => A.showroom( f, a ) },
	'export.json': { label: 'Export as JSON', run: ( f ) => exportJson( f ) },
};

export function overview( file ) {

	return {
		schema: schemaOf( file ),
		metresPerUnit: unitScale( file ),
		types: T.listTypes( file ),
		profiles: P.listProfiles( file ),
		materials: M.listMaterials( file ),
		sets: M.listMaterialSets( file ),
		styles: byType( file, 'IfcSurfaceStyle' ).map( ref ),
		psetTemplates: T.listPsetTemplates( file ),
		classifications: T.listClassifications( file ),
		libraries: A.listLibraries( file ),
	};

}

/** The whole library as JSON: each type described, plus its parametric definition. */
export function exportJson( file ) {

	return {
		schema: schemaOf( file ),
		metresPerUnit: unitScale( file ),
		types: byType( file, 'IfcTypeProduct' ).map( ( t ) => ( { ...T.describeType( file, t ), parametric: R.readDefinition( t ) } ) ),
		profiles: P.listProfiles( file ),
		materials: M.listMaterials( file ),
		sets: M.listMaterialSets( file ),
	};

}

/** `type.create` → `TypeCreate`, the operator id of Library.TypeCreate. */
export function operatorId( name ) {

	return name.split( /[.]/ ).map( ( part ) => part[ 0 ].toUpperCase() + part.slice( 1 ) ).join( '' );

}

/** Run a command on a file. Async commands return a promise. */
export function run( file, name, args = {} ) {

	const command = COMMANDS[ name ];
	if ( ! command ) throw new Error( `Unknown library command ${ name }` );
	const result = command.run( file, args ?? {} );
	if ( result && typeof result.then === 'function' ) return result.then( out );
	return out( result );

}
