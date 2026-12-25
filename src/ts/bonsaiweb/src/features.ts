// This file was generated with the assistance of an AI coding tool.

import type { Feature } from './core/feature.js';
import { clashes } from './features/clashes/index.js';
import { compareFiles } from './features/compare/index.js';
import { costs } from './features/costs/index.js';
import { elements } from './features/elements/index.js';
import { files } from './features/files/index.js';
import { issues } from './features/issues/index.js';
import { links } from './features/links/index.js';
import { members } from './features/members/index.js';
import { models } from './features/models/index.js';
import { openings } from './features/openings/index.js';
import { plan } from './features/plan/index.js';
import { properties } from './features/properties/index.js';
import { quantities } from './features/quantities/index.js';
import { resources } from './features/resources/index.js';
import { schedule } from './features/schedule/index.js';
import { select } from './features/select/index.js';
import { slabs } from './features/slabs/index.js';
import { storeys } from './features/storeys/index.js';
import { undo } from './features/undo/index.js';
import { walls } from './features/walls/index.js';

/** All that BonsaiWeb can do. A line here is all that a new feature needs, and the order is that of the buttons. */
export const features: Feature[] = [ files, select, walls, slabs, openings, members, undo, plan, models, elements, storeys, properties, quantities, costs, schedule, resources, clashes, issues, compareFiles, links ];
