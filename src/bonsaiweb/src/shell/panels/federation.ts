// This file was generated with the assistance of an AI coding tool.
//
// The Context panel: the models of the federation. A checkbox shows or
// hides a model, Position places it, Reset puts it back where its file puts
// it, Download offers its files. The live file button opens or closes the
// IFC data of a model: properties, the spatial tree and edits need it.

import { modelBytes } from '../../engine/access.js';
import { listModels, setModelHidden, setModelTransform } from '../../model/models.js';
import { closeLiveFile, openLiveFile } from '../../model/load.js';
import type { Context } from '../../context/types.js';
import { runAction } from '../actions.js';
import { definePanel } from '../plugins.js';
import { fillOrigin, iconButton, labeled, originFields, readOrigin, row } from './form.js';
import type { OriginFields } from './form.js';
import { Badge, FloatingDialog, InputList, LabeledBoxItem, Operator, StackPanel, Text } from '../gui.js';
import type { Control } from '../gui.js';
import type { PanelTools } from '../types.js';

export function formatBytes( bytes: number ): string {

	if ( bytes < 1024 ) return `${ bytes } B`;
	const units = [ 'KB', 'MB', 'GB' ];
	let size = bytes / 1024;
	let unit = 0;
	while ( size >= 1024 && unit < units.length - 1 ) {

		size /= 1024;
		unit += 1;

	}

	return `${ size.toFixed( size >= 10 ? 0 : 1 ) } ${ units[ unit ] }`;

}

// The size of a stored zip of these files.
function zipBytes( names: string[], payload: number ): number {

	const encoder = new TextEncoder();
	return names.reduce( ( total, name ) => total + 76 + encoder.encode( name ).byteLength * 2, 22 ) + payload;

}

const button = ( icon: string, tooltip: string, onClick: () => void ): Control => iconButton( new Operator( icon ), tooltip, onClick );

// The Position dialog of one model: its fields, kept while the model is loaded.
function positionDialog( { context, run }: PanelTools ) {

	const dialog = new FloatingDialog( { title: 'Position', icon: 'open_with', panelStyles: { width: '22rem' } } );
	const fields = new Map<string, { fields: OriginFields, body: Control }>();
	const state = { modelId: null as string | null, applying: false };

	const apply = ( modelId: string, origin: OriginFields ): void => {

		const pose = state.applying ? null : readOrigin( origin );
		if ( ! pose ) return;
		const pivot = context.engine?.viewer?.getFalseOrigin()?.xyz ?? [ 0, 0, 0 ];
		void run( setModelTransform, modelId, { aFrame: 'global', a: [ 0, 0, 0 ], b: pose.xyz, rotationDeg: [ 0, 0, pose.rzDeg ], pivot } );

	};

	const fieldsOf = ( modelId: string ) => {

		const known = fields.get( modelId );
		if ( known ) return known;
		const origin = originFields( ( edited ) => apply( modelId, edited ) );
		const body = new StackPanel( { isVertical: true } ).gap( '0.5rem' ).add(
			row(
				labeled( 'X', origin.x, 'World X where this model’s origin is placed.' ),
				labeled( 'Y', origin.y, 'World Y where this model’s origin is placed.' ),
				labeled( 'Z', origin.z, 'World Z where this model’s origin is placed.' ),
			),
			labeled( 'Grid °', origin.north, 'Grid north for this model, in degrees, about the survey point.' ),
		);
		const made = { fields: origin, body };
		fields.set( modelId, made );
		return made;

	};

	return {
		toggle( modelId: string, label: string ): void {

			if ( dialog.isActive && state.modelId === modelId ) {

				dialog.hide();
				return;

			}

			state.modelId = modelId;
			const { fields: origin, body } = fieldsOf( modelId );
			const stored = context.federation.models.find( ( model ) => model.id === modelId )?.transform;
			if ( stored && ! origin.hold ) fillOrigin( origin, stored.b, stored.rxyzDeg[ 2 ] );
			dialog.setTitle( label || 'Position' );
			dialog.content( body );
			if ( ! dialog.isActive ) dialog.show();

		},
		reset( modelId: string ): void {

			state.applying = true;
			void run( setModelTransform, modelId, null );
			const known = fields.get( modelId );
			if ( known ) {

				known.fields.hold = false;
				fillOrigin( known.fields, [ 0, 0, 0 ], 0 );

			}

			state.applying = false;

		},
		// the models still loaded: the dialog of another closes
		keep( ids: Set<string> ): void {

			for ( const id of fields.keys() ) if ( ! ids.has( id ) ) fields.delete( id );
			if ( state.modelId != null && ! ids.has( state.modelId ) ) {

				dialog.hide();
				state.modelId = null;

			}

		},
		hide: () => void dialog.hide(),
	};

}

