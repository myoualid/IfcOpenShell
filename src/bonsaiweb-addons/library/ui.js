// This file was generated with the assistance of an AI coding tool.
//
// Library editor panels for the Shell's Library work mode:
//
//   library-browser-panel  (left)   open / save / import, the sandbox banner,
//                                   types, profiles, materials, sets, library
//   library-editor-panel   (right)  the selected type, profile, material or set
//   library-report-panel   (bottom) checks and library comparisons
//
// Panels only call library.* commands and read the library of the session
// (bonsai.tool.Library.library()), so a page with its own UI can do
// what they do.

import { StackPanel } from '@aeco-dev/gui';

import { operatorId, run as runCommand } from './core/commands.js';
import { CONTEXT_KEYS, PROFILE_CLASSES, CATALOGUE } from './core/index.js';
import { libraryOf } from './Library.js';
import { download, pickFile } from '@aeco-dev/bonsaiweb';
import { h } from '../shared/dom.js';
import { ensureStyles, fmt, hexColour, parsePoints, parseValue, parseVector, readFileText, rgbColour, svg } from './dom.js';
import { Panel } from '@aeco-dev/bonsaiweb/full';

// --- Calling commands ---------------------------------------------------------------

const commandId = ( name ) => `library.${ name[ 0 ].toLowerCase() }${ name.slice( 1 ) }`;

// The library commands of one session, for one panel. A message goes to the
// browser panel's message line when it is there.
function libraryApi( bonsai, shell ) {

	const api = {
		notify: ( message ) => {

			const browser = shell?.panels.get( 'library-browser' );
			if ( browser?.showMessage ) browser.showMessage( message );
			else console.warn( message );

		},
		get library() {

			return libraryOf( bonsai );

		},
		// A library command (core/commands.js), by its own name: 'layer.edit'.
		// A refusal or an error shows as a notice and resolves undefined.
		async call( command, args = {} ) {

			try {

				return await bonsai.ops.run( commandId( operatorId( command ) ), { args } );

			} catch ( error ) {

				if ( error.name !== 'AbortError' ) api.notify( error.message || `${ command } did not run` );
				return undefined;

			}

		},
		// A session command: 'EditType', 'Finish', … with its arguments in order.
		async session( name, ...args ) {

			const id = commandId( name );
			const params = bonsai.ops.get( id )?.params ?? [];
			const named = Object.fromEntries( params.map( ( param, index ) => [ param.name, args[ index ] ] ).filter( ( [ , value ] ) => value !== undefined ) );
			try {

				return await bonsai.ops.run( id, named );

			} catch ( error ) {

				if ( error.name !== 'AbortError' && error.message ) api.notify( error.message );
				return undefined;

			}

		},
		// Commands that need a file pick one first.
		async withFile( name, accept ) {

			const file = await pickFile( accept );
			return file ? api.session( name, file ) : undefined;

		},
		can: ( name ) => bonsai.ops.poll( commandId( name ) ),
		// Reading commands run synchronously on the document: no history, no event.
		read( command, args = {} ) {

			const doc = libraryOf( bonsai ).active();
			if ( ! doc ) return null;
			try {

				return runCommand( doc.file, command, args );

			} catch ( error ) {

				api.notify( error.message );
				return null;

			}

		},
	};
	return api;

}

// The ribbon's file commands pick the file first.
export function setup( shell ) {

	const api = libraryApi( shell.bonsai, shell );
	shell.actions.add( 'library.open', () => api.withFile( 'Open', '.ifc' ) );
	shell.actions.add( 'library.import', () => api.withFile( 'Import', '.ifc' ) );
	shell.actions.add( 'library.compare', () => api.withFile( 'Compare', '.ifc' ) );
	shell.actions.add( 'library.importEquipment', () => api.withFile( 'ImportEquipment', '.json' ) );

}

const TYPE_CLASSES = [ 'IfcWallType', 'IfcSlabType', 'IfcRoofType', 'IfcBeamType', 'IfcColumnType', 'IfcMemberType', 'IfcPlateType', 'IfcDoorType', 'IfcWindowType', 'IfcStairType', 'IfcRailingType', 'IfcCoveringType', 'IfcFurnitureType', 'IfcFootingType', 'IfcPileType', 'IfcBuildingElementProxyType', 'IfcFlowTerminalType', 'IfcDuctSegmentType', 'IfcPipeSegmentType', 'IfcSanitaryTerminalType', 'IfcLightFixtureType', 'IfcTransportElementType' ];
const ITEM_KINDS = [ 'box', 'cylinder', 'extrusion', 'revolution', 'sweptDisk', 'sweep', 'mapped', 'mesh', 'curve' ];
const short = ( cls ) => String( cls ?? '' ).replace( /^Ifc/, '' ).replace( /Type$/, '' );

// --- Browser (left) ----------------------------------------------------------------

class LibraryBrowserPanelUI extends Panel {

	static id = 'library-browser';

	static spec = {
		group: 'library',
		position: 'left',
		id: 'library-browser-panel',
		label: 'Library',
		icon: 'category',
		title: 'Library',
		autoShow: false,
	};

	constructor( options ) {

		super( options );
		this.api = libraryApi( this.bonsai, this.shell );

		ensureStyles();
		this.tab = 'types';
		this.filter = '';
		this.adding = null;
		this.body = h( 'div', { class: 'lib' } );
		this.root = new StackPanel( { isVertical: true } );
		this.root.dom.append( this.body );
		this.message = h( 'div', { class: 'lib-error' } );
		this.showMessage = ( text ) => {

			this.message.textContent = text;
			clearTimeout( this.messageTimer );
			this.messageTimer = setTimeout( () => ( this.message.textContent = '' ), 8000 );

		};

		const library = ( state ) => state.session.plugins.library ?? {};
		// A library was opened: bring both library panels forward.
		this.watch( ( state ) => library( state ).document, ( doc ) => {

			if ( ! doc ) return;
			this.shell?.panels.toggle( LibraryBrowserPanelUI.spec.id, true );
			this.shell?.panels.toggle( LibraryEditorPanelUI.spec.id, true );

		} );
		this.watch( library, () => this.schedule() );
		this.watch( ( state ) => state.session.history, () => this.schedule() );
		this.watch( ( state ) => state.session.active, () => this.pick() );
		this.render();

	}

	// One render for the changes of one turn.
	schedule() {

		if ( this.pending ) return;
		this.pending = true;
		queueMicrotask( () => {

			this.pending = false;
			this.render();

		} );

	}

	pick() {

		const entity = this.api.library.entityForPick();
		if ( ! entity ) return;
		const kind = entity.isA( 'IfcTypeObject' ) ? 'type' : null;
		if ( kind ) this.run( 'library.select', { kind, id: entity.id() } );

	}

	render() {

		const doc = this.api.library.document;
		const sandbox = this.api.library.sandbox;
		const toolbar = h( 'div', { class: 'lib-row' },
			h( 'button', { title: 'New empty library', onclick: () => this.api.session( 'New' ) }, 'New' ),
			h( 'button', { title: 'Edit the types of the model in the viewer', onclick: () => this.api.session( 'FromModel' ) }, 'From model' ),
			h( 'button', { title: 'Open a library .ifc', onclick: () => this.api.withFile( 'Open', '.ifc' ) }, 'Open' ),
			h( 'button', { disabled: ! doc, title: 'Download the library .ifc', onclick: () => this.api.session( 'Save' ) }, 'Save' ),
			// One history for the session: library edits undo with everything else.
			h( 'button', { class: 'icon', disabled: ! this.bonsai.state.get().session.history.undo, title: 'Undo (Ctrl+Z)', onclick: () => this.run( 'history.undo' ) }, '↶' ),
			h( 'button', { class: 'icon', disabled: ! this.bonsai.state.get().session.history.redo, title: 'Redo (Ctrl+Shift+Z)', onclick: () => this.run( 'history.redo' ) }, '↷' ),
		);
		const parts = [ toolbar, this.message ];
		if ( ! doc ) {

			parts.push( h( 'div', { class: 'lib-empty' }, 'No library open. Start a new one, edit the types of the open model, or open a library .ifc.' ) );
			this.body.replaceChildren( ...parts );
			return;

		}

		parts.push( h( 'div', { class: 'muted' }, `${ doc.name }${ doc.dirty ? ' • modified' : '' }` ) );
		if ( sandbox ) {

			const type = this.api.read( 'type.describe', { type: sandbox.typeId } );
			parts.push( h( 'div', { class: 'lib-banner' },
				h( 'div', {}, 'Editing ', h( 'b', {}, type?.name ?? 'type' ), ' on its own' ),
				h( 'div', { class: 'lib-row' },
					h( 'button', { class: 'primary', title: 'Replace the original type; its occurrences follow', onclick: () => this.api.session( 'Finish', { mode: 'replace' } ) }, 'Load into library' ),
					h( 'button', { title: 'Keep the original and add this as a new type', onclick: () => this.api.session( 'Finish', { mode: 'new' } ) }, 'Load as new type' ),
					h( 'button', { class: 'danger', onclick: () => this.api.session( 'Cancel' ) }, 'Discard' ),
				),
			) );

		}

		const tabs = [[ 'types', 'Types' ], [ 'profiles', 'Profiles' ], [ 'materials', 'Materials' ], [ 'sets', 'Sets' ], [ 'more', 'Library' ]];
		parts.push( h( 'div', { class: 'lib-tabs' }, tabs.map( ( [ id, label ] ) => h( 'button', { class: this.tab === id ? 'on' : '', onclick: () => {

			this.tab = id;
			this.adding = null;
			this.render();

		} }, label ) ) ) );
		if ( this.tab !== 'more' ) {

			const search = h( 'input', { type: 'search', placeholder: 'Filter', value: this.filter, class: 'grow', oninput: ( e ) => {

				this.filter = e.target.value;
				this.renderList( list );

			} } );
			parts.push( h( 'div', { class: 'lib-row' }, search, h( 'button', { onclick: () => {

				this.adding = this.adding ? null : this.tab;
				this.render();

			} }, this.adding ? 'Close' : '+ Add' ) ) );
			if ( this.adding ) parts.push( this.addForm() );

		}

		const list = h( 'div', { class: 'lib-list' } );
		parts.push( list );
		this.body.replaceChildren( ...parts );
		this.renderList( list );

	}

