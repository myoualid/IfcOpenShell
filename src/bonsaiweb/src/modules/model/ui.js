// This file was generated with the assistance of an AI coding tool.

import {
	Badge,
	FloatingDialog,
	InputList,
	LabeledBoxItem,
	Operator as IconButton,
	StackPanel,
	Text,
} from '@aeco-dev/gui';

import { labeled, originFields, readLive, row } from '../../shell/form.js';
import { Panel } from '../../shell/panel.js';

function formatBytes( bytes ) {

	if ( bytes < 1024 ) return `${ bytes } B`;
	const units = [ 'KB', 'MB', 'GB' ];
	let size = bytes / 1024;
	let unit = 0;
	while ( size >= 1024 && unit < units.length - 1 ) {

		size /= 1024;
		unit += 1;

	}

	const digits = size >= 10 ? 0 : 1;
	return `${ size.toFixed( digits ) } ${ units[ unit ] }`;

}

function zipBytes( names, payloadBytes ) {

	const encoder = new TextEncoder();
	let overhead = 22;
	for ( const name of names ) overhead += 76 + ( encoder.encode( name ).byteLength * 2 );
	return overhead + payloadBytes;

}

class ProjectPanelUI extends Panel {

	static id = 'project';

	static spec = {
		group: 'project',
		position: 'left',
		id: 'project-panel',
		label: 'Project',
		icon: 'folder_open',
		title: 'Federation',
	};

	constructor( options ) {

		super( options );
		this._badge = new Badge( '0 models' );
		this._visibleCaption = new Badge( '0 visible' );
		this._list = new InputList();
		this._list.dom.setAttribute( 'aria-label', 'models' );
		this._modelFields = new Map();
		this._applying = false;

		this._viewDialog = new FloatingDialog( {
			title: 'Download',
			icon: 'download',
			panelStyles: { width: '22rem' },
		} );
		this._downloadModelId = null;
		this._positionDialog = new FloatingDialog( {
			title: 'Position',
			icon: 'open_with',
			panelStyles: { width: '22rem' },
		} );
		this._positionModelId = null;

		const save = new IconButton( 'save' ).setTooltip( 'Save project' );
		save.setStyle( 'cursor', [ 'pointer' ] );
		save.dom.addEventListener( 'click', ( event ) => {

			event.preventDefault();
			event.stopPropagation();
			this.shell.actions.run( 'save' );

		} );

		this.root = new StackPanel( { isVertical: true } )
			.gap( '0.75rem' )
			.add(
				row( this._badge, this._visibleCaption, save ),
				this._list,
			);

		this.watch( ( state ) => [ state.session.ready, state.session.models, state.doc.project ], ( [ , models ] ) => {

			if ( ! models.length ) {

				this._viewDialog.hide();
				this._positionDialog.hide();
				this._positionModelId = null;

			}

			this.refresh();

		}, { immediate: true } );

	}

	_positionIcon( modelId, label ) {

		const icon = new IconButton( 'open_with' ).setTooltip( 'Position' );
		icon.setStyle( 'cursor', [ 'pointer' ] );
		icon.dom.addEventListener( 'click', ( event ) => {

			event.preventDefault();
			event.stopPropagation();
			this._togglePosition( modelId, label );

		} );
		return icon;

	}

	_togglePosition( modelId, label ) {

		if ( this._positionDialog.isActive && this._positionModelId === modelId ) {

			this._positionDialog.hide();
			return;

		}

		this._positionModelId = modelId;
		this._fillPosition( modelId, label );
		if ( ! this._positionDialog.isActive ) this._positionDialog.show();

	}

	_fillPosition( modelId, label ) {

		const fields = this._fieldsFor( modelId );
		const stored = this.bonsai.state.get().doc.project.models.find( ( model ) => model.id === modelId )?.transform;
		if ( stored && ! fields.hold ) {

			fields.x.setValue( stored.b[ 0 ] );
			fields.y.setValue( stored.b[ 1 ] );
			fields.z.setValue( stored.b[ 2 ] );
			fields.north.setValue( stored.rxyzDeg[ 2 ] );

		}

		this._positionDialog.setTitle( label || 'Position' );
		this._positionDialog.content( new StackPanel( { isVertical: true } )
			.gap( '0.5rem' )
			.add(
				row(
					labeled( 'X', fields.x, 'World X where this model’s origin is placed.' ),
					labeled( 'Y', fields.y, 'World Y where this model’s origin is placed.' ),
					labeled( 'Z', fields.z, 'World Z where this model’s origin is placed.' ),
				),
				labeled( 'Grid °', fields.north, 'Grid north for this model, in degrees, about the survey point.' ),
			) );

	}

	_downloadIcon( onClick ) {

		const icon = new IconButton( 'download' ).setTooltip( 'Download' );
		icon.setStyle( 'cursor', [ 'pointer' ] );
		icon.dom.addEventListener( 'click', ( event ) => {

			event.preventDefault();
			event.stopPropagation();
			onClick();

		} );
		return icon;

	}

