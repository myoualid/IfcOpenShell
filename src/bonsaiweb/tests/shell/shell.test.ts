// This file was generated with the assistance of an AI coding tool.
//
// The parts of the shell that need no browser: the data a plugin keeps,
// the ribbon a plugin adds, what a ribbon control sends, the edge where a
// failure is reported, the actions and what a drop carries. The gui itself is tested in the browser
// (tests/browser/ui).

import { afterEach, describe, expect, it, vi } from 'vitest';
import { attachUndo } from '../../src/undo/index.js';
import { bonsaiError, createContext, isDirty, on, update } from '../../src/context/index.js';
import { markSaved } from '../../src/context/context.js';
import { contextFiles } from '../../src/storage/save.js';
import { createActions, runAction } from '../../src/shell/actions.js';
import { definePlugin, pluginData, setPluginData } from '../../src/shell/plugins.js';
import { collectDrop } from '../../src/shell/drop.js';
import { withPluginRibbons } from '../../src/shell/ribbon-config.js';
import { reportFailure, runFromUi } from '../../src/shell/report.js';
import type { RibbonConfig, Shell, UiConfig } from '../../src/shell/types.js';
import { fitAll } from '../../src/view/camera.js';
import { undoMeasurePoint } from '../../src/view/measure.js';
import { scene } from '../helpers/scene.js';

afterEach( () => vi.restoreAllMocks() );

describe( 'the data of a plugin', () => {

	const counts = definePlugin( { id: 'counts', data: { version: 2, initial: { n: 0 } } } );

	it( 'is saved in the context file, by version, and is undone like any change', () => {

		const context = createContext();
		attachUndo( context );
		markSaved( context );
		expect( pluginData( context, counts ) ).toEqual( { n: 0 } );
		setPluginData( context, counts, { n: 3 } );
		expect( pluginData( context, counts ) ).toEqual( { n: 3 } );
		expect( context.plugins.counts ).toEqual( { version: 2, data: { n: 3 } } );
		expect( isDirty( context ) ).toBe( true );
		// the .bonsaiweb.json keeps it; the .ifcfed does not change
		const json = contextFiles( context ).files.find( ( file ) => file.name.endsWith( '.bonsaiweb.json' ) )!;
		expect( JSON.parse( new TextDecoder().decode( json.data ) ).plugins.counts ).toEqual( { version: 2, data: { n: 3 } } );
		// another version of the plugin starts again from its initial data
		expect( pluginData( context, definePlugin( { id: 'counts', data: { version: 3, initial: { n: - 1 } } } ) ) ).toEqual( { n: - 1 } );

	} );

} );

describe( 'the ribbon of a plugin', () => {

	const ui: UiConfig = { WorldComponent: { id: 'World', children: [ { id: 'Bar', type: 'RibbonBar', children: [] } ] }, layout: {} };
	const ribbon: RibbonConfig = { workModes: [ { id: 'Federation', name: 'Federation' } ], defaultWorkMode: 'Federation', buttons: [] };

	it( 'adds its groups to the ribbon bar and its work modes once', () => {

		const counts = definePlugin( { id: 'counts', name: 'Counts', ribbon: { tab: 'Review', tabName: 'Reviews', group: 'Counts', buttons: [ { operation: fitAll, icon: 'tag' }, { panel: 'counts' } ] } } );
		const more = definePlugin( { id: 'more', ribbon: { tab: 'Review', groups: [ { name: 'A', buttons: [ { action: 'save' } ] }, { name: 'B', tab: 'Federation', buttons: [] } ] } } );
		const merged = withPluginRibbons( ui, ribbon, [ counts, more ] );
		expect( merged.ribbon.workModes ).toEqual( [ { id: 'Federation', name: 'Federation' }, { id: 'Review', name: 'Reviews' } ] );
		const groups = merged.ribbon.buttons;
		expect( groups.map( ( group ) => [ group.id, group.name, group.workMode ] ) ).toEqual( [
			[ 'RG_plugin_counts_0', 'Counts', 'Review' ],
			[ 'RG_plugin_more_0', 'A', 'Review' ],
			[ 'RG_plugin_more_1', 'B', 'Federation' ],
		] );
		// a button with no label takes its operation's, panel's or action's name
		expect( groups[ 0 ]!.children.map( ( item ) => [ item.id, item.name, item.icon ] ) ).toEqual( [
			[ 'RB_plugin_counts_0_0', 'Fit All', 'tag' ],
			[ 'RB_plugin_counts_0_1', 'counts', 'extension' ],
		] );
		expect( merged.ui.WorldComponent.children![ 0 ]!.children ).toEqual( groups );
		// no plugin ribbon: the same configuration
		expect( withPluginRibbons( ui, ribbon, [ definePlugin( { id: 'quiet' } ) ] ) ).toEqual( { ui, ribbon } );

	} );

} );


