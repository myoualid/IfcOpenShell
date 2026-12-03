// This file was generated with the assistance of an AI coding tool.
//
// A session for the add-on tests: the real operations and plugins, a fake page
// and a fake viewer (tests/helpers/fake.mjs).

import { fakeElement, fakeViewer, installDom } from '../../bonsaiweb/tests/helpers/fake.mjs';

installDom();
const { Bonsai } = await import( '@aeco-dev/bonsaiweb' );

export function addonSession( plugins = [] ) {

	return new Bonsai( { container: fakeElement(), viewerApi: fakeViewer(), plugins } );

}
