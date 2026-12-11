// This file was generated with the assistance of an AI coding tool.
//
// The Spatial panel: the decomposition of each model as a tree or as a
// drill-down list. A item click selects that entity and shows its
// properties, as a pick in the viewer does; Shift adds, Ctrl removes.
// Hide, show and isolate act on every object under the item.

import { column, drillList, iconButton, row, text, tree } from '../gui.js';
import type { HierarchyOptions } from '../gui.js';
import { isolate, setHidden, showAll } from '../../object/visibility.js';
import { listObjects, select, setActive } from '../../object/selection.js';
import { loadIfcLayer } from '../../engine/access.js';
import { liveFile } from '../../engine/live.js';
import { whenSettled } from '../../engine/engine.js';
import type { LoadedModel, Pick } from '../../context/types.js';
import { definePanel } from '../plugins.js';
import { assignDrawn, findRow, hiddenCount, modelRow, navigationRoot, pathToRow, pendingRow, spatialRow } from './spatial-tree.js';
import type { SpatialRow } from './spatial-tree.js';

type IfcLayer = Awaited<ReturnType<typeof loadIfcLayer>>;

export default definePanel( {
	id: 'spatial',
	spec: { position: 'left', label: 'Spatial', icon: 'account_tree', title: 'Navigator' },
	mount( { context, run, watch } ) {

		const state = {
			ifc: null as IfcLayer | null,
			roots: [] as SpatialRow[],
			rootByModelId: new Map<string, SpatialRow>(),
			drawn: new Set<string>(),
			hidden: new Set<string>(),
			selectedNodeId: null as string | null,
			viewMode: 'tree' as 'tree' | 'list',
			// a selection made here is not followed back from the viewer
			fromPanel: false,
		};

		// A container reads its elements from the live file when it opens.
		const expand = ( item: SpatialRow, recursive: boolean ): void => {

			const file = item.modelId ? liveFile( context, item.modelId ) : null;
			if ( item.lazy && file && state.ifc && item.ifcId != null && item.modelId ) {

				item.lazy = false;
				item.children = [ ...item.children, ...state.ifc.spatialElements( file, item.ifcId ).map( ( node ) => spatialRow( node, item.modelId! ) ) ];
				assignDrawn( item, state.drawn );

			}

			if ( recursive ) for ( const child of item.children ) expand( child, true );

		};

		const childrenOf = ( item: SpatialRow ): SpatialRow[] => {

			if ( item.lazy ) {

				const open = spatial.expanded.has( item.nodeId ) || ( state.viewMode === 'list' && navigation.current === item );
				if ( open ) expand( item, false );
				else if ( ! item.children.length ) return [ pendingRow( item ) ];

			}

			return item.children;

		};

		const selectRow = ( nodeId: string | null ): void => {

			spatial.select( nodeId );
			navigation.select( nodeId );
			if ( state.viewMode === 'list' ) showSelectionInList();

		};

		// Opens the parent of the selected item, so that item is on screen.
		const showSelectionInList = (): void => {

			const top = state.roots.length ? navigationRoot( state.roots ) : null;
			const parents = pathToRow( top, state.selectedNodeId )?.slice( 0, - 1 ) ?? [];
			navigation.open( parents.length || ! top ? parents : [ top ] );

		};

		const activate = ( item: SpatialRow, guid = item.guid ): Promise<unknown> => ( guid ? run( setActive, {
			guid,
			modelId: item.modelId,
			...( guid === item.guid ? { type: item.ifcType, name: item.label } : {} ),
		} ) : Promise.resolve() );

		const selectFromPanel = async ( item: SpatialRow, mode: 'set' | 'add' | 'remove' ): Promise<void> => {

			state.fromPanel = true;
			state.selectedNodeId = item.nodeId;
			selectRow( item.nodeId );
			// the item is one entity; the objects under it stay with hide, show and isolate
			if ( item.drawn ) await run( select, [ item.guid! ], mode );
			await activate( item );

		};

		const act = async ( item: SpatialRow, action: 'hide' | 'show' | 'isolate' ): Promise<void> => {

			expand( item, true );
			const ids = item.guids ?? [];
			if ( ! ids.length ) return;
			if ( action !== 'isolate' ) {

				await run( setHidden, ids, action === 'hide' );
				return;

			}

			state.fromPanel = true;
			state.selectedNodeId = item.nodeId;
			selectRow( item.nodeId );
			await run( isolate, ids );
			await activate( item, ids[ 0 ] );

		};

		// Hide or show, and isolate, for a item with drawn objects under it. The
		// eye stays on screen while the item hides some of them.
		const actions = ( item: SpatialRow ): HTMLElement[] => {

			const ids = item.guids ?? [];
			if ( ! ids.length ) return [];
			const hidden = hiddenCount( ids, state.hidden );
			const eye = hidden === 0 ? iconButton( 'visibility', 'Hide', () => void act( item, 'hide' ) )
				: iconButton( hidden === ids.length ? 'visibility_off' : 'visibility', hidden === ids.length ? 'Show' : `Show all (${ hidden } of ${ ids.length } hidden)`, () => void act( item, 'show' ) );
			eye.classList.toggle( 'is-active', hidden > 0 );
			return [ iconButton( 'filter_center_focus', 'Isolate', () => void act( item, 'isolate' ) ), eye ];

		};

		const hiddenClass = ( item: SpatialRow ): string => {

			const ids = item.guids ?? [];
			const hidden = hiddenCount( ids, state.hidden );
			return ! hidden ? '' : hidden === ids.length ? 'is-hidden' : 'is-partially-hidden';

		};

		const options: HierarchyOptions<SpatialRow> = {
			id: ( item ) => item.nodeId,
			label: ( item ) => item.label,
			children: childrenOf,
			subtitle: ( item ) => ( item.kind === 'spatial' ? item.subtitle ?? '' : '' ),
			actions,
			rowClass: hiddenClass,
			emptyText: ( parent ) => parent?.subtitle ?? '',
			onClick: ( item, event ) => {

				if ( item.kind !== 'spatial' ) return;
				void selectFromPanel( item, event.shiftKey ? 'add' : event.ctrlKey || event.metaKey ? 'remove' : 'set' );

			},
		};

		const spatial = tree( options );
		spatial.classList.add( 'SpatialTree' );
		const navigation = drillList( { ...options, title: ( item ) => item.label || 'Spatial' } );

		const treeMode = iconButton( 'account_tree', 'Tree view', () => setViewMode( 'tree' ) );
		const listMode = iconButton( 'view_list', 'Navigation list', () => setViewMode( 'list' ) );
		const viewBar = row( treeMode, listMode );
		viewBar.classList.add( 'SpatialNavigator-viewbar' );
		Object.assign( viewBar, { role: 'group', ariaLabel: 'Spatial view' } );
		const hiddenCaption = text( '' );
		const summary = row( hiddenCaption, iconButton( 'visibility', 'Show all', () => void run( showAll ) ) );
		summary.classList.add( 'SpatialTree-summary' );
		summary.hidden = true;

		const paintChrome = (): void => {

			const listed = state.viewMode === 'list';
			treeMode.classList.toggle( 'is-active', ! listed );
			listMode.classList.toggle( 'is-active', listed );
			treeMode.ariaPressed = String( ! listed );
			listMode.ariaPressed = String( listed );
			spatial.hidden = listed;
			navigation.hidden = ! listed;

		};

		const setViewMode = ( mode: 'tree' | 'list' ): void => {

			state.viewMode = mode;
			paintChrome();
			if ( mode === 'list' ) showSelectionInList();

		};

		const paintSummary = (): void => {

			const count = state.hidden.size;
			summary.hidden = count === 0;
			hiddenCaption.textContent = `${ count } object${ count === 1 ? '' : 's' } hidden`;

		};

		const readGuids = async (): Promise<void> => {

			if ( ! context.engine?.viewer ) return;
			state.drawn = new Set( ( await listObjects( context ) ).map( ( item ) => item.guid ) );
			for ( const root of state.roots ) assignDrawn( root, state.drawn );
			spatial.refresh();
			navigation.refresh();

		};

		const readHidden = async (): Promise<void> => {

			if ( ! context.engine?.viewer ) return;
			state.hidden = new Set( ( await listObjects( context, { hidden: true } ) ).map( ( item ) => item.guid ) );
			paintSummary();

		};

		const paint = (): void => {

			spatial.setData( state.roots );
			navigation.setData( state.roots.length ? navigationRoot( state.roots ) : null );
			if ( state.roots.length ) selectRow( state.selectedNodeId );

		};

		// Builds again the rows of the models in `modelIds`, or of every model.
		const rebuild = async ( modelIds: string[] | null ): Promise<void> => {

			const models = context.models;
			// a model with no live file has no tree: the IFC layer loads with the first live file
			const ifc = models.some( ( model ) => liveFile( context, model.id ) ) ? state.ifc ??= await loadIfcLayer() : null;
			await readGuids();
			state.roots = models.map( ( model ) => {

				const kept = state.rootByModelId.get( model.id );
				if ( kept && modelIds && ! modelIds.includes( model.id ) ) return kept;
				const file = liveFile( context, model.id );
				const name = context.federation.models.find( ( entry ) => entry.id === model.id )?.displayName || model.name || `Model ${ model.id }`;
				const root = modelRow( model.id, name, file && ifc ? ifc.spatialTree( file ) : [] );
				assignDrawn( root, state.drawn );
				state.rootByModelId.set( model.id, root );
				return root;

			} );
			const ids = new Set( models.map( ( model ) => model.id ) );
			for ( const id of [ ...state.rootByModelId.keys() ] ) if ( ! ids.has( id ) ) state.rootByModelId.delete( id );
			await readHidden();
			paint();

		};

		// A model whose live file opened or changed is built again; a model that was drawn marks its rows drawn.
		const onModels = ( models: LoadedModel[], previous: LoadedModel[] = [] ): void => {

			if ( ! models.length ) {

				Object.assign( state, { roots: [], selectedNodeId: null, fromPanel: false } );
				state.rootByModelId.clear();
				state.drawn.clear();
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

			if ( ! pick ) {

				state.selectedNodeId = null;
				state.fromPanel = false;
				selectRow( null );
				return;

			}

			if ( state.fromPanel ) {

				state.fromPanel = false;
				return;

			}

			const found = findRow( state.roots, ( item ) => item.guid === pick.guid );
			if ( ! found ) return;
			state.selectedNodeId = found.nodeId;
			selectRow( found.nodeId );

		};

		paintChrome();
		watch( ( p ) => p.models, onModels );
		watch( ( p ) => p.active, onActive );
		// visibility is saved; read the viewer once it shows it
		watch( ( p ) => p.objects, () => void ( context.engine ? whenSettled( context.engine ) : Promise.resolve() ).then( async () => {

			await readHidden();
			spatial.refresh();
			navigation.refresh();

		} ) );
		void rebuild( null );

		const views = column( spatial, navigation );
		views.classList.add( 'SpatialNavigator-views' );
		const root = column( viewBar, summary, views );
		root.classList.add( 'SpatialNavigator' );
		return { root };

	},
} );
