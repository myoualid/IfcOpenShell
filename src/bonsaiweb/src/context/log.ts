// This file was generated with the assistance of an AI coding tool.
//
// Log lines with the wall clock and the time since the page started:
// `[HH:MM:SS.sss +N.NNNs] [tag] …`.

const START = /* @__PURE__ */ performance.now();

function stamp(): string {

	const date = new Date();
	const two = ( n: number ): string => String( n ).padStart( 2, '0' );
	const elapsed = ( ( performance.now() - START ) / 1000 ).toFixed( 3 );
	return `[${ two( date.getHours() ) }:${ two( date.getMinutes() ) }:${ two( date.getSeconds() ) }.${ String( date.getMilliseconds() ).padStart( 3, '0' ) } +${ elapsed }s]`;

}

export interface Logger {
	log: ( ...parts: unknown[] ) => void;
	warn: ( ...parts: unknown[] ) => void;
	error: ( ...parts: unknown[] ) => void;
}

export function createLogger( tag: string ): Logger {

	const prefix = `[${ tag }]`;
	return {
		log: ( ...parts ) => console.log( stamp(), prefix, ...parts ),
		warn: ( ...parts ) => console.warn( stamp(), prefix, ...parts ),
		error: ( ...parts ) => console.error( stamp(), prefix, ...parts ),
	};

}
