// This file was generated with the assistance of an AI coding tool.

import {
	NavigationList,
	Operator,
	StackPanel,
	Text,
	TreeView,
} from '@aeco-dev/gui';

import { Spatial } from '../../tools/spatial.js';
import { Panel } from '../../shell/panel.js';
import { assignObjectIds, findNode, hiddenCount, modelNode, navigationRoot, pathToNode, spatialNode } from './tree.js';

// The spatial panel: the decomposition of each model as a tree or as a
// drill-down list. A row click selects that entity and shows its
// properties, as a pick in the viewer does; Shift adds, Ctrl removes.
// Hide, show and isolate act on every object under the row.

function actionsRow( ...children ) {

	return new StackPanel( { isVertical: false } )
		.addClass( 'SpatialTree-actions' )
		.gap( '0.15rem' )
		.setStyle( 'alignItems', [ 'center' ] )
		.setStyle( 'marginLeft', [ 'auto' ] )
		.add( ...children );

}

function actionButton( icon, tooltip, onClick ) {

	const btn = new Operator( icon );
	btn.dom.title = tooltip;
	btn.dom.setAttribute( 'aria-label', tooltip );
	btn.onClick( ( event ) => {

		event.preventDefault();
		event.stopPropagation();
		onClick();

	} );
	return btn;

}

class SpatialHierarchyPanelUI extends Panel {

	static id = 'spatial-hierarchy';

	static spec = {
		group: 'spatial-structure',
		position: 'left',
		id: 'spatial-panel',
		label: 'Spatial',
		icon: 'account_tree',
		title: 'Navigator',
	};

	constructor( options ) {

		super( options );
		this._roots = [];
		/** @type {Map<number, object>} */
		this._rootByModelId = new Map();
		/** @type {Map<string, number>} */
		this._guidToObjectId = new Map();
		/** @type {Set<number>} */
		this._hidden = new Set();
		/** @type {string | null} */
		this._selectedNodeId = null;
		/** @type {'tree' | 'list'} */
		this._viewMode = 'tree';
		/** @type {'panel' | 'viewport' | null} */
		this._selectionOrigin = null;

		const hierarchyOptions = {
			getLabel: ( item ) => item.label,
			getChildren: ( item ) => this._childrenOf( item ),
			emptyMessage: '',
			onItemClick: ( item, view, event ) => {

				if ( item.kind === 'model' || item.kind === 'models' || item.kind === 'pending' ) return;
				void this._selectFromPanel( item, event?.shiftKey ? 'add' : event?.ctrlKey || event?.metaKey ? 'remove' : 'set' );

			},
		};

		this._tree = new TreeView( {
			...hierarchyOptions,
			getId: ( item ) => item.nodeId,
			expandRoot: true,
			renderItem: ( item, tree, depth ) => this._renderItem( item, tree, depth ),
		} );
		this._tree.panel.addClass( 'SpatialTree' );

		this._list = new NavigationList( {
			...hierarchyOptions,
			getTitle: ( item ) => item.label || 'Spatial',
			autoNavigate: false,
			onNavigate: ( item ) => {

				this._list.emptyMessage = item?.subtitle || '';

			},
			renderItem: ( item, list ) => this._renderItem( item, list ),
		} );
		this._list.panel.addClass( 'SpatialNav' );

		this._treeModeBtn = actionButton( 'account_tree', 'Tree view', () => this._setViewMode( 'tree' ) );
		this._listModeBtn = actionButton( 'view_list', 'Navigation list', () => this._setViewMode( 'list' ) );
		this._viewBar = new StackPanel( { isVertical: false } )
			.addClass( 'SpatialNavigator-viewbar' )
			.gap( '0.15rem' )
			.setStyle( 'alignItems', [ 'center' ] )
			.add( this._treeModeBtn, this._listModeBtn );
		this._viewBar.dom.setAttribute( 'role', 'group' );
		this._viewBar.dom.setAttribute( 'aria-label', 'Spatial view' );

		this._hiddenCaption = new Text( '' );
		this._summary = new StackPanel( { isVertical: false } )
			.addClass( 'SpatialTree-summary' )
			.gap( '0.25rem' )
			.setStyle( 'alignItems', [ 'center' ] )
			.add(
				this._hiddenCaption,
				actionsRow( actionButton( 'visibility', 'Show all', () => this.run( 'object.showAll' ) ) ),
			);
		this._summary.dom.hidden = true;

		this._views = new StackPanel( { isVertical: true } )
			.addClass( 'SpatialNavigator-views' )
			.add( this._tree.panel, this._list.panel );

		this.root = new StackPanel( { isVertical: true } )
			.addClass( 'SpatialNavigator' )
			.gap( '0.5rem' )
			.add( this._viewBar, this._summary, this._views );

		this._syncViewChrome();

		this.watch( ( { context } ) => context.models, ( models, previous ) => this._onModels( models, previous ) );
		this.watch( ( { context } ) => context.active, ( pick ) => this._onViewportSelection( pick ) );
		// Visibility is in the document; read the viewer once it shows it.
		this.watch( ( { state } ) => state, () => void this.bonsai.tool.Viewer.settled().then( () => this._refreshVisibility() ) );

		void this.refresh();

	}

