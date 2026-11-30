// This file was generated with the assistance of an AI coding tool.
//
// The Family Editor: a simple, friendly editor for the things (IFC types) of a
// library. Pick a thing on the shelf, click a part in 3D, paint it, make it
// bigger, move it, add blocks, slide its sizes. It works on the library core
// (LibraryDocument) directly and draws with its own small viewer, so it needs
// nothing from Bonsai Web and costs nothing until it is opened.
//
//   const editor = await createFamilyEditor( container, { onSwitch, modelText } );
//     onSwitch( 'bonsai', { ifc, name } )   asked to show the library in Bonsai Web
//     modelText() → { text, name, guid }    the model open in Bonsai Web, if any
//   editor.show( { ifc, name, guid } );   // optional: a model to edit, a thing to open
//
// Each thing is edited in a sandbox (one type alone in a small file) and is
// written back to the library when another thing is picked, or on save.

import { LibraryDocument } from '../core/index.js';
import { tessellate } from './mesher.js';
import { BLOCKS, PAINTS, THINGS, makeStarterLibrary, makeThing, paintId } from './starter.js';
import { CSS } from './styles.js';
import { View3D } from './view3d.js';

// --- DOM -------------------------------------------------------------------------------

function h( tag, attrs = {}, ...children ) {

	const el = document.createElement( tag );
	for ( const [ k, v ] of Object.entries( attrs ?? {} ) ) {

		if ( v === null || v === undefined || v === false ) continue;
		if ( k === 'class' ) el.className = v;
		else if ( k === 'style' && typeof v === 'object' ) Object.assign( el.style, v );
		else if ( k.startsWith( 'on' ) && typeof v === 'function' ) el.addEventListener( k.slice( 2 ).toLowerCase(), v );
		else if ( k === 'value' ) el.value = v;
		else if ( k === 'checked' ) el.checked = Boolean( v );
		else if ( v === true ) el.setAttribute( k, '' );
		else el.setAttribute( k, v );

	}

	for ( const c of children.flat( Infinity ) ) if ( c !== null && c !== undefined && c !== false ) el.append( c instanceof Node ? c : document.createTextNode( String( c ) ) );
	return el;

}

const css = ( [ r, g, b ] = [ 0.85, 0.87, 0.9 ] ) => `rgb(${ Math.round( r * 255 ) }, ${ Math.round( g * 255 ) }, ${ Math.round( b * 255 ) })`;
const round = ( v, d = 2 ) => + Number( v ).toFixed( d );

const EMOJI = [
	[ /Door/, '🚪' ], [ /Window/, '🪟' ], [ /Wall/, '🧱' ], [ /Column/, '🏛️' ], [ /Beam|Member/, '📏' ], [ /Slab|Plate|Covering/, '🟫' ],
	[ /Roof/, '🏠' ], [ /Stair/, '🪜' ], [ /Railing/, '🚧' ], [ /Furniture/, '🪑' ], [ /Light/, '💡' ], [ /Sanitary/, '🚽' ], [ /Transport/, '🛗' ],
	[ /Pipe|Duct/, '🧪' ], [ /Footing|Pile/, '⛏️' ],
];
const emojiOf = ( type ) => EMOJI.find( ( [ re ] ) => re.test( type ) )?.[ 1 ] ?? '📦';

function download( name, text ) {

	const url = URL.createObjectURL( new Blob( [ text ], { type: 'application/x-step' } ) );
	const a = h( 'a', { href: url, download: name } );
	document.body.append( a );
	a.click();
	a.remove();
	setTimeout( () => URL.revokeObjectURL( url ), 1000 );

}

function pickFile( accept ) {

	return new Promise( ( resolve ) => {

		const input = h( 'input', { type: 'file', accept, style: { display: 'none' } } );
		input.addEventListener( 'change', async () => {

			const file = input.files?.[ 0 ];
			resolve( file ? { name: file.name, text: await file.text() } : null );
			input.remove();

		}, { once: true } );
		document.body.append( input );
		input.click();

	} );

}

let styled = false;

// --- The editor ---------------------------------------------------------------------------

export async function createFamilyEditor( container, options = {} ) {

	if ( ! styled ) {

		document.head.append( h( 'style', { id: 'family-editor-styles' }, CSS ) );
		styled = true;

	}

	const editor = new FamilyEditor( container, options );
	await editor.init();
	return editor;

}

class FamilyEditor {

	constructor( container, { onSwitch = null, modelText = null, title = 'Family Editor' } = {} ) {

		this.container = container;
		this.onSwitch = onSwitch;
		this.modelText = modelText;
		this.title = title;
		this.library = null;
		this.sandbox = null;
		this.thing = null; // the thing's type id in the library
		this.selected = null; // item id, or { layer: index }
		this.cutting = null;
		this.paint = 'Orange';
		this.queue = Promise.resolve();
		this.busy = 0;
		this.framed = null;
		this.root = h( 'div', { class: 'fe', tabindex: '-1' } );
		container.append( this.root );
		this.onKey = ( e ) => this.key( e );

	}

	async init() {

		this.root.replaceChildren( this.topBar(), h( 'div', { class: 'fe-start' }, h( 'div', { class: 'fe-busy' }, 'Getting ready…' ) ) );

	}

	// --- Life ------------------------------------------------------------------------

	show( detail = {} ) {

		this.root.hidden = false;
		window.addEventListener( 'keydown', this.onKey, true );
		this.view?.resume();
		if ( detail.ifc ) return this.task( () => this.openText( detail.ifc, detail.name ?? 'model.ifc', detail.guid ) );
		if ( ! this.library ) this.renderStart( detail );
		return null;

	}

	hide() {

		window.removeEventListener( 'keydown', this.onKey, true );
		this.view?.suspend();
		this.root.hidden = true;

	}

