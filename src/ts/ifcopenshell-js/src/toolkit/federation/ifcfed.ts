// This file was generated with the assistance of an AI coding tool.
//
// The .ifcfed file of Bonsai Viewer. src/ifcviewer/Federation.cpp reads and
// writes the same one, so a project goes from one app to the other and back.

import type { Vec3 } from '../shared/vectors.js';

/** Models that belong together, as the .ifcfed file has them. What this version does not know stays in the file. */
export interface Federation {
	schema: string;
	name?: string;
	/** the first save and the last one, such as 2027-03-01T09:30:00Z */
	created: string;
	modified: string;
	/** the unit of the lengths in this file */
	config: { unit: { name: string, prefix: string } };
	/** what a viewer has as its origin: a point of the map, and a turn about Z */
	federated_false_origin: { xyz: Vec3, rz_deg: number };
	groups: FederationGroup[];
	models: FederationModel[];
	/** where a person looks from first; the angles are in degrees */
	home_view: { target: Vec3, distance: number, yaw: number, pitch: number } | null;
}

/** Models that show and hide together. */
export interface FederationGroup { id: string; display_name: string; visible?: boolean; groups?: FederationGroup[] }

export interface FederationModel {
	id: string;
	display_name: string;
	/** `local` is a file, and its path starts at the folder of the .ifcfed. Another connector has keys of its own, for a model in the cloud. */
	source: { connector: string, path?: string, [ key: string ]: unknown };
	/** a move of this model: point `a` of it goes to `b`, and it turns around `pivot` */
	model_transformation?: { a_frame: 'ModelLocal' | 'ModelGlobal', a: Vec3, b: Vec3, rxyz_deg: Vec3, pivot: Vec3 };
	visible?: boolean;
	group_id?: string;
}

const SCHEMA = 'ifcfed/1';
const now = (): string => new Date().toISOString().replace( /\.\d+/, '' );
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = Record<string, any>;
const isObject = ( value: unknown ): value is Json => typeof value === 'object' && value !== null && ! Array.isArray( value );
const vec3 = ( value: unknown ): Vec3 => [ 0, 1, 2 ].map( ( i ) => ( Array.isArray( value ) && Number( value[ i ] ) ) || 0 ) as Vec3;

/**
 * A federation without models, in metres.
 *
 * @example
 * ```ts
 * import { createFederation, writeIfcfed } from 'ifcopenshell/toolkit/federation';
 *
 * const project = createFederation( 'Town hall' );
 * for ( const path of [ 'architecture.ifc', 'costs.ifc' ] ) project.models.push( { id: crypto.randomUUID(), display_name: path, source: { connector: 'local', path } } );
 * console.log( writeIfcfed( project ) );
 * ```
 */
export const createFederation = ( name?: string ): Federation => ( {
	schema: SCHEMA, ...name && { name }, created: now(), modified: now(),
	config: { unit: { name: 'METRE', prefix: '' } }, federated_false_origin: { xyz: [ 0, 0, 0 ], rz_deg: 0 },
	groups: [], models: [], home_view: null,
} );

/**
 * The federation in the text of an .ifcfed file. What is wrong in it is left
 * out, and `warnings` says so. Throws for a text that is not JSON.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { readIfcfed } from 'ifcopenshell/toolkit/federation';
 *
 * const { federation, warnings } = readIfcfed( await readFile( 'town-hall.ifcfed', 'utf8' ) );
 * for ( const { display_name, source } of federation.models ) console.log( display_name, source.path );
 * for ( const warning of warnings ) console.warn( warning );
 * ```
 */
