// This file was generated with the assistance of an AI coding tool.
//
// The Properties panel: the attributes, property sets, quantity sets and
// relationships of the active object, read again when a model opens or is
// edited. A set section has a filter field, toggled from its header. When
// the IFC data of the model is closed, a note says so, with a button that
// opens it.

import { button, column, iconButton, propertyGrid, row, searchInput, section, summaryCard, text } from '../gui.js';
import type { GridRow } from '../gui.js';
import { loadIfcLayer } from '../../engine/access.js';
import { findEntity } from '../../engine/live.js';
import { listModels } from '../../model/models.js';
import { openLiveFile } from '../../model/load.js';
import type { ElementDescription, Row, RowSet } from '../../ifc/element.js';
import type { Pick, Context } from '../../context/types.js';
import { definePanel } from '../plugins.js';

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
		entity: { entity_class: pick.type || 'IfcProduct', predefined_type: '' },
		attributes: pick.name ? [ { key: 'Name', value: pick.name } ] : [],
	};
	if ( ! description.attributes.some( ( row ) => row.key === 'GlobalId' ) ) description.attributes.unshift( { key: 'GlobalId', value: pick.guid } );
	return description;

}

const gridRows = ( rows: Row[] ): GridRow[] => rows.map( ( item ) => [ String( item.key ), item.value == null ? '' : String( item.value ) ] );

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

	const grid = propertyGrid( [], { emptyText } );
	return { panel: section( { title }, grid ), set: ( rows: Row[] ) => grid.setRows( gridRows( rows ) ) };

}

function setSection( title: string, { emptyText, noMatchText, placeholder }: { emptyText: string, noMatchText: string, placeholder: string } ) {

	const state = { sets: [] as RowSet[] };
	const sets = column();
	sets.style.gap = '6px';
	const paint = (): void => {

		const text = filter.value.trim().toLowerCase();
		const shown = state.sets.map( ( set ) => filterSet( set, text ) ).filter( ( set ): set is RowSet => Boolean( set ) );
		sets.replaceChildren( ...shown.map( ( set ) => propertyGrid( gridRows( set.rows ), { title: set.title } ) ) );
		if ( ! shown.length ) sets.append( propertyGrid( [], { emptyText: state.sets.length ? noMatchText : emptyText } ) );

	};

	const filter = searchInput( placeholder, paint );
	filter.hidden = true;
	const toggle = iconButton( 'filter_alt', placeholder, () => {

		filter.hidden = ! filter.hidden;
		toggle.classList.toggle( 'is-active', ! filter.hidden );
		if ( ! filter.hidden ) {

			panel.toggle( true );
			filter.focus();

		} else if ( filter.value ) {

			filter.value = '';
			paint();

		}

	} );
	const panel = section( { title, actions: [ toggle ] }, filter, sets );
	return { panel, set: ( next: RowSet[] ) => {

		state.sets = next;
		paint();

	} };

}

export default definePanel( {
	id: 'properties',
	spec: { position: 'right', label: 'Properties', icon: 'tune', title: 'Properties' },
	mount( { context, run, watch } ) {

		const entity = summaryCard( 'deployed_code' );
		const attributes = gridSection( 'Attributes', 'No attributes' );
		const relationships = gridSection( 'Relationships', 'No type or storey' );
		const psets = setSection( 'Properties', { emptyText: 'No properties', noMatchText: 'No matching properties', placeholder: 'Filter properties or sets' } );
		const qtos = setSection( 'Quantities', { emptyText: 'No quantities', noMatchText: 'No matching quantities', placeholder: 'Filter quantities or sets' } );
		// the IFC data of the model of the active object is closed
		const noteText = text( '', 'PropertiesNote-text' );
		const openButton = button( 'Open IFC data', () => {

			const modelId = ( context.active as Pick | null )?.modelId;
			if ( modelId ) void run( openLiveFile, modelId );

		}, 'data_object' );
		const note = row( noteText, openButton );
		note.classList.add( 'PropertiesNote' );
		note.hidden = true;
		const showNote = ( pick: Pick | null ): void => {

			const model = pick?.guid ? listModels( context ).find( ( item ) => item.modelId === pick.modelId ) : undefined;
			note.hidden = ! model || model.live;
			openButton.hidden = ! model?.ifc;
			noteText.textContent = model?.ifc
				? 'The IFC data of this model is closed. Open it to see the properties, the quantities and the relationships.'
				: 'This model has geometry only (.ifcview): it has no properties.';

		};

		// a slower read of an earlier object does not paint over a later one
		const state = { serial: 0 };
		watch( ( p ) => [ p.active, p.models ], async ( [ active ] ) => {

			const serial = ++ state.serial;
			const description = await describe( context, active as Pick | null );
			if ( serial !== state.serial ) return;
			showNote( active as Pick | null );
			entity.set( description.entity.entity_class || '—', description.entity.predefined_type || '' );
			attributes.set( description.attributes );
			relationships.set( description.relationships );
			psets.set( description.property_sets );
			qtos.set( description.quantity_sets );

		}, { immediate: true } );
		const root = column( entity, note, attributes.panel, psets.panel, qtos.panel, relationships.panel );
		root.style.gap = '10px';
		return { root };

	},
} );