	dispose() {

		this.hide();
		this.view?.dispose();
		this.root.remove();

	}

	task( fn ) {

		this.busy ++;
		this.renderBusy();
		this.queue = this.queue.then( fn ).catch( ( error ) => {

			console.error( error );
			this.toast( error.message, true );

		} ).finally( () => {

			this.busy --;
			this.renderBusy();

		} );
		return this.queue;

	}

	toast( text, bad = false ) {

		this.toastEl?.remove();
		this.toastEl = h( 'div', { class: `fe-toast${ bad ? ' bad' : '' }` }, text );
		( this.stage ?? this.root ).append( this.toastEl );
		const el = this.toastEl;
		setTimeout( () => el.remove(), bad ? 6000 : 2500 );

	}

	// --- Library ----------------------------------------------------------------------

	async useLibrary( doc, typeId = null ) {

		this.library = doc;
		this.sandbox = null;
		this.thing = null;
		await this.renderMain();
		const types = await doc.run( 'types.list' );
		const first = typeId ?? types.find( ( t ) => t.hasGeometry )?.id ?? types[ 0 ]?.id;
		await this.renderShelf();
		if ( ! first ) return;
		try {

			await this.open( first );

		} catch ( error ) {

			console.error( error );
			this.toast( `Could not open that thing: ${ error.message }`, true );

		}

	}

	async openText( text, name, guid = null ) {

		const doc = await LibraryDocument.open( text, name );
		let id = null;
		if ( guid ) {

			try {

				const entity = doc.file.byGuid( guid );
				const type = entity?.isA( 'IfcTypeObject' ) ? entity : [ ...( entity?.IsTypedBy ?? entity?.IsDefinedBy ?? [] ) ].find( ( r ) => r.isA( 'IfcRelDefinesByType' ) )?.RelatingType;
				id = type?.id() ?? null;

			} catch {

				id = null;

			}

		}

		await this.useLibrary( doc, id );

	}

	/** Write the thing being edited back into the library. */
	async commit() {

		if ( ! this.sandbox?.dirty ) return;
		const result = await this.sandbox.commit( { mode: 'replace' } );
		this.thing = result.type;

	}

	async open( typeId ) {

		await this.commit();
		this.sandbox = await this.library.editType( typeId );
		this.thing = typeId;
		this.selected = null;
		this.cutting = null;
		this.framed = null;
		await this.refresh();

	}

	// --- Drawing the thing ------------------------------------------------------------

	async refresh() {

		const sb = this.sandbox;
		if ( ! sb ) return;
		this.desc = await sb.run( 'type.describe', { type: sb.typeId } );
		// The sandbox's own preview occurrence is not a use of the thing.
		this.desc.occurrences = this.desc.occurrences.filter( ( o ) => o.name !== '__library_preview__' );
		this.recipe = await sb.run( 'parametric.get', { type: sb.typeId } );
		this.materials = await sb.run( 'materials.list' );
		const body = this.desc.geometry.find( ( g ) => g.context === 'Body' );
		this.top = new Map();
		const colours = new Map();
		const claim = ( item, topId, look ) => {

			this.top.set( item.id, topId );
			if ( look ) colours.set( item.id, look );
			if ( item.kind === 'boolean' ) {

				claim( item.first, topId, look ?? item.first.style );
				claim( item.second, topId, look );

			}

		};

		for ( const item of body?.items ?? [] ) claim( item, item.id, item.style );
		// Items inside nested things pick as the nested thing.
		for ( const item of ( body?.items ?? [] ).filter( ( i ) => i.kind === 'mapped' && i.sourceType ) ) {

			for ( const g of await sb.run( 'geometry.describe', { type: item.sourceType.id } ) ) for ( const inner of g.items ) claim( inner, item.id, inner.style );

		}

		if ( ! this.view ) {

			this.view = await View3D.create( this.canvasHost );
			this.view.onPick = ( id ) => this.picked( id );

		}

		let meshes = await tessellate( sb.file, sb.file.librarySchema ?? 'IFC4' );
		const layers = this.layers();
		if ( ! meshes.length && layers.length ) meshes = this.sandwichMeshes( layers );
		const frame = this.framed !== this.thing;
		this.framed = this.thing;
		this.view.setMeshes( meshes, { frame, colours } );
		this.view.highlight( this.selected && typeof this.selected === 'number' ? [ ...this.top ].filter( ( [ , t ] ) => t === this.selected ).map( ( [ id ] ) => id ) : [] );
		this.renderSide();
		this.renderShelf();
		this.renderHint();
		this.renderTop();

	}

	layers() {

		const m = this.desc?.material;
		const set = m?.kind === 'set' ? m : m?.set;
		return set?.type === 'IfcMaterialLayerSet' ? set.items : [];

	}

	// A sample piece of a layered thing (a wall type has no body of its own).
	sandwichMeshes( layers ) {

		const u = 1 / ( this.overviewScale ?? 1 );
		const w = 1.6 * u, hgt = 1.2 * u;
		let y = 0;
		return layers.map( ( layer, i ) => {

			const t = Math.max( layer.thickness ?? 0, 0.002 * u );
			const box = boxTriangles( [ - w / 2, y, 0 ], [ w, t, hgt ] );
			y += t;
			const colour = this.materials.find( ( m ) => m.id === layer.material?.id )?.colour;
			return { itemId: - ( i + 1 ), positions: box, normals: null, colour: colour ? [ ...colour.colour, 1 - ( colour.transparency ?? 0 ) ] : null };

		} );

	}

	// One nudge: 10 cm in file units (overviewScale is metres per file unit).
	get step() {

		return 0.1 / ( this.overviewScale ?? 1 );

	}

	// --- Picking ----------------------------------------------------------------------