	renderList( list ) {

		const text = this.filter.trim().toLowerCase();
		const match = ( ...values ) => ! text || values.some( ( v ) => String( v ?? '' ).toLowerCase().includes( text ) );
		const selected = this.api.library.state.selection;
		const row = ( kind, entry, ...content ) => h( 'div', {
			class: `lib-item${ selected?.kind === kind && selected.id === entry.id ? ' on' : '' }`,
			onclick: () => this.run( 'library.select', { kind, id: entry.id } ),
			ondblclick: kind === 'type' && ! this.api.library.sandbox ? () => this.api.session( 'EditType', entry.id ) : null,
			title: kind === 'type' && ! this.api.library.sandbox ? 'Double-click to edit this type on its own' : '',
		}, ...content );
		const items = [];
		if ( this.tab === 'types' ) {

			const types = ( this.api.read( 'types.list' ) ?? [] ).filter( ( t ) => match( t.name, t.type, t.predefinedType ) );
			const groups = new Map();
			for ( const t of types ) ( groups.get( t.type ) ?? groups.set( t.type, [] ).get( t.type ) ).push( t );
			for ( const [ cls, entries ] of [ ...groups ].sort( ( a, b ) => a[ 0 ].localeCompare( b[ 0 ] ) ) ) {

				items.push( h( 'div', { class: 'lib-group' }, `${ short( cls ) } (${ entries.length })` ) );
				for ( const t of entries.sort( ( a, b ) => String( a.name ).localeCompare( String( b.name ) ) ) ) {

					items.push( row( 'type', t,
						h( 'span', { class: 'name' }, t.name ?? `#${ t.id }` ),
						t.parametric ? h( 'span', { class: 'lib-badge p', title: 'Parametric' }, 'P' ) : null,
						! t.hasGeometry ? h( 'span', { class: 'lib-badge', title: 'No geometry' }, '∅' ) : null,
						h( 'span', { class: 'meta', title: 'Occurrences' }, t.occurrences || '' ),
					) );

				}

			}

		} else if ( this.tab === 'profiles' ) {

			for ( const p of ( this.api.read( 'profiles.list' ) ?? [] ).filter( ( x ) => match( x.name, x.type ) ) ) {

				items.push( row( 'profile', p, h( 'span', { class: 'name' }, p.name ?? `(unnamed #${ p.id })` ), h( 'span', { class: 'meta' }, short( p.type ).replace( /ProfileDef$/, '' ) ), h( 'span', { class: 'meta', title: 'Users' }, p.users ) ) );

			}

		} else if ( this.tab === 'materials' ) {

			for ( const m of ( this.api.read( 'materials.list' ) ?? [] ).filter( ( x ) => match( x.name, x.category ) ) ) {

				items.push( row( 'material', m, h( 'span', { class: 'lib-swatch', style: { background: m.colour ? hexColour( m.colour.colour ) : 'transparent' } } ), h( 'span', { class: 'name' }, m.name ), h( 'span', { class: 'meta' }, m.category ?? '' ) ) );

			}

		} else if ( this.tab === 'sets' ) {

			for ( const s of ( this.api.read( 'sets.list' ) ?? [] ).filter( ( x ) => match( x.name, x.type ) ) ) {

				items.push( row( 'set', s, h( 'span', { class: 'name' }, s.name ?? `#${ s.id }` ), h( 'span', { class: 'meta' }, short( s.type ).replace( /^Material/, '' ) ), s.totalThickness != null ? h( 'span', { class: 'meta' }, fmt( s.totalThickness, 3 ) ) : null ) );

			}

		} else items.push( this.libraryTab() );

		if ( ! items.length ) items.push( h( 'div', { class: 'lib-empty' }, 'Nothing here yet.' ) );
		list.replaceChildren( ...items );

	}

	addForm() {

		const done = ( result, kind ) => {

			if ( result?.id ) this.run( 'library.select', { kind, id: result.id } );
			this.adding = null;
			this.render();

		};

		if ( this.adding === 'types' ) {

			const cls = h( 'select', {}, TYPE_CLASSES.map( ( c ) => h( 'option', { value: c }, short( c ) ) ) );
			const name = h( 'input', { placeholder: 'Type name', class: 'grow' } );
			return h( 'div', { class: 'lib-row' }, cls, name, h( 'button', { class: 'primary', onclick: async () => done( await this.api.call( 'type.create', { ifcClass: cls.value, name: name.value || `New ${ short( cls.value ) }` } ), 'type' ) }, 'Create' ) );

		}

		if ( this.adding === 'profiles' ) {

			const cls = h( 'select', {}, Object.keys( PROFILE_CLASSES ).map( ( c ) => h( 'option', { value: c }, short( c ).replace( /ProfileDef$/, '' ) ) ) );
			const name = h( 'input', { placeholder: 'Name', class: 'grow' } );
			const cat = h( 'select', {}, h( 'option', { value: '' }, 'Catalogue…' ), CATALOGUE.map( ( e ) => h( 'option', { value: e.key }, e.key ) ) );
			return h( 'div', { class: 'lib' },
				h( 'div', { class: 'lib-row' }, cls, name, h( 'button', { class: 'primary', onclick: async () => done( await this.api.call( 'profile.create', { ifcClass: cls.value, name: name.value || null } ), 'profile' ) }, 'Create' ) ),
				h( 'div', { class: 'lib-row' }, cat, h( 'button', { onclick: async () => cat.value && done( await this.api.call( 'profile.fromCatalogue', { key: cat.value } ), 'profile' ) }, 'From catalogue' ) ),
				h( 'div', { class: 'lib-row' }, h( 'button', { onclick: async () => done( await this.api.call( 'profile.arbitrary', { name: name.value || 'Sketch', points: [[ 0, 0 ], [ 0.2, 0 ], [ 0.2, 0.2 ], [ 0, 0.2 ]] } ), 'profile' ) }, 'New sketched profile' ) ),
			);

		}

		if ( this.adding === 'materials' ) {

			const name = h( 'input', { placeholder: 'Material name', class: 'grow' } );
			const category = h( 'input', { placeholder: 'Category', style: { width: '90px' } } );
			const colour = h( 'input', { type: 'color', value: '#b3b3b3' } );
			return h( 'div', { class: 'lib-row' }, name, category, colour, h( 'button', { class: 'primary', onclick: async () => done( await this.api.call( 'material.create', { name: name.value || 'Material', category: category.value || null, colour: rgbColour( colour.value ) } ), 'material' ) }, 'Create' ) );

		}

		if ( this.adding === 'sets' ) {

			const type = h( 'select', {}, [[ 'IfcMaterialLayerSet', 'Layers (walls, slabs)' ], [ 'IfcMaterialProfileSet', 'Profiles (beams, columns)' ], [ 'IfcMaterialConstituentSet', 'Constituents (windows)' ]].map( ( [ v, l ] ) => h( 'option', { value: v }, l ) ) );
			const name = h( 'input', { placeholder: 'Set name', class: 'grow' } );
			return h( 'div', { class: 'lib-row' }, type, name, h( 'button', { class: 'primary', onclick: async () => done( await this.api.call( 'set.create', { setType: type.value, name: name.value || null } ), 'set' ) }, 'Create' ) );

		}

		return h( 'div' );

	}