	// A model whose live file opened or changed is built again; a model that
	// was drawn gets its object ids.
	_onModels( models, previous = [] ) {

		if ( ! models.length ) {

			this._roots = [];
			this._rootByModelId.clear();
			this._guidToObjectId.clear();
			this._hidden.clear();
			this._selectedNodeId = null;
			this._selectionOrigin = null;
			this._updateSummary();
			this._tree.setData( null );
			this._list.setData( null );
			return;

		}

		const before = new Map( previous.map( ( entry ) => [ entry.modelId, entry ] ) );
		const changed = models.filter( ( entry ) => before.get( entry.modelId )?.file !== entry.file || before.get( entry.modelId )?.name !== entry.name );
		if ( changed.length || models.length !== previous.length ) void this.refresh( changed.map( ( entry ) => entry.modelId ) );
		else if ( models.some( ( entry ) => before.get( entry.modelId )?.drawn !== entry.drawn ) ) void this.refreshGuids();

	}

	async refreshGuids() {

		// Before the viewer is ready there are no objects to match.
		if ( ! this.bonsai.ops.poll( 'object.list' ) ) return;
		const objects = await this.bonsai.ops.run( 'object.list' );
		this._guidToObjectId.clear();
		for ( const obj of objects ?? [] ) {

			if ( obj.guid && obj.objectId > 0 ) this._guidToObjectId.set( obj.guid, obj.objectId );

		}

		for ( const root of this._roots ) assignObjectIds( root, this._guidToObjectId );
		this._tree.refresh();
		this._list.refresh();

	}

	// Builds the tree of the models in `modelIds` again, or of every model.
	async refresh( modelIds = null ) {

		await this.refreshGuids();
		const models = this.bonsai.tool.Models.list();
		this._roots = models.map( ( entry ) => {

			if ( modelIds && ! modelIds.includes( entry.modelId ) && this._rootByModelId.has( entry.modelId ) ) {

				return this._rootByModelId.get( entry.modelId );

			}

			const root = modelNode( entry.modelId, entry.name || `Model ${ entry.modelId }`, entry.file ? Spatial.tree( entry.file ) : [] );
			assignObjectIds( root, this._guidToObjectId );
			this._rootByModelId.set( entry.modelId, root );
			return root;

		} );
		const live = new Set( models.map( ( entry ) => entry.modelId ) );
		for ( const modelId of [ ...this._rootByModelId.keys() ] ) {

			if ( ! live.has( modelId ) ) this._rootByModelId.delete( modelId );

		}

		await this._loadHidden();
		this._renderViews();

	}