	picked( id ) {

		if ( id === null ) {

			this.cutting = null;
			this.select( null );
			return;

		}

		if ( id < 0 ) {

			this.select( { layer: - id - 1 } );
			return;

		}

		const top = this.top.get( id ) ?? id;
		if ( this.cutting && this.cutting !== top ) {

			const first = this.cutting;
			this.cutting = null;
			this.task( async () => {

				await this.sandbox.run( 'boolean.add', { type: this.sandbox.typeId, first, second: top, operator: 'DIFFERENCE' } );
				this.selected = null;
				await this.refresh();
				this.toast( 'Hole made! ✂️' );

			} );
			return;

		}

		this.select( top );

	}

	select( selection ) {

		this.selected = selection;
		const ids = typeof selection === 'number' ? [ ...this.top ].filter( ( [ , t ] ) => t === selection ).map( ( [ id ] ) => id ) : selection?.layer !== undefined ? [ - selection.layer - 1 ] : [];
		this.view?.highlight( ids );
		this.renderSide();
		this.renderHint();

	}

	selectedItem() {

		if ( typeof this.selected !== 'number' ) return null;
		const body = this.desc?.geometry.find( ( g ) => g.context === 'Body' );
		return body?.items.find( ( i ) => i.id === this.selected ) ?? null;

	}

	// --- Actions ----------------------------------------------------------------------

	edit( command, args, message = null ) {

		return this.task( async () => {

			const result = await this.sandbox.run( command, { type: this.sandbox.typeId, ...args } );
			await this.refresh();
			if ( message ) this.toast( message );
			return result;

		} );

	}

	addBlock( block ) {

		this.task( async () => {

			const box = this.view?._box();
			const s = this.step * 5;
			const empty = ! this.view?.meshes.size || this.sandbox.file.byId( this.sandbox.typeId ).RepresentationMaps?.length === 0;
			const at = empty || ! box ? [ 0, 0, 0 ] : [ ( box.min.x + box.max.x ) / 2, ( box.min.y + box.max.y ) / 2, box.max.z ];
			const material = await paintId( this.sandbox, this.paint );
			const item = await this.sandbox.run( 'item.add', { type: this.sandbox.typeId, ...block.spec( s, at ), material } );
			this.selected = item.id;
			await this.refresh();
			this.toast( `${ block.emoji } ${ block.label } added` );

		} );

	}

	paintWith( name ) {

		this.paint = name;
		const sel = this.selected;
		if ( typeof sel === 'number' ) {

			this.task( async () => {

				const material = await paintId( this.sandbox, name );
				await this.sandbox.run( 'item.style', { item: sel, material } );
				await this.refresh();

			} );

		} else if ( sel?.layer !== undefined ) {

			const layer = this.layers()[ sel.layer ];
			this.task( async () => {

				const material = await paintId( this.sandbox, name );
				await this.sandbox.run( 'layer.edit', { layer: layer.id, material } );
				await this.refresh();

			} );

		} else this.renderSide();

	}

	paintAll() {

		const body = this.desc?.geometry.find( ( g ) => g.context === 'Body' );
		this.task( async () => {

			const material = await paintId( this.sandbox, this.paint );
			for ( const item of body?.items ?? [] ) await this.sandbox.run( 'item.style', { item: item.id, material } );
			await this.refresh();

		} );

	}

	async resize( item, how ) {

		const sb = this.sandbox;
		const step = this.step;
		if ( item.kind === 'extrusion' ) {

			const profile = await sb.run( 'profile.describe', { profile: item.profile.id } );
			const p = profile.parameters;
			if ( how === 'taller' || how === 'shorter' ) return sb.run( 'item.edit', { item: item.id, depth: Math.max( step / 5, item.depth + ( how === 'taller' ? step : - step ) ) } );
			if ( p?.XDim !== undefined && ( how === 'wider' || how === 'thinner' ) ) return sb.run( 'profile.edit', { profile: profile.id, values: { XDim: Math.max( step / 5, p.XDim + ( how === 'wider' ? step : - step ) ) } } );
			if ( p?.YDim !== undefined && ( how === 'deeper' || how === 'shallower' ) ) return sb.run( 'profile.edit', { profile: profile.id, values: { YDim: Math.max( step / 5, p.YDim + ( how === 'deeper' ? step : - step ) ) } } );
			if ( p?.Radius !== undefined && ( how === 'bigger' || how === 'smaller' ) ) return sb.run( 'profile.edit', { profile: profile.id, values: { Radius: Math.max( step / 10, p.Radius * ( how === 'bigger' ? 1.15 : 1 / 1.15 ) ) } } );
			if ( /Arbitrary/.test( profile.type ) && ( how === 'bigger' || how === 'smaller' ) ) return this.scaleOutline( profile, how === 'bigger' ? 1.15 : 1 / 1.15 );

		}

		if ( item.kind === 'revolution' ) {

			const profile = await sb.run( 'profile.describe', { profile: item.profile.id } );
			if ( /Arbitrary/.test( profile.type ) ) return this.scaleOutline( profile, how === 'bigger' ? 1.15 : 1 / 1.15 );

		}

		if ( item.kind === 'sweptDisk' ) return sb.run( 'item.edit', { item: item.id, radius: item.radius * ( how === 'bigger' ? 1.2 : 1 / 1.2 ) } );
		if ( item.kind === 'mapped' ) return sb.run( 'item.edit', { item: item.id, scale: ( item.scale ?? 1 ) * ( how === 'bigger' ? 1.15 : 1 / 1.15 ) } );
		return null;

	}

	scaleOutline( profile, k ) {

		const ring = profile.outline.outer;
		const points = ( ring.length > 1 && ring[ 0 ][ 0 ] === ring.at( - 1 )[ 0 ] && ring[ 0 ][ 1 ] === ring.at( - 1 )[ 1 ] ? ring.slice( 0, - 1 ) : ring ).map( ( [ x, y ] ) => [ x * k, y * k ] );
		return this.sandbox.run( 'profile.editArbitrary', { profile: profile.id, points } );

	}