describe( 'the edge for failures', () => {

	it( 'reports a refusal in the error signal and the console stays quiet', async () => {

		const context = createContext();
		const errors: string[] = [];
		on( context, 'error', ( { message } ) => errors.push( message ) );
		const console = vi.spyOn( globalThis.console, 'error' ).mockImplementation( () => {} );
		// no viewer: measure.undoPoint is refused
		expect( await runFromUi( context, undoMeasurePoint ) ).toBeUndefined();
		expect( errors ).toEqual( [ 'the viewer is not ready' ] );
		expect( console ).not.toHaveBeenCalled();
		reportFailure( context, 'drop', new Error( 'disk on fire' ) );
		expect( errors.at( - 1 ) ).toBe( 'disk on fire' );
		expect( console ).toHaveBeenCalledTimes( 1 );
		// a cancel says nothing
		reportFailure( context, 'drop', bonsaiError( 'ABORTED', 'cancelled' ) );
		expect( errors ).toHaveLength( 2 );

	} );

} );

describe( 'the actions', () => {

	// A shell with what the actions read: a context, a storage and a dialog.
	function shellOf( context: ReturnType<typeof createContext>, storage: Shell[ 'storage' ] = null ): Shell {

		const shell = { context, storage, panels: new Map(), actions: new Map() } as unknown as Shell;
		shell.actions = createActions( shell );
		return shell;

	}

	it( 'saves to the storage of the page and opens what it reads', async () => {

		const { context } = await scene();
		const written: string[] = [];
		const storage = { name: 'memory', write: async ( { filename }: { filename: string } ) => Boolean( written.push( filename ) ), read: async () => null };
		const shell = shellOf( context, storage );
		update( context, ( draft ) => {

			draft.federation.name = 'House';

		} );
		expect( isDirty( context ) ).toBe( true );
		await runAction( shell, 'save' );
		expect( written ).toEqual( [ 'House.zip' ] );
		expect( isDirty( context ) ).toBe( false );
		// nothing read: nothing opened
		expect( await runAction( shell, 'open' ) ).toBeUndefined();

	} );

	it( 'undoes with the undo of the context, and does nothing without one', async () => {

		const context = createContext();
		const shell = shellOf( context );
		expect( await runAction( shell, 'undo' ) ).toBe( null );
		attachUndo( context );
		update( context, ( draft ) => {

			draft.federation.name = 'B';

		} );
		expect( await runAction( shell, 'undo' ) ).toBe( 'change' );
		expect( context.federation.name ).not.toBe( 'B' );
		expect( await runAction( shell, 'redo' ) ).toBe( 'change' );
		expect( context.federation.name ).toBe( 'B' );

	} );

	it( 'asks before New drops unsaved work, and reports a failure', async () => {

		const { context } = await scene();
		const shell = shellOf( context );
		update( context, ( draft ) => {

			draft.federation.name = 'Unsaved';

		} );
		const confirm = vi.fn( () => false );
		vi.stubGlobal( 'confirm', confirm );
		await runAction( shell, 'new' );
		expect( confirm ).toHaveBeenCalledTimes( 1 );
		expect( context.models ).toHaveLength( 1 );
		confirm.mockReturnValue( true );
		await runAction( shell, 'new' );
		expect( context.models ).toHaveLength( 0 );
		vi.unstubAllGlobals();

		const errors: string[] = [];
		on( context, 'error', ( { message } ) => errors.push( message ) );
		shell.actions.set( 'boom', () => {

			throw bonsaiError( 'NOT_ALLOWED', 'not now' );

		} );
		expect( await runAction( shell, 'boom' ) ).toBeUndefined();
		expect( errors ).toEqual( [ 'not now' ] );
		await expect( runAction( shell, 'nothing' ) ).rejects.toThrow( /unknown action/ );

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

	it( 'of a folder with a federation is a context', async () => {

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
