// This file was generated with the assistance of an AI coding tool.
//
// Types of @aeco-dev/bonsaiweb/testing: test an operation without a session.

import type { Bonsai, OperationClass, Tools } from './index.js';

/** A call that fake tools recorded. */
export interface ToolCall {
	tool: string;
	method: string;
	args: unknown[];
}

/** Tools that record each call. Methods not overridden give what fallback() gives. */
export type FakeTools = Tools & { readonly calls: ToolCall[] };

/** What stands for the session in a test: fake tools, and the other parts that the operation reads. */
export type FakeSession = { tool?: Tools } & { [ K in 'state' | 'context' | 'ops' | 'plugins' | 'signals' ]?: Partial<Bonsai[ K ]> | unknown };

/**
 * Runs an operation as bonsai.ops.run does (arguments with defaults, poll,
 * execute) on the fake session given, with fake tools when `tool` is left out.
 * Rejects with a BonsaiError.
 */
export declare function testOperation( OperationClass: OperationClass, args?: Record<string, unknown>, session?: FakeSession ): Promise<unknown>;

/** Fake tools: overrides give methods or values by tool name, for example { Ifc: { get: () => file } }. */
export declare function fakeTools( overrides?: { [ K in keyof Tools ]?: Partial<Record<keyof Tools[ K ], unknown>> } & Record<string, Record<string, unknown>>, options?: { fallback?: () => unknown } ): FakeTools;

/** A value that stands for any result: each property and each call gives another one. */
export declare function anything(): any;