	sizeButtons( item ) {

		const run = ( how ) => this.task( async () => {

			await this.resize( item, how );
			await this.refresh();

		} );
		const b = ( how, label ) => h( 'button', { class: 'fe-btn', onclick: () => run( how ) }, label );
		if ( item.kind === 'extrusion' ) {

			const up = ! item.position?.axis || Math.abs( item.position.axis[ 2 ] ) > 0.99;
			const parts = [ b( 'taller', up ? '⬆️ Taller' : '➡️ Longer' ), b( 'shorter', up ? '⬇️ Shorter' : '⬅️ Shorter' ) ];
			const profileType = item.profile?.type ?? '';
			if ( /Rectangle/.test( profileType ) ) parts.push( b( 'wider', '↔️ Wider' ), b( 'thinner', '➖ Thinner' ), b( 'deeper', '↕️ Deeper' ), b( 'shallower', '➖ Shallower' ) );
			else parts.push( b( 'bigger', '➕ Fatter' ), b( 'smaller', '➖ Thinner' ) );
			return h( 'div', { class: 'fe-grid2' }, parts );

		}

		if ( [ 'revolution', 'sweptDisk', 'mapped' ].includes( item.kind ) ) return h( 'div', { class: 'fe-grid2' }, b( 'bigger', '➕ Bigger' ), b( 'smaller', '➖ Smaller' ) );
		return h( 'div', { class: 'fe-muted' }, 'This part can be moved, painted and copied.' );

	}

	move( item, translate, rotate = 0 ) {

		this.edit( 'item.transform', { item: item.id, translate: translate.map( ( v ) => v * this.step ), rotate } );

	}

	// --- Keys -------------------------------------------------------------------------

	key( e ) {

		if ( this.root.hidden ) return;
		const typing = /INPUT|TEXTAREA|SELECT/.test( e.target?.tagName ) && e.target.type !== 'range' && e.target.type !== 'checkbox';
		// The editor owns the keyboard while it is shown: Bonsai Web's shortcuts stay quiet.
		e.stopPropagation();
		if ( typing ) return;
		const ctrl = e.ctrlKey || e.metaKey;
		const item = this.selectedItem();
		if ( ctrl && e.key.toLowerCase() === 'z' ) {

			e.preventDefault();
			this.undo( e.shiftKey );

		} else if ( ctrl && e.key.toLowerCase() === 'y' ) {

			e.preventDefault();
			this.undo( true );

		} else if ( ( e.key === 'Delete' || e.key === 'Backspace' ) && item ) {

			e.preventDefault();
			this.edit( 'item.remove', { item: item.id }, 'Part removed' );
			this.selected = null;

		} else if ( e.key === 'Escape' ) {

			this.cutting = null;
			this.select( null );

		} else if ( item && e.key.startsWith( 'Arrow' ) ) {

			e.preventDefault();
			const d = { ArrowLeft: [ - 1, 0, 0 ], ArrowRight: [ 1, 0, 0 ], ArrowUp: e.shiftKey ? [ 0, 0, 1 ] : [ 0, 1, 0 ], ArrowDown: e.shiftKey ? [ 0, 0, - 1 ] : [ 0, - 1, 0 ] }[ e.key ];
			this.move( item, d );

		} else if ( e.key === 'f' ) this.view?.frameAll();

	}

	undo( redo = false ) {

		const doc = this.sandbox ?? this.library;
		if ( ! doc ) return;
		this.task( async () => {

			const done = redo ? await doc.redo() : await doc.undo();
			if ( ! done ) return this.toast( redo ? 'Nothing to redo' : 'Nothing to undo' );
			this.selected = null;
			await this.refresh();
			return null;

		} );

	}

	// --- Screens ----------------------------------------------------------------------

	topBar() {

		this.topEl = h( 'div', { class: 'fe-top' } );
		this.renderTop();
		return this.topEl;

	}

	renderTop() {

		if ( ! this.topEl ) return;
		const doc = this.sandbox ?? this.library;
		this.topEl.replaceChildren( ...[
			h( 'div', { class: 'fe-logo' }, '🧩 ', this.title, this.library ? h( 'small', {}, this.library.name ) : null ),
			this.library ? [
				h( 'button', { class: 'fe-pill', disabled: ! doc?.canUndo, title: 'Undo (Ctrl+Z)', onclick: () => this.undo() }, '↶', h( 'span', { class: 'lbl' }, ' Undo' ) ),
				h( 'button', { class: 'fe-pill', disabled: ! doc?.canRedo, title: 'Redo (Ctrl+Y)', onclick: () => this.undo( true ) }, '↷', h( 'span', { class: 'lbl' }, ' Redo' ) ),
				h( 'button', { class: 'fe-pill', title: 'Download the library as .ifc', onclick: () => this.save() }, '💾', h( 'span', { class: 'lbl' }, ' Save' ) ),
				h( 'button', { class: 'fe-pill quiet', onclick: () => this.renderStart() }, '📂', h( 'span', { class: 'lbl' }, ' Other box' ) ),
				this.onSwitch ? h( 'button', { class: 'fe-pill solid', title: 'Load these things into Bonsai Web', onclick: () => this.sendToBonsai() }, '🏗️', h( 'span', { class: 'lbl' }, ' Show in Bonsai' ) ) : null,
			] : null,
		].flat().filter( Boolean ) );

	}

	renderBusy() {

		if ( ! this.stage ) return;
		this.busyEl ??= h( 'div', { class: 'fe-busy' }, '⏳ Building…' );
		if ( this.busy > 0 ) this.stage.append( this.busyEl );
		else this.busyEl.remove();

	}

