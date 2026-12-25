// This file was generated with the assistance of an AI coding tool.

type Run = () => void;
let reader: Run | null = null; // the effect that runs now
let due: Set<Run> | null = null; // the effects that wait for the end of a batch

export interface Signal<T> { value: T }

/** A value that knows who reads it. */
export function signal<T>( current: T ): Signal<T> {

	const readers = new Set<Run>();
	return {
		get value() {

			if ( reader ) readers.add( reader );
			return current;

		},
		set value( next ) {

			if ( Object.is( next, current ) ) return;
			current = next;
			batch( () => readers.forEach( ( run ) => due!.add( run ) ) );

		},
	};

}

/** Runs now, and again after each change of a signal that it read. */
export function effect( run: Run ): void {

	const again = () => {

		const before = reader;
		reader = again;
		try {

			run();

		} finally {

			reader = before;

		}

	};

	again();

}

/** Several changes, and one run of each effect. */
export function batch( change: Run ): void {

	if ( due ) return change();
	due = new Set();
	try {

		change();

	} finally {

		const waiting = due;
		due = null;
		for ( const run of waiting ) run();

	}

}