	libraryTab() {

		const libraries = this.api.read( 'libraries.list' ) ?? [];
		const templates = this.api.read( 'psetTemplates.list' ) ?? [];
		const classifications = this.api.read( 'classifications.list' ) ?? [];
		const info = libraries[ 0 ]?.information?.[ 0 ];
		const name = h( 'input', { value: libraries[ 0 ]?.name ?? '', placeholder: 'Library name' } );
		const version = h( 'input', { value: info?.version ?? '', placeholder: 'Version' } );
		const publisher = h( 'input', { value: info?.publisher ?? '', placeholder: 'Publisher' } );
		const description = h( 'input', { value: libraries[ 0 ]?.description ?? '', placeholder: 'Description' } );
		const templateName = h( 'input', { placeholder: 'Pset template name (e.g. ACG_Door)', class: 'grow' } );
		const classificationName = h( 'input', { placeholder: 'Classification (e.g. Uniclass 2015)', class: 'grow' } );
		return h( 'div', { class: 'lib' },
			h( 'details', { open: true }, h( 'summary', {}, 'Project library' ),
				h( 'div', { class: 'lib-form' }, h( 'label', {}, 'Name' ), name, h( 'label', {}, 'Version' ), version, h( 'label', {}, 'Publisher' ), publisher, h( 'label', {}, 'Description' ), description ),
				h( 'div', { class: 'lib-row' },
					h( 'button', { onclick: () => this.api.call( 'library.info', { name: name.value || null, version: version.value || null, publisher: publisher.value || null, description: description.value || null } ) }, 'Save details' ),
					h( 'button', { title: 'Declare every type as an asset of the library', onclick: () => this.api.call( 'library.declareAll' ) }, 'Declare all types' ),
				),
				h( 'div', { class: 'muted' }, libraries.map( ( l ) => `${ l.name ?? 'Library' }: ${ l.assets.length } assets` ).join( ' · ' ) || 'No IfcProjectLibrary (IFC2X3, or none yet)' ),
			),
			h( 'details', { open: true }, h( 'summary', {}, 'Exchange' ),
				h( 'div', { class: 'lib-row' },
					h( 'button', { title: 'Copy types from another library .ifc', onclick: () => this.api.withFile( 'Import', '.ifc' ) }, 'Import types…' ),
					h( 'button', { title: 'Compare with another library .ifc', onclick: () => this.api.withFile( 'Compare', '.ifc' ) }, 'Compare…' ),
					h( 'button', { title: 'ConstructionProtocol .equipment.json', onclick: () => this.api.withFile( 'ImportEquipment', '.json' ) }, 'Import equipment…' ),
					h( 'button', { onclick: async () => download( new Blob( [ JSON.stringify( await this.api.call( 'export.json' ), null, '\t' ) ], { type: 'application/json' } ), 'library.json' ) }, 'Export JSON' ),
				),
			),
			h( 'details', { open: true }, h( 'summary', {}, 'Checks' ),
				h( 'div', { class: 'lib-row' },
					h( 'button', { class: 'primary', onclick: () => this.api.session( 'Check' ) }, 'Check library' ),
					h( 'button', { title: 'Remove profiles, materials, sets and styles nothing uses', onclick: async () => {

						const removed = await this.api.call( 'purge' );
						if ( removed ) this.api.notify( `Purged ${ Object.entries( removed ).map( ( [ k, v ] ) => `${ v.length } ${ k }` ).join( ', ' ) }` );

					} }, 'Purge unused' ),
					h( 'label', { class: 'muted' }, h( 'input', { type: 'checkbox', checked: this.api.library.state.autoPreview, onchange: ( e ) => this.run( 'library.autoPreview', { on: e.target.checked } ) } ), ' Rebuild viewer after edits' ),
					h( 'button', { onclick: () => this.api.session( 'Preview' ) }, 'Rebuild now' ),
				),
			),
			h( 'details', {}, h( 'summary', {}, `Pset templates (${ templates.length })` ),
				templates.map( ( t ) => h( 'div', {}, h( 'b', {}, t.name ), ' ', h( 'span', { class: 'muted' }, t.properties.map( ( p ) => p.name ).join( ', ' ) || 'no properties' ) ) ),
				h( 'div', { class: 'lib-row' }, templateName, h( 'button', { onclick: () => templateName.value && this.api.call( 'psetTemplate.create', { name: templateName.value } ) }, 'Add' ) ),
				templates.length ? this.templatePropertyForm( templates ) : null,
			),
			h( 'details', {}, h( 'summary', {}, `Classifications (${ classifications.length })` ),
				classifications.map( ( c ) => h( 'div', {}, h( 'b', {}, c.name ), ' ', h( 'span', { class: 'muted' }, `${ c.references.length } references` ) ) ),
				h( 'div', { class: 'lib-row' }, classificationName, h( 'button', { onclick: () => classificationName.value && this.api.call( 'classification.add', { name: classificationName.value } ) }, 'Add' ) ),
			),
		);

	}

	templatePropertyForm( templates ) {

		const template = h( 'select', {}, templates.map( ( t ) => h( 'option', { value: t.id }, t.name ) ) );
		const name = h( 'input', { placeholder: 'Property', class: 'grow' } );
		const measure = h( 'select', {}, [ 'IfcLabel', 'IfcBoolean', 'IfcLengthMeasure', 'IfcPositiveLengthMeasure', 'IfcAreaMeasure', 'IfcReal', 'IfcInteger', 'IfcThermalTransmittanceMeasure' ].map( ( m ) => h( 'option', { value: m }, m.replace( /^Ifc/, '' ) ) ) );
		return h( 'div', { class: 'lib-row' }, template, name, measure, h( 'button', { onclick: () => name.value && this.api.call( 'psetTemplate.addProperty', { template: Number( template.value ), name: name.value, measure: measure.value } ) }, 'Add property' ) );

	}

}

// --- Editor (right) ------------------------------------------------------------------

class LibraryEditorPanelUI extends Panel {

	static id = 'library-editor';

	static spec = {
		group: 'library',
		position: 'right',
		id: 'library-editor-panel',
		label: 'Type editor',
		icon: 'design_services',
		title: 'Type editor',
		autoShow: false,
	};

	constructor( options ) {

		super( options );
		this.api = libraryApi( this.bonsai, this.shell );

		ensureStyles();
		this.body = h( 'div', { class: 'lib' } );
		this.root = new StackPanel( { isVertical: true } );
		this.root.dom.append( this.body );
		this.open = new Set( [ 'geometry', 'parameters', 'material' ] );
		this.watch( ( state ) => state.session.plugins.library, () => {

			if ( this.pending ) return;
			this.pending = true;
			queueMicrotask( () => {

				this.pending = false;
				this.render();

			} );

		} );
		this.render();

	}

	section( id, title, ...content ) {

		const el = h( 'details', { open: this.open.has( id ) }, h( 'summary', {}, title ), ...content );
		el.addEventListener( 'toggle', () => ( el.open ? this.open.add( id ) : this.open.delete( id ) ) );
		return el;

	}

	render() {

		const selection = this.api.library.state.selection;
		if ( ! this.api.library.active() || ! selection ) {

			this.body.replaceChildren( h( 'div', { class: 'lib-empty' }, this.api.library.active() ? 'Select a type, profile, material or set.' : 'No library open.' ) );
			return;

		}

		try {

			const view = { type: () => this.typeView( selection.id ), profile: () => this.profileView( selection.id ), material: () => this.materialView( selection.id ), set: () => this.setView( selection.id ) }[ selection.kind ];
			this.body.replaceChildren( ...( view?.() ?? [] ) );

		} catch ( error ) {

			console.error( error );
			this.body.replaceChildren( h( 'div', { class: 'lib-error' }, error.message ) );

		}

	}

	// --- Type ------------------------------------------------------------------------

	typeView( id ) {

		const t = this.api.read( 'type.describe', { type: id } );
		if ( ! t ) return [ h( 'div', { class: 'lib-empty' }, 'That type is gone.' ) ];
		const inSandbox = this.api.library.sandbox && this.api.library.sandbox.typeId === id;
		const name = h( 'input', { value: t.name ?? '', class: 'grow', onchange: ( e ) => this.api.call( 'type.rename', { type: id, name: e.target.value } ) } );
		const reclass = h( 'select', { onchange: ( e ) => e.target.value && this.api.call( 'type.reassign', { type: id, ifcClass: e.target.value } ) }, h( 'option', { value: '' }, 'Change class…' ), TYPE_CLASSES.filter( ( c ) => c !== t.type ).map( ( c ) => h( 'option', { value: c }, short( c ) ) ) );
		return [
			h( 'div', { class: 'lib-row' }, name ),
			h( 'div', { class: 'muted' }, `${ t.type }${ t.attributes.PredefinedType ? ' · ' + t.attributes.PredefinedType : '' } · ${ t.occurrences.length } occurrence(s) · ${ t.globalId }` ),
			h( 'div', { class: 'lib-row' },
				! this.api.library.sandbox ? h( 'button', { class: 'primary', title: 'Open this type on its own, like a family editor', onclick: () => this.api.session( 'EditType', id ) }, 'Edit type' ) : null,
				inSandbox ? h( 'span', { class: 'lib-badge p' }, 'sandbox' ) : null,
				h( 'button', { onclick: async () => {

					const copy = await this.api.call( 'type.duplicate', { type: id } );
					if ( copy ) this.run( 'library.select', { kind: 'type', id: copy.id } );

				} }, 'Duplicate' ),
				reclass,
				! inSandbox ? h( 'button', { class: 'danger', onclick: async () => {

					if ( await this.api.call( 'type.remove', { type: id } ) !== undefined ) this.bonsai.ops.run( 'library.select', { kind: null } );

				} }, 'Delete' ) : null,
			),
			this.section( 'attributes', 'Attributes', this.attributesTable( id, t.attributes ) ),
			this.section( 'psets', `Properties (${ t.psets.length })`, this.psetsEditor( id, t.psets, 'pset.set' ) ),
			this.section( 'qtos', `Quantities (${ t.qtos.length })`, this.psetsEditor( id, t.qtos, 'qto.set' ) ),
			this.section( 'material', 'Material', this.materialSection( id, t.material ) ),
			this.section( 'geometry', `Geometry (${ t.geometry.reduce( ( n, g ) => n + g.items.length, 0 ) } items)`, this.geometrySection( id, t.geometry ) ),
			this.section( 'parameters', 'Parameters', this.parametersSection( id ) ),
			this.section( 'classification', `Classification (${ t.classifications.length })`, this.classificationSection( id, t.classifications ) ),
		];

	}

