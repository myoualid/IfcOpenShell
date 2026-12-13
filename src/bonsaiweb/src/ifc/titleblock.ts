// This file was generated with the assistance of an AI coding tool.
//
// Title block templates in IFC. A template is an IfcTypeProduct of
// ApplicableOccurrence IfcAnnotation/TITLEBLOCK (a class and a predefined
// type, as Bonsai writes it):
//
//   - one IfcRepresentationMap, in the Plan Annotation context: IfcPolyline
//     items for the frame and the lines of the block, IfcTextLiteralWithExtent
//     items for the texts. The coordinates are paper lengths, from the bottom
//     left of the paper, in the length unit of the file (as all lengths of an
//     IFC file). The Name of the IfcStyledItem of an item is its class:
//     frame, block, cell or thin for a line, label or value for a text.
//   - EPset_Titleblock: the paper (PaperName, PaperWidth, PaperHeight), the
//     frame and the block (FrameX… BlockHeight), in millimetres from the top
//     left of the paper.
//
// A library file holds templates. appendTitleblock() copies one into a file
// with appendType(), which converts the lengths to the unit of the file.
// A sheet uses a template through its TITLEBLOCK reference: the Location is
// layouts/titleblocks/<name>.svg, as Bonsai keeps it, and an
// IfcRelAssociatesDocument links the type to the reference.

import type { EntityInstance, File } from '@aeco-dev/ifcopenshell';
import { assignDocument, editReference, unassignDocument } from '@aeco-dev/ifcopenshell/api/document';
import { addPset, editPset } from '@aeco-dev/ifcopenshell/api/pset';
import { createEntity } from '@aeco-dev/ifcopenshell/api/root';
import { getPset } from '@aeco-dev/ifcopenshell/util/element';
import { calculateUnitScale } from '@aeco-dev/ifcopenshell/util/unit';
import { bonsaiError } from '../context/errors.js';
import type { SheetBox, Titleblock, TitleblockLine, TitleblockSpec, TitleblockText } from '../drawing/types.js';
import { annotationContext, describe, fileName, refDescription, referencesOf, sheetOf } from './drawing.js';
import { appendType } from './library.js';

const OCCURRENCE = 'IfcAnnotation/TITLEBLOCK';
const PSET = 'EPset_Titleblock';
const LINE_WIDTHS: Record<TitleblockLine[ 'style' ], number> = { frame: 0.7, block: 0.5, cell: 0.25, thin: 0.18 };
const ALIGNMENTS: Record<NonNullable<TitleblockText[ 'align' ]>, string> = { start: 'bottom-left', middle: 'bottom-middle', end: 'bottom-right' };

const isTitleblock = ( element: EntityInstance ): boolean => element.isA( 'IfcTypeProduct' ) && element.get( 'ApplicableOccurrence' ) === OCCURRENCE;
const list = ( value: unknown ): EntityInstance[] => Array.isArray( value ) ? value as EntityInstance[] : [];

/** Millimetres of paper in one length unit of the file. */
const millimetres = ( file: File ): number => calculateUnitScale( file ) * 1000;

const titleblockOf = ( file: File, id: string ): EntityInstance => {

	let element: EntityInstance;
	try {

		element = file.byGuid( id );

	} catch {

		throw bonsaiError( 'NOT_FOUND', `no title block ${ id }` );

	}

	if ( ! isTitleblock( element ) ) throw bonsaiError( 'INVALID_ARGUMENT', `${ id } is not a title block` );
	return element;

};

const styleName = ( item: EntityInstance ): string | null => {

	const styled = item.inverse( 'StyledByItem' )[ 0 ];
	const name = styled?.get( 'Name' );
	return typeof name === 'string' ? name : null;

};