	renderStart( detail = {} ) {

		const bonsaiModel = Boolean( this.modelText ) && detail.hasModel !== false;
		const choose = ( fn ) => this.task( async () => {

			await fn();

		} );
		const sheet = h( 'div', { class: 'fe-sheet' },
			h( 'h2', {}, '🧩 What shall we build?' ),
			h( 'div', { class: 'fe-muted' }, 'Things you make here are real BIM objects (IFC types): doors, tables, walls…' ),
			h( 'div', { class: 'fe-pick' },
				h( 'button', { onclick: () => choose( async () => this.useLibrary( await makeStarterLibrary( LibraryDocument ) ) ) }, h( 'span', {}, '🎒' ), 'My toy box', h( 'small', { class: 'fe-muted' }, 'a table, a door, a house…' ) ),
				h( 'button', { onclick: () => choose( async () => this.useLibrary( await LibraryDocument.create( { name: 'My things' } ) ) ) }, h( 'span', {}, '✨' ), 'Empty box' ),
				h( 'button', { onclick: () => choose( async () => {

					const file = await pickFile( '.ifc' );
					if ( file ) await this.openText( file.text, file.name );

				} ) }, h( 'span', {}, '📂' ), 'Open a file' ),
				bonsaiModel ? h( 'button', { onclick: () => choose( async () => {

					const model = await this.modelText();
					if ( ! model ) return this.toast( 'Bonsai Web has no model open' );
					return this.openText( model.text, model.name, model.guid );

				} ) }, h( 'span', {}, '🏗️' ), 'From Bonsai Web', h( 'small', { class: 'fe-muted' }, 'the model that is open there' ) ) : null,
			),
		);
		this.stage = null;
		this.root.replaceChildren( this.topBar(), h( 'div', { class: 'fe-start' }, sheet ) );

	}

	async renderMain() {

		this.overviewScale = ( await this.library.run( 'overview' ) ).metresPerUnit ?? 1;
		this.shelfEl = h( 'div', { class: 'fe-shelf' } );
		this.canvasHost = h( 'div', { style: { position: 'absolute', inset: '0' } } );
		this.hintEl = h( 'div', { class: 'fe-hint' } );
		this.stage = h( 'div', { class: 'fe-stage' }, this.canvasHost, this.hintEl,
			h( 'div', { class: 'fe-blocks' }, BLOCKS.map( ( b ) => h( 'button', { class: 'fe-block', title: `Add a ${ b.label.toLowerCase() }`, onclick: () => this.addBlock( b ) }, h( 'span', {}, b.emoji ), b.label ) ) ) );
		this.sideEl = h( 'div', { class: 'fe-side' } );
		this.root.replaceChildren( this.topBar(), this.shelfEl, this.stage, this.sideEl );
		if ( this.view ) {

			// The canvas moves into the new stage.
			this.canvasHost.append( this.view.renderer.domElement );
			this.view.container = this.canvasHost;
			this.view.resizeObserver.disconnect();
			this.view.resizeObserver.observe( this.canvasHost );

		}

		this.renderBusy();

	}

	async renderShelf() {

		if ( ! this.shelfEl || ! this.library ) return;
		const types = await this.library.run( 'types.list' );
		const current = this.desc?.name;
		this.shelfEl.replaceChildren( ...[
			h( 'h3', {}, `My things (${ types.length })` ),
			h( 'button', { class: 'fe-new', onclick: () => this.renderNewThing() }, '＋ New thing' ),
			types.sort( ( a, b ) => String( a.name ).localeCompare( String( b.name ) ) ).map( ( t ) => h( 'button', {
				class: `fe-card${ t.id === this.thing ? ' on' : '' }`,
				onclick: () => t.id !== this.thing && this.task( () => this.open( t.id ) ),
			},
			h( 'span', { class: 'emoji' }, emojiOf( t.type ) ),
			h( 'span', { style: { flex: '1', minWidth: '0' } }, h( 'div', { class: 'name' }, t.id === this.thing && current ? current : t.name ?? 'Thing' ), h( 'div', { class: 'sub' }, `${ t.type.replace( /^Ifc|Type$/g, '' ) }${ t.parametric ? ' · stretchy' : '' }${ t.occurrences ? ` · used ${ t.occurrences }×` : '' }` ) ),
			) ),
		].flat() );

	}

	renderHint() {

		if ( ! this.hintEl ) return;
		const item = this.selectedItem();
		this.hintEl.className = `fe-hint${ this.cutting ? ' cut' : '' }`;
		this.hintEl.textContent = this.cutting ? '✂️ Now click the part that makes the hole'
			: item ? `Picked part ${ this.partNumber( item.id ) } · arrows move it · Delete removes it`
				: this.selected?.layer !== undefined ? `Picked layer ${ this.selected.layer + 1 } · pick a paint or change its thickness`
					: this.view?.meshes.size ? '👆 Click a part to pick it · drag to turn · scroll to zoom' : 'Add a block from the bar below 👇';

	}

	partNumber( id ) {

		const body = this.desc?.geometry.find( ( g ) => g.context === 'Body' );
		return ( body?.items.findIndex( ( i ) => i.id === id ) ?? - 1 ) + 1;

	}