	attributesTable( id, attributes ) {

		const rows = Object.entries( attributes ).filter( ( [ k ] ) => k !== 'Name' ).map( ( [ key, value ] ) => h( 'tr', {},
			h( 'th', {}, key ),
			h( 'td', {}, Array.isArray( value ) ? h( 'span', { class: 'muted' }, JSON.stringify( value ) ) : h( 'input', { value: value ?? '', onchange: ( e ) => this.api.call( 'type.attributes', { type: id, attributes: { [ key ]: parseValue( e.target.value ) } } ) } ) ),
		) );
		return h( 'table', {}, rows );

	}

	psetsEditor( id, sets, command ) {

		const blocks = sets.filter( ( s ) => ! s.name.startsWith( 'ACG_Parametric' ) ).map( ( set ) => {

			const key = h( 'input', { placeholder: 'Property' } );
			const value = h( 'input', { placeholder: 'Value' } );
			return h( 'div', {},
				h( 'div', { class: 'lib-row' }, h( 'b', { class: 'grow' }, set.name ), h( 'button', { class: 'icon danger', title: 'Remove set', onclick: () => this.api.call( 'pset.remove', { entity: id, name: set.name } ) }, '✕' ) ),
				h( 'table', {}, Object.entries( set.properties ).map( ( [ k, v ] ) => h( 'tr', {},
					h( 'th', {}, k ),
					h( 'td', {}, typeof v === 'boolean'
						? h( 'input', { type: 'checkbox', checked: v, onchange: ( e ) => this.api.call( command, { entity: id, name: set.name, properties: { [ k ]: e.target.checked } } ) } )
						: h( 'input', { value: typeof v === 'object' ? JSON.stringify( v ) : v ?? '', onchange: ( e ) => this.api.call( command, { entity: id, name: set.name, properties: { [ k ]: parseValue( e.target.value ) } } ) } ) ),
					h( 'td', { style: { width: '20px' } }, h( 'button', { class: 'icon', title: 'Remove property', onclick: () => this.api.call( command, { entity: id, name: set.name, properties: { [ k ]: null } } ) }, '✕' ) ),
				) ) ),
				h( 'div', { class: 'lib-row' }, key, value, h( 'button', { onclick: () => key.value && this.api.call( command, { entity: id, name: set.name, properties: { [ key.value ]: parseValue( value.value ) } } ) }, 'Add' ) ),
			);

		} );
		const name = h( 'input', { placeholder: command === 'qto.set' ? 'Qto_…' : 'Pset_…', class: 'grow' } );
		const prop = h( 'input', { placeholder: 'Property' } );
		const val = h( 'input', { placeholder: 'Value' } );
		const templates = this.api.read( 'psetTemplates.list' ) ?? [];
		return h( 'div', { class: 'lib' }, blocks,
			h( 'div', { class: 'lib-row' }, name, prop, val, h( 'button', { onclick: () => name.value && prop.value && this.api.call( command, { entity: id, name: name.value, properties: { [ prop.value ]: parseValue( val.value ) } } ) }, 'Add set' ) ),
			command === 'pset.set' && templates.length ? h( 'div', { class: 'lib-row' }, h( 'select', { onchange: ( e ) => e.target.value && this.api.call( 'psetTemplate.apply', { template: Number( e.target.value ), entities: [ id ] } ) }, h( 'option', { value: '' }, 'Apply template…' ), templates.map( ( t ) => h( 'option', { value: t.id }, t.name ) ) ) ) : null,
		);

	}

	materialSection( id, material ) {

		const materials = this.api.read( 'materials.list' ) ?? [];
		const sets = this.api.read( 'sets.list' ) ?? [];
		const current = material?.kind === 'usage' ? material.set?.id : material?.id;
		const select = h( 'select', { class: 'grow', onchange: ( e ) => this.api.call( 'material.assign', { products: [ id ], material: e.target.value ? Number( e.target.value ) : null } ) },
			h( 'option', { value: '' }, '(none)' ),
			h( 'optgroup', { label: 'Sets' }, sets.map( ( s ) => h( 'option', { value: s.id, selected: s.id === current }, `${ s.name ?? '#' + s.id } (${ short( s.type ).replace( /^Material/, '' ) })` ) ) ),
			h( 'optgroup', { label: 'Materials' }, materials.map( ( m ) => h( 'option', { value: m.id, selected: m.id === current }, m.name ) ) ),
		);
		const set = material?.kind === 'set' ? material : material?.set;
		return h( 'div', { class: 'lib' },
			h( 'div', { class: 'lib-row' }, select, current ? h( 'button', { onclick: () => this.run( 'library.select', { kind: material.kind === 'material' ? 'material' : 'set', id: current } ) }, 'Open' ) : null ),
			set?.type === 'IfcMaterialLayerSet' ? layerStack( set.items ) : null,
			material?.kind === 'usage' ? h( 'div', { class: 'muted' }, `Usage: ${ material.direction ?? '' } ${ material.sense ?? '' } offset ${ fmt( material.offset ) }` ) : null,
		);

	}

	geometrySection( id, geometry ) {

		const profiles = this.api.read( 'profiles.list' ) ?? [];
		const materials = this.api.read( 'materials.list' ) ?? [];
		const types = ( this.api.read( 'types.list' ) ?? [] ).filter( ( t ) => t.id !== id && t.hasGeometry );
		const blocks = geometry.map( ( g ) => h( 'div', {},
			h( 'div', { class: 'lib-row' }, h( 'b', { class: 'grow' }, g.context ), h( 'span', { class: 'muted' }, g.representationType ), h( 'button', { class: 'icon danger', title: `Remove the ${ g.context } representation`, onclick: () => this.api.call( 'context.remove', { type: id, context: g.context } ) }, '✕' ) ),
			h( 'table', {}, g.items.map( ( item ) => this.itemRow( id, item, profiles, materials, g.items ) ) ),
			g.aspects.length ? h( 'div', { class: 'muted' }, 'Aspects: ', g.aspects.map( ( a ) => `${ a.name } (${ a.items.length })` ).join( ', ' ) ) : null,
		) );
		const contexts = Object.keys( CONTEXT_KEYS );
		const from = h( 'select', {}, geometry.map( ( g ) => h( 'option', { value: g.context }, g.context ) ) );
		const to = h( 'select', {}, contexts.filter( ( c ) => ! geometry.some( ( g ) => g.context === c ) ).map( ( c ) => h( 'option', { value: c }, c ) ) );
		const aspectName = h( 'input', { placeholder: 'Aspect name (Frame, Glazing…)', class: 'grow' } );
		const aspectItems = h( 'input', { placeholder: 'item ids, comma separated' } );
		return h( 'div', { class: 'lib' },
			blocks.length ? blocks : h( 'div', { class: 'muted' }, 'No geometry yet.' ),
			h( 'details', { open: true }, h( 'summary', {}, 'Add item' ), this.addItemForm( id, profiles, materials, types ) ),
			geometry.length ? h( 'div', { class: 'lib-row' }, h( 'span', { class: 'muted' }, 'Copy' ), from, h( 'span', { class: 'muted' }, 'to' ), to, h( 'button', { onclick: () => to.value && this.api.call( 'context.copy', { type: id, from: from.value, to: to.value } ) }, 'Copy' ) ) : null,
			geometry.length ? h( 'div', { class: 'lib-row' }, aspectName, aspectItems, h( 'button', { onclick: () => aspectName.value && this.api.call( 'aspect.add', { type: id, name: aspectName.value, items: aspectItems.value.split( /[\s,]+/ ).filter( Boolean ).map( Number ) } ) }, 'Add aspect' ) ) : null,
		);

	}