/** A template of the file as plain data. */
function readTitleblock( file: File, type: EntityInstance ): Titleblock {

	const mm = millimetres( file );
	const values = getPset( type, PSET ) as Record<string, unknown> | null ?? {};
	const number = ( key: string ): number => Number( values[ key ] ?? 0 );
	const box = ( prefix: string ): SheetBox => ( { x: number( `${ prefix }X` ), y: number( `${ prefix }Y` ), width: number( `${ prefix }Width` ), height: number( `${ prefix }Height` ) } );
	const paper = { name: String( values.PaperName ?? '' ), width: number( 'PaperWidth' ), height: number( 'PaperHeight' ) };
	const point = ( entity: EntityInstance ): [ number, number ] => {

		const [ x = 0, y = 0 ] = entity.get( 'Coordinates' ) as number[];
		return [ + ( x * mm ).toFixed( 4 ), + ( paper.height - y * mm ).toFixed( 4 ) ];

	};

	const lines: TitleblockLine[] = [];
	const texts: TitleblockText[] = [];
	const map = list( type.get( 'RepresentationMaps' ) )[ 0 ];
	const items = list( ( map?.get( 'MappedRepresentation' ) as EntityInstance | null )?.get( 'Items' ) );
	for ( const item of items ) {

		const style = styleName( item );
		if ( item.isA( 'IfcPolyline' ) ) {

			lines.push( { points: list( item.get( 'Points' ) ).map( point ), style: ( style && style in LINE_WIDTHS ? style : 'thin' ) as TitleblockLine[ 'style' ] } );

		} else if ( item.isA( 'IfcTextLiteral' ) ) {

			const location = ( item.get( 'Placement' ) as EntityInstance ).get( 'Location' ) as EntityInstance;
			const extent = item.isA( 'IfcTextLiteralWithExtent' ) ? item.get( 'Extent' ) as EntityInstance : null;
			const alignment = item.isA( 'IfcTextLiteralWithExtent' ) ? String( item.get( 'BoxAlignment' ) ) : 'bottom-left';
			const align = ( Object.entries( ALIGNMENTS ).find( ( [ , value ] ) => value === alignment )?.[ 0 ] ?? 'start' ) as TitleblockText[ 'align' ];
			const [ x, y ] = point( location );
			texts.push( { x, y, text: String( item.get( 'Literal' ) ?? '' ), size: + ( Number( extent?.get( 'SizeInY' ) ?? 2.5 / mm ) * mm ).toFixed( 4 ), align, style: style === 'label' ? 'label' : 'value' } );

		}

	}

	return { id: String( type.get( 'GlobalId' ) ), name: String( type.get( 'Name' ) ?? '' ), paper, frame: box( 'Frame' ), block: box( 'Block' ), lines, texts };

}

/** The title block templates of a file. */
export function listTitleblocks( file: File ): Titleblock[] {

	return file.byType( 'IfcTypeProduct' ).filter( isTitleblock ).map( ( type ) => readTitleblock( file, type ) );

}

/** One title block template of a file, by its GlobalId. */
export function readTitleblockOf( file: File, id: string ): Titleblock {

	return readTitleblock( file, titleblockOf( file, id ) );

}

/** A style of the file by its name, made the first time. */
function namedStyle( file: File, ifcClass: string, name: string, make: () => EntityInstance ): EntityInstance {

	return file.byType( ifcClass ).find( ( style ) => style.get( 'Name' ) === name ) ?? make();

}

/**
 * Adds a title block template to a file: the type, its shape and its
 * property set. Returns its GlobalId. The lengths of the spec are
 * millimetres of paper, from the top left.
 */
