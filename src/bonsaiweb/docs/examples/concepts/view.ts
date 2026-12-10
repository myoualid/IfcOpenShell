// This file was generated with the assistance of an AI coding tool.
// tag::example
import {
	createContext, createEngine, download, fitAll, fitSelection, getCamera, loadModel, lookFrom, removeViewpoint, restoreViewpoint,
	saveViewpoint, selectByClass, setBackground, setCamera, setClipping, setHomeViewpoint, setOverlay, setPreferences, setShading,
	snapshot, SNAPSHOT_SIZES,
} from '@aeco-dev/bonsaiweb';

const context = createContext( await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } ) );
await loadModel( context, '/model.ifc' );

// the camera
fitAll( context );
await selectByClass( context, 'IfcDoor' );
fitSelection( context );
lookFrom( context, 'TOP' );                       // also FRONT, BACK, LEFT, RIGHT, BOTTOM
const camera = getCamera( context );              // target, distance, yaw, pitch
setCamera( context, { distance: camera.distance * 2, ortho: true } );   // only the keys given change

// saved views
const view = saveViewpoint( context, 'Plan' );
setHomeViewpoint( context );                      // the context opens with this camera
restoreViewpoint( context, view.id );
removeViewpoint( context, view.id );

// the display
setClipping( context, { enabled: true } );        // the section tool
setClipping( context, { enabled: false, planes: [] } );
await setShading( context, { mode: 'technical' } );   // also shaded, shadedEdges, clay, xray
await setBackground( context, { background: '#202830' } );
setOverlay( context, { grid: true, originAxes: true } );

// an image of the view
setPreferences( context, { navPreset: 'revit', snapshot: { size: 'hd' } } );   // the mouse, and the size of a snapshot
console.log( Object.keys( SNAPSHOT_SIZES ) );     // the sizes: viewport, hd, ...
const image = await snapshot( context );          // a PNG
download( image, 'view.png' );
// end::example

import { check } from '../check.js';

check( image.size > 0 && image.type === 'image/png', 'the snapshot is a PNG' );
check( context.views.every( ( saved ) => saved.id !== view.id ), 'the view is removed' );
check( context.navPreset === 'revit', 'the preference is set' );