	renderNewThing() {

		const close = () => modal.remove();
		const modal = h( 'div', { class: 'fe-modal', onclick: ( e ) => e.target === modal && close() },
			h( 'div', { class: 'fe-sheet' },
				h( 'h2', {}, 'Make a new thing' ),
				h( 'div', { class: 'fe-pick' },
					THINGS.map( ( t ) => h( 'button', { onclick: () => {

						close();
						this.task( async () => {

							await this.commit();
							const id = await makeThing( this.library, t );
							await this.open( id );
							this.toast( `${ t.emoji } ${ t.label } made! Try the sliders →` );

						} );

					} }, h( 'span', {}, t.emoji ), t.label ) ),
					h( 'button', { onclick: () => {

						close();
						this.task( async () => {

							await this.commit();
							const type = await this.library.run( 'type.create', { ifcClass: 'IfcBuildingElementProxyType', name: 'New thing' } );
							await this.open( type.id );

						} );

					} }, h( 'span', {}, '⬜' ), 'Empty' ),
				),
				h( 'div', { class: 'fe-row' }, h( 'button', { class: 'fe-pill quiet', onclick: close }, 'Close' ) ),
			) );
		this.root.append( modal );

	}

	renderSide() {

		if ( ! this.sideEl || ! this.desc ) return;
		const item = this.selectedItem();
		const layerSel = this.selected?.layer;
		const boxes = [];
		const paintBox = h( 'div', { class: 'fe-box' },
			h( 'h3', {}, item ? '🎨 Paint this part' : layerSel !== undefined ? '🎨 Paint this layer' : '🎨 Paint' ),
			h( 'div', { class: 'fe-paints' }, PAINTS.map( ( p ) => h( 'button', {
				class: `fe-paint${ this.paint === p.name ? ' on' : '' }`, title: p.name,
				style: { background: css( p.colour ), opacity: p.transparency ? 0.7 : 1 },
				onclick: () => this.paintWith( p.name ),
			} ) ) ),
			! item && layerSel === undefined ? h( 'div', { class: 'fe-row' }, h( 'span', { class: 'fe-muted', style: { flex: 1 } }, `New blocks are ${ this.paint }` ), h( 'button', { class: 'fe-chip', onclick: () => this.paintAll() }, 'Paint everything' ) ) : null,
		);

		if ( item ) {

			boxes.push( h( 'div', { class: 'fe-box' },
				h( 'div', { class: 'fe-row' }, h( 'h3', { style: { flex: 1, margin: 0 } }, `Part ${ this.partNumber( item.id ) }` ), h( 'button', { class: 'fe-chip', onclick: () => this.select( null ) }, 'Done' ) ),
				h( 'h3', {}, '📏 Size' ), this.sizeButtons( item ),
				h( 'h3', {}, '🧭 Move' ),
				h( 'div', { class: 'fe-grid3' },
					h( 'button', { class: 'fe-btn', title: 'Turn left', onclick: () => this.move( item, [ 0, 0, 0 ], 15 ) }, '↺' ),
					h( 'button', { class: 'fe-btn', title: 'Back', onclick: () => this.move( item, [ 0, 1, 0 ] ) }, '⬆️' ),
					h( 'button', { class: 'fe-btn', title: 'Turn right', onclick: () => this.move( item, [ 0, 0, 0 ], - 15 ) }, '↻' ),
					h( 'button', { class: 'fe-btn', title: 'Left', onclick: () => this.move( item, [ - 1, 0, 0 ] ) }, '⬅️' ),
					h( 'button', { class: 'fe-btn', title: 'Front', onclick: () => this.move( item, [ 0, - 1, 0 ] ) }, '⬇️' ),
					h( 'button', { class: 'fe-btn', title: 'Right', onclick: () => this.move( item, [ 1, 0, 0 ] ) }, '➡️' ),
					h( 'button', { class: 'fe-btn', title: 'Up', onclick: () => this.move( item, [ 0, 0, 1 ] ) }, '🔼 Up' ),
					h( 'button', { class: 'fe-btn empty' } ),
					h( 'button', { class: 'fe-btn', title: 'Down', onclick: () => this.move( item, [ 0, 0, - 1 ] ) }, '🔽 Down' ),
				),
				h( 'div', { class: 'fe-grid3' },
					h( 'button', { class: 'fe-btn', title: 'Make a copy next to it', onclick: () => this.task( async () => {

						const copy = await this.sandbox.run( 'item.copy', { type: this.sandbox.typeId, item: item.id, offset: [ this.step * 2, 0, 0 ] } );
						this.selected = copy.id;
						await this.refresh();

					} ) }, '📑 Copy' ),
					h( 'button', { class: 'fe-btn', title: 'Cut a hole with another part', onclick: () => {

						this.cutting = item.id;
						this.renderHint();

					} }, '✂️ Hole' ),
					h( 'button', { class: 'fe-btn bad', onclick: () => {

						this.selected = null;
						this.edit( 'item.remove', { item: item.id }, 'Part removed' );

					} }, '🗑️ Bin' ),
				),
				item.kind === 'boolean' ? h( 'button', { class: 'fe-btn', onclick: () => this.edit( 'boolean.remove', { result: item.id }, 'Hole filled' ) }, '🩹 Fill the hole' ) : null,
			) );
			boxes.push( paintBox );

		} else {

			boxes.push( this.thingBox() );
			boxes.push( paintBox );
			const layers = this.layers();
			if ( layers.length ) boxes.push( this.sandwichBox( layers ) );
			boxes.push( this.recipeBox() );
			boxes.push( this.partsBox() );

		}

		this.sideEl.replaceChildren( ...boxes.filter( Boolean ) );

	}

