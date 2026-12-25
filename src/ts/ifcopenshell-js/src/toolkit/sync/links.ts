// This file was generated with the assistance of an AI coding tool.
//
// An IFC relation cannot reach into another file. So a file that prices, plans
// or analyses the elements of another model has a stand-in for each one: the
// same GlobalId, class and name, with the quantities and the place, and
// without a shape. The stand-ins of one model belong to one document reference,
// under a document with the scope LINKED_MODEL. Bonsai writes and reads the
// same document for a file that it links, so it shows that model too.

import { type EntityInstance, type File, schemaByName } from '../../core.js';
import { addInformation, addReference, assignDocument } from '../../api/document/index.js';
import { editObjectPlacement } from '../../api/geometry/index.js';
import { addQto } from '../../api/pset/index.js';
import { createEntity } from '../../api/root/index.js';
import { getElementsByPset, getReferencedElements, getType } from '../../util/element.js';
import { getProjectUnit, getUnitScale } from '../../util/unit.js';
import { type Matrix, placementOf } from '../placement/frames.js';
import { asEntity, hasAttribute } from '../shared/values.js';

/** Another model that a file has stand-ins for. */
export interface Link {
	/** the id of the model in the .ifcfed file; without a federation, any name that stays the same */
	id: string;
	name: string;
	/** from the folder of the file that links to the folder of the other one */
	path: string;
}

/** The GlobalId of an element, or null when the file does not have it. @internal */
export function byGuid( file: File, guid: string ): EntityInstance | null {

	try {

		return file.byGuid( guid );

	} catch {

		return null;

	}

}

const idOf = ( file: File ): string => ( file.schema() === 'IFC2X3' ? 'DocumentId' : 'Identification' );

/** The document reference of each link, with the link. @internal */
export const findLinks = ( file: File ): { link: Link, reference: EntityInstance }[] => file.byType( 'IfcDocumentInformation' ).filter( ( { Scope } ) => Scope === 'LINKED_MODEL' ).flatMap( ( information ) => {

	const [ reference ]: ( EntityInstance | undefined )[] = ( file.schema() === 'IFC2X3' ? information.DocumentReferences : information.HasDocumentReferences ) ?? [];
	return reference ? [ { reference, link: { id: information.get( idOf( file ) ) as string, name: information.Name, path: reference.Location ?? '' } } ] : [];

} );

/**
 * The models that a file links, with the GlobalIds of its stand-ins for each one.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { listLinks } from 'ifcopenshell/toolkit/sync';
 *
 * const costs = open( await readFile( 'costs.ifc' ) );
 * for ( const { name, path, elements } of listLinks( costs ) ) console.log( `${ elements.length } elements of ${ name }, from ${ path }` );
 * ```
 */
export const listLinks = ( file: File ): (Link & { elements: string[] })[] => findLinks( file ).map( ( { link, reference } ) => ( { ...link, elements: [ ...getReferencedElements( reference ) ].map( ( { GlobalId } ) => GlobalId ) } ) );

const UNITS: Record<string, string> = { IfcQuantityLength: 'LENGTHUNIT', IfcQuantityArea: 'AREAUNIT', IfcQuantityVolume: 'VOLUMEUNIT', IfcQuantityWeight: 'MASSUNIT', IfcQuantityTime: 'TIMEUNIT' };

/** What a stand-in takes over from its element, in SI units. */
export interface Copied {
	attributes: Record<string, string | null>;
	/** by the name of the set and of the quantity, such as Qto_WallBaseQuantities.NetVolume; `scale` is its unit in SI */
	quantities: Record<string, { value: number, scale: number, ifcClass: string, entity: EntityInstance }>;
	placement: Matrix | null;
}

/** @internal */
export function readCopied( element: EntityInstance ): Copied {

	const file = element.file()!;
	const text = ( name: string ): string | null => ( hasAttribute( element, name ) && element.get( name ) as string ) || null;
	const type = getType( element );
	const sets = [ ...type?.HasPropertySets ?? [], ...( element.IsDefinedBy as EntityInstance[] ).flatMap( ( rel ) => ( rel.isA( 'IfcRelDefinesByProperties' ) ? rel.RelatingPropertyDefinition : [] ) ) ].filter( ( set: EntityInstance ) => set.isA( 'IfcElementQuantity' ) );
	const quantities: Copied[ 'quantities' ] = {};
	for ( const set of sets ) for ( const entity of set.Quantities ?? [] ) if ( entity.isA( 'IfcPhysicalSimpleQuantity' ) ) {

		const ifcClass: string = entity.isA();
		const unit: EntityInstance | null = entity.Unit ?? ( UNITS[ ifcClass ] ? getProjectUnit( file, UNITS[ ifcClass ] ) : null );
		const scale = unit ? getUnitScale( unit ) : ifcClass === 'IfcQuantityWeight' ? 1000 : 1; // the SI unit of mass is the gram, and people count in kilograms
		quantities[ `${ set.Name }.${ entity.Name }` ] = { value: Number( entity.get( 3 ) ?? 0 ) * scale, scale, ifcClass, entity };

	}

	return {
		// most programs write the name of the type here too
		attributes: { Name: text( 'Name' ), Description: text( 'Description' ), ObjectType: text( 'ObjectType' ) ?? type?.Name ?? null, Tag: text( 'Tag' ) },
		quantities, placement: asEntity( element.ObjectPlacement ) && placementOf( element ),
	};

}

