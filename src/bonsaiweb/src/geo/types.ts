// This file was generated with the assistance of an AI coding tool.
//
// The geo data of a context (context.geo): the globe settings, the tilesets,
// the pins and the colours of tile objects. Plain JSON: a save writes it,
// and the viewer follows it.

/**
 * A camera over the earth: the place it looks at, its distance from that
 * place in metres, `tilt` in degrees above the horizon (90 looks straight
 * down), `heading` in degrees from north, clockwise (the compass direction
 * the camera looks), and `height` of the place in metres.
 */
export interface GeoView {
	lat: number;
	lon: number;
	distance: number;
	tilt?: number;
	heading?: number;
	height?: number;
}

/**
 * Where the sun is: azimuth (degrees from north, clockwise) and elevation
 * (degrees above the horizon), or the time (ISO 8601) that gives the real sun
 * at the place under the camera.
 */
export type Sun = { azimuth: number, elevation: number } | { date: string };

/**
 * A tileset.json the viewer streams. Its tiles are .ifcview files; the paths
 * in it are from the URL of the tileset.json.
 */
export interface Tileset {
	url: string;
	/** the size of the tiles kept in memory, by file size */
	memoryMB: number;
	/** the cross-fade time when tiles replace each other; 0 switches at once */
	fadeMs: number;
}

/** A label on the screen at a place. */
export interface GeoPin {
	id: string;
	lat: number;
	lon: number;
	/** metres above the ellipsoid */
	height: number;
	label: string;
	/** the colour of its dot, #rrggbb */
	color: string;
	/** a CSS class added to its element */
	className: string;
	/** it shows only while the eye height is in this range, in metres (by default 0 to 1e9: always) */
	minHeight: number;
	maxHeight: number;
	/** when labels overlap, the higher priority stays */
	priority: number;
	/** buildings and terrain in front of it hide it (the earth always does) */
	occlude: boolean;
}

/**
 * The globe of a context. With it, the viewer draws in earth-centred
 * coordinates and its camera keeps the local up at each place. null in
 * context.geo is no globe.
 */
export interface Geo {
	/** the sun of the light and the shadows, or null: the light follows the camera */
	sun: Sun | null;
	/** the glow and the haze of the air, seen from far */
	atmosphere: boolean;
	/** the sky changes from day near the ground to space above approximately 300 km */
	sky: boolean;
	/**
	 * The tile objects that a click does not select, as GlobalIds or categories
	 * (see `colors`): for example the land and the ocean of the globe. A click
	 * on one selects nothing, as a click on an empty place.
	 */
	unselectable: string[];
	tilesets: Tileset[];
	pins: GeoPin[];
	/**
	 * The colours of tile objects, #rrggbb. A key is a GlobalId, or the category
	 * of a GlobalId: the text before its first ':' (the tileset convention, for
	 * example 'building.height' of 'building.height:osm/way/123'). A GlobalId
	 * key wins over its category.
	 */
	colors: Record<string, string>;
}
