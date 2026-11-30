// This file was generated with the assistance of an AI coding tool.
//
// The events the planning, costing, review and library plugins share. Each
// of them lists these in its `events`, so whichever loads documents them, and
// a panel of one plugin may listen to another's.

export const EVENTS = {
	scheduleChanged: '{ module: sequence | cost, modelId }: a schedule plugin changed the live file',
	scheduleActivated: '{ module: sequence | cost, show? }: the active model, schedule, task or cost item changed. The state is bonsai.plugins.runtime( module )',
	libraryChanged: '{ kind: command | undo | redo | open | sandbox | select | report, ... }: the library editor changed. The state is bonsai.plugins.runtime( \'library\' )',
	reviewState: '{ change: load | time | play | options | moments | status, active, playing, t, start, finish, options, scheduleId, message? }: the review player changed',
};