// The Download dialog: the .ifc, the .ifcview, and both in a zip.
function downloadDialog( context: Context, onExport: ( modelId: string, format: string ) => void ) {

	const dialog = new FloatingDialog( { title: 'Download', icon: 'download', panelStyles: { width: '22rem' } } );
	const state = { modelId: null as string | null };
	const fileRow = ( name: string, bytes: number | null, download: () => void ): Control => {

		const line = row( new Text( name ), new Badge( bytes == null ? '—' : formatBytes( bytes ) ) );
		if ( bytes != null ) line.add( button( 'download', 'Download', download ) );
		return line;

	};

	return {
		toggle( modelId: string ): void {

			if ( dialog.isActive && state.modelId === modelId ) {

				dialog.hide();
				return;

			}

			state.modelId = modelId;
			const { ifc, view } = modelBytes( context, modelId );
			const stem = ( ifc?.name ?? view?.name ?? 'model' ).replace( /\.(ifc|ifcview)$/i, '' );
			const zip = ifc && view ? zipBytes( [ ifc.name, view.name ], ifc.data.byteLength + view.data.byteLength ) : null;
			dialog.content( new StackPanel( { isVertical: true } ).gap( '0.5rem' ).add(
				fileRow( ifc?.name ?? `${ stem }.ifc`, ifc?.data.byteLength ?? null, () => onExport( modelId, 'ifc' ) ),
				fileRow( view?.name ?? `${ stem }.ifcview`, view?.data.byteLength ?? null, () => onExport( modelId, 'view' ) ),
				fileRow( `${ stem }.zip`, zip, () => onExport( modelId, 'zip' ) ),
			) );
			if ( ! dialog.isActive ) dialog.show();

		},
		hide: () => void dialog.hide(),
	};

}

export default definePanel( {
	id: 'federation',
	spec: { position: 'left', group: 'federation', label: 'Federation', icon: 'folder_open', title: 'Federation' },
	mount( tools ) {

		const { context, shell, run, watch, onCleanup } = tools;
		const count = new Badge( '0 models' );
		const visible = new Badge( '0 visible' );
		const list = new InputList();
		list.dom.setAttribute( 'aria-label', 'models' );
		const position = positionDialog( tools );
		const download = downloadDialog( context, ( modelId, format ) => void runAction( shell, 'exportModel', { modelId, format } ) );
		onCleanup( () => {

			position.hide();
			download.hide();

		} );

		const paint = (): void => {

			const models = listModels( context );
			count.setValue( `${ models.length } model${ models.length === 1 ? '' : 's' }` );
			visible.setValue( `${ models.filter( ( model ) => model.visible ).length } visible` );
			position.keep( new Set( models.map( ( model ) => model.modelId ) ) );
			if ( ! models.length ) download.hide();
			list.clear();
			for ( const model of models ) {

				const id = `model-${ model.modelId }`;
				const label = model.name || `Model ${ model.modelId }`;
				const item = new LabeledBoxItem( { id, label, checked: model.visible }, { [ id ]: 'folder_open', default: 'folder_open' } );
				const checkbox = item.dom.querySelector<HTMLInputElement>( 'input[type="checkbox"]' );
				checkbox?.addEventListener( 'change', () => void run( setModelHidden, model.modelId, ! checkbox.checked ) );
				const actions = item.dom.querySelector( '.LabeledBoxItem-actions' );
				if ( model.ifc ) {

					const live = model.live
						? button( 'data_object', 'Close live file', () => void run( closeLiveFile, model.modelId ) ).dom
						: button( 'data_object', 'Open live file', () => void run( openLiveFile, model.modelId ) ).dom;
					live.classList.toggle( 'Active', model.live );
					actions?.append( live );

				}

				actions?.append(
					button( 'sync', 'Reset placement', () => position.reset( model.modelId ) ).dom,
					button( 'open_with', 'Position', () => position.toggle( model.modelId, label ) ).dom,
					button( 'download', 'Download', () => download.toggle( model.modelId ) ).dom,
				);
				list.add( item );

			}

		};

		watch( ( p ) => [ p.models, p.federation.models ], paint, { immediate: true } );
		const root = new StackPanel( { isVertical: true } ).gap( '0.75rem' ).add(
			row( count, visible, button( 'save', 'Save federation', () => void runAction( shell, 'save' ) ) ),
			list,
		);
		return { root: root.dom };

	},
} );
