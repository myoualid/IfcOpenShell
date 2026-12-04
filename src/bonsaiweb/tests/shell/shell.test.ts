// This file was generated with the assistance of an AI coding tool.
//
// The parts of the shell that need no browser: panel and plugin
// definitions, the data a plugin keeps, the ribbon a plugin adds, what a
// ribbon control sends, the edge where a failure is reported, the actions
// and what a drop carries. The gui itself is tested in the browser
// (tests/browser/ui).

import { afterEach, describe, expect, it, vi } from 'vitest';
import { addOperations, findOperation, run } from '../../src/catalog/index.js';
import { attachUndo } from '../../src/undo/index.js';
import { bonsaiError, createProject, isDirty, on, update } from '../../src/project/index.js';
import { markSaved } from '../../src/project/project.js';
import { projectFiles } from '../../src/storage/save.js';
import { createActions, runAction, saveOperation } from '../../src/shell/actions.js';
import { definePanel, definePlugin, pluginCurrent, pluginSaved, setPluginCurrent, setPluginSaved } from '../../src/shell/plugins.js';
import { collectDrop } from '../../src/shell/drop.js';
import { pointerMode, valueArgs, withPluginRibbons } from '../../src/shell/ribbon-config.js';
import { reportFailure, runFromUi } from '../../src/shell/report.js';
import type { RibbonConfig, Shell, UiConfig } from '../../src/shell/types.js';
import { scene } from '../helpers/scene.js';

afterEach( () => vi.restoreAllMocks() );

describe( 'definitions', () => {

	it( 'a panel and a plugin are frozen records with an id', () => {

		const panel = definePanel( { id: 'counts', spec: { position: 'right', label: 'Counts', icon: 'tag' }, mount: () => ( {} ) } );
		expect( Object.isFrozen( panel ) ).toBe( true );
		expect( () => definePanel( { id: '', mount: () => ( {} ) } ) ).toThrow( /id/ );
		const plugin = definePlugin( { id: 'counts', name: 'Counts', saved: { version: 1, initial: { n: 0 } } } );
		expect( Object.isFrozen( plugin ) ).toBe( true );
		expect( () => definePlugin( { id: 'Not An Id' } ) ).toThrow( /id/ );

	} );

} );

describe( 'the data of a plugin', () => {

	const counts = definePlugin( { id: 'counts', saved: { version: 2, initial: { n: 0 } } } );

	it( 'is saved in the project file, by version, and is undone like any change', () => {

		const project = createProject();
		attachUndo( project );
		markSaved( project );
		expect( pluginSaved( project, counts ) ).toEqual( { n: 0 } );
		setPluginSaved( project, counts, { n: 3 } );
		expect( pluginSaved( project, counts ) ).toEqual( { n: 3 } );
		expect( project.saved.plugins.counts ).toEqual( { version: 2, data: { n: 3 } } );
		expect( isDirty( project ) ).toBe( true );
		// the .bonsaiweb.json keeps it; the .ifcfed does not change
		const json = projectFiles( project ).files.find( ( file ) => file.name.endsWith( '.bonsaiweb.json' ) )!;
		expect( JSON.parse( new TextDecoder().decode( json.data ) ).plugins.counts ).toEqual( { version: 2, data: { n: 3 } } );
		// another version of the plugin starts again from its initial data
		expect( pluginSaved( project, definePlugin( { id: 'counts', saved: { version: 3, initial: { n: - 1 } } } ) ) ).toEqual( { n: - 1 } );

	} );

	it( 'keeps its working state in current, which is never saved', () => {

		const project = createProject();
		expect( pluginCurrent( project, counts, { open: false } ) ).toEqual( { open: false } );
		const revision = project.revision;
		setPluginCurrent( project, counts, { open: true } );
		expect( pluginCurrent( project, counts, { open: false } ) ).toEqual( { open: true } );
		expect( project.revision ).toBe( revision );

	} );

} );

