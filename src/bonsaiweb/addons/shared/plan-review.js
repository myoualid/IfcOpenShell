// This file was generated with the assistance of an AI coding tool.
//
// Planning, 4D and 5D share one floating window over the viewport: a grip,
// a tabbed head, and the sheet for the open tab. The bottom workspace is
// not involved. Ribbon toggles still call show / hide / select on the
// adapter each sheet is given.

const TABS = [
	{ id: 'planning', label: 'Planning' },
	{ id: 'review', label: '4D' },
	{ id: 'cost', label: '5D' },
];

function el( tag, className, text ) {

	const node = document.createElement( tag );
	if ( className ) node.className = className;
	if ( text ) node.textContent = text;
	return node;

}

export function createPlanReview( host, { onChange = null } = {} ) {

	const root = el( 'section', 'cp-review' );
	root.hidden = true;
	root.setAttribute( 'aria-label', 'Planning, 4D and 5D' );

	const grip = el( 'div', 'cp-review-grip' );
	grip.title = 'Drag to resize';
	const head = el( 'header', 'cp-review-head' );
	const tabs = el( 'nav', 'cp-review-tabs' );
	const maxBtn = el( 'button', 'cp-review-icon', '▢' );
	maxBtn.type = 'button';
	maxBtn.title = 'Maximise';
	const closeBtn = el( 'button', 'cp-review-icon', '✕' );
	closeBtn.type = 'button';
	closeBtn.title = 'Close';
	head.append(
		el( 'b', 'cp-review-title', 'Plan review' ),
		tabs,
		el( 'span', 'cp-review-spacer' ),
		maxBtn,
		closeBtn,
	);

	const body = el( 'div', 'cp-review-body' );
	root.append( grip, head, body );
	( host ?? document.body ).append( root );

	const panes = new Map();
	const buttons = new Map();
	let tab = 'planning';
	let maximised = false;
	let height = null;

	for ( const item of TABS ) {

		const button = el( 'button', 'cp-review-tab', item.label );
		button.type = 'button';
		button.addEventListener( 'click', () => open( item.id ) );
		tabs.append( button );
		buttons.set( item.id, button );

		const pane = el( 'div', 'cp-review-main' );
		pane.dataset.tab = item.id;
		pane.hidden = true;
		body.append( pane );
		panes.set( item.id, pane );

	}

	function paint() {

		root.hidden = false;
		root.classList.toggle( 'is-max', maximised );
		root.style.height = ! maximised && height ? `${ height }px` : '';
		for ( const [ id, pane ] of panes ) pane.hidden = id !== tab;
		for ( const [ id, button ] of buttons ) {

			const on = id === tab;
			button.classList.toggle( 'is-on', on );
			button.setAttribute( 'aria-pressed', on ? 'true' : 'false' );

		}

		onChange?.( { open: true, tab } );

	}

	function open( id ) {

		if ( panes.has( id ) ) tab = id;
		paint();

	}

	function close() {

		root.hidden = true;
		maximised = false;
		root.classList.remove( 'is-max' );
		maxBtn.textContent = '▢';
		maxBtn.title = 'Maximise';
		onChange?.( { open: false, tab } );

	}

	function isOpen() {

		return ! root.hidden;

	}

	grip.addEventListener( 'pointerdown', ( event ) => {

		if ( maximised || event.button !== 0 ) return;
		event.preventDefault();
		const startY = event.clientY;
		const startH = root.getBoundingClientRect().height;
		const move = ( e ) => {

			const limit = ( host?.clientHeight ?? window.innerHeight ) - 48;
			height = Math.max( 220, Math.min( limit, startH + ( startY - e.clientY ) ) );
			root.style.height = `${ height }px`;

		};

		const up = () => {

			window.removeEventListener( 'pointermove', move );
			window.removeEventListener( 'pointerup', up );

		};

		window.addEventListener( 'pointermove', move );
		window.addEventListener( 'pointerup', up );

	} );

	maxBtn.addEventListener( 'click', () => {

		maximised = ! maximised;
		maxBtn.textContent = maximised ? '▭' : '▢';
		maxBtn.title = maximised ? 'Restore' : 'Maximise';
		if ( isOpen() ) paint();

	} );
	closeBtn.addEventListener( 'click', () => close() );

	root.addEventListener( 'keydown', ( event ) => {

		if ( event.key !== 'Escape' ) return;
		const tag = event.target?.tagName;
		if ( tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' ) return;
		event.stopPropagation();
		close();

	} );

	// A dock-shaped adapter so the existing panel toggles open this window
	// on the sheet's tab instead of a workspace.
	function adopt( instance, spec ) {

		const id = spec.tab;
		const pane = panes.get( id );
		if ( ! pane ) throw new Error( `Plan review has no tab "${ id }"` );
		instance.root.addClass( 'cp-review-sheet' );
		instance.root.addClass( `is-${ id }` );
		pane.append( instance.root.dom );

		const adapter = {
			layout: null,
			position: 'float',
			isVisible() {

				return isOpen() && tab === id;

			},
			isSelected() {

				return isOpen() && tab === id;

			},
			show() {

				open( id );
				return adapter;

			},
			hide() {

				if ( tab === id ) close();
				return adapter;

			},
			select() {

				open( id );
				return adapter;

			},
			destroy() {

				instance.root.dom.remove();

			},
		};
		return adapter;

	}

	return { root, adopt, open, close, isOpen };

}
