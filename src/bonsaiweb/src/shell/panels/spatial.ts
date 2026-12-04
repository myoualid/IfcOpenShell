// This file was generated with the assistance of an AI coding tool.
//
// The Spatial panel: the decomposition of each model as a tree or as a
// drill-down list. A row click selects that entity and shows its
// properties, as a pick in the viewer does; Shift adds, Ctrl removes.
// Hide, show and isolate act on every object under the row.

import { object } from '../../operations/object.js';
import { liveFile, loadIfcLayer } from '../../engine/access.js';
import { whenSettled } from '../../engine/engine.js';
import { listObjects } from '../../object/selection.js';
import type { LoadedModel, Pick } from '../../project/types.js';
import { definePanel } from '../plugins.js';
import { NavigationList, Operator, StackPanel, Text, TreeView } from '../gui.js';
import type { Control, Hierarchy, HierarchyOptions } from '../gui.js';
import { assignObjectIds, findRow, hiddenCount, modelRow, navigationRoot, pathToRow, pendingRow, spatialRow } from './spatial-tree.js';
import type { SpatialRow } from './spatial-tree.js';

type IfcLayer = Awaited<ReturnType<typeof loadIfcLayer>>;

function actionsRow( ...children: Control[] ): Control {

	return new StackPanel( { isVertical: false } ).addClass( 'SpatialTree-actions' ).gap( '0.15rem' ).setStyle( 'alignItems', [ 'center' ] ).setStyle( 'marginLeft', [ 'auto' ] ).add( ...children );

}

function actionButton( icon: string, tooltip: string, onClick: () => void ): Operator {

	const button = new Operator( icon );
	button.dom.title = tooltip;
	button.dom.setAttribute( 'aria-label', tooltip );
	button.onClick( ( event ) => {

		event?.preventDefault();
		event?.stopPropagation();
		onClick();

	} );
	return button;

}