export function readIfcfed( text: string ): { federation: Federation, warnings: string[] } {

	const root: unknown = JSON.parse( text );
	if ( ! isObject( root ) ) throw new Error( 'This is not an .ifcfed file: it holds no object' );
	const warnings: string[] = [];
	if ( root.schema !== SCHEMA ) warnings.push( `The schema is "${ root.schema ?? '' }" and not "${ SCHEMA }": some of it can be missing here` );

	const known = new Set<string>();
	const readGroups = ( list: unknown ): FederationGroup[] => ( Array.isArray( list ) ? list : [] ).filter( isObject ).map( ( group ) => {

		const id = String( group.id || crypto.randomUUID() );
		known.add( id );
		return { ...group, id, display_name: String( group.display_name ?? '' ), groups: readGroups( group.groups ) };

	} );
	const groups = readGroups( root.groups );
	const models = ( Array.isArray( root.models ) ? root.models : [] ).flatMap( ( model: unknown, i ): FederationModel[] => {

		const source = isObject( model ) && isObject( model.source ) ? { connector: 'local', ...model.source } as FederationModel[ 'source' ] : null;
		if ( source?.connector === 'local' ) source.path = String( source.path ?? '' ).replaceAll( '\\', '/' ).replace( /^\.\//, '' );
		const wrong = ! isObject( model ) || ! source || source.connector === 'local' && ! source.path ? 'has no file' : /\.ifcfed$/i.test( source.path ?? '' ) ? 'is a federation and not a model' : '';
		if ( wrong ) warnings.push( `Model ${ i + 1 } ${ wrong }: it is left out` );
		if ( wrong || ! isObject( model ) ) return [];
		const { group_id, model_transformation: move, ...rest } = model;
		if ( group_id && ! known.has( group_id ) ) warnings.push( `The group of model ${ i + 1 } is not in the file: it goes to the top` );
		return [ {
			...rest, id: String( model.id || crypto.randomUUID() ), display_name: String( model.display_name || source!.path?.split( '/' ).at( - 1 ) || model.id ), source: source!,
			...isObject( move ) && { model_transformation: { a_frame: move.a_frame === 'ModelLocal' ? 'ModelLocal' : 'ModelGlobal', a: vec3( move.a ), b: vec3( move.b ), rxyz_deg: vec3( move.rxyz_deg ), pivot: vec3( move.pivot ) } },
			...known.has( group_id ) && { group_id },
		} ];

	} );
	const { config, federated_false_origin: origin, home_view: home } = root;
	const blank = createFederation();
	return { warnings, federation: {
		...blank, ...root, groups, models,
		config: { ...config, unit: { ...blank.config.unit, ...config?.unit } },
		federated_false_origin: { xyz: vec3( origin?.xyz ), rz_deg: Number( origin?.rz_deg ) || 0 },
		home_view: isObject( home ) ? { target: vec3( home.target ), distance: Number( home.distance ) || 50, yaw: Number( home.yaw ?? 45 ), pitch: Number( home.pitch ?? 30 ) } : null,
	} };

}

/**
 * The text of an .ifcfed file, with the time of now as `modified`. It has the
 * order and the indents of Bonsai Viewer, so that Git shows only what changed.
 */
export function writeIfcfed( federation: Federation ): string {

	const order = ( _: string, value: unknown ): unknown => {

		if ( ! isObject( value ) ) return value;
		const keys = Object.keys( value ).sort().filter( ( key ) => ! ( key === 'visible' && value.visible === true || key === 'groups' && ! value.groups.length || key === 'model_transformation' && isDefault( value.model_transformation ) ) );
		return Object.fromEntries( keys.map( ( key ) => [ key, value[ key ] ] ) );

	};
	const isDefault = ( move?: FederationModel[ 'model_transformation' ] ): boolean => ! move || [ move.a, move.b, move.rxyz_deg, move.pivot ].flat().every( ( value ) => value === 0 );
	return `${ JSON.stringify( { ...federation, modified: now() }, order, 4 ) }\n`;

}

/** Whether a model shows: neither it nor a group around it is hidden. */
export function isModelVisible( { groups }: Federation, { visible = true, group_id }: FederationModel ): boolean {

	const isShown = ( list: FederationGroup[] ): boolean => list.some( ( group ) => group.visible !== false && ( group.id === group_id || isShown( group.groups ?? [] ) ) );
	return visible && ( ! group_id || isShown( groups ) );

}
