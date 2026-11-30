// This file was generated with the assistance of an AI coding tool.

// bonsai.drop: drag and drop onto the viewport. What was dropped, files and
// folders walked into entries, and the payload handed to the session.
//
// One file stays a model drop: { file }. Several files: { files }. A folder,
// or several files that include an `.ifcfed`, is a project bag:
// { entries: [ { path, bytes } ], label }.

import { basename, isProjectPath } from '../persistence/ifcfed.js';

export class Drop {

	constructor( bonsai ) {

		this.bonsai = bonsai;
		// Drag types that carry something other than files, such as a row of
		// a cloud file list: type → parse( text ) → payload, or null.
		this.types = new Map();
		// ( payload ) → true when the handler took the drop. A plugin adds one.
		this.handlers = [];

	}

	// Listens for drops on `target`. Returns the function that stops.
	enable( target, onDrop ) {

		const stop = ( e ) => {

			e.preventDefault();
			e.stopPropagation();

		};

		// Without a window-level preventDefault, a drop that lands outside
		// the viewport navigates the page to the file.
		const win = typeof window !== 'undefined' ? window : null;
		const shield = ( on ) => {

			target.classList.toggle( 'is-file-drop', on );
			const canvas = this.bonsai.viewer.api?.canvas;
			if ( canvas ) canvas.style.pointerEvents = on ? 'none' : '';

		};

		const onWindowOver = ( e ) => {

			e.preventDefault();
			shield( true );

		};

		const onWindowDrop = ( e ) => {

			e.preventDefault();
			shield( false );

		};

		const onWindowEnd = () => shield( false );
		const onTargetDrop = async ( e ) => {

			stop( e );
			shield( false );
			const payload = await this.collect( e.dataTransfer );
			if ( ! payload ) return;
			if ( this.handlers.some( ( handler ) => handler( payload ) ) ) return;
			onDrop?.( payload );

		};

		win?.addEventListener( 'dragover', onWindowOver );
		win?.addEventListener( 'drop', onWindowDrop );
		win?.addEventListener( 'dragend', onWindowEnd );
		target.addEventListener( 'dragover', stop );
		target.addEventListener( 'dragenter', stop );
		target.addEventListener( 'drop', onTargetDrop );

		return () => {

			win?.removeEventListener( 'dragover', onWindowOver );
			win?.removeEventListener( 'drop', onWindowDrop );
			win?.removeEventListener( 'dragend', onWindowEnd );
			target.removeEventListener?.( 'dragover', stop );
			target.removeEventListener?.( 'dragenter', stop );
			target.removeEventListener?.( 'drop', onTargetDrop );

		};

	}

	async collect( dataTransfer ) {

		if ( ! dataTransfer ) return null;
		for ( const [ type, parse ] of this.types ) {

			const marker = dataTransfer.getData?.( type );
			if ( ! marker ) continue;
			try {

				const payload = parse( marker );
				if ( payload ) return payload;

			} catch { /* a scene drop can still be an operating-system file */ }

		}

		const items = [ ...( dataTransfer.items ?? [] ) ];
		const walked = [];
		if ( items.some( ( item ) => typeof item.webkitGetAsEntry === 'function' ) ) {

			for ( const item of items ) {

				const entry = item.webkitGetAsEntry?.();
				if ( entry ) await this._walkEntry( entry, '', walked );

			}

		}

		const project = walked.filter( ( row ) => isProjectPath( row.path ) );
		if ( project.length ) {

			return {
				entries: walked.map( ( row ) => ( { path: row.path, bytes: row.bytes } ) ),
				label: basename( project[ 0 ].path ),
			};

		}

		if ( walked.length === 1 ) return { file: walked[ 0 ].file };
		if ( walked.length > 1 ) {

			return {
				files: walked
					.filter( ( row ) => /\.(ifc|ifcview|glb|gltf|zip)$/i.test( row.path ) )
					.map( ( row ) => row.file ),
			};

		}

		const file = dataTransfer.files?.[ 0 ];
		return file ? { file } : null;

	}

	async _walkEntry( entry, prefix, out ) {

		if ( entry.isFile ) {

			const file = await new Promise( ( resolve, reject ) => entry.file( resolve, reject ) );
			out.push( { path: `${ prefix }${ entry.name }`, bytes: new Uint8Array( await file.arrayBuffer() ), file } );
			return;

		}

		if ( ! entry.isDirectory ) return;
		const children = await this._readAllEntries( entry.createReader() );
		for ( const child of children ) await this._walkEntry( child, `${ prefix }${ entry.name }/`, out );

	}

	_readAllEntries( reader ) {

		return new Promise( ( resolve, reject ) => {

			const all = [];
			const next = () => {

				reader.readEntries( ( batch ) => {

					if ( ! batch.length ) resolve( all );
					else {

						all.push( ...batch );
						next();

					}

				}, reject );

			};

			next();

		} );

	}

}
