// This file was generated with the assistance of an AI coding tool.
//
// The constants of the viewer the engine is built against.

// Must match IFCVIEW_VERSION (ifcviewer/IfcViewFormat.h). IfcViewer.create
// refuses to start without it, and the .ifcview cache drops files of
// another version.
export const SIDECAR_FORMAT_VERSION = 19;

export const NAV_PRESET = 'blender';

// The snapshot sizes, in the options the viewer's snapshot takes.
export const SNAPSHOT_SIZES: Readonly<Record<string, { scale?: number, width?: number, height?: number }>> = Object.freeze( {
	viewport: {},
	viewport2x: { scale: 2 },
	hd: { width: 1920, height: 1080 },
	uhd: { width: 3840, height: 2160 },
	uhd8k: { width: 7680, height: 4320 },
} );
