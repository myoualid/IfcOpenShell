// Starts the convert worker, dist/convert-worker.js, a sibling of the bundle.
// The build imports every dependency by URL, so the worker needs no import
// map. It starts from a blob so it is same-origin even when the bundle comes
// from a CDN; the module the blob imports can come from anywhere with CORS.
// The browser holds messages until the module has run, so none are lost.

export function createConvertWorker( moduleUrl ) {

	const source = `
		import { handleMessage } from ${ JSON.stringify( moduleUrl ) };
		let chain = Promise.resolve();
		self.onmessage = ( event ) => {
			const data = event.data;
			chain = chain.then( () => handleMessage( { data } ) );
		};
	`;
	const blob = new Blob( [ source ], { type: 'text/javascript' } );
	return new Worker( URL.createObjectURL( blob ), { type: 'module' } );

}