	thingBox() {

		const name = h( 'input', { class: 'fe-title', value: this.desc.name ?? '', onchange: ( e ) => this.edit( 'type.rename', { name: e.target.value } ) } );
		return h( 'div', { class: 'fe-box' },
			name,
			h( 'div', { class: 'fe-muted' }, `${ emojiOf( this.desc.type ) } ${ this.desc.type }${ this.desc.occurrences.length ? ` · used ${ this.desc.occurrences.length } times` : '' }` ),
			h( 'div', { class: 'fe-row' },
				h( 'button', { class: 'fe-chip', title: 'Make a copy of this thing', onclick: () => this.task( async () => {

					await this.commit();
					const copy = await this.library.run( 'type.duplicate', { type: this.thing } );
					await this.open( copy.id );
					this.toast( 'Copied! 📑' );

				} ) }, '📑 Copy thing' ),
				h( 'button', { class: 'fe-chip', onclick: () => this.view?.frameAll() }, '🔍 Look at it' ),
				h( 'button', { class: 'fe-chip', title: 'Throw this thing away', onclick: () => this.task( async () => {

					if ( this.desc.occurrences.length && ! window.confirm( `${ this.desc.name } is used ${ this.desc.occurrences.length } times. Throw it away anyway?` ) ) return;
					const gone = this.thing;
					this.sandbox = null;
					await this.library.run( 'type.remove', { type: gone } );
					this.thing = null;
					this.desc = null;
					const next = ( await this.library.run( 'types.list' ) )[ 0 ];
					if ( next ) await this.open( next.id );
					else {

						this.view?.setMeshes( [] );
						this.sideEl.replaceChildren();
						await this.renderShelf();

					}

				} ) }, '🗑️' ),
			),
		);

	}

	recipeBox() {

		const recipe = this.recipe?.definition;
		if ( ! recipe ) {

			const canLift = this.desc.geometry.some( ( g ) => g.items.some( ( i ) => i.kind === 'extrusion' ) ) || this.layers().length;
			return h( 'div', { class: 'fe-box' },
				h( 'h3', {}, '🎚️ Sliders' ),
				h( 'div', { class: 'fe-muted' }, canLift ? 'Give this thing sliders, so you can stretch it any time.' : 'Add a box or cylinder first, then give it sliders.' ),
				canLift ? h( 'button', { class: 'fe-btn go', onclick: () => this.edit( 'parametric.lift', {}, 'Now it is stretchy! 🎚️' ) }, '🎚️ Make it stretchy' ) : null,
			);

		}

		const values = this.recipe.values ?? {};
		const u = 1 / ( this.overviewScale ?? 1 );
		const friendly = ( name, spec ) => spec.label ?? name.replace( /^i(\d+)_/, ( _, n ) => `Part ${ Number( n ) + 1 } ` ).replace( /XDim|Width|OverallWidth/, 'width' ).replace( /YDim|OverallDepth/, 'depth' ).replace( /depth$/, 'height' ).replace( /Radius/, 'size' ).replace( /^layer(\d+)$/, ( _, n ) => `Layer ${ Number( n ) + 1 }` );
		const rows = [];
		let timer = 0;
		const apply = ( patch, delay = 0 ) => {

			clearTimeout( timer );
			timer = setTimeout( () => this.edit( 'parametric.regenerate', { values: patch } ), delay );

		};

		for ( const [ name, spec ] of Object.entries( recipe.parameters ?? {} ) ) {

			const value = values[ name ] ?? spec.default;
			if ( spec.type === 'boolean' ) {

				rows.push( h( 'label', { class: 'fe-toggle' }, friendly( name, spec ), h( 'input', { type: 'checkbox', checked: value === true || value === 'true', onchange: ( e ) => apply( { [ name ]: e.target.checked } ) } ) ) );
				continue;

			}

			if ( spec.type === 'enum' ) {

				rows.push( h( 'div', { class: 'fe-toggle' }, friendly( name, spec ), h( 'select', { onchange: ( e ) => apply( { [ name ]: e.target.value } ) }, ( spec.enum ?? [] ).map( ( o ) => h( 'option', { value: o, selected: o === value }, o ) ) ) ) );
				continue;

			}

			if ( ! [ 'length', 'number', 'integer', 'angle' ].includes( spec.type ) ) continue;
			const min = spec.min ?? Math.max( 0, value / 4 ), max = spec.max ?? Math.max( value * 3, value + 1 * u );
			const isLength = spec.type === 'length';
			const out = h( 'output', {}, isLength ? `${ round( value * ( this.overviewScale ?? 1 ) ) } m` : value );
			const slider = h( 'input', { type: 'range', min, max, step: spec.type === 'integer' ? 1 : ( max - min ) / 100, value } );
			slider.addEventListener( 'input', () => {

				const v = Number( slider.value );
				out.textContent = isLength ? `${ round( v * ( this.overviewScale ?? 1 ) ) } m` : v;
				apply( { [ name ]: v }, 350 );

			} );
			rows.push( h( 'div', { class: 'fe-slider' }, h( 'span', {}, friendly( name, spec ) ), slider, out ) );

		}

		const sizes = Object.entries( recipe.catalogue ?? {} );
		const defaults = Object.fromEntries( Object.entries( recipe.parameters ?? {} ).map( ( [ k, s ] ) => [ k, s.default ] ) );
		const sizeName = h( 'input', { placeholder: 'Name this size', style: { flex: 1, padding: '7px 10px', borderRadius: '999px', border: '2px solid var(--fe-line)', font: 'inherit' } } );
		return h( 'div', { class: 'fe-box' },
			h( 'h3', {}, '🎚️ Sliders' ),
			rows.length ? rows : h( 'div', { class: 'fe-muted' }, 'No sliders.' ),
			h( 'h3', {}, '👕 Sizes' ),
			h( 'div', { class: 'fe-row' }, sizes.map( ( [ row, rowValues ] ) => h( 'button', { class: 'fe-chip', title: 'Use this size', onclick: () => this.edit( 'parametric.regenerate', { values: { ...defaults, ...rowValues } }, `Now it is "${ row }"` ) }, row ) ) ),
			h( 'div', { class: 'fe-row' }, sizeName, h( 'button', { class: 'fe-chip add', onclick: () => sizeName.value.trim() && this.edit( 'catalogue.row', { name: sizeName.value.trim() }, 'Size saved 👕' ) }, '＋ Save' ) ),
			sizes.length ? h( 'button', { class: 'fe-btn', title: 'Make one thing for every size', onclick: () => this.task( async () => {

				await this.commit();
				const made = await this.library.run( 'catalogue.apply', { type: this.thing } );
				this.sandbox = await this.library.editType( this.thing );
				await this.refresh();
				this.toast( `Made ${ made.filter( ( m ) => m.created ).length } new things, updated ${ made.filter( ( m ) => ! m.created ).length } 🏭` );

			} ) }, '🏭 Make every size' ) : null,
		);

	}