describe( 'the ribbon of a plugin', () => {

	const ui: UiConfig = { WorldComponent: { id: 'World', children: [ { id: 'Bar', type: 'RibbonBar', children: [] } ] }, layout: {} };
	const ribbon: RibbonConfig = { workModes: [ { id: 'Project', name: 'Project' } ], defaultWorkMode: 'Project', buttons: [] };

	it( 'adds its groups to the ribbon bar and its work modes once', async () => {

		const project = createProject();
		const counts = definePlugin( { id: 'counts', name: 'Counts', ribbon: { tab: 'Review', tabName: 'Reviews', group: 'Counts', buttons: [ { operation: 'view.fitAll', icon: 'tag' }, { panel: 'counts' } ] } } );
		const more = definePlugin( { id: 'more', ribbon: { tab: 'Review', groups: [ { name: 'A', buttons: [ { action: 'save' } ] }, { name: 'B', tab: 'Project', buttons: [] } ] } } );
		const merged = await withPluginRibbons( project, ui, ribbon, [ counts, more ] );
		expect( merged.ribbon.workModes ).toEqual( [ { id: 'Project', name: 'Project' }, { id: 'Review', name: 'Reviews' } ] );
		const groups = merged.ribbon.buttons;
		expect( groups.map( ( group ) => [ group.id, group.name, group.workMode ] ) ).toEqual( [
			[ 'RG_plugin_counts_0', 'Counts', 'Review' ],
			[ 'RG_plugin_more_0', 'A', 'Review' ],
			[ 'RG_plugin_more_1', 'B', 'Project' ],
		] );
		// a button with no label takes the operation's
		expect( groups[ 0 ]!.children.map( ( item ) => [ item.id, item.name, item.icon ] ) ).toEqual( [
			[ 'RB_plugin_counts_0_0', 'Fit All', 'tag' ],
			[ 'RB_plugin_counts_0_1', 'counts', 'extension' ],
		] );
		expect( merged.ui.WorldComponent.children![ 0 ]!.children ).toEqual( groups );
		// no plugin ribbon: the same configuration
		expect( await withPluginRibbons( project, ui, ribbon, [ definePlugin( { id: 'quiet' } ) ] ) ).toEqual( { ui, ribbon } );

	} );

} );

describe( 'a ribbon control', () => {

	it( 'sends its value as the first parameter, or as `param`', async () => {

		const project = createProject();
		const operation = ( await findOperation( project, 'view.setOverlay' ) )!;
		expect( valueArgs( operation, { id: 'x', type: 'Checkbox', operation: 'view.setOverlay' }, true ) ).toEqual( { grid: true } );
		expect( valueArgs( operation, { id: 'x', type: 'Checkbox', param: 'originAxes', args: { grid: false } }, true ) ).toEqual( { grid: false, originAxes: true } );
		expect( valueArgs( operation, { id: 'x', type: 'Checkbox', param: 'fog', value: ( on ) => ( { enabled: on } ) }, true ) ).toEqual( { fog: { enabled: true } } );

	} );

	it( 'shows what a click does: a measure mode, fly or select', () => {

		const { current } = createProject();
		expect( pointerMode( current ) ).toBe( 'select' );
		expect( pointerMode( { ...current, viewerFlags: { fly: true } } ) ).toBe( 'fly' );
		expect( pointerMode( { ...current, viewerFlags: { fly: true }, measure: { mode: 'length', points: [], normals: [], volume: null } } ) ).toBe( 'measure.length' );

	} );

} );

describe( 'the edge for failures', () => {

	it( 'reports a refusal in the error signal and the console stays quiet', async () => {

		const project = createProject();
		const errors: string[] = [];
		on( project, 'error', ( { message } ) => errors.push( message ) );
		const console = vi.spyOn( globalThis.console, 'error' ).mockImplementation( () => {} );
		// nothing is measured: measure.undoPoint is refused
		expect( await runFromUi( project, 'measure.undoPoint' ) ).toBeUndefined();
		expect( errors ).toEqual( [ 'the viewer is not ready' ] );
		expect( console ).not.toHaveBeenCalled();
		reportFailure( project, 'drop', new Error( 'disk on fire' ) );
		expect( errors.at( - 1 ) ).toBe( 'disk on fire' );
		expect( console ).toHaveBeenCalledTimes( 1 );
		// a cancel says nothing
		reportFailure( project, 'drop', bonsaiError( 'ABORTED', 'cancelled' ) );
		expect( errors ).toHaveLength( 2 );

	} );

} );