	itemRow( typeId, item, profiles, materials, siblings ) {

		const num = ( value, onchange, title = '' ) => h( 'input', { type: 'number', step: 'any', value: fmt( value ), title, onchange: ( e ) => onchange( Number( e.target.value ) ) } );
		const vec = ( value, onchange, title = '' ) => h( 'input', { value: ( value ?? [] ).map( ( v ) => fmt( v ) ).join( ', ' ), title, style: { width: '110px' }, onchange: ( e ) => {

			try {

				onchange( parseVector( e.target.value, 3 ) );

			} catch ( error ) {

				this.api.notify( error.message );

			}

		} } );
		const edit = ( changes ) => this.api.call( 'item.edit', { item: item.id, ...changes } );
		const fields = [];
		if ( item.kind === 'extrusion' || item.kind === 'revolution' || item.kind === 'sweep' ) {

			fields.push( h( 'select', { title: 'Profile', onchange: ( e ) => edit( { profile: Number( e.target.value ) } ) }, profiles.map( ( p ) => h( 'option', { value: p.id, selected: p.id === item.profile?.id }, p.name ?? `${ short( p.type ) } #${ p.id }` ) ) ) );

		}

		if ( item.kind === 'extrusion' ) fields.push( num( item.depth, ( depth ) => edit( { depth } ), 'Depth' ) );
		if ( item.kind === 'revolution' ) fields.push( num( item.angle, ( angle ) => edit( { angle } ), 'Angle (°)' ) );
		if ( item.kind === 'sweptDisk' ) fields.push( num( item.radius, ( radius ) => edit( { radius } ), 'Radius' ) );
		if ( item.position ) fields.push( vec( item.position.origin, ( origin ) => edit( { position: { origin } } ), 'Origin x, y, z' ) );
		if ( item.kind === 'mapped' ) fields.push( h( 'span', { class: 'muted' }, item.sourceType?.name ?? 'nested' ), vec( item.origin, ( origin ) => edit( { origin } ), 'Origin x, y, z' ) );
		if ( item.kind === 'boolean' ) fields.push( h( 'span', { class: 'muted' }, `${ item.operator } of ${ item.first.kind } and ${ item.second.kind }` ), h( 'button', { class: 'icon', title: 'Split the boolean back into two items', onclick: () => this.api.call( 'boolean.remove', { type: typeId, result: item.id } ) }, 'split' ) );
		if ( item.kind === 'mesh' ) fields.push( h( 'span', { class: 'muted' }, item.triangles ? `${ item.triangles } triangles` : `${ item.faces } faces` ) );
		if ( item.kind === 'curve' ) fields.push( h( 'span', { class: 'muted' }, `${ item.points.length } points` ) );
		const style = h( 'select', { title: 'Material look', onchange: ( e ) => e.target.value && this.api.call( 'item.style', { item: item.id, material: Number( e.target.value ) } ) }, h( 'option', { value: '' }, item.style?.name ?? 'Style…' ), materials.map( ( m ) => h( 'option', { value: m.id }, m.name ) ) );
		const others = siblings.filter( ( s ) => s.id !== item.id && s.kind !== 'curve' );
		const cut = others.length && item.kind !== 'curve' ? h( 'select', { title: 'Cut another item from this one', onchange: ( e ) => e.target.value && this.api.call( 'boolean.add', { type: typeId, first: item.id, second: Number( e.target.value ), operator: 'DIFFERENCE' } ) }, h( 'option', { value: '' }, 'Cut…' ), others.map( ( o ) => h( 'option', { value: o.id }, `#${ o.id } ${ o.kind }` ) ) ) : null;
		return h( 'tr', {},
			h( 'td', { class: 'muted', style: { whiteSpace: 'nowrap' } }, `#${ item.id } ${ item.kind }` ),
			h( 'td', {}, h( 'div', { class: 'lib-row' }, fields, item.kind !== 'curve' ? style : null, cut ) ),
			h( 'td', { style: { width: '20px' } }, h( 'button', { class: 'icon danger', title: 'Remove item', onclick: () => this.api.call( 'item.remove', { type: typeId, item: item.id } ) }, '✕' ) ),
		);

	}

	addItemForm( id, profiles, materials, types ) {

		const kind = h( 'select', {}, ITEM_KINDS.map( ( k ) => h( 'option', { value: k }, k ) ) );
		const context = h( 'select', {}, Object.keys( CONTEXT_KEYS ).map( ( c ) => h( 'option', { value: c }, c ) ) );
		const material = h( 'select', {}, h( 'option', { value: '' }, 'Material…' ), materials.map( ( m ) => h( 'option', { value: m.id }, m.name ) ) );
		const fields = h( 'div', { class: 'lib-form' } );
		const inputs = {};
		const field = ( key, label, el ) => {

			inputs[ key ] = el;
			fields.append( h( 'label', {}, label ), el );

		};

		const profileSelect = () => h( 'select', {}, profiles.map( ( p ) => h( 'option', { value: p.id }, p.name ?? `${ short( p.type ) } #${ p.id }` ) ) );
		const build = () => {

			fields.replaceChildren();
			for ( const k of Object.keys( inputs ) ) delete inputs[ k ];
			switch ( kind.value ) {

				case 'box': field( 'min', 'Min corner', h( 'input', { value: '0, 0, 0' } ) ); field( 'size', 'Size x, y, z', h( 'input', { value: '1, 1, 1' } ) ); break;
				case 'cylinder': field( 'at', 'Base point', h( 'input', { value: '0, 0, 0' } ) ); field( 'radius', 'Radius', h( 'input', { type: 'number', step: 'any', value: 0.1 } ) ); field( 'height', 'Height', h( 'input', { type: 'number', step: 'any', value: 1 } ) ); break;
				case 'extrusion': field( 'profile', 'Profile', profileSelect() ); field( 'depth', 'Depth', h( 'input', { type: 'number', step: 'any', value: 1 } ) ); field( 'origin', 'Origin', h( 'input', { value: '0, 0, 0' } ) ); field( 'direction', 'Direction', h( 'input', { value: '0, 0, 1' } ) ); break;
				case 'revolution': field( 'profile', 'Profile', profileSelect() ); field( 'angle', 'Angle (°)', h( 'input', { type: 'number', value: 360 } ) ); field( 'axisOrigin', 'Axis point', h( 'input', { value: '0, 0, 0' } ) ); field( 'axisDirection', 'Axis direction', h( 'input', { value: '0, 1, 0' } ) ); break;
				case 'sweptDisk': field( 'path', 'Path (x y z; …)', h( 'textarea', { rows: 2 }, '0 0 0; 1 0 0; 1 1 0' ) ); field( 'radius', 'Radius', h( 'input', { type: 'number', step: 'any', value: 0.02 } ) ); break;
				case 'sweep': field( 'profile', 'Profile', profileSelect() ); field( 'path', 'Path (x y z; …)', h( 'textarea', { rows: 2 }, '0 0 0; 1 0 0; 1 1 0' ) ); break;
				case 'mapped': field( 'source', 'Nested type', h( 'select', {}, types.map( ( t ) => h( 'option', { value: t.id }, t.name ) ) ) ); field( 'origin', 'Origin', h( 'input', { value: '0, 0, 0' } ) ); field( 'rotation', 'Rotation (°)', h( 'input', { type: 'number', value: 0 } ) ); break;
				case 'mesh': field( 'scale', 'Scale', h( 'input', { type: 'number', step: 'any', value: 1 } ) ); fields.append( h( 'label', {}, 'File' ), h( 'span', { class: 'muted' }, 'OBJ or ASCII STL, chosen on Add' ) ); break;
				case 'curve': field( 'points', 'Points (x y; …)', h( 'textarea', { rows: 2 }, '0 0; 1 0; 1 1; 0 1' ) ); context.value = 'Plan'; break;
				default: break;

			}

		};

		kind.addEventListener( 'change', build );
		build();
		const add = async () => {

			try {

				const v = ( key ) => inputs[ key ]?.value;
				const spec = { type: id, kind: kind.value, context: context.value, material: material.value ? Number( material.value ) : undefined };
				switch ( kind.value ) {

					case 'box': Object.assign( spec, { min: parseVector( v( 'min' ) ), size: parseVector( v( 'size' ) ) } ); break;
					case 'cylinder': Object.assign( spec, { at: parseVector( v( 'at' ) ), radius: Number( v( 'radius' ) ), height: Number( v( 'height' ) ) } ); break;
					case 'extrusion': Object.assign( spec, { profile: Number( v( 'profile' ) ), depth: Number( v( 'depth' ) ), position: { origin: parseVector( v( 'origin' ) ) }, direction: parseVector( v( 'direction' ) ) } ); break;
					case 'revolution': Object.assign( spec, { profile: Number( v( 'profile' ) ), angle: Number( v( 'angle' ) ), axis: { origin: parseVector( v( 'axisOrigin' ) ), direction: parseVector( v( 'axisDirection' ) ) } } ); break;
					case 'sweptDisk': Object.assign( spec, { path: parsePoints( v( 'path' ), 3 ), radius: Number( v( 'radius' ) ) } ); break;
					case 'sweep': Object.assign( spec, { profile: Number( v( 'profile' ) ), path: parsePoints( v( 'path' ), 3 ) } ); break;
					case 'mapped': Object.assign( spec, { source: Number( v( 'source' ) ), origin: parseVector( v( 'origin' ) ), rotation: Number( v( 'rotation' ) ) } ); break;
					case 'curve': Object.assign( spec, { points: parsePoints( v( 'points' ), 2 ) } ); break;
					case 'mesh': {

						const file = await readFileText( '.obj,.stl' );
						if ( ! file ) return;
						Object.assign( spec, /\.stl$/i.test( file.name ) ? { stl: file.text } : { obj: file.text }, { scale: Number( v( 'scale' ) ) || 1 } );
						break;

					}

					default: break;

				}

				if ( [ 'extrusion', 'revolution', 'sweep' ].includes( kind.value ) && ! profiles.length ) throw new Error( 'Make a profile first (Profiles tab)' );
				await this.api.call( 'item.add', spec );

			} catch ( error ) {

				this.api.notify( error.message );

			}

		};

		return h( 'div', { class: 'lib' }, h( 'div', { class: 'lib-row' }, kind, context, material, h( 'button', { class: 'primary', onclick: add }, 'Add' ) ), fields );

	}