	sandwichBox( layers ) {

		const total = layers.reduce( ( n, l ) => n + ( l.thickness ?? 0 ), 0 );
		const k = this.overviewScale ?? 1;
		const step = 0.01 / k;
		const set = this.desc.material.kind === 'set' ? this.desc.material : this.desc.material.set;
		return h( 'div', { class: 'fe-box' },
			h( 'h3', {}, `🥪 Layers · ${ round( total * k * 100, 1 ) } cm` ),
			h( 'div', { class: 'fe-sandwich' }, layers.map( ( layer, i ) => {

				const colour = this.materials.find( ( m ) => m.id === layer.material?.id )?.colour?.colour;
				return h( 'div', { class: `fe-layer${ this.selected?.layer === i ? ' on' : '' }`, onclick: () => this.select( { layer: i } ) },
					h( 'span', { class: 'sw', style: { background: css( colour ) } } ),
					h( 'span', {}, `${ layer.name ?? layer.material?.name ?? 'Layer' } · ${ round( ( layer.thickness ?? 0 ) * k * 100, 1 ) } cm` ),
					h( 'span', { class: 'fe-row' },
						h( 'button', { class: 'fe-mini', title: 'Thinner', onclick: ( e ) => {

							e.stopPropagation();
							this.edit( 'layer.edit', { layer: layer.id, thickness: Math.max( step / 2, layer.thickness - step ) } );

						} }, '−' ),
						h( 'button', { class: 'fe-mini', title: 'Thicker', onclick: ( e ) => {

							e.stopPropagation();
							this.edit( 'layer.edit', { layer: layer.id, thickness: layer.thickness + step } );

						} }, '+' ),
						h( 'button', { class: 'fe-mini', title: 'Remove', onclick: ( e ) => {

							e.stopPropagation();
							this.selected = null;
							this.edit( 'setItem.remove', { set: set.id, item: layer.id } );

						} }, '✕' ),
					),
				);

			} ) ),
			h( 'button', { class: 'fe-btn', onclick: () => this.task( async () => {

				const material = await paintId( this.sandbox, this.paint );
				await this.sandbox.run( 'layer.add', { set: set.id, material, thickness: 0.05 / k, name: this.paint } );
				await this.refresh();

			} ) }, `＋ Add a layer (${ this.paint })` ),
			h( 'div', { class: 'fe-muted' }, 'Outside first. Sliders may rebuild the layers.' ),
		);

	}

	partsBox() {

		const body = this.desc.geometry.find( ( g ) => g.context === 'Body' );
		const items = body?.items ?? [];
		if ( ! items.length ) return null;
		return h( 'div', { class: 'fe-box' },
			h( 'h3', {}, `🧩 Parts (${ items.length })` ),
			h( 'div', { class: 'fe-parts' }, items.map( ( item, i ) => h( 'button', {
				class: `fe-part${ this.selected === item.id ? ' on' : '' }`, title: `${ item.kind }`,
				style: { background: css( item.style?.colour ?? item.first?.style?.colour ?? [ 0.6, 0.65, 0.72 ] ) },
				onclick: () => this.select( item.id ),
			}, i + 1 ) ) ),
		);

	}

	// --- Saving and Bonsai -------------------------------------------------------------

	save() {

		this.task( async () => {

			await this.commit();
			const name = this.library.name.endsWith( '.ifc' ) ? this.library.name : `${ this.library.name }.ifc`;
			download( name, this.library.toString() );
			this.library.dirty = false;
			this.toast( `Saved ${ name } 💾` );

		} );

	}

	sendToBonsai() {

		this.task( async () => {

			await this.commit();
			const base = this.library.name.replace( /\.ifc$/i, '' );
			const types = await this.library.run( 'types.list' );
			const placed = types.some( ( t ) => t.occurrences > 0 );
			if ( ! placed && ! types.some( ( t ) => t.hasGeometry ) ) return this.toast( 'Nothing to show yet: give a thing some blocks first' );
			// A library of types only shows nothing in a viewer: send a showroom copy.
			const ifc = placed ? this.library.toString() : await this.library.run( 'library.showroom' );
			await this.onSwitch( 'bonsai', { ifc, name: placed ? `${ base }.ifc` : `${ base } showroom.ifc` } );
			if ( ! placed ) this.toast( 'Sent one of each thing to Bonsai Web' );
			return null;

		} );

	}

}

// Twelve triangles of a box from its min corner and size (for layer samples).
function boxTriangles( [ x, y, z ], [ w, d, hgt ] ) {

	const p = [[ x, y, z ], [ x + w, y, z ], [ x + w, y + d, z ], [ x, y + d, z ], [ x, y, z + hgt ], [ x + w, y, z + hgt ], [ x + w, y + d, z + hgt ], [ x, y + d, z + hgt ]];
	const faces = [[ 0, 2, 1 ], [ 0, 3, 2 ], [ 4, 5, 6 ], [ 4, 6, 7 ], [ 0, 1, 5 ], [ 0, 5, 4 ], [ 1, 2, 6 ], [ 1, 6, 5 ], [ 2, 3, 7 ], [ 2, 7, 6 ], [ 3, 0, 4 ], [ 3, 4, 7 ]];
	return new Float32Array( faces.flatMap( ( f ) => f.flatMap( ( i ) => p[ i ] ) ) );

}