/**
 * Makes stand-ins in `file` for elements of another model, or brings the ones
 * that it has up to date. After that, any function of the api takes a stand-in
 * as it takes an element: assignCostItemQuantity(), assignProduct()… A cost item
 * uses the quantity of the stand-in itself, so it follows each update.
 *
 * @example
 * ```ts
 * import { readFile, writeFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { addCostItem, addCostSchedule, assignCostItemQuantity } from 'ifcopenshell/api/cost';
 * import { linkElements } from 'ifcopenshell/toolkit/sync';
 *
 * const [ costs, architecture ] = [ open( await readFile( 'costs.ifc' ) ), open( await readFile( 'architecture.ifc' ) ) ];
 * const walls = linkElements( costs, { id: 'architecture', name: 'Architecture', path: 'architecture.ifc' }, architecture.byType( 'IfcWall' ) );
 * const item = addCostItem( costs, { costSchedule: addCostSchedule( costs, { name: 'Budget' } ) } );
 * assignCostItemQuantity( costs, item, walls, { propName: 'NetVolume' } );
 * await writeFile( 'costs.ifc', costs.toString() );
 * ```
 */
export function linkElements( file: File, link: Link, elements: Iterable<EntityInstance> ): EntityInstance[] {

	let reference = findLinks( file ).find( ( known ) => known.link.id === link.id )?.reference;
	if ( ! reference ) {

		const information = addInformation( file );
		Object.assign( information, { Name: link.name, Scope: 'LINKED_MODEL', [ idOf( file ) ]: link.id } );
		reference = addReference( file, information );
		reference.Location = link.path;
		reference.set( 1, '1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0' ); // Bonsai has the place of the model here

	}

	const classes = new Set( schemaByName( file.schemaIdentifier() )!.entities().map( ( entity ) => entity.name() ) );
	const standIns = [ ...elements ].map( ( element ) => {

		const { attributes, quantities, placement } = readCopied( element );
		let standIn = byGuid( file, element.GlobalId );
		if ( ! standIn ) {

			standIn = createEntity( file, { ifcClass: classes.has( element.isA() ) ? element.isA() : 'IfcBuildingElementProxy' } );
			standIn.GlobalId = element.GlobalId;

		}

		for ( const [ name, value ] of Object.entries( attributes ) ) if ( hasAttribute( standIn, name ) ) standIn.set( name, value );
		if ( placement ) editObjectPlacement( file, standIn, { matrix: placement, isSi: true } );
		const own = readCopied( standIn ).quantities;
		for ( const [ key, { entity } ] of Object.entries( own ) ) if ( ! quantities[ key ] ) file.remove( entity );
		for ( const [ key, { value, ifcClass, entity } ] of Object.entries( quantities ) ) {

			const [ set, name ] = [ key.slice( 0, - entity.Name.length - 1 ), entity.Name ];
			if ( own[ key ] ) {

				own[ key ].entity.set( 3, value / own[ key ].scale );
				continue;

			}

			const unit = UNITS[ ifcClass ] ? getProjectUnit( file, UNITS[ ifcClass ] ) : null;
			const qto = ( standIn.IsDefinedBy as EntityInstance[] ).map( ( rel ) => rel.RelatingPropertyDefinition ).find( ( known ) => known?.isA( 'IfcElementQuantity' ) && known.Name === set ) ?? addQto( file, standIn, set );
			const made = file.create( ifcClass, { Name: name } );
			made.set( 3, value / ( unit ? getUnitScale( unit ) : ifcClass === 'IfcQuantityWeight' ? 1000 : 1 ) );
			qto.Quantities = [ ...qto.Quantities ?? [], made ];

		}

		return standIn;

	} );
	assignDocument( file, standIns, reference );
	return standIns;

}

/** The property set that says which elements of other models belong to an object. */
export const LINK_RULE = 'EPset_LinkRule';

/** What an object takes from other models. */
export interface LinkRule {
	/** which elements, in the words of the selector of IfcOpenShell, such as `IfcWall, material=Concrete` */
	Query: string;
	/** for a cost item, the quantity that counts, such as NetVolume; without it, the number of elements */
	Property?: string;
	/** the id of one link; without it, the rule is for every model */
	Model?: string;
}

/** The objects with a rule. @internal */
export const findRules = ( file: File ): { holder: EntityInstance, rule: LinkRule }[] => file.byType( 'IfcPropertySet' ).filter( ( { Name } ) => Name === LINK_RULE ).flatMap( ( set ) => {

	const rule = Object.fromEntries( ( set.HasProperties as EntityInstance[] ).map( ( { Name, NominalValue } ) => [ Name, String( NominalValue?.wrappedValue ?? '' ) ] ) ) as unknown as LinkRule;
	return rule.Query ? [ ...getElementsByPset( set ) ].map( ( holder ) => ( { holder, rule } ) ) : [];

} );