	parametersSection( id ) {

		const { definition, values } = this.api.read( 'parametric.get', { type: id } ) ?? {};
		const output = h( 'div' );
		if ( ! definition ) {

			const template = JSON.stringify( {
				parameters: { width: { type: 'length', default: 1, min: 0.1, max: 5 }, depth: { type: 'length', default: 0.5 }, height: { type: 'length', default: 1 } },
				derived: { half: '=width / 2' },
				items: [ { kind: 'box', min: '=[-half, 0, 0]', size: '=[width, depth, height]' } ],
				catalogue: { Small: { width: 0.6 }, Large: { width: 2 } },
			}, null, 2 );
			const editor = h( 'textarea', { rows: 12 }, template );
			return h( 'div', { class: 'lib' },
				h( 'div', { class: 'muted' }, 'Not parametric yet. Make its extrusions and layers into parameters, or write a definition.' ),
				h( 'div', { class: 'lib-row' }, h( 'button', { class: 'primary', onclick: () => this.api.call( 'parametric.lift', { type: id } ) }, 'Make parametric' ) ),
				editor,
				h( 'div', { class: 'lib-row' }, h( 'button', { onclick: () => {

					try {

						this.api.call( 'parametric.set', { type: id, definition: JSON.parse( editor.value ) } );

					} catch ( error ) {

						this.api.notify( error.message );

					}

				} }, 'Use this definition' ) ),
			);

		}

		const inputs = {};
		const rows = Object.entries( definition.parameters ?? {} ).map( ( [ name, spec ] ) => {

			const value = values[ name ] ?? spec.default;
			let input;
			if ( spec.type === 'boolean' ) input = h( 'input', { type: 'checkbox', checked: value === true || value === 'true' } );
			else if ( spec.type === 'enum' ) input = h( 'select', {}, ( spec.enum ?? [] ).map( ( o ) => h( 'option', { value: o, selected: o === value }, o ) ) );
			else if ( [ 'string' ].includes( spec.type ) ) input = h( 'input', { value: value ?? '' } );
			else input = h( 'input', { type: 'number', step: 'any', value: fmt( value ), min: spec.min, max: spec.max } );
			inputs[ name ] = { input, spec };
			return h( 'tr', {}, h( 'th', {}, spec.label ?? name ), h( 'td', {}, input ), h( 'td', { class: 'muted' }, [ spec.type, spec.kind === 'instance' ? 'instance' : '', spec.min !== undefined ? `≥ ${ spec.min }` : '', spec.max !== undefined ? `≤ ${ spec.max }` : '' ].filter( Boolean ).join( ' ' ) ) );

		} );
		const collect = () => Object.fromEntries( Object.entries( inputs ).map( ( [ name, { input, spec } ] ) => [ name, spec.type === 'boolean' ? input.checked : [ 'enum', 'string' ].includes( spec.type ) ? input.value : Number( input.value ) ] ) );
		const catalogue = Object.entries( definition.catalogue ?? {} );
		const editor = h( 'textarea', { rows: 10 }, JSON.stringify( definition, null, 2 ) );
		const names = Object.keys( definition.parameters ?? {} );
		return h( 'div', { class: 'lib' },
			h( 'table', {}, rows ),
			h( 'div', { class: 'lib-row' },
				h( 'button', { class: 'primary', onclick: () => this.api.call( 'parametric.regenerate', { type: id, values: collect() } ) }, 'Apply' ),
				h( 'button', { title: 'Try each parameter across its range', onclick: async () => {

					const flex = await this.api.call( 'parametric.flex', { type: id } );
					if ( ! flex ) return;
					output.replaceChildren( h( 'div', { class: flex.ok ? 'lib-ok' : 'lib-warn' }, flex.ok ? `Flex test passed (${ flex.runs.length } runs)` : 'Flex test failures:' ),
						...flex.runs.filter( ( r ) => ! r.ok ).map( ( r ) => h( 'div', { class: 'lib-error' }, `${ r.parameter } = ${ fmt( r.value ) }: ${ r.problems.join( '; ' ) }` ) ) );

				} }, 'Flex test' ),
			),
			output,
			h( 'div', { class: 'lib-group' }, `Type catalogue (${ catalogue.length })` ),
			catalogue.length ? h( 'table', {}, h( 'tr', {}, h( 'th', {}, 'Type' ), names.map( ( n ) => h( 'th', {}, n ) ) ), catalogue.map( ( [ row, vals ] ) => h( 'tr', {}, h( 'td', {}, row ), names.map( ( n ) => h( 'td', {}, fmt( vals[ n ] ?? '' ) ) ) ) ) ) : h( 'div', { class: 'muted' }, 'No catalogue rows.' ),
			h( 'div', { class: 'lib-row' },
				h( 'button', { disabled: ! catalogue.length, title: 'Build or update one type per row', onclick: () => this.api.call( 'catalogue.apply', { type: id } ) }, 'Build types' ),
				h( 'button', { onclick: async () => download( new Blob( [ await this.api.call( 'catalogue.csv', { type: id } ) ?? '' ], { type: 'text/csv' } ), `${ id }-catalogue.csv` ) }, 'Export CSV' ),
				h( 'button', { onclick: async () => {

					const file = await readFileText( '.csv,.txt' );
					if ( file ) await this.api.call( 'catalogue.importCsv', { type: id, csv: file.text } );

				} }, 'Import CSV' ),
			),
			h( 'details', {}, h( 'summary', {}, 'Definition' ), editor, h( 'div', { class: 'lib-row' }, h( 'button', { onclick: () => {

				try {

					this.api.call( 'parametric.set', { type: id, definition: JSON.parse( editor.value ) } );

				} catch ( error ) {

					this.api.notify( error.message );

				}

			} }, 'Save and rebuild' ) ) ),
		);

	}

	classificationSection( id, references ) {

		const classifications = this.api.read( 'classifications.list' ) ?? [];
		const source = h( 'select', {}, classifications.map( ( c ) => h( 'option', { value: c.id }, c.name ) ) );
		const code = h( 'input', { placeholder: 'Code', style: { width: '90px' } } );
		const name = h( 'input', { placeholder: 'Title', class: 'grow' } );
		return h( 'div', { class: 'lib' },
			references.map( ( r ) => h( 'div', { class: 'lib-row' }, h( 'span', { class: 'grow' }, `${ r.identification ?? '' } ${ r.name ?? '' }` ), h( 'span', { class: 'muted' }, r.source ?? '' ), h( 'button', { class: 'icon danger', onclick: () => this.api.call( 'unclassify', { entities: [ id ], reference: r.id } ) }, '✕' ) ) ),
			classifications.length
				? h( 'div', { class: 'lib-row' }, source, code, name, h( 'button', { onclick: () => code.value && this.api.call( 'classify', { entities: [ id ], classification: Number( source.value ), identification: code.value, name: name.value || null } ) }, 'Add' ) )
				: h( 'div', { class: 'muted' }, 'Add a classification in the Library tab first.' ),
		);

	}

	// --- Profile ---------------------------------------------------------------------

	profileView( id ) {

		const p = this.api.read( 'profile.describe', { profile: id } );
		if ( ! p ) return [ h( 'div', { class: 'lib-empty' }, 'That profile is gone.' ) ];
		const profiles = ( this.api.read( 'profiles.list' ) ?? [] ).filter( ( x ) => x.id !== id );
		const name = h( 'input', { value: p.name ?? '', class: 'grow', onchange: ( e ) => this.api.call( 'profile.edit', { profile: id, name: e.target.value } ) } );
		const dims = p.parameters ? h( 'table', {}, Object.entries( p.parameters ).map( ( [ k, v ] ) => h( 'tr', {}, h( 'th', {}, k ), h( 'td', {}, h( 'input', { type: 'number', step: 'any', value: v ?? '', onchange: ( e ) => this.api.call( 'profile.edit', { profile: id, values: { [ k ]: e.target.value === '' ? null : Number( e.target.value ) } } ) } ) ) ) ) ) : null;
		const swap = h( 'select', {}, profiles.map( ( x ) => h( 'option', { value: x.id }, x.name ?? `#${ x.id }` ) ) );
		return [
			h( 'div', { class: 'lib-row' }, name ),
			h( 'div', { class: 'muted' }, `${ p.type } · ${ p.profileType ?? '' } · used ${ p.users.length } time(s)` ),
			profileSvg( p.outline ),
			dims,
			/Arbitrary/.test( p.type ) ? this.sketcher( id, p.outline ) : null,
			h( 'div', { class: 'lib-row' },
				h( 'button', { onclick: async () => ( await this.api.call( 'profile.copy', { profile: id } ) ) && null }, 'Duplicate' ),
				h( 'button', { onclick: () => this.api.call( 'profile.derived', { parent: id, name: `${ p.name ?? 'Profile' } mirrored`, mirror: true } ) }, 'Mirrored copy' ),
				h( 'button', { class: 'danger', onclick: async () => {

					if ( await this.api.call( 'profile.remove', { profile: id } ) !== undefined ) this.bonsai.ops.run( 'library.select', { kind: null } );

				} }, 'Delete' ),
			),
			profiles.length ? h( 'div', { class: 'lib-row' }, h( 'span', { class: 'muted' }, 'Swap everywhere with' ), swap, h( 'button', { onclick: () => this.api.call( 'profile.replace', { from: id, to: Number( swap.value ) } ) }, 'Swap' ) ) : null,
			p.users.length ? h( 'div', { class: 'muted' }, 'Used by: ', p.users.map( ( u ) => `${ short( u.type ) } #${ u.id }` ).join( ', ' ) ) : null,
		];

	}

