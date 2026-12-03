// This file was generated with the assistance of an AI coding tool.
// SPDX-License-Identifier: LGPL-3.0-or-later
//
// Checks of a library file, and purging what nothing uses. Each issue is
// { severity: 'error' | 'warning' | 'info', code, message, entity }.

import * as ElementUtil from 'ifcopenshell/util/element';
import { tool } from '@aeco-dev/bonsaiweb';

import { byType, inverse, ref } from './graph.js';
import { describeItem } from './geometry.js';
import { flexTest, parameterValues, readDefinition, storedValues } from './parametric.js';
import { PROFILE_CLASSES } from './profiles.js';
import { occurrencesOf } from './types.js';

const { Element } = tool;

function issue( severity, code, message, entity = null ) {

	return { severity, code, message, entity: ref( entity ) };

}

function walkItems( item, visit ) {

	visit( item );
	if ( item.isA( 'IfcBooleanResult' ) ) {

		walkItems( item.FirstOperand, visit );
		walkItems( item.SecondOperand, visit );

	}

}

export function validate( file, { flex = true } = {} ) {

	const issues = [];
	const types = byType( file, 'IfcTypeProduct' );
	const names = new Map();
	for ( const type of types ) {

		const label = type.Name ?? `#${ type.id() }`;
		if ( ! type.Name ) issues.push( issue( 'error', 'type.name', `${ type.isA() } #${ type.id() } has no name`, type ) );
		const key = `${ type.isA() }:${ type.Name }`;
		if ( names.has( key ) ) issues.push( issue( 'warning', 'type.duplicate', `Two ${ type.isA() } are named ${ label }`, type ) );
		names.set( key, type );
		const maps = Element.get( type, 'RepresentationMaps' ) ?? [];
		if ( ! maps.length ) issues.push( issue( 'info', 'type.geometry', `${ label } has no geometry`, type ) );
		for ( const map of maps ) {

			for ( const item of map.MappedRepresentation.Items ) {

				walkItems( item, ( i ) => {

					const d = describeItem( i );
					if ( d.kind === 'extrusion' && ! ( d.depth > 0 ) ) issues.push( issue( 'error', 'item.depth', `${ label }: extrusion #${ i.id() } has depth ${ d.depth }`, type ) );
					if ( d.kind === 'sweptDisk' && ! ( d.radius > 0 ) ) issues.push( issue( 'error', 'item.radius', `${ label }: swept disk #${ i.id() } has radius ${ d.radius }`, type ) );

				} );

			}

		}

		const definitionText = ElementUtil.getPset( type, 'ACG_Parametric', { prop: 'Definition' } );
		if ( definitionText ) {

			let definition = null;
			try {

				definition = readDefinition( type );
				parameterValues( definition, storedValues( type ) );

			} catch ( error ) {

				issues.push( issue( 'error', 'parametric.definition', `${ label }: ${ error.message }`, type ) );

			}

			if ( definition && flex ) {

				const result = flexTest( definition, { stored: storedValues( type ) } );
				for ( const run of result.runs.filter( ( r ) => ! r.ok ) ) {

					issues.push( issue( 'warning', 'parametric.flex', `${ label }: ${ run.parameter } = ${ + run.value.toFixed( 4 ) } fails: ${ run.problems.join( '; ' ) }`, type ) );

				}

			}

		}

	}

	for ( const layer of byType( file, 'IfcMaterialLayer' ) ) {

		if ( ! ( layer.LayerThickness > 0 ) && ! Element.get( layer, 'IsVentilated' ) ) issues.push( issue( 'error', 'layer.thickness', `Layer #${ layer.id() } (${ layer.Material?.Name ?? 'no material' }) has thickness ${ layer.LayerThickness }`, layer ) );
		if ( ! layer.Material ) issues.push( issue( 'warning', 'layer.material', `Layer #${ layer.id() } has no material`, layer ) );

	}

	for ( const profile of byType( file, 'IfcParameterizedProfileDef' ) ) {

		const spec = PROFILE_CLASSES[ profile.isA() ];
		for ( const dim of spec?.required ?? [] ) {

			const value = Element.get( profile, dim );
			if ( dim !== 'TopXOffset' && ! ( value > 0 ) ) issues.push( issue( 'error', 'profile.dimension', `${ profile.ProfileName ?? profile.isA() + ' #' + profile.id() }: ${ dim } = ${ value }`, profile ) );

		}

	}

	for ( const kind of Object.keys( unused( file ) ) ) {

		for ( const entity of unused( file )[ kind ] ) issues.push( issue( 'info', `unused.${ kind }`, `${ entity.name ?? entity.type + ' #' + entity.id } is not used`, null ) );

	}

	const counts = { error: 0, warning: 0, info: 0 };
	for ( const i of issues ) counts[ i.severity ] ++;
	return { ok: counts.error === 0, counts, issues, types: types.length, occurrences: types.reduce( ( n, t ) => n + occurrencesOf( t ).length, 0 ) };

}

/** Profiles, materials, sets and styles that nothing references. */
export function unused( file ) {

	const users = ( entity, ignore = [] ) => inverse( file, entity ).filter( ( e ) => ! ignore.some( ( cls ) => e.isA( cls ) ) );
	const namedProfile = ( p ) => Boolean( Element.get( p, 'ProfileName' ) );
	return {
		profiles: byType( file, 'IfcProfileDef' ).filter( ( p ) => namedProfile( p ) && users( p ).length === 0 ).map( ref ),
		materials: byType( file, 'IfcMaterial' ).filter( ( m ) => users( m, [ 'IfcMaterialDefinitionRepresentation', 'IfcMaterialProperties' ] ).length === 0 ).map( ref ),
		sets: [ 'IfcMaterialLayerSet', 'IfcMaterialProfileSet', 'IfcMaterialConstituentSet' ].flatMap( ( cls ) => byType( file, cls ) ).filter( ( s ) => users( s, [ 'IfcMaterialProperties' ] ).length === 0 ).map( ref ),
		styles: byType( file, 'IfcSurfaceStyle' ).filter( ( s ) => users( s ).length === 0 ).map( ref ),
	};

}

/** Remove unused entities: { profiles, materials, sets, styles } (all by default). */
export function purge( file, kinds = [ 'profiles', 'materials', 'sets', 'styles' ] ) {

	const found = unused( file );
	const removed = {};
	for ( const kind of kinds ) {

		removed[ kind ] = [];
		for ( const entry of found[ kind ] ?? [] ) {

			try {

				const entity = file.byId( entry.id );
				if ( kind === 'materials' ) for ( const d of Element.get( entity, 'HasRepresentation' ) ?? [] ) ElementUtil.removeDeep2( file, d );
				ElementUtil.removeDeep2( file, entity );
				removed[ kind ].push( entry );

			} catch {

				// Removed already with an earlier entity.
			}

		}

	}

	return removed;

}
