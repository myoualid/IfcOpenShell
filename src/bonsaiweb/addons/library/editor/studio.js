// This file was generated with the assistance of an AI coding tool.
//
// Two apps on one page: Bonsai Web and the Family Editor, each with its own
// viewer, and a switch between them. A mode is built the first time it is
// opened, so a page that starts in one never pays for the other until asked.
// Leaving the editor stops its viewer; Bonsai's viewer only redraws on demand.
//
//   createStudio( {
//     start: 'bonsai',                                  // or 'editor'; #editor / #bonsai in the URL win
//     bootBonsai: async ( container ) => bonsai,         // how this page starts Bonsai Web in a container
//   } );
//
// Anything can ask for a switch: window.dispatchEvent( new CustomEvent( 'studio:switch',
// { detail: { mode: 'editor', fromModel: true, guid } } ) ): the open model comes along and
// the thing behind `guid` opens first. Inside Bonsai Web, the Library plugin's
// library.openEditor emits the studioSwitch event, which this page listens to.

const CSS = `
.studio-mode { position: fixed; inset: 0; }
.studio-mode[hidden] { display: none !important; }
:root { --studio-switch-room: 290px; }
.studio-switch { position: fixed; z-index: 10000; top: 12px; right: 12px; display: flex; gap: 2px; padding: 3px;
	border-radius: 999px; background: rgba(255,255,255,.94); box-shadow: 0 4px 16px rgba(0,0,0,.18); font: 700 13px/1 "Nunito", "Segoe UI", system-ui, sans-serif; }
.studio-switch button { border: none; background: none; padding: 8px 14px; border-radius: 999px; cursor: pointer; color: #45536a; font: inherit; }
body.studio-in-bonsai .studio-switch { top: auto; right: auto; bottom: 34px; left: 50%; transform: translateX(-50%); }
.studio-switch button.on { background: #2f7bff; color: #fff; }
.studio-switch button:disabled { opacity: .6; cursor: progress; }
`;

export function createStudio( { start = 'bonsai', bootBonsai, loadEditor = () => import( './editor.js' ), editorTitle = 'Family Editor' } = {} ) {

	document.head.append( Object.assign( document.createElement( 'style' ), { textContent: CSS } ) );
	const bonsaiBox = Object.assign( document.createElement( 'div' ), { className: 'studio-mode', id: 'StudioBonsai', hidden: true } );
	const editorBox = Object.assign( document.createElement( 'div' ), { className: 'studio-mode', id: 'StudioEditor', hidden: true } );
	document.body.append( bonsaiBox, editorBox );

	const buttons = {};
	const bar = document.createElement( 'div' );
	bar.className = 'studio-switch';
	for ( const [ mode, label ] of [[ 'bonsai', '🏗️ Bonsai Web' ], [ 'editor', `🧩 ${ editorTitle }` ]] ) {

		const button = Object.assign( document.createElement( 'button' ), { textContent: label, title: `Switch to ${ label.slice( 3 ) }` } );
		button.addEventListener( 'click', () => studio.switchTo( mode ) );
		buttons[ mode ] = button;
		bar.append( button );

	}

	document.body.append( bar );

	let bonsai = null, bonsaiReady = null;
	let editor = null, editorReady = null;

	async function ensureBonsai() {

		bonsaiReady ??= ( async () => {

			bonsai = await bootBonsai( bonsaiBox );
			// library.openEditor emits this; only a page with the editor listens.
			bonsai.events.define( 'studioSwitch', '{ mode: bonsai | editor, fromModel?, guid? }: switch between Bonsai Web and the family editor' );
			bonsai.on( 'studioSwitch', ( { mode = 'editor', ...payload } = {} ) => void studio.switchTo( mode, payload ) );
			return bonsai;

		} )().catch( ( error ) => {

			// Let the next switch try again (a rebuild may have been under way).
			bonsaiReady = null;
			throw error;

		} );
		return bonsaiReady;

	}

	// The model Bonsai Web has open, for the editor's "From Bonsai Web".
	async function modelText() {

		if ( ! bonsai ) return null;
		const file = bonsai.ifc.get();
		if ( ! file ) return null;
		const active = bonsai.state.get().session.active;
		const entry = bonsai.models.bySource( active?.sourceId ) ?? bonsai.models.list().at( - 1 );
		return { text: file.toString(), name: String( entry?.name ?? 'model.ifc' ).replace( /\.ifcview$/i, '.ifc' ), guid: active?.guid ?? null };

	}

	async function ensureEditor() {

		editorReady ??= ( async () => {

			const { createFamilyEditor } = await loadEditor();
			editor = await createFamilyEditor( editorBox, {
				title: editorTitle,
				onSwitch: ( mode, payload ) => studio.switchTo( mode, payload ),
				modelText,
			} );
			return editor;

		} )();
		return editorReady;

	}

	const studio = {
		mode: null,
		get bonsai() {

			return bonsai;

		},
		get editor() {

			return editor;

		},
		async switchTo( mode, payload = {} ) {

			for ( const b of Object.values( buttons ) ) b.disabled = true;
			try {

				if ( mode === 'editor' ) {

					await ensureEditor();
					bonsaiBox.hidden = true;
					editorBox.hidden = false;
					studio.mode = 'editor';
					document.body.classList.remove( 'studio-in-bonsai' );
					// Coming from Bonsai with a thing to edit: bring its model along.
					if ( ( payload.guid || payload.fromModel ) && ! payload.ifc ) Object.assign( payload, await modelText() ?? {}, { guid: payload.guid ?? null } );
					if ( payload.text && ! payload.ifc ) payload.ifc = payload.text;
					await editor.show( { ...payload, hasModel: Boolean( bonsai?.ifc.get() ) } );

				} else {

					editor?.hide();
					editorBox.hidden = true;
					bonsaiBox.hidden = false;
					studio.mode = 'bonsai';
					document.body.classList.add( 'studio-in-bonsai' );
					await ensureBonsai();
					window.dispatchEvent( new Event( 'resize' ) );
					if ( payload.ifc ) {

						bonsai.run( 'project.clear' );
						await bonsai.run( 'project.load', { source: new File( [ payload.ifc ], payload.name ?? 'library.ifc', { type: 'application/x-step' } ) } );

					}

					if ( payload.workMode ) bonsai.shell?.setWorkMode?.( payload.workMode );

				}

				document.body.classList.toggle( 'studio-in-bonsai', studio.mode === 'bonsai' );
				history.replaceState( null, '', `#${ studio.mode }` );

			} finally {

				for ( const [ m, b ] of Object.entries( buttons ) ) {

					b.disabled = false;
					b.classList.toggle( 'on', m === studio.mode );

				}

			}

		},
	};

	window.addEventListener( 'studio:switch', ( event ) => {

		const { mode = 'editor', ...payload } = event.detail ?? {};
		void studio.switchTo( mode, payload );

	} );

	const first = location.hash === '#editor' ? 'editor' : location.hash === '#bonsai' ? 'bonsai' : start;
	studio.ready = studio.switchTo( first );
	window.studio = studio;
	return studio;

}
