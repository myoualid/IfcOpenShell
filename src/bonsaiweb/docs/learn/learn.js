// This file was generated with the assistance of an AI coding tool.
//
// The page of the lessons (lessons.json). A lesson is a Markdown file, and
// each ```ts block of it is a cell that the reader runs. A cell is a module:
// it imports from @aeco-dev/bonsaiweb, and reads the global names engine,
// context and container that the page sets. Its console.log shows below it.
//
// The Markdown is the small part that the lessons use: headings,
// paragraphs, lists, `code` and the cells. No library: the page also runs
// with no network.

import { attachUndo, createContext, createEngine, destroyEngine } from '@aeco-dev/bonsaiweb';

const list = document.getElementById( 'lessons' );
const text = document.getElementById( 'lesson' );
const container = document.getElementById( 'viewer' );
const lessons = await ( await fetch( 'lessons.json' ) ).json();

const element = ( tag, className, content = '' ) => Object.assign( document.createElement( tag ), { className, textContent: content } );

// the text of a line, with `code` in <code>
function inline( tag, line ) {

	const node = document.createElement( tag );
	line.split( /(`[^`]+`)/ ).forEach( ( part ) => node.append( part.startsWith( '`' ) ? element( 'code', '', part.slice( 1, - 1 ) ) : part ) );
	return node;

}

const format = ( value ) => typeof value === 'string' ? value : JSON.stringify( value, null, 1 );

// Runs the code of a cell as a module. Its console.log goes to `output`.
async function run( code, output, cell ) {

	output.textContent = '';
	cell.dataset.state = 'running';
	const log = console.log;
	console.log = ( ...values ) => {

		log( ...values );
		output.textContent += `${ values.map( format ).join( ' ' ) }\n`;

	};
	const url = URL.createObjectURL( new Blob( [ code ], { type: 'text/javascript' } ) );
	try {

		await import( url );
		cell.dataset.state = 'done';

	} catch ( error ) {

		output.textContent += String( error?.message ?? error );
		cell.dataset.state = 'error';

	} finally {

		console.log = log;
		URL.revokeObjectURL( url );

	}

}

function cellOf( code ) {

	const cell = element( 'div', 'Cell' );
	const area = Object.assign( element( 'textarea', 'Code', code ), { spellcheck: false, rows: code.split( '\n' ).length } );
	const output = element( 'pre', 'Output' );
	const button = element( 'button', 'Run', 'Run' );
	button.addEventListener( 'click', () => void run( area.value, output, cell ) );
	cell.append( area, button, output );
	return cell;

}

function render( markdown ) {

	const nodes = [];
	const lines = markdown.split( /\r?\n/ );
	for ( let index = 0; index < lines.length; index ++ ) {

		const line = lines[ index ];
		if ( line.trim() === '```ts' ) {

			const end = lines.indexOf( '```', index + 1 );
			nodes.push( cellOf( lines.slice( index + 1, end ).join( '\n' ) ) );
			index = end;

		} else if ( line.startsWith( '## ' ) ) nodes.push( inline( 'h2', line.slice( 3 ) ) );
		else if ( line.startsWith( '# ' ) ) nodes.push( inline( 'h1', line.slice( 2 ) ) );
		else if ( line.startsWith( '- ' ) ) {

			if ( nodes.at( - 1 )?.tagName !== 'UL' ) nodes.push( document.createElement( 'ul' ) );
			nodes.at( - 1 ).append( inline( 'li', line.slice( 2 ) ) );

		} else if ( line.trim() && ! line.startsWith( '<!--' ) ) nodes.push( inline( 'p', line ) );

	}

	return nodes;

}

// Starts a lesson on a new engine and context: Reset does the same.
async function start( lesson ) {

	window.learnReady = null;
	if ( window.engine ) destroyEngine( window.engine );
	container.replaceChildren();
	document.body.classList.toggle( 'NoViewer', ! lesson.viewer );
	const engine = await createEngine( lesson.viewer ? container : null );
	const context = createContext( engine );
	attachUndo( context );
	Object.assign( window, { engine, context, container } );
	const reset = element( 'button', 'Reset', 'Reset' );
	reset.addEventListener( 'click', () => void start( lesson ) );
	text.replaceChildren( reset, ...render( await ( await fetch( lesson.file ) ).text() ) );
	for ( const item of list.children ) item.classList.toggle( 'Active', item.dataset.file === lesson.file );
	window.learnReady = lesson.file;

}

const selected = () => lessons.find( ( lesson ) => `#${ lesson.file }` === location.hash ) ?? lessons[ 0 ];

for ( const lesson of lessons ) {

	const item = element( 'li' );
	item.dataset.file = lesson.file;
	item.append( Object.assign( element( 'a', '', lesson.title ), { href: `#${ lesson.file }` } ) );
	list.append( item );

}

addEventListener( 'hashchange', () => void start( selected() ) );
await start( selected() );
