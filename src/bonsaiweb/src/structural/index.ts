// This file was generated with the assistance of an AI coding tool.

/**
 * The structural analysis model of an IFC file: read the nodes, members,
 * supports, load cases, combinations, loads and results, and edit the load
 * cases, the loads and the supports. It works on any IFC file, also in Node,
 * with no engine. The app apps/structural is an example page.
 *
 * Import it from `@aeco-dev/bonsaiweb`.
 *
 * @module structural
 */

export { addLoad, addLoadCase, addLoadCombination, editLoad, editLoadCase, readStructural, removeLoad, removeLoadCase, removeLoadCombination, setSupport, writeResults } from './structural.js';
export type { CheckLimits, MemberCheck, ReactionRow, TakedownRow, TakeOffRow } from './checks.js';
export type { ReportOptions } from './report.js';
export type { CombinationPlan } from './combinations.js';
export type {
	Dof, Fixity, LoadCase, LoadCombination, LoadKind, LoadValues, MaterialProperties, SectionProperties, StructuralLoad, StructuralMember, StructuralModel, StructuralNode, StructuralReaction,
	StructuralResult,
} from './types.js';
export { analyse, analyseFrame3dd, analysisFrame, checkMembers, combinationsEN1990, combineResults, envelope, loadTakedown, reactionSchedule, structuralReport, takeOff } from './analysis.js';
export { memberAxes } from './axes.js';
export type { AnalysisFrame, AnalysisResults, FrameCase, FrameElement } from './solve.js';
export type { Frame3ddRun, RunFrame3dd } from './frame3dd.js';
