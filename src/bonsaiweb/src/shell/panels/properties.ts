// This file was generated with the assistance of an AI coding tool.
//
// The Properties panel: the attributes, property sets, quantity sets and
// relationships of the active object, read again when a model opens or is
// edited. A set section has a filter field, toggled from its header.

import { loadIfcLayer } from '../../engine/access.js';
import { findEntity } from '../../engine/live.js';
import type { ElementDescription, Row, RowSet } from '../../ifc/element.js';
import type { Pick, Context } from '../../context/types.js';
import { definePanel } from '../plugins.js';
import { CollapsiblePanel, InputSearch, Operator, PropertyGrid, StackPanel, SummaryCard } from '../gui.js';
import type { GridRows } from '../gui.js';

// The active element from its live file. With no live file, what the viewer
// knows: its class and its name.
async function describe( context: Context, pick: Pick | null ): Promise<ElementDescription> {

	const empty: ElementDescription = { entity: { entity_class: 'No item selected', predefined_type: '' }, attributes: [], relationships: [], property_sets: [], quantity_sets: [] };
	if ( ! pick?.guid ) return empty;
	// Find the entity again after the await: a clear in between closes its file.
	const ifc = findEntity( context, pick.guid, pick.modelId ?? null ) ? await loadIfcLayer() : null;
	const found = ifc && findEntity( context, pick.guid, pick.modelId ?? null );
	const description = found ? ifc.describeElement( found.entity ) : {
		...empty,
		// a click alone has no name until the viewer's element table is read
		entity: { entity_class: pick.type || 'IfcProduct', predefined_type: 'N/A' },
		attributes: pick.name ? [ { key: 'Name', value: pick.name } ] : [],
	};
	if ( ! description.attributes.some( ( row ) => row.key === 'GlobalId' ) ) description.attributes.unshift( { key: 'GlobalId', value: pick.guid } );
	return description;

}

const gridRows = ( rows: Row[] ): GridRows => Object.fromEntries( rows.map( ( item, index ) => [ `row-${ index }`, { label: String( item.key ), value: item.value == null ? '' : String( item.value ) } ] ) );

/**
 * A set whose name matches keeps every row; otherwise only the rows that
 * match. Null when nothing matches.
 */
export function filterSet( set: RowSet, text: string ): RowSet | null {

	if ( ! text || set.title.toLowerCase().includes( text ) ) return set;
	const rows = set.rows.filter( ( item ) => item.key.toLowerCase().includes( text ) || String( item.value ?? '' ).toLowerCase().includes( text ) );
	return rows.length ? { title: set.title, rows } : null;

}

function gridSection( title: string, emptyText: string ) {

	const grid = new PropertyGrid( { rows: {}, emptyText } );
	return { panel: new CollapsiblePanel( { title } ).add( grid ), set: ( rows: Row[] ) => void grid.setRows( gridRows( rows ) ) };

}

function setSection( title: string, { emptyText, noMatchText, placeholder }: { emptyText: string, noMatchText: string, placeholder: string } ) {

	const state = { sets: [] as RowSet[] };
	const list = new StackPanel( { isVertical: true } ).gap( '6px' );
	const paint = (): void => {

		const text = filter.getValue().trim().toLowerCase();
		const shown = state.sets.map( ( set ) => filterSet( set, text ) ).filter( ( set ): set is RowSet => Boolean( set ) );
		list.clear();
		if ( ! shown.length ) list.add( new PropertyGrid( { rows: {}, emptyText: state.sets.length ? noMatchText : emptyText } ) );
		for ( const set of shown ) list.add( new PropertyGrid( { title: set.title, rows: gridRows( set.rows ) } ) );

	};

	const filter = new InputSearch( placeholder, paint );
	filter.setHidden( true );
	const toggle = new Operator( 'filter_alt' );
	toggle.dom.title = placeholder;
	const panel = new CollapsiblePanel( { title, actions: [ toggle ] } ).add( filter, list );
	toggle.onClick( () => {

		const open = filter.dom.hidden;
		filter.setHidden( ! open );
		toggle.dom.classList.toggle( 'is-active', open );
		if ( open ) {

			panel.expand();
			filter.dom.focus();

		} else if ( filter.getValue() ) {

			filter.setValue( '' );
			paint();

		}

	} );
	return { panel, set: ( sets: RowSet[] ) => {

		state.sets = sets;
		paint();

	} };

}

export default definePanel( {
	id: 'properties',
	spec: { position: 'right', group: 'properties', label: 'Properties', icon: 'tune', title: 'Properties' },
	mount( { context, watch } ) {

		const entity = new SummaryCard( { icon: 'deployed_code' } );
		const attributes = gridSection( 'Attributes', 'No attributes' );
		const relationships = gridSection( 'Relationships', 'No type or storey' );
		const psets = setSection( 'Properties', { emptyText: 'No properties', noMatchText: 'No matching properties', placeholder: 'Filter properties or sets' } );
		const qtos = setSection( 'Quantities', { emptyText: 'No quantities', noMatchText: 'No matching quantities', placeholder: 'Filter quantities or sets' } );
		// a slower read of an earlier object does not paint over a later one
		const state = { serial: 0 };
		watch( ( p ) => [ p.active, p.models ], async ( [ active ] ) => {

			const serial = ++ state.serial;
			const description = await describe( context, active as Pick | null );
			if ( serial !== state.serial ) return;
			entity.setTitle( description.entity.entity_class || '—' ).setSubtitle( description.entity.predefined_type || '' );
			attributes.set( description.attributes );
			relationships.set( description.relationships );
			psets.set( description.property_sets );
			qtos.set( description.quantity_sets );

		}, { immediate: true } );
		const root = new StackPanel( { isVertical: true } ).gap( '10px' ).add( entity, attributes.panel, psets.panel, qtos.panel, relationships.panel );
		return { root: root.dom };

	},
} );
