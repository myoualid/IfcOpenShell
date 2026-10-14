/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
import { ENTITIES_IFC4 } from './generated/entities-ifc4.js';
import { IFC4_EXPRESS_OVERRIDES, IFC4_UNDECLARED_ENTITIES } from './ifc4-express-corrections.js';
export const ENTITIES_IFC4_EXPRESS = ENTITIES_IFC4
    .filter((entity) => !IFC4_UNDECLARED_ENTITIES.has(entity.name))
    .map((entity) => (Object.hasOwn(IFC4_EXPRESS_OVERRIDES, entity.name) ? { ...entity, ...IFC4_EXPRESS_OVERRIDES[entity.name] } : entity));
//# sourceMappingURL=entities-ifc4-express.js.map