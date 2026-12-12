// This file was generated with the assistance of an AI coding tool.
//
// The Federation panel: the models of the federation. The Edit switch of a
// row shows that the IFC data of the model is open (its live file): a click
// opens or closes it. Properties, the spatial tree and edits need it. The
// eye shows or hides a model; a hidden row is dim. Position places a model,
// Reset puts it back where its file puts it, Download offers its files.

import { badge, column, dialog, el, field, iconButton, list, listItem, row, switchInput, text } from '../gui.js';
import { modelBytes } from '../../engine/access.js';
import { listModels, setModelHidden, setModelTransform } from '../../model/models.js';
import { closeLiveFile, openLiveFile } from '../../model/load.js';
import type { Context } from '../../context/types.js';
import { runAction } from '../actions.js';
import { definePanel } from '../plugins.js';
import { fillOrigin, originFields, readOrigin } from './form.js';
import type { OriginFields } from './form.js';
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

// The Position dialog of one model: its fields, kept while the model is loaded.
function positionDialog( { context, run }: PanelTools ) {

	const window = dialog( { title: 'Position', icon: 'open_with' } );
	const fields = new Map<string, { fields: OriginFields, body: HTMLElement }>();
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
		const body = column(
			row(
				field( 'X', origin.x, 'World X where this model’s origin is placed.' ),
				field( 'Y', origin.y, 'World Y where this model’s origin is placed.' ),
				field( 'Z', origin.z, 'World Z where this model’s origin is placed.' ),
			),
			field( 'Grid °', origin.north, 'Grid north for this model, in degrees, about the survey point.' ),
		);
		const made = { fields: origin, body };
		fields.set( modelId, made );
		return made;

	};

	return {
		toggle( modelId: string, label: string ): void {

			if ( window.open && state.modelId === modelId ) return window.toggle( false );
			state.modelId = modelId;
			const { fields: origin, body } = fieldsOf( modelId );
			const stored = context.federation.models.find( ( model ) => model.id === modelId )?.transform;
			if ( stored && ! origin.hold ) fillOrigin( origin, stored.b, stored.rxyzDeg[ 2 ] );
			window.setTitle( label || 'Position' );
			window.body.replaceChildren( body );
			window.toggle( true );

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

				window.toggle( false );
				state.modelId = null;

			}

		},
		remove: () => window.remove(),
	};

}

// The Download dialog: the .ifc, the .ifcview, and both in a zip.
function downloadDialog( context: Context, onExport: ( modelId: string, format: string ) => void ) {

	const window = dialog( { title: 'Download', icon: 'download' } );
	const state = { modelId: null as string | null };
	const fileRow = ( name: string, bytes: number | null, download: () => void ): HTMLElement => row(
		text( name ),
		badge( bytes == null ? '—' : formatBytes( bytes ) ),
		bytes == null ? null : iconButton( 'download', 'Download', download ),
	);

	return {
		toggle( modelId: string ): void {

			if ( window.open && state.modelId === modelId ) return window.toggle( false );
			state.modelId = modelId;
			const { ifc, view } = modelBytes( context, modelId );
			const stem = ( ifc?.name ?? view?.name ?? 'model' ).replace( /\.(ifc|ifcview)$/i, '' );
			const zip = ifc && view ? zipBytes( [ ifc.name, view.name ], ifc.data.byteLength + view.data.byteLength ) : null;
			window.body.replaceChildren( column(
				fileRow( ifc?.name ?? `${ stem }.ifc`, ifc?.data.byteLength ?? null, () => onExport( modelId, 'ifc' ) ),
				fileRow( view?.name ?? `${ stem }.ifcview`, view?.data.byteLength ?? null, () => onExport( modelId, 'view' ) ),
				fileRow( `${ stem }.zip`, zip, () => onExport( modelId, 'zip' ) ),
			) );
			window.toggle( true );

		},
		hide: () => window.toggle( false ),
		remove: () => window.remove(),
	};

}

export default definePanel( {
	id: 'federation',
	spec: { position: 'left', label: 'Federation', icon: 'folder_open', title: 'Federation' },
	mount( tools ) {

		const { context, shell, run, watch, onCleanup } = tools;
		const count = badge( '0 models' );
		const visible = badge( '0 visible' );
		const models = list();
		models.ariaLabel = 'models';
		const position = positionDialog( tools );
		const download = downloadDialog( context, ( modelId, format ) => void runAction( shell, 'exportModel', { modelId, format } ) );
		onCleanup( () => {

			position.remove();
			download.remove();

		} );

		const paint = (): void => {

			const loaded = listModels( context );
			count.textContent = `${ loaded.length } model${ loaded.length === 1 ? '' : 's' }`;
			visible.textContent = `${ loaded.filter( ( model ) => model.visible ).length } visible`;
			position.keep( new Set( loaded.map( ( model ) => model.modelId ) ) );
			if ( ! loaded.length ) download.hide();
			const liveCount = loaded.filter( ( model ) => model.live ).length;
			models.replaceChildren( ...loaded.map( ( model ) => {

				const label = model.name || `Model ${ model.modelId }`;
				// the app keeps one model live: the last live file stays open
				const kept = model.live && liveCount === 1 && shell.options.keepLive === true;
				// the Edit switch opens or closes the IFC data; a file that does not open leaves it as the model is
				const edit = switchInput( model.live, async ( open ) => {

					await run( open ? openLiveFile : closeLiveFile, model.modelId );
					paint();

				} );
				edit.disabled = kept || ! model.ifc;
				edit.title = kept ? 'One model stays open for viewing and editing' : ! model.ifc ? 'No IFC data: an .ifcview has geometry only' : model.live ? 'IFC data open: switch off to close' : 'Open the IFC data to view and edit it';
				const toggle = el( 'span', { class: 'EditToggle', title: edit.title }, edit, text( 'Edit' ) );
				const item = listItem( {
					label,
					icon: 'folder_open',
					actions: [
						toggle,
						iconButton( model.visible ? 'visibility' : 'visibility_off', model.visible ? 'Hide' : 'Show', () => void run( setModelHidden, model.modelId, model.visible ) ),
						iconButton( 'sync', 'Reset placement', () => position.reset( model.modelId ) ),
						iconButton( 'open_with', 'Position', () => position.toggle( model.modelId, label ) ),
						iconButton( 'download', 'Download', () => download.toggle( model.modelId ) ),
					],
				} );
				item.classList.toggle( 'is-live', model.live );
				item.classList.toggle( 'is-hidden', ! model.visible );
				return item;

			} ) );

		};

		watch( ( p ) => [ p.models, p.federation.models ], paint, { immediate: true } );
		const root = column( row( count, visible, iconButton( 'save', 'Save federation', () => void runAction( shell, 'save' ) ) ), models );
		root.style.gap = '0.75rem';
		return { root };

	},
} );