	_fillDownload( modelId ) {

		const { Models } = this.bonsai.tool;
		const record = Models.get( modelId );
		const bytes = Models.ifcBytes( record );
		const ifc = bytes ? { name: bytes.name, bytes: bytes.data.byteLength } : null;
		const current = Models.view( record );
		const view = current ? { name: current.name, bytes: current.file.size } : null;
		const exportAs = ( format ) => () => this.shell.actions.run( 'exportModel', { modelId, format } );
		const body = new StackPanel( { isVertical: true } ).gap( '0.5rem' );
		body.add( this._fileRow( ifc?.name ?? 'model.ifc', ifc, exportAs( 'ifc' ) ) );
		body.add( this._fileRow( view?.name ?? 'model.ifcview', view, exportAs( 'view' ) ) );

		const zipName = `${ ( ifc?.name ?? view?.name ?? 'model' ).replace( /\.(ifc|ifcview)$/i, '' ) }.zip`;
		const zip = ( ifc && view )
			? { name: zipName, bytes: zipBytes( [ ifc.name, view.name ], ifc.bytes + view.bytes ) }
			: null;
		body.add( this._fileRow( zipName, zip, exportAs( 'zip' ) ) );
		this._viewDialog.content( body );

	}

	_fileRow( name, payload, onDownload ) {

		const line = row( new Text( name ), new Badge( payload ? formatBytes( payload.bytes ) : '—' ) );
		if ( payload ) line.add( this._downloadIcon( () => onDownload() ) );
		return line;

	}

	async refresh() {

		const token = ( this._refreshToken ?? 0 ) + 1;
		this._refreshToken = token;

		const result = await this.bonsai.ops.run( 'model.list' );
		if ( token !== this._refreshToken ) return;

		const models = ( result ?? [] ).map( ( row ) => ( {
			id: `model-${ row.modelId }`,
			label: row.name || `Model ${ row.modelId }`,
			checked: row.visible,
			modelId: row.modelId,
		} ) );

		this._list.clear();
		const visibleCount = models.filter( ( model ) => model.checked ).length;
		this._badge.setValue( `${ models.length } model${ models.length === 1 ? '' : 's' }` );
		this._visibleCaption.setValue( `${ visibleCount } visible` );

		const ids = new Set( models.map( ( model ) => model.modelId ) );
		for ( const id of this._modelFields.keys() ) {

			if ( ! ids.has( id ) ) this._modelFields.delete( id );

		}

		if ( this._positionModelId != null && ! ids.has( this._positionModelId ) ) {

			this._positionDialog.hide();
			this._positionModelId = null;

		}

		for ( const model of models ) {

			const item = new LabeledBoxItem(
				{ id: model.id, label: model.label, checked: model.checked },
				{ [ model.id ]: 'folder_open', default: 'folder_open' },
			);
			const checkbox = item.dom.querySelector( 'input[type="checkbox"]' );
			checkbox?.addEventListener( 'change', () => {

				this.run( 'model.setHidden', { modelId: model.modelId, hidden: ! checkbox.checked } );

			} );
			const actions = item.dom.querySelector( '.LabeledBoxItem-actions' );
			actions?.appendChild( this._syncIcon( () => this._resetModel( model.modelId ) ).dom );
			actions?.appendChild( this._positionIcon( model.modelId, model.label ).dom );
			actions?.appendChild( this._downloadIcon( () => {

				this._toggleDownload( model.modelId );

			} ).dom );
			if ( this._positionDialog.isActive && this._positionModelId === model.modelId ) {

				this._positionDialog.setTitle( model.label );

			}

			this._list.add( item );

		}

	}

	_syncIcon( onClick ) {

		const icon = new IconButton( 'sync' ).setTooltip( 'Reset placement' );
		icon.setStyle( 'cursor', [ 'pointer' ] );
		icon.dom.addEventListener( 'click', ( event ) => {

			event.preventDefault();
			event.stopPropagation();
			onClick();

		} );
		return icon;

	}

	_fieldsFor( modelId ) {

		let fields = this._modelFields.get( modelId );
		if ( fields ) return fields;
		fields = originFields( () => this._applyModel( modelId, fields ) );
		this._modelFields.set( modelId, fields );
		return fields;

	}

	_applyModel( modelId, fields ) {

		if ( this._applying ) return;
		const pose = readLive( fields );
		if ( ! pose ) return;
		const pivot = this.bonsai.tool.Viewer.api()?.getFalseOrigin()?.xyz ?? [ 0, 0, 0 ];
		this.run( 'model.setTransform', { modelId, transform: {
			aFrame: 'global',
			a: [ 0, 0, 0 ],
			b: pose.xyz,
			rotationDeg: [ 0, 0, pose.rzDeg ],
			pivot,
		} } );

	}

	_resetModel( modelId ) {

		const fields = this._modelFields.get( modelId );
		this._applying = true;
		this.run( 'model.setTransform', { modelId } );
		if ( fields ) {

			fields.hold = false;
			fields.seed = '';
			fields.x.setValue( 0 );
			fields.y.setValue( 0 );
			fields.z.setValue( 0 );
			fields.north.setValue( 0 );

		}

		this._applying = false;

	}

	_toggleDownload( modelId ) {

		if ( this._viewDialog.isActive && this._downloadModelId === modelId ) {

			this._viewDialog.hide();
			return;

		}

		this._downloadModelId = modelId;
		this._fillDownload( modelId );
		if ( ! this._viewDialog.isActive ) this._viewDialog.show();

	}

}

export default [ ProjectPanelUI ];