describe( 'the actions', () => {

	// A shell with what the actions read: a project, a storage and a dialog.
	function shellOf( project: ReturnType<typeof createProject>, storage: Shell[ 'storage' ] = null ): Shell {

		const shell = { project, storage, panels: new Map(), actions: new Map() } as unknown as Shell;
		shell.actions = createActions( shell );
		return shell;

	}

	it( 'saves to the storage of the page and opens what it reads', async () => {

		const { project } = await scene();
		const written: string[] = [];
		const storage = { name: 'memory', write: async ( { filename }: { filename: string } ) => Boolean( written.push( filename ) ), read: async () => null };
		const shell = shellOf( project, storage );
		update( project, ( draft ) => {

			draft.saved.federation.name = 'House';

		} );
		expect( isDirty( project ) ).toBe( true );
		await runAction( shell, 'save' );
		expect( written ).toEqual( [ 'House.zip' ] );
		expect( isDirty( project ) ).toBe( false );
		// nothing read: nothing opened
		expect( await runAction( shell, 'open' ) ).toBeUndefined();

	} );

	it( 'undoes with the undo of the project, and does nothing without one', async () => {

		const project = createProject();
		const shell = shellOf( project );
		expect( await runAction( shell, 'undo' ) ).toBe( null );
		attachUndo( project );
		update( project, ( draft ) => {

			draft.saved.federation.name = 'B';

		} );
		expect( await runAction( shell, 'undo' ) ).toBe( 'change' );
		expect( project.saved.federation.name ).not.toBe( 'B' );
		expect( await runAction( shell, 'redo' ) ).toBe( 'change' );
		expect( project.saved.federation.name ).toBe( 'B' );

	} );

	it( 'asks before New drops unsaved work, and reports a failure', async () => {

		const { project } = await scene();
		const shell = shellOf( project );
		update( project, ( draft ) => {

			draft.saved.federation.name = 'Unsaved';

		} );
		const confirm = vi.fn( () => false );
		vi.stubGlobal( 'confirm', confirm );
		await runAction( shell, 'new' );
		expect( confirm ).toHaveBeenCalledTimes( 1 );
		expect( project.current.models ).toHaveLength( 1 );
		confirm.mockReturnValue( true );
		await runAction( shell, 'new' );
		expect( project.current.models ).toHaveLength( 0 );
		vi.unstubAllGlobals();

		const errors: string[] = [];
		on( project, 'error', ( { message } ) => errors.push( message ) );
		shell.actions.set( 'boom', () => {

			throw bonsaiError( 'NOT_ALLOWED', 'not now' );

		} );
		expect( await runAction( shell, 'boom' ) ).toBeUndefined();
		expect( errors ).toEqual( [ 'not now' ] );
		await expect( runAction( shell, 'nothing' ) ).rejects.toThrow( /unknown action/ );

	} );

	it( 'project.save writes to the storage of the page, which adds it', async () => {

		const { project } = await scene();
		const written: string[] = [];
		const storage = { name: 'memory', write: async ( { filename }: { filename: string } ) => Boolean( written.push( filename ) ), read: async () => null };
		expect( await findOperation( project, 'project.save' ) ).toBe( null );
		update( project, ( draft ) => {

			draft.saved.federation.name = 'House';

		} );
		const remove = addOperations( project, [ saveOperation( storage ) ] );
		// the fake viewer drew the model with no .ifcview: a warning, still saved
		expect( await run( project, 'project.save' ) ).toMatchObject( { filename: 'House.zip' } );
		expect( written ).toEqual( [ 'House.zip' ] );
		remove();
		expect( await findOperation( project, 'project.save' ) ).toBe( null );

	} );

} );

describe( 'a drop', () => {

	const file = ( name: string ): File => new File( [ name ], name );

	// A folder entry of the Drag and Drop API, holding these files.
	function folder( name: string, children: Array<ReturnType<typeof entry>> ) {

		return {
			isFile: false,
			isDirectory: true,
			name,
			createReader() {

				const batches = [ children, []];
				return { readEntries: ( done: ( batch: unknown[] ) => void ) => done( batches.shift() ?? [] ) };

			},
		};

	}

	function entry( name: string ) {

		return { isFile: true, isDirectory: false, name, file: ( done: ( file: File ) => void ) => done( file( name ) ) };

	}

	const transfer = ( entries: unknown[], extra: Record<string, unknown> = {} ) => ( {
		items: entries.map( ( item ) => ( { webkitGetAsEntry: () => item } ) ),
		files: [],
		getData: () => '',
		...extra,
	} ) as unknown as DataTransfer;

	it( 'of one file is a model; of several, the models among them', async () => {

		expect( ( await collectDrop( transfer( [ entry( 'a.ifc' ) ] ) ) )?.file?.name ).toBe( 'a.ifc' );
		const payload = await collectDrop( transfer( [ entry( 'a.ifc' ), entry( 'notes.txt' ), entry( 'b.ifcview' ) ] ) );
		expect( payload?.files?.map( ( item ) => item.name ) ).toEqual( [ 'a.ifc', 'b.ifcview' ] );

	} );

	it( 'of a folder with a federation is a project', async () => {

		const payload = await collectDrop( transfer( [ folder( 'House', [ entry( 'House.ifcfed' ), entry( 'a.ifc' ) ] ) ] ) );
		expect( payload?.label ).toBe( 'House.ifcfed' );
		expect( payload?.entries?.map( ( row ) => row.path ) ).toEqual( [ 'House/House.ifcfed', 'House/a.ifc' ] );

	} );

	it( 'of a plugin drag type is what the plugin reads from it', async () => {

		const types: Array<[ string, ( text: string ) => { row: string } | null ]> = [[ 'application/x-row', ( text ) => ( { row: text } ) ]];
		const payload = await collectDrop( transfer( [], { getData: ( type: string ) => ( type === 'application/x-row' ? 'r1' : '' ) } ), types );
		expect( payload ).toEqual( { row: 'r1' } );
		expect( await collectDrop( null ) ).toBe( null );

	} );

} );