	sketcher( id, outline ) {

		let points = outline.outer.slice( 0, outline.outer.length > 1 && outline.outer[ 0 ][ 0 ] === outline.outer.at( - 1 )[ 0 ] && outline.outer[ 0 ][ 1 ] === outline.outer.at( - 1 )[ 1 ] ? - 1 : undefined );
		const text = h( 'textarea', { rows: 3 } );
		const grid = h( 'input', { type: 'number', step: 'any', value: 0.05, title: 'Snap grid' } );
		const host = h( 'div' );
		const draw = () => {

			text.value = points.map( ( [ x, y ] ) => `${ fmt( x ) } ${ fmt( y ) }` ).join( '; ' );
			host.replaceChildren( sketchSvg( points, ( p ) => {

				const g = Number( grid.value ) || 0;
				const snap = ( v ) => ( g ? Math.round( v / g ) * g : v );
				points = [ ...points, [ snap( p[ 0 ] ), snap( p[ 1 ] ) ]];
				draw();

			} ) );

		};

		text.addEventListener( 'change', () => {

			try {

				points = parsePoints( text.value, 2 );
				draw();

			} catch ( error ) {

				this.api.notify( error.message );

			}

		} );
		draw();
		return h( 'details', { open: true }, h( 'summary', {}, 'Sketch' ),
			h( 'div', { class: 'muted' }, 'Click to add points (snapped to the grid); edit the list as x y; x y; …' ),
			host, text,
			h( 'div', { class: 'lib-row' },
				h( 'span', { class: 'muted' }, 'Grid' ), grid,
				h( 'button', { onclick: () => {

					points = points.slice( 0, - 1 );
					draw();

				} }, 'Undo point' ),
				h( 'button', { onclick: () => {

					points = [];
					draw();

				} }, 'Clear' ),
				h( 'button', { class: 'primary', onclick: () => ( points.length >= 3 ? this.api.call( 'profile.editArbitrary', { profile: id, points } ) : this.api.notify( 'A profile needs at least 3 points' ) ) }, 'Apply sketch' ),
			),
		);

	}

	// --- Material ----------------------------------------------------------------------

	materialView( id ) {

		const m = ( this.api.read( 'materials.list' ) ?? [] ).find( ( x ) => x.id === id );
		if ( ! m ) return [ h( 'div', { class: 'lib-empty' }, 'That material is gone.' ) ];
		const colour = h( 'input', { type: 'color', value: hexColour( m.colour?.colour ) } );
		const transparency = h( 'input', { type: 'range', min: 0, max: 1, step: 0.05, value: m.colour?.transparency ?? 0 } );
		const setColour = () => this.api.call( 'material.colour', { material: id, colour: rgbColour( colour.value ), transparency: Number( transparency.value ) } );
		colour.addEventListener( 'change', setColour );
		transparency.addEventListener( 'change', setColour );
		return [
			h( 'div', { class: 'lib-form' },
				h( 'label', {}, 'Name' ), h( 'input', { value: m.name ?? '', onchange: ( e ) => this.api.call( 'material.edit', { material: id, name: e.target.value } ) } ),
				h( 'label', {}, 'Category' ), h( 'input', { value: m.category ?? '', onchange: ( e ) => this.api.call( 'material.edit', { material: id, category: e.target.value || null } ) } ),
				h( 'label', {}, 'Description' ), h( 'input', { value: m.description ?? '', onchange: ( e ) => this.api.call( 'material.edit', { material: id, description: e.target.value || null } ) } ),
				h( 'label', {}, 'Colour' ), h( 'div', { class: 'lib-row' }, colour, h( 'span', { class: 'muted' }, 'Transparency' ), transparency ),
			),
			h( 'div', { class: 'muted' }, `Used by ${ m.users } element(s)` ),
			this.section( 'material-psets', 'Material properties', this.psetsEditor( id, this.api.read( 'psets.get', { entity: id } ) ?? [], 'pset.set' ) ),
			h( 'div', { class: 'lib-row' },
				h( 'button', { onclick: () => this.api.call( 'material.copy', { material: id, name: `${ m.name } copy` } ) }, 'Duplicate' ),
				h( 'button', { class: 'danger', onclick: async () => {

					if ( await this.api.call( 'material.remove', { material: id } ) !== undefined ) this.bonsai.ops.run( 'library.select', { kind: null } );

				} }, 'Delete' ),
			),
		];

	}

	// --- Material set ------------------------------------------------------------------

	setView( id ) {

		const s = this.api.read( 'set.describe', { set: id } );
		if ( ! s ) return [ h( 'div', { class: 'lib-empty' }, 'That set is gone.' ) ];
		const materials = this.api.read( 'materials.list' ) ?? [];
		const profiles = this.api.read( 'profiles.list' ) ?? [];
		const isLayers = s.type === 'IfcMaterialLayerSet', isProfiles = s.type === 'IfcMaterialProfileSet', isConstituents = s.type === 'IfcMaterialConstituentSet';
		const materialSelect = ( current, onchange ) => h( 'select', { onchange: ( e ) => onchange( Number( e.target.value ) ) }, h( 'option', { value: '' }, '—' ), materials.map( ( m ) => h( 'option', { value: m.id, selected: m.id === current }, m.name ) ) );
		const editCommand = isLayers ? 'layer.edit' : isProfiles ? 'setProfile.edit' : 'constituent.edit';
		const key = isLayers ? 'layer' : 'item';
		const rows = s.items.map( ( item, i ) => h( 'tr', {},
			h( 'td', { class: 'muted' }, i + 1 ),
			h( 'td', {}, materialSelect( item.material?.id, ( material ) => this.api.call( editCommand, { [ key ]: item.id, material } ) ) ),
			isLayers ? h( 'td', {}, h( 'input', { type: 'number', step: 'any', value: fmt( item.thickness ), title: 'Thickness', onchange: ( e ) => this.api.call( 'layer.edit', { layer: item.id, thickness: Number( e.target.value ) } ) } ) ) : null,
			isProfiles ? h( 'td', {}, h( 'select', { onchange: ( e ) => this.api.call( 'setProfile.edit', { item: item.id, profile: Number( e.target.value ) } ) }, h( 'option', { value: '' }, '—' ), profiles.map( ( p ) => h( 'option', { value: p.id, selected: p.id === item.profile?.id }, p.name ?? `#${ p.id }` ) ) ) ) : null,
			isConstituents ? h( 'td', {}, h( 'input', { type: 'number', step: 'any', value: fmt( item.fraction ), title: 'Fraction', onchange: ( e ) => this.api.call( 'constituent.edit', { item: item.id, fraction: Number( e.target.value ) } ) } ) ) : null,
			h( 'td', {}, h( 'input', { value: item.name ?? '', placeholder: 'Name', onchange: ( e ) => this.api.call( editCommand, { [ key ]: item.id, name: e.target.value } ) } ) ),
			h( 'td', { style: { whiteSpace: 'nowrap' } },
				h( 'button', { class: 'icon', disabled: i === 0, onclick: () => this.api.call( 'setItem.move', { set: id, item: item.id, delta: - 1 } ) }, '↑' ),
				h( 'button', { class: 'icon', disabled: i === s.items.length - 1, onclick: () => this.api.call( 'setItem.move', { set: id, item: item.id, delta: 1 } ) }, '↓' ),
				h( 'button', { class: 'icon danger', onclick: () => this.api.call( 'setItem.remove', { set: id, item: item.id } ) }, '✕' ),
			),
		) );
		const newMaterial = materialSelect( materials[ 0 ]?.id, () => {} );
		const newValue = h( 'input', { type: 'number', step: 'any', value: isLayers ? 0.1 : 0.5, title: isLayers ? 'Thickness' : 'Fraction' } );
		const newProfile = h( 'select', {}, profiles.map( ( p ) => h( 'option', { value: p.id }, p.name ?? `#${ p.id }` ) ) );
		const add = () => {

			const material = Number( newMaterial.value ) || null;
			if ( isLayers ) return material ? this.api.call( 'layer.add', { set: id, material, thickness: Number( newValue.value ) } ) : this.api.notify( 'Choose a material' );
			if ( isProfiles ) return this.api.call( 'setProfile.add', { set: id, material, profile: Number( newProfile.value ) || null } );
			if ( isConstituents ) return material ? this.api.call( 'constituent.add', { set: id, material, fraction: Number( newValue.value ) } ) : this.api.notify( 'Choose a material' );
			return null;

		};

		return [
			h( 'div', { class: 'lib-row' }, h( 'input', { value: s.name ?? '', class: 'grow', onchange: ( e ) => this.api.call( 'set.rename', { set: id, name: e.target.value } ) } ) ),
			h( 'div', { class: 'muted' }, `${ s.type } · assigned ${ s.users } time(s)${ isLayers ? ` · total ${ fmt( s.totalThickness, 4 ) }` : '' }` ),
			isLayers ? layerStack( s.items ) : null,
			h( 'table', {}, rows ),
			h( 'div', { class: 'lib-row' }, newMaterial, isProfiles ? newProfile : newValue, h( 'button', { class: 'primary', onclick: add }, isLayers ? 'Add layer' : isProfiles ? 'Add profile' : 'Add constituent' ) ),
			h( 'div', { class: 'lib-row' }, h( 'button', { class: 'danger', onclick: async () => {

				if ( await this.api.call( 'set.remove', { set: id } ) !== undefined ) this.bonsai.ops.run( 'library.select', { kind: null } );

			} }, 'Delete set' ) ),
		];

	}

}