export default definePanel( {
	id: 'spatial',
	spec: { position: 'left', group: 'spatial-structure', label: 'Spatial', icon: 'account_tree', title: 'Navigator' },
	mount( { project, run, watch } ) {

		const state = {
			ifc: null as IfcLayer | null,
			roots: [] as SpatialRow[],
			rootByModelId: new Map<string, SpatialRow>(),
			objectIdByGuid: new Map<string, number>(),
			hidden: new Set<number>(),
			selectedNodeId: null as string | null,
			viewMode: 'tree' as 'tree' | 'list',
			// a selection made here is not followed back from the viewer
			fromPanel: false,
		};

		// A container reads its elements from the live file when it opens.
		const expand = ( row: SpatialRow, recursive: boolean ): void => {

			const file = row.modelId ? liveFile( project, row.modelId ) : null;
			if ( row.lazy && file && state.ifc && row.ifcId != null && row.modelId ) {

				row.lazy = false;
				row.children = [ ...row.children, ...state.ifc.spatialElements( file, row.ifcId ).map( ( node ) => spatialRow( node, row.modelId! ) ) ];
				assignObjectIds( row, state.objectIdByGuid );

			}

			if ( recursive ) for ( const child of row.children ) expand( child, true );

		};

		const childrenOf = ( row: SpatialRow ): SpatialRow[] => {

			if ( row.lazy ) {

				const open = tree.expandedIds.has( row.nodeId ) || ( state.viewMode === 'list' && navigation.currentData === row );
				if ( open ) expand( row, false );
				else if ( ! row.children.length ) return [ pendingRow( row ) ];

			}

			return row.children;

		};

		const selectRow = ( nodeId: string | null ): void => {

			tree.setSelected( nodeId ? findRow( state.roots, ( row ) => row.nodeId === nodeId ) : null );
			if ( state.viewMode === 'list' ) showSelectionInList();

		};

		// Opens the parent of the selected row, so that row is on screen.
		const showSelectionInList = (): void => {

			const root = navigation.rootData as SpatialRow | null;
			if ( ! root ) return;
			const parents = pathToRow( root, state.selectedNodeId )?.slice( 0, - 1 ) ?? [];
			navigation.emptyMessage = ( parents.at( - 1 ) ?? root ).subtitle || '';
			navigation.showPath( parents );

		};

		const activate = ( row: SpatialRow, objectId?: number ): Promise<unknown> => run( object.setActive, { pick: {
			...( objectId ? { objectId } : {} ),
			guid: row.guid,
			modelId: row.modelId,
			type: row.ifcType,
			name: row.label,
		} } );

		const selectFromPanel = async ( row: SpatialRow, mode: 'set' | 'add' | 'remove' ): Promise<void> => {

			state.fromPanel = true;
			state.selectedNodeId = row.nodeId;
			selectRow( row.nodeId );
			// the row is one entity; the objects under it stay with hide, show and isolate
			if ( row.objectId ) {

				await run( object.select, { ids: [ row.objectId! ], mode } );
				await activate( row, row.objectId );

			} else if ( row.guid ) await activate( row );

		};

		const act = async ( row: SpatialRow, action: 'hide' | 'show' | 'isolate' ): Promise<void> => {

			expand( row, true );
			const ids = row.objectIds ?? [];
			if ( ! ids.length ) return;
			if ( action !== 'isolate' ) {

				await run( object.setHidden, { ids, hidden: action === 'hide' } );
				return;

			}

			state.fromPanel = true;
			state.selectedNodeId = row.nodeId;
			selectRow( row.nodeId );
			await run( object.isolate, { ids } );
			await activate( row, ids[ 0 ] );

		};

		const renderItem = ( row: SpatialRow, view: Hierarchy<SpatialRow>, depth?: number ): Control => {

			const item = view.defaultRenderItem( row, view, depth );
			if ( row.nodeId === state.selectedNodeId ) item.addClass( 'is-selected' );
			if ( row.kind === 'spatial' ) {

				item.dom.title = 'Click to select (Shift add, Ctrl remove)';
				const label = item.dom.querySelector( '.TreeView-label, .NavigationList-label' );
				if ( label && row.subtitle ) {

					const caption = document.createElement( 'span' );
					caption.className = 'Caption SpatialTree-type';
					caption.textContent = row.subtitle;
					label.insertAdjacentElement( 'afterend', caption );

				}

			}

			const ids = row.objectIds ?? [];
			if ( ! ids.length ) return item;
			const hidden = hiddenCount( ids, state.hidden );
			const eye = hidden === 0 ? actionButton( 'visibility', 'Hide', () => void act( row, 'hide' ) )
				: hidden === ids.length ? actionButton( 'visibility_off', 'Show', () => void act( row, 'show' ) )
					: actionButton( 'visibility', `Show all (${ hidden } of ${ ids.length } hidden)`, () => void act( row, 'show' ) );
			if ( hidden === ids.length ) item.addClass( 'is-hidden' );
			else if ( hidden ) item.addClass( 'is-partially-hidden' );
			eye.addClass( 'SpatialTree-eye' );
			const actions = actionsRow( actionButton( 'filter_center_focus', 'Isolate', () => void act( row, 'isolate' ) ), eye );
			const chevron = item.dom.querySelector( '.NavigationList-chevron' );
			if ( chevron ) item.dom.insertBefore( actions.dom, chevron );
			else item.add( actions );
			return item;

		};

		const options: HierarchyOptions<SpatialRow> = {
			getLabel: ( row ) => row.label,
			getChildren: ( row ) => ( row ? childrenOf( row ) : [] ),
			emptyMessage: '',
			onItemClick: ( row, _view, event ) => {

				if ( row.kind !== 'spatial' ) return;
				void selectFromPanel( row, event?.shiftKey ? 'add' : event?.ctrlKey || event?.metaKey ? 'remove' : 'set' );

			},
		};

		const tree = new TreeView<SpatialRow>( { ...options, getId: ( row ) => row.nodeId, expandRoot: true, renderItem } );
		tree.panel.addClass( 'SpatialTree' );
		const navigation = new NavigationList<SpatialRow>( {
			...options,
			getTitle: ( row ) => row.label || 'Spatial',
			autoNavigate: false,
			onNavigate: ( row ) => void ( navigation.emptyMessage = row?.subtitle || '' ),
			renderItem,
		} );
		navigation.panel.addClass( 'SpatialNav' );

		const treeMode = actionButton( 'account_tree', 'Tree view', () => setViewMode( 'tree' ) );
		const listMode = actionButton( 'view_list', 'Navigation list', () => setViewMode( 'list' ) );
		const viewBar = new StackPanel( { isVertical: false } ).addClass( 'SpatialNavigator-viewbar' ).gap( '0.15rem' ).setStyle( 'alignItems', [ 'center' ] ).add( treeMode, listMode );
		viewBar.dom.setAttribute( 'role', 'group' );
		viewBar.dom.setAttribute( 'aria-label', 'Spatial view' );
		const hiddenCaption = new Text( '' );
		const summary = new StackPanel( { isVertical: false } ).addClass( 'SpatialTree-summary' ).gap( '0.25rem' ).setStyle( 'alignItems', [ 'center' ] )
			.add( hiddenCaption, actionsRow( actionButton( 'visibility', 'Show all', () => void run( object.showAll ) ) ) );
		summary.dom.hidden = true;

		const paintChrome = (): void => {

			const listed = state.viewMode === 'list';
			treeMode.toggleClass( 'is-active', ! listed );
			listMode.toggleClass( 'is-active', listed );
			treeMode.dom.setAttribute( 'aria-pressed', String( ! listed ) );
			listMode.dom.setAttribute( 'aria-pressed', String( listed ) );
			tree.panel.dom.hidden = listed;
			navigation.panel.dom.hidden = ! listed;

		};

		const setViewMode = ( mode: 'tree' | 'list' ): void => {

			state.viewMode = mode;
			paintChrome();
			if ( mode === 'list' ) showSelectionInList();

		};

		const paintSummary = (): void => {

			const count = state.hidden.size;
			summary.dom.hidden = count === 0;
			hiddenCaption.setValue( `${ count } object${ count === 1 ? '' : 's' } hidden` );

		};

		const readGuids = async (): Promise<void> => {

			if ( ! project.engine?.viewer ) return;
			state.objectIdByGuid = new Map( ( await listObjects( project ) ).filter( ( row ) => row.guid && row.objectId > 0 ).map( ( row ) => [ row.guid, row.objectId ] ) );
			for ( const root of state.roots ) assignObjectIds( root, state.objectIdByGuid );
			tree.refresh();
			navigation.refresh();

		};

		const readHidden = async (): Promise<void> => {

			if ( ! project.engine?.viewer ) return;
			state.hidden = new Set( ( await listObjects( project, { hidden: true } ) ).map( ( row ) => row.objectId ) );
			paintSummary();

		};

		const paint = (): void => {

			if ( ! state.roots.length ) {

				tree.setData( null );
				navigation.setData( null );
				return;

			}

			tree.setData( state.roots );
			const root = navigationRoot( state.roots );
			navigation.emptyMessage = root.subtitle || '';
			navigation.setData( root );
			selectRow( state.selectedNodeId );

		};

		// Builds again the rows of the models in `modelIds`, or of every model.
		const rebuild = async ( modelIds: string[] | null ): Promise<void> => {

			state.ifc ??= await loadIfcLayer();
			const ifc = state.ifc;
			await readGuids();
			const models = project.current.models;
			state.roots = models.map( ( model ) => {

				const kept = state.rootByModelId.get( model.id );
				if ( kept && modelIds && ! modelIds.includes( model.id ) ) return kept;
				const file = liveFile( project, model.id );
				const name = project.saved.federation.models.find( ( entry ) => entry.id === model.id )?.displayName || model.name || `Model ${ model.id }`;
				const root = modelRow( model.id, name, file ? ifc.spatialTree( file ) : [] );
				assignObjectIds( root, state.objectIdByGuid );
				state.rootByModelId.set( model.id, root );
				return root;

			} );
			const ids = new Set( models.map( ( model ) => model.id ) );
			for ( const id of [ ...state.rootByModelId.keys() ] ) if ( ! ids.has( id ) ) state.rootByModelId.delete( id );
			await readHidden();
			paint();

		};

		// A model whose live file opened or changed is built again; a model that was drawn gets its object ids.
		const onModels = ( models: LoadedModel[], previous: LoadedModel[] = [] ): void => {

			if ( ! models.length ) {

				Object.assign( state, { roots: [], selectedNodeId: null, fromPanel: false } );
				state.rootByModelId.clear();
				state.objectIdByGuid.clear();
				state.hidden.clear();
				paintSummary();
				paint();
				return;

			}

			const before = new Map( previous.map( ( model ) => [ model.id, model ] ) );
			const changed = models.filter( ( model ) => {

				const old = before.get( model.id );
				return old?.live !== model.live || old?.revision !== model.revision || old?.name !== model.name;

			} );
			if ( changed.length || models.length !== previous.length ) void rebuild( changed.map( ( model ) => model.id ) );
			else if ( models.some( ( model ) => before.get( model.id )?.drawn !== model.drawn ) ) void readGuids();

		};

		const onActive = ( pick: Pick | null ): void => {

			if ( ! pick?.guid ) {

				if ( ! pick?.objectId ) {

					state.selectedNodeId = null;
					state.fromPanel = false;
					selectRow( null );

				}

				return;

			}

			if ( state.fromPanel ) {

				state.fromPanel = false;
				return;

			}

			const row = findRow( state.roots, ( item ) => item.guid === pick.guid );
			if ( ! row ) return;
			state.selectedNodeId = row.nodeId;
			selectRow( row.nodeId );

		};

		paintChrome();
		watch( ( p ) => p.current.models, onModels );
		watch( ( p ) => p.current.active, onActive );
		// visibility is saved; read the viewer once it shows it
		watch( ( p ) => p.saved.objects, () => void ( project.engine ? whenSettled( project.engine ) : Promise.resolve() ).then( async () => {

			await readHidden();
			tree.refresh();
			navigation.refresh();

		} ) );
		void rebuild( null );

		const views = new StackPanel( { isVertical: true } ).addClass( 'SpatialNavigator-views' ).add( tree.panel, navigation.panel );
		const root = new StackPanel( { isVertical: true } ).addClass( 'SpatialNavigator' ).gap( '0.5rem' ).add( viewBar, summary, views );
		return { root };

	},
} );
