// This file was generated with the assistance of an AI coding tool.

/**
 * Clash coordination: clash sets (rules) that test the elements of the
 * models against each other in the convert worker, and the status of each
 * clash from run to run. The app apps/coordinate is an example page.
 *
 * Import it from `@aeco-dev/bonsaiweb`.
 *
 * @module clash
 */

export { CLASH_COLOR_A, CLASH_COLOR_B, addClashRule, clash, clashData, clashPointInViewer, editClash, editClashes, editClashRule, findClash, removeClashRule, runClash, saveClashViewpoint, setClashStatus, showClash } from './clash.js';
export { toIfcClashJson, toIfcClashSets } from './exchange.js';
export type { IfcClashResult, IfcClashSet } from './exchange.js';
export { clashKey, mergeRun, smartGroups } from './results.js';
export { CLASH_STATUSES } from './types.js';
export type { Clash, ClashChanges, ClashData, ClashGroup, ClashHit, ClashMode, ClashRule, ClashRun, ClashSide, ClashStatus, ClashType } from './types.js';