export function addTitleblock( file: File, spec: TitleblockSpec ): string {

	if ( ! spec.name ) throw bonsaiError( 'INVALID_ARGUMENT', 'a title block needs a name' );
	if ( ! ( spec.paper.width > 0 && spec.paper.height > 0 ) ) throw bonsaiError( 'INVALID_ARGUMENT', 'a title block needs a paper size' );
	const unit = 1 / millimetres( file );
	const point = ( [ x, y ]: [ number, number ] ): EntityInstance => file.create( 'IfcCartesianPoint', { Coordinates: [ x * unit, ( spec.paper.height - y ) * unit ] } );
	const items: EntityInstance[] = [];
	for ( const line of spec.lines ) {

		if ( line.points.length < 2 ) throw bonsaiError( 'INVALID_ARGUMENT', 'a line needs 2 points or more' );
		const curve = file.create( 'IfcPolyline', { Points: line.points.map( point ) } );
		const style = namedStyle( file, 'IfcCurveStyle', `Titleblock ${ line.style }`, () => file.create( 'IfcCurveStyle', { Name: `Titleblock ${ line.style }`, CurveWidth: file.create( 'IfcPositiveLengthMeasure', [ LINE_WIDTHS[ line.style ] * unit ] ) } ) );
		file.create( 'IfcStyledItem', { Item: curve, Styles: [ style ], Name: line.style } );
		items.push( curve );

	}

	const font = namedStyle( file, 'IfcTextStyle', 'Titleblock text', () => file.create( 'IfcTextStyle', {
		Name: 'Titleblock text',
		TextFontStyle: file.create( 'IfcTextStyleFontModel', { Name: 'Liberation Sans', FontFamily: [ 'Liberation Sans', 'Arial', 'sans-serif' ], FontSize: file.create( 'IfcLengthMeasure', [ 2.5 * unit ] ) } ),
	} ) );
	for ( const text of spec.texts ) {

		const literal = file.create( 'IfcTextLiteralWithExtent', {
			Literal: text.text,
			Placement: file.create( 'IfcAxis2Placement2D', { Location: point( [ text.x, text.y ] ) } ),
			Path: 'RIGHT',
			// the extent: the height of the letters, and a width for about 0.6 of it a letter
			Extent: file.create( 'IfcPlanarExtent', { SizeInX: Math.max( 1, text.text.length ) * text.size * 0.6 * unit, SizeInY: text.size * unit } ),
			BoxAlignment: ALIGNMENTS[ text.align ?? 'start' ],
		} );
		file.create( 'IfcStyledItem', { Item: literal, Styles: [ font ], Name: text.style ?? 'value' } );
		items.push( literal );

	}

	const representation = file.create( 'IfcShapeRepresentation', { ContextOfItems: annotationContext( file, 'PLAN_VIEW' ), RepresentationIdentifier: 'Annotation', RepresentationType: 'Annotation2D', Items: items } );
	const map = file.create( 'IfcRepresentationMap', { MappingOrigin: file.create( 'IfcAxis2Placement2D', { Location: file.create( 'IfcCartesianPoint', { Coordinates: [ 0, 0 ] } ) } ), MappedRepresentation: representation } );
	const type = createEntity( file, { ifcClass: 'IfcTypeProduct', name: spec.name } );
	type.set( 'ApplicableOccurrence', OCCURRENCE );
	type.set( 'RepresentationMaps', [ map ] );
	const box = ( prefix: string, { x, y, width, height }: SheetBox ): Record<string, number> => ( { [ `${ prefix }X` ]: x, [ `${ prefix }Y` ]: y, [ `${ prefix }Width` ]: width, [ `${ prefix }Height` ]: height } );
	editPset( file, addPset( file, type, PSET ), { properties: { PaperName: spec.paper.name, PaperWidth: spec.paper.width, PaperHeight: spec.paper.height, ...box( 'Frame', spec.frame ), ...box( 'Block', spec.block ) } } );
	return String( type.get( 'GlobalId' ) );

}

/**
 * Copies a title block template of a library file into a file, as
 * appendType() does. A template of the same GlobalId in the file stays.
 * Returns its GlobalId.
 */
export function appendTitleblock( file: File, library: File, id: string ): string {

	titleblockOf( library, id );
	return String( appendType( file, library, id ).get( 'GlobalId' ) );

}

const titleblockReference = ( file: File, sheetId: string ): EntityInstance => {

	const sheet = sheetOf( file, sheetId );
	const reference = referencesOf( file, sheet ).find( ( item ) => refDescription( file, item ) === 'TITLEBLOCK' );
	if ( ! reference ) throw bonsaiError( 'NOT_FOUND', `the sheet ${ sheetId } has no TITLEBLOCK reference` );
	return reference;

};

/** The types that a document reference is associated to. */
const associated = ( file: File, reference: EntityInstance ): EntityInstance[] => [ ...file.getInverse( reference ) ].filter( ( rel ) => rel.isA( 'IfcRelAssociatesDocument' ) ).flatMap( ( rel ) => list( rel.get( 'RelatedObjects' ) ) );

/** The GlobalId of the title block template of a sheet, or null when the sheet has the default title block. */
export function sheetTitleblock( file: File, sheetId: string ): string | null {

	const type = associated( file, titleblockReference( file, sheetId ) ).find( isTitleblock );
	return type ? String( type.get( 'GlobalId' ) ) : null;

}

/**
 * Gives a sheet a title block template of the file, or null for the default
 * title block. The TITLEBLOCK reference of the sheet gets the path
 * layouts/titleblocks/<name>.svg.
 */
export function setSheetTitleblock( file: File, sheetId: string, id: string | null ): void {

	const reference = titleblockReference( file, sheetId );
	const type = id === null ? null : titleblockOf( file, id );
	const old = associated( file, reference ).filter( isTitleblock );
	if ( old.length ) unassignDocument( file, old, reference );
	if ( type ) assignDocument( file, [ type ], reference );
	const name = type ? fileName( String( type.get( 'Name' ) ?? 'A1' ) ) : 'A1';
	editReference( file, reference, describe( file, { Location: `layouts/titleblocks/${ name }.svg` } ) );

}
