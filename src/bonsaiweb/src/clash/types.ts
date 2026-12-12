// This file was generated with the assistance of an AI coding tool.
//
// The data of clash coordination: the rules (clash sets), and the result of
// the last run of each rule with the status of each clash. The clash plugin
// keeps it in context.plugins.clash, so a save writes it and undo covers it.

import type { Camera, Vec3 } from '../context/types.js';

/**
 * How a rule tests two elements, as in IfcClash:
 * - 'intersection': the elements go into each other by more than `tolerance`
 * - 'collision': the elements touch or go into each other
 * - 'clearance': the elements are nearer than `clearance`
 */
export type ClashMode = 'intersection' | 'collision' | 'clearance';

/** What a clash is, as the clash tree finds it. */
export type ClashType = 'protrusion' | 'pierce' | 'collision' | 'clearance';

/** The coordination status of a clash. */
export type ClashStatus = 'new' | 'active' | 'reviewed' | 'approved' | 'resolved';

/**
 * The statuses in the order of the panel.
 *
 * @example
 * ```ts
 * import { CLASH_STATUSES } from '@aeco-dev/bonsaiweb';
 *
 * for ( const [ i, status ] of CLASH_STATUSES.entries() ) console.log( `key ${ i + 1 }: ${ status }` );
 * ```
 */
export const CLASH_STATUSES: readonly ClashStatus[] = /* @__PURE__ */ Object.freeze( [ 'new', 'active', 'reviewed', 'approved', 'resolved' ] );

/**
 * One side of a rule: the elements of some models.
 */
export interface ClashGroup {
	/** the model ids; empty for every model of the federation */
	models: string[];
	/**
	 * the IFC classes, separated by commas. A class with `!` before it is left
	 * out: `IfcBeam, IfcColumn` or `IfcElement, !IfcWall`. Empty is
	 * IfcElement. Feature elements (openings) are always left out.
	 */
	classes: string;
}

/** A clash set: which elements to test against which, and how. */
export interface ClashRule {
	id: string;
	name: string;
	mode: ClashMode;
	/** intersection: in metres, the depth that is not a clash */
	tolerance: number;
	/** clearance: in metres, the distance that the elements must keep */
	clearance: number;
	/** collision: true when elements that only touch do not clash */
	allowTouching: boolean;
	/** intersection and clearance: test each pair fully, slower */
	checkAll: boolean;
	a: ClashGroup;
	/** null to test group A against itself */
	b: ClashGroup | null;
}

/** One element of a clash. */
export interface ClashSide {
	guid: string;
	/** the model id in the federation */
	model: string;
	ifcClass: string;
	name: string;
	/** the name of the building storey that contains the element, or '' */
	storey?: string;
}

/** A clash as the clash tree gives it. The points are in world metres. */
export interface ClashHit {
	a: ClashSide;
	b: ClashSide;
	type: ClashType;
	/** metres: the depth, or the distance for clearance */
	distance: number;
	p1: Vec3;
	p2: Vec3;
}

/** A clash of a run, with its coordination data. */
export interface Clash extends ClashHit {
	/** `guidA-guidB`: the same pair has the same key in each run */
	key: string;
	status: ClashStatus;
	/** the smart group: clashes near each other have the same number */
	group: number;
	/** when a run found it first (ISO time) */
	found: string;
	/** true when the last run did not find it again: it is resolved */
	gone: boolean;
	assignee: string;
	comment: string;
	/** the camera that a reviewer saved for this clash: showClash uses it */
	viewpoint?: Camera;
}

/** What editClashes() changes on each clash. */
export type ClashChanges = Partial<Pick<Clash, 'status' | 'assignee' | 'comment' | 'viewpoint'>>;

/** The last run of a rule. */
export interface ClashRun {
	/** ISO time */
	at: string;
	/** how many elements each group had */
	elements: { a: number, b: number };
	ms: number;
	clashes: Clash[];
	/** what the run could not do, for the user */
	notes: string[];
}

/** The data of the clash plugin. */
export interface ClashData {
	rules: ClashRule[];
	/** per rule id: its last run */
	runs: Record<string, ClashRun>;
}