// --- Report (bottom) -----------------------------------------------------------------

class LibraryReportPanelUI extends Panel {

	static id = 'library-report';

	static spec = {
		group: 'library',
		position: 'bottom',
		id: 'library-report-panel',
		label: 'Library report',
		icon: 'fact_check',
		title: 'Library report',
		autoShow: false,
	};

	constructor( options ) {

		super( options );
		this.api = libraryApi( this.bonsai, this.shell );

		ensureStyles();
		this.body = h( 'div', { class: 'lib' } );
		this.root = new StackPanel( { isVertical: true } );
		this.root.dom.append( this.body );
		this.watch( ( state ) => state.session.plugins.library?.report, ( report ) => {

			if ( report ) this.shell?.panels.toggle( 'library-report-panel', true );
			this.render();

		} );
		this.render();

	}

	render() {

		const report = this.api.library.state.report;
		if ( ! report ) {

			this.body.replaceChildren( h( 'div', { class: 'lib-empty' }, 'Run Check library or Compare… from the Library tab.' ) );
			return;

		}

		if ( report.kind === 'validate' ) {

			const r = report.report;
			const select = ( entity ) => {

				if ( ! entity ) return;
				const kind = /Type$|Style$/.test( entity.type ) ? 'type' : /ProfileDef$/.test( entity.type ) ? 'profile' : /^IfcMaterial$/.test( entity.type ) ? 'material' : null;
				if ( kind ) this.run( 'library.select', { kind, id: entity.id } );

			};

			this.body.replaceChildren(
				h( 'div', { class: r.ok ? 'lib-ok' : 'lib-error' }, `${ r.counts.error } error(s), ${ r.counts.warning } warning(s), ${ r.counts.info } note(s) · ${ r.types } types, ${ r.occurrences } occurrences` ),
				h( 'table', {}, r.issues.map( ( i ) => h( 'tr', { style: { cursor: i.entity ? 'pointer' : 'default' }, onclick: () => select( i.entity ) },
					h( 'td', { class: i.severity === 'error' ? 'lib-error' : i.severity === 'warning' ? 'lib-warn' : 'muted' }, i.severity ),
					h( 'td', { class: 'muted' }, i.code ),
					h( 'td', {}, i.message ),
				) ) ),
			);
			return;

		}

		if ( report.kind === 'diff' ) {

			const d = report.diff;
			const checks = new Map();
			const line = ( entry, kind ) => {

				const box = kind === 'removed' ? null : h( 'input', { type: 'checkbox', checked: true } );
				if ( box ) checks.set( entry.guid, box );
				return h( 'tr', {}, h( 'td', {}, box ), h( 'td', { class: kind === 'added' ? 'lib-ok' : kind === 'removed' ? 'lib-error' : 'lib-warn' }, kind ), h( 'td', {}, entry.name ?? '' ), h( 'td', { class: 'muted' }, short( entry.type ) ), h( 'td', { class: 'muted' }, ( entry.changes ?? [] ).join( ', ' ) ) );

			};

			this.body.replaceChildren(
				h( 'div', {}, `Compared with ${ report.name }: ${ d.added.length } added, ${ d.changed.length } changed, ${ d.removed.length } only here, ${ d.same } the same` ),
				h( 'table', {}, d.added.map( ( e ) => line( e, 'added' ) ), d.changed.map( ( e ) => line( e, 'changed' ) ), d.removed.map( ( e ) => line( e, 'removed' ) ) ),
				d.added.length + d.changed.length ? h( 'div', { class: 'lib-row' }, h( 'button', { class: 'primary', onclick: async () => {

					const guids = [ ...checks ].filter( ( [ , box ] ) => box.checked ).map( ( [ guid ] ) => guid );
					const merged = await this.api.call( 'library.merge', { library: report.library, guids } );
					if ( merged ) this.api.library.setReport( { ...report, diff: await this.api.call( 'library.diff', { library: report.library } ) } );

				} }, 'Take checked types from that library' ) ) : null,
			);

		}

	}

}

// --- Drawings ------------------------------------------------------------------------

function bounds( rings ) {

	const pts = rings.flat();
	if ( ! pts.length ) return { minX: - 1, minY: - 1, w: 2, h: 2 };
	const xs = pts.map( ( p ) => p[ 0 ] ), ys = pts.map( ( p ) => p[ 1 ] );
	const minX = Math.min( ...xs ), minY = Math.min( ...ys );
	return { minX, minY, w: Math.max( Math.max( ...xs ) - minX, 1e-6 ), h: Math.max( Math.max( ...ys ) - minY, 1e-6 ) };

}

function profileSvg( outline ) {

	const rings = [ outline.outer, ...( outline.voids ?? [] ) ].filter( ( r ) => r.length );
	const b = bounds( rings );
	const pad = Math.max( b.w, b.h ) * 0.1;
	const path = rings.map( ( r ) => 'M' + r.map( ( [ x, y ] ) => `${ x },${ - y }` ).join( 'L' ) + 'Z' ).join( '' );
	return svg( 'svg', { class: 'lib-sketch', viewBox: `${ b.minX - pad } ${ - b.minY - b.h - pad } ${ b.w + 2 * pad } ${ b.h + 2 * pad }`, style: 'cursor: default; height: 160px' },
		svg( 'path', { d: path, fill: 'var(--dui-color-accent-soft, rgba(80,160,255,.25))', stroke: 'var(--dui-color-accent, #4af)', 'stroke-width': Math.max( b.w, b.h ) / 150, 'fill-rule': 'evenodd' } ),
	);

}

function sketchSvg( points, onAdd ) {

	const b = bounds( [ points.length ? points : [[ 0, 0 ], [ 0.5, 0.5 ]] ] );
	const size = Math.max( b.w, b.h ) * 1.6;
	const cx = b.minX + b.w / 2, cy = b.minY + b.h / 2;
	const view = [ cx - size / 2, - cy - size / 2, size, size ];
	const stroke = size / 200;
	const el = svg( 'svg', { class: 'lib-sketch', viewBox: view.join( ' ' ), preserveAspectRatio: 'xMidYMid meet' },
		svg( 'line', { x1: view[ 0 ], y1: 0, x2: view[ 0 ] + size, y2: 0, stroke: 'currentColor', 'stroke-opacity': 0.2, 'stroke-width': stroke } ),
		svg( 'line', { x1: 0, y1: view[ 1 ], x2: 0, y2: view[ 1 ] + size, stroke: 'currentColor', 'stroke-opacity': 0.2, 'stroke-width': stroke } ),
		points.length > 1 ? svg( 'polygon', { points: points.map( ( [ x, y ] ) => `${ x },${ - y }` ).join( ' ' ), fill: 'var(--dui-color-accent-soft, rgba(80,160,255,.25))', stroke: 'var(--dui-color-accent, #4af)', 'stroke-width': stroke } ) : null,
		...points.map( ( [ x, y ] ) => svg( 'circle', { cx: x, cy: - y, r: stroke * 2.5, fill: 'var(--dui-color-accent, #4af)' } ) ),
	);
	el.addEventListener( 'click', ( event ) => {

		const pt = el.createSVGPoint();
		pt.x = event.clientX;
		pt.y = event.clientY;
		const local = pt.matrixTransform( el.getScreenCTM().inverse() );
		onAdd( [ local.x, - local.y ] );

	} );
	return el;

}

function layerStack( items ) {

	const total = items.reduce( ( n, l ) => n + ( l.thickness ?? 0 ), 0 ) || 1;
	const materials = this.api.read( 'materials.list' ) ?? [];
	return h( 'div', { class: 'lib-stack', title: 'Layers, exterior first' }, items.map( ( l ) => {

		const m = materials.find( ( x ) => x.id === l.material?.id );
		return h( 'div', { style: { width: `${ 100 * ( l.thickness ?? 0 ) / total }%`, background: m?.colour ? hexColour( m.colour.colour ) : '#999' }, title: `${ l.material?.name ?? '—' } ${ fmt( l.thickness ) }` }, l.material?.name ?? '' );

	} ) );

}

export default [ LibraryBrowserPanelUI, LibraryEditorPanelUI, LibraryReportPanelUI ];
