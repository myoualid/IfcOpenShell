// This file was generated with the assistance of an AI coding tool.

// bonsai.ifc: reads from the live ifcopenshell files of bonsai.models, and
// the blank project. A pick is { objectId?, guid, sourceId }; without one,
// the active object (bonsai.state.session.active) is used.

// 'ifcopenshell' is imported where it is used, never at the top: a static
// import would hold the session until its CDN graph loads.
import { initIfcOpenShell } from '../runtime.js';

export class IfcService {

	constructor( bonsai ) {

		this.bonsai = bonsai;

	}

	activePick() {

		return this.bonsai.state.get().session.active;

	}

	// The live file: a source id, a model name, a document model id, or
	// nothing for the last model with a live file.
	get( key ) {

		return this.bonsai.models.file( key );

	}

	// Every model record, in load order.
	models() {

		return this.bonsai.models.list();

	}

	// GlobalId of the selected element. Pass a pick to read that one
	// instead of the current selection. Works in edit and in view: the
	// viewer pick's guid is the IFC GlobalId either way.
	globalId( pick = this.activePick() ) {

		return pick?.guid || null;

	}

	// Blank IFC4 file: project → site → building → storey, with metric
	// units and a model context so later geometry has somewhere to live.
	// The caller keeps the file and registers it with set.
	async createBlank( name = 'Project' ) {

		const ifcopenshell = await import( 'ifcopenshell' );
		const runtime = await initIfcOpenShell();
		if ( ! runtime.loadedPlugins().includes( 'schema:ifc4' ) ) {

			await runtime.loadPlugin( 'schema', 'ifc4' );

		}

		const file = new ifcopenshell.File( 'IFC4' );

		// 22-character IFC GlobalId. Same compress as ifcopenshell.guid.new.
		const guid = () => {

			const hex = `0000${ crypto.randomUUID().replace( /-/g, '' ) }`;
			const bytes = new Uint8Array( hex.length / 2 );
			for ( let i = 0; i < bytes.length; i ++ ) {

				bytes[ i ] = Number.parseInt( hex.slice( i * 2, i * 2 + 2 ), 16 );

			}

			const std = btoa( String.fromCharCode( ...bytes ) ).slice( 2 );
			const from = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
			const to = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$';
			let out = '';
			for ( const ch of std ) {

				const index = from.indexOf( ch );
				out += index >= 0 ? to[ index ] : ch;

			}

			return out;

		};

		const named = ( ifcClass, entityName ) => file.create( ifcClass, {
			GlobalId: guid(),
			Name: entityName,
		} );

		const origin = file.create( 'IfcCartesianPoint', { Coordinates: [ 0, 0, 0 ] } );
		const placement = file.create( 'IfcAxis2Placement3D', { Location: origin } );
		const context = file.create( 'IfcGeometricRepresentationContext', {
			ContextType: 'Model',
			CoordinateSpaceDimension: 3,
			Precision: 1e-5,
			WorldCoordinateSystem: placement,
		} );
		const units = file.create( 'IfcUnitAssignment', {
			Units: [
				file.create( 'IfcSIUnit', { UnitType: 'LENGTHUNIT', Prefix: 'MILLI', Name: 'METRE' } ),
				file.create( 'IfcSIUnit', { UnitType: 'AREAUNIT', Name: 'SQUARE_METRE' } ),
				file.create( 'IfcSIUnit', { UnitType: 'VOLUMEUNIT', Name: 'CUBIC_METRE' } ),
			],
		} );

		const project = named( 'IfcProject', name );
		project.set( 'RepresentationContexts', [ context ] );
		project.set( 'UnitsInContext', units );

		const site = named( 'IfcSite', 'Site' );
		const building = named( 'IfcBuilding', 'Building' );
		const storey = named( 'IfcBuildingStorey', 'Ground Floor' );
		const aggregate = ( parent, child ) => file.create( 'IfcRelAggregates', {
			GlobalId: guid(),
			RelatingObject: parent,
			RelatedObjects: [ child ],
		} );
		aggregate( project, site );
		aggregate( site, building );
		aggregate( building, storey );

		return file;

	}

	// An entity of a model's live file by STEP id, or null when there is no
	// file, no such id, or it is not an `ifcClass` (when given).
	byId( modelId, id, ifcClass ) {

		const file = this.get( modelId );
		if ( ! file || ! Number.isInteger( id ) ) return null;
		try {

			const entity = file.byId( id );
			return ! ifcClass || entity.isA( ifcClass ) ? entity : null;

		} catch {

			return null;

		}

	}

	// An entity of a model's live file by GlobalId, or null.
	byGuid( modelId, guid ) {

		const file = this.get( modelId );
		if ( ! file || ! guid ) return null;
		try {

			return file.byGuid( guid );

		} catch {

			return null;

		}

	}

	// Live entity for a pick, or for the current selection when called
	// with no argument. View mode has no entity and returns null.
	entity( pick = this.activePick() ) {

		if ( ! pick?.guid ) return null;
		const file = pick.sourceId == null ? null : this.get( pick.sourceId );
		if ( ! file ) return null;
		try {

			return file.byGuid( pick.guid );

		} catch {

			return null;

		}

	}

	guidOf( entity ) {

		return text( attempt( () => entity?.get?.( 'GlobalId' ) ) );

	}

	// The entity with this GlobalId in any live file, and the model it is in.
	find( guid ) {

		if ( ! guid ) return null;
		for ( const entry of this.models() ) {

			const entity = attempt( () => entry.file?.byGuid?.( guid ) );
			if ( entity ) return { entity, model: entry };

		}

		return null;

	}