	_childrenOf( item ) {

		if ( ! item ) return [];
		if ( item._lazySource ) {

			const expanded = this._tree.expandedIds.has( item.nodeId )
				|| ( this._viewMode === 'list' && this._list.currentData === item );
			if ( expanded ) this._expandLazy( item, false );
			else if ( ! ( item.children && item.children.length ) ) {

				return [ { nodeId: `${ item.nodeId }:pending`, kind: 'pending', label: '', children: [] } ];

			}

		}

		return item.children || [];

	}

	_expandLazy( item, recursive ) {

		if ( item?._lazySource ) {

			Spatial.expand( item );
			item.children = ( item.children ?? [] ).map( ( child ) =>
				child.kind ? child : spatialNode( child, item.modelId ),
			);
			assignObjectIds( item, this._guidToObjectId );

		}

		if ( recursive ) {

			for ( const child of item.children ?? [] ) this._expandLazy( child, true );

		}

	}

	async _loadHidden() {

		if ( ! this.bonsai.ops.poll( 'object.list', { hidden: true } ) ) return;
		const hidden = await this.bonsai.ops.object.list( { hidden: true } );
		this._hidden = new Set( ( hidden ?? [] ).map( ( row ) => row.objectId ) );
		this._updateSummary();

	}

	async _refreshVisibility() {

		await this._loadHidden();
		this._tree.refresh();
		this._list.refresh();

	}

	_setViewMode( mode ) {

		if ( mode !== 'tree' && mode !== 'list' ) return;
		this._viewMode = mode;
		this._syncViewChrome();
		if ( mode === 'list' ) this._showSelectionInList();

	}

	_syncViewChrome() {

		const list = this._viewMode === 'list';
		this._treeModeBtn.toggleClass( 'is-active', ! list );
		this._listModeBtn.toggleClass( 'is-active', list );
		this._treeModeBtn.dom.setAttribute( 'aria-pressed', String( ! list ) );
		this._listModeBtn.dom.setAttribute( 'aria-pressed', String( list ) );
		this._tree.panel.dom.hidden = list;
		this._list.panel.dom.hidden = ! list;

	}

	_updateSummary() {

		const count = this._hidden.size;
		this._summary.dom.hidden = count === 0;
		this._hiddenCaption.setValue( `${ count } object${ count === 1 ? '' : 's' } hidden` );

	}

	_onViewportSelection( pick ) {

		if ( ! pick?.guid ) {

			if ( ! pick?.objectId ) {

				this._selectedNodeId = null;
				this._selectionOrigin = null;
				this._selectNode( null );

			}

			return;

		}

		if ( this._selectionOrigin === 'panel' ) {

			this._selectionOrigin = null;
			return;

		}

		const node = findNode( this._roots, ( row ) => row.guid === pick.guid );
		if ( ! node ) return;
		this._selectionOrigin = 'viewport';
		this._selectedNodeId = node.nodeId;
		this._selectNode( node.nodeId );

	}

	async _selectFromPanel( item, mode ) {

		this._selectionOrigin = 'panel';
		this._selectedNodeId = item.nodeId;
		this._selectNode( item.nodeId );

		// The row is one entity. Subtree ids stay with hide, show, and isolate.
		if ( item.objectId ) {

			this.run( 'object.select', { ids: [ item.objectId ], mode } );
			await this._publishActivePick( item.objectId, item );
			return;

		}

		if ( ! item.guid ) return;
		void this.run( 'object.setActive', { pick: {
			guid: item.guid,
			modelId: item.modelId,
			type: item.ifcType,
			name: item.label,
		} } );

	}