	// Every entity of one class in a model's live file. `Window` is `IfcWindow`.
	byType( modelId, ifcClass ) {

		const name = this.className( ifcClass );
		if ( ! name ) return [];
		return attempt( () => this.get( modelId )?.byType?.( name ) ) ?? [];

	}

	className( value ) {

		const raw = String( value ?? '' ).trim();
		if ( ! raw ) return '';
		return /^ifc/i.test( raw ) ? raw : `Ifc${ raw[ 0 ].toUpperCase() }${ raw.slice( 1 ) }`;

	}

	// What a model holds, in counts and names: schema, project name, number
	// of products, and the 12 most frequent product classes.
	summary( entry ) {

		const file = entry?.file;
		const products = attempt( () => file?.byType?.( 'IfcProduct' ) );
		const counts = {};
		for ( const entity of Array.isArray( products ) ? products : [] ) {

			const name = attempt( () => entity.isA?.() ) || 'IfcProduct';
			counts[ name ] = ( counts[ name ] ?? 0 ) + 1;

		}

		const ranked = Object.entries( counts ).sort( ( a, b ) => b[ 1 ] - a[ 1 ] || a[ 0 ].localeCompare( b[ 0 ] ) );
		const schema = attempt( () => file?.schemaIdentifier?.() ?? file?.schema?.() );
		return {
			sourceId: entry?.sourceId ?? null,
			modelId: entry?.modelId ?? null,
			name: entry?.name ?? null,
			schema: schema ? String( schema ) : null,
			project: text( attempt( () => file?.byType?.( 'IfcProject' )?.[ 0 ]?.get?.( 'Name' ) ) ),
			products: Array.isArray( products ) ? products.length : null,
			types: Array.isArray( products ) ? Object.fromEntries( ranked.slice( 0, 12 ) ) : null,
		};

	}

	// One element in names only: class, STEP id, a few attributes, and the
	// names of its property sets. No property values.
	summarize( entity ) {

		const attrs = {};
		for ( const name of [ 'Name', 'ObjectType', 'Tag', 'PredefinedType' ] ) {

			const value = text( attempt( () => entity?.get?.( name ) ) );
			if ( value ) attrs[ name ] = value;

		}

		const psets = [];
		for ( const rel of Array.isArray( entity?.IsDefinedBy ) ? entity.IsDefinedBy : [] ) {

			const name = rel?.RelatingPropertyDefinition?.Name;
			if ( typeof name === 'string' && name && psets.length < 6 ) psets.push( name );

		}

		return {
			class: attempt( () => entity.isA() ) ?? null,
			step: attempt( () => entity.id() ) ?? null,
			attrs,
			psets,
		};

	}

}

// ifcopenshell throws on a missing attribute or a disposed file; a read
// that fails is null.
function attempt( read ) {

	try {

		return read() ?? null;

	} catch {

		return null;

	}

}

function text( value ) {

	if ( typeof value === 'string' ) return value.slice( 0, 80 );
	if ( typeof value === 'number' || typeof value === 'boolean' ) return String( value );
	return null;

}

// ELEMENT ASSEMBLIES

function isEntity( value ) {

	return !! value && typeof value.isA === 'function' && typeof value.get === 'function';

}

function forwardAttr( entity, name ) {

	try {

		if ( typeof entity.getArgumentByName === 'function' ) {

			const value = entity.getArgumentByName( name );
			return value === undefined ? undefined : value;

		}

		const value = entity[ name ];
		return value === undefined ? undefined : value;

	} catch {

		return undefined;

	}

}

function entities( value ) {

	if ( isEntity( value ) ) return [ value ];
	return Array.isArray( value ) ? value.filter( isEntity ) : [];

}

// Elements built from other elements (an IfcElementAssembly such as a crane,
// a stair, a curtain wall), as the tree IfcViewer.setAssemblies takes:
// [{ objects: [GlobalId, ...], children: [...] }]. A node's objects are the
// assembly itself and its parts that have no parts of their own. Spatial
// decomposition (site, storey, space) is left out, so a click never selects
// a whole storey.
export function elementAssemblies( file ) {

	const parts = new Map(); // assembly id -> part entities
	const owned = new Set(); // ids of parts already in an assembly
	const assemblies = new Map(); // id -> entity
	for ( const relType of [ 'IfcRelAggregates', 'IfcRelNests' ] ) {

		let rels;
		try {

			rels = file?.byType?.( relType ) ?? [];

		} catch {

			continue;

		}

		for ( const rel of rels ) {

			const whole = forwardAttr( rel, 'RelatingObject' );
			if ( ! isEntity( whole ) || ! whole.isA( 'IfcElement' ) ) continue;
			for ( const part of entities( forwardAttr( rel, 'RelatedObjects' ) ) ) {

				if ( ! part.isA( 'IfcElement' ) || owned.has( part.id() ) || part.id() === whole.id() ) continue;
				owned.add( part.id() );
				assemblies.set( whole.id(), whole );
				if ( ! parts.has( whole.id() ) ) parts.set( whole.id(), [] );
				parts.get( whole.id() ).push( part );

			}

		}

	}

	const guid = ( entity ) => String( forwardAttr( entity, 'GlobalId' ) ?? '' );
	const visiting = new Set();
	const node = ( whole ) => {

		visiting.add( whole.id() );
		const out = { objects: [ guid( whole ) ], children: [] };
		for ( const part of parts.get( whole.id() ) ?? [] ) {

			if ( parts.has( part.id() ) && ! visiting.has( part.id() ) ) out.children.push( node( part ) );
			else out.objects.push( guid( part ) );

		}

		visiting.delete( whole.id() );
		out.objects = out.objects.filter( Boolean );
		return out;

	};

	return [ ...assemblies.values() ].filter( ( whole ) => ! owned.has( whole.id() ) ).map( node );

}