	async _runAction( item, action ) {

		this._expandLazy( item, true );
		const objectIds = item.objectIds ?? [];
		if ( objectIds.length === 0 ) return;

		if ( action === 'hide' ) {

			this.run( 'object.setHidden', { ids: objectIds, hidden: true } );
			return;

		}

		if ( action === 'show' ) {

			this.run( 'object.setHidden', { ids: objectIds, hidden: false } );
			return;

		}

		if ( action === 'isolate' ) {

			this._selectionOrigin = 'panel';
			this._selectedNodeId = item.nodeId;
			this._selectNode( item.nodeId );
			this.run( 'object.isolate', { ids: objectIds } );
			await this._publishActivePick( objectIds[ 0 ], item );

		}

	}

	async _publishActivePick( objectId, item ) {

		if ( ! objectId ) return;
		await this.bonsai.ops.run( 'object.setActive', { pick: {
			objectId,
			guid: item.guid || undefined,
			modelId: item.modelId,
			type: item.ifcType,
			name: item.label,
		} } );

	}

	_renderViews() {

		if ( this._roots.length === 0 ) {

			this._tree.setData( null );
			this._list.setData( null );
			return;

		}

		this._tree.setData( this._roots );
		const root = navigationRoot( this._roots );
		this._list.emptyMessage = root.subtitle || '';
		this._list.setData( root );
		this._selectNode( this._selectedNodeId );

	}

	// Open the parent of the selected row so that row is on screen.
	_showSelectionInList() {

		const root = this._list.rootData;
		if ( ! root ) return;
		const parents = pathToNode( root, this._selectedNodeId )?.slice( 0, - 1 ) ?? [];
		this._list.emptyMessage = ( parents.at( - 1 ) ?? root ).subtitle || '';
		this._list.showPath( parents );

	}

	_selectNode( nodeId ) {

		if ( ! nodeId || ! this._tree.rootData ) {

			this._tree.setSelected( null );

		} else {

			const roots = Array.isArray( this._tree.rootData ) ? this._tree.rootData : [ this._tree.rootData ];
			this._tree.setSelected( findNode( roots, ( row ) => row.nodeId === nodeId ) );

		}

		if ( this._viewMode === 'list' ) this._showSelectionInList();

	}

	_renderItem( item, view, depth ) {

		const row = view.defaultRenderItem( item, view, depth );
		if ( item.nodeId && item.nodeId === this._selectedNodeId ) row.addClass( 'is-selected' );

		if ( item.kind === 'spatial' ) {

			row.dom.title = 'Click to select (Shift add, Ctrl remove)';
			const label = row.dom.querySelector( '.TreeView-label, .NavigationList-label' );
			if ( label && item.subtitle ) {

				const caption = document.createElement( 'span' );
				caption.className = 'Caption SpatialTree-type';
				caption.textContent = item.subtitle;
				label.insertAdjacentElement( 'afterend', caption );

			}

		}

		const chevron = row.dom.querySelector( '.NavigationList-chevron' );
		const objectIds = item.objectIds ?? [];
		if ( objectIds.length === 0 ) return row;

		const hidden = hiddenCount( objectIds, this._hidden );
		let eye;
		if ( hidden === 0 ) {

			eye = actionButton( 'visibility', 'Hide', () => void this._runAction( item, 'hide' ) );

		} else if ( hidden === objectIds.length ) {

			row.addClass( 'is-hidden' );
			eye = actionButton( 'visibility_off', 'Show', () => void this._runAction( item, 'show' ) );

		} else {

			row.addClass( 'is-partially-hidden' );
			eye = actionButton( 'visibility', `Show all (${ hidden } of ${ objectIds.length } hidden)`, () => void this._runAction( item, 'show' ) );

		}

		eye.addClass( 'SpatialTree-eye' );
		const actions = actionsRow(
			actionButton( 'filter_center_focus', 'Isolate', () => void this._runAction( item, 'isolate' ) ),
			eye,
		);
		if ( chevron ) row.dom.insertBefore( actions.dom, chevron );
		else row.add( actions );

		return row;

	}

}

export default [ SpatialHierarchyPanelUI ];
