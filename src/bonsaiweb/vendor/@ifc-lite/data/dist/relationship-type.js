/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
/** Relationship kinds stored in the bidirectional relationship graph. */
export var RelationshipType;
(function (RelationshipType) {
    RelationshipType[RelationshipType["ContainsElements"] = 1] = "ContainsElements";
    RelationshipType[RelationshipType["Aggregates"] = 2] = "Aggregates";
    /** `IfcRelNests`; also recorded under {@link Aggregates} (#4205). */
    RelationshipType[RelationshipType["Nests"] = 3] = "Nests";
    RelationshipType[RelationshipType["ProjectsElement"] = 4] = "ProjectsElement";
    RelationshipType[RelationshipType["AdheresToElement"] = 5] = "AdheresToElement";
    RelationshipType[RelationshipType["DefinesByProperties"] = 10] = "DefinesByProperties";
    RelationshipType[RelationshipType["DefinesByType"] = 11] = "DefinesByType";
    RelationshipType[RelationshipType["DefinesByObject"] = 12] = "DefinesByObject";
    RelationshipType[RelationshipType["DefinesByTemplate"] = 13] = "DefinesByTemplate";
    RelationshipType[RelationshipType["OverridesProperties"] = 14] = "OverridesProperties";
    RelationshipType[RelationshipType["AssociatesMaterial"] = 20] = "AssociatesMaterial";
    RelationshipType[RelationshipType["AssociatesClassification"] = 30] = "AssociatesClassification";
    RelationshipType[RelationshipType["AssociatesDocument"] = 31] = "AssociatesDocument";
    RelationshipType[RelationshipType["AssociatesConstraint"] = 32] = "AssociatesConstraint";
    RelationshipType[RelationshipType["AssociatesApproval"] = 33] = "AssociatesApproval";
    RelationshipType[RelationshipType["AssociatesLibrary"] = 34] = "AssociatesLibrary";
    RelationshipType[RelationshipType["AssociatesAppliedValue"] = 35] = "AssociatesAppliedValue";
    RelationshipType[RelationshipType["AssociatesProfileDef"] = 36] = "AssociatesProfileDef";
    RelationshipType[RelationshipType["AssociatesProfileProperties"] = 37] = "AssociatesProfileProperties";
    RelationshipType[RelationshipType["ConnectsPathElements"] = 40] = "ConnectsPathElements";
    RelationshipType[RelationshipType["FillsElement"] = 41] = "FillsElement";
    RelationshipType[RelationshipType["VoidsElement"] = 42] = "VoidsElement";
    RelationshipType[RelationshipType["ConnectsElements"] = 43] = "ConnectsElements";
    /** `IfcRelConnectsPortToElement` — a port belongs to the element it sits on.
     * Forward runs port → element (RelatingPort, RelatedElement). */
    RelationshipType[RelationshipType["ConnectsPortToElement"] = 44] = "ConnectsPortToElement";
    /** `IfcRelConnectsPorts` — one port joined to another; with
     * {@link ConnectsPortToElement} makes plant topology traversable. */
    RelationshipType[RelationshipType["ConnectsPorts"] = 45] = "ConnectsPorts";
    RelationshipType[RelationshipType["InterferesElements"] = 46] = "InterferesElements";
    RelationshipType[RelationshipType["CoversBldgElements"] = 47] = "CoversBldgElements";
    RelationshipType[RelationshipType["CoversSpaces"] = 48] = "CoversSpaces";
    RelationshipType[RelationshipType["ServicesBuildings"] = 49] = "ServicesBuildings";
    RelationshipType[RelationshipType["SpaceBoundary"] = 50] = "SpaceBoundary";
    /** `IfcRelConnectsStructuralActivity` (#4205). */ RelationshipType[RelationshipType["ConnectsStructuralActivity"] = 51] = "ConnectsStructuralActivity";
    /** `IfcRelConnectsStructuralMember` (#4205). */ RelationshipType[RelationshipType["ConnectsStructuralMember"] = 52] = "ConnectsStructuralMember";
    /** `IfcRelConnectsWithEccentricity` (#4205). */ RelationshipType[RelationshipType["ConnectsWithEccentricity"] = 53] = "ConnectsWithEccentricity";
    /** `IfcRelConnectsStructuralElement`; IFC2X3 only (#4205). */ RelationshipType[RelationshipType["ConnectsStructuralElement"] = 54] = "ConnectsStructuralElement";
    RelationshipType[RelationshipType["ConnectsWithRealizingElements"] = 55] = "ConnectsWithRealizingElements";
    RelationshipType[RelationshipType["InteractionRequirements"] = 56] = "InteractionRequirements";
    RelationshipType[RelationshipType["SpaceBoundary1stLevel"] = 57] = "SpaceBoundary1stLevel";
    RelationshipType[RelationshipType["SpaceBoundary2ndLevel"] = 58] = "SpaceBoundary2ndLevel";
    RelationshipType[RelationshipType["AssignsToGroup"] = 60] = "AssignsToGroup";
    RelationshipType[RelationshipType["AssignsToProduct"] = 61] = "AssignsToProduct";
    /** `IfcRelAssignsToGroupByFactor`; also recorded under {@link AssignsToGroup} (#4205). */
    RelationshipType[RelationshipType["AssignsToGroupByFactor"] = 62] = "AssignsToGroupByFactor";
    /** `IfcRelAssignsToActor` (#4205). */ RelationshipType[RelationshipType["AssignsToActor"] = 63] = "AssignsToActor";
    /** `IfcRelAssignsToResource` (#4205). */ RelationshipType[RelationshipType["AssignsToResource"] = 64] = "AssignsToResource";
    /** `IfcRelAssignsToProcess` (#4205). */ RelationshipType[RelationshipType["AssignsToProcess"] = 65] = "AssignsToProcess";
    /** `IfcRelAssignsToControl` (#4205). */ RelationshipType[RelationshipType["AssignsToControl"] = 66] = "AssignsToControl";
    /** IFC2X3-only subtype of `IfcRelAssignsToControl`. */ RelationshipType[RelationshipType["AssignsTasks"] = 67] = "AssignsTasks";
    /** IFC2X3-only subtype of `IfcRelAssignsToControl`. */ RelationshipType[RelationshipType["AssignsToProjectOrder"] = 68] = "AssignsToProjectOrder";
    /** IFC2X3-only subtype of `IfcRelAssignsToControl`. */ RelationshipType[RelationshipType["SchedulesCostItems"] = 69] = "SchedulesCostItems";
    RelationshipType[RelationshipType["ReferencedInSpatialStructure"] = 70] = "ReferencedInSpatialStructure";
    /** IFC2X3-only space assignment. */ RelationshipType[RelationshipType["OccupiesSpaces"] = 71] = "OccupiesSpaces";
    /** `IfcRelDeclares` (#4205). */ RelationshipType[RelationshipType["Declares"] = 80] = "Declares";
    /** `IfcRelPositions` — IFC4X3 only (#4205). */ RelationshipType[RelationshipType["Positions"] = 90] = "Positions";
    /** `IfcRelFlowControlElements` (#4205). */ RelationshipType[RelationshipType["FlowControlElements"] = 91] = "FlowControlElements";
    /** `IfcRelSequence` (#4205). */ RelationshipType[RelationshipType["Sequence"] = 92] = "Sequence";
})(RelationshipType || (RelationshipType = {}));
const NAMES = {
    [RelationshipType.ContainsElements]: 'IfcRelContainedInSpatialStructure',
    [RelationshipType.Aggregates]: 'IfcRelAggregates',
    [RelationshipType.Nests]: 'IfcRelNests',
    [RelationshipType.ProjectsElement]: 'IfcRelProjectsElement',
    [RelationshipType.AdheresToElement]: 'IfcRelAdheresToElement',
    [RelationshipType.DefinesByProperties]: 'IfcRelDefinesByProperties',
    [RelationshipType.DefinesByType]: 'IfcRelDefinesByType',
    [RelationshipType.DefinesByObject]: 'IfcRelDefinesByObject',
    [RelationshipType.DefinesByTemplate]: 'IfcRelDefinesByTemplate',
    [RelationshipType.OverridesProperties]: 'IfcRelOverridesProperties',
    [RelationshipType.AssociatesMaterial]: 'IfcRelAssociatesMaterial',
    [RelationshipType.AssociatesClassification]: 'IfcRelAssociatesClassification',
    [RelationshipType.AssociatesDocument]: 'IfcRelAssociatesDocument',
    [RelationshipType.AssociatesConstraint]: 'IfcRelAssociatesConstraint',
    [RelationshipType.AssociatesApproval]: 'IfcRelAssociatesApproval',
    [RelationshipType.AssociatesLibrary]: 'IfcRelAssociatesLibrary',
    [RelationshipType.AssociatesAppliedValue]: 'IfcRelAssociatesAppliedValue',
    [RelationshipType.AssociatesProfileDef]: 'IfcRelAssociatesProfileDef',
    [RelationshipType.AssociatesProfileProperties]: 'IfcRelAssociatesProfileProperties',
    [RelationshipType.ConnectsPathElements]: 'IfcRelConnectsPathElements',
    [RelationshipType.FillsElement]: 'IfcRelFillsElement',
    [RelationshipType.VoidsElement]: 'IfcRelVoidsElement',
    [RelationshipType.ConnectsElements]: 'IfcRelConnectsElements',
    [RelationshipType.ConnectsPortToElement]: 'IfcRelConnectsPortToElement',
    [RelationshipType.ConnectsPorts]: 'IfcRelConnectsPorts',
    [RelationshipType.InterferesElements]: 'IfcRelInterferesElements',
    [RelationshipType.CoversBldgElements]: 'IfcRelCoversBldgElements',
    [RelationshipType.CoversSpaces]: 'IfcRelCoversSpaces',
    [RelationshipType.ServicesBuildings]: 'IfcRelServicesBuildings',
    [RelationshipType.SpaceBoundary]: 'IfcRelSpaceBoundary',
    [RelationshipType.ConnectsStructuralActivity]: 'IfcRelConnectsStructuralActivity',
    [RelationshipType.ConnectsStructuralMember]: 'IfcRelConnectsStructuralMember',
    [RelationshipType.ConnectsWithEccentricity]: 'IfcRelConnectsWithEccentricity',
    [RelationshipType.ConnectsStructuralElement]: 'IfcRelConnectsStructuralElement',
    [RelationshipType.ConnectsWithRealizingElements]: 'IfcRelConnectsWithRealizingElements',
    [RelationshipType.InteractionRequirements]: 'IfcRelInteractionRequirements',
    [RelationshipType.SpaceBoundary1stLevel]: 'IfcRelSpaceBoundary1stLevel',
    [RelationshipType.SpaceBoundary2ndLevel]: 'IfcRelSpaceBoundary2ndLevel',
    [RelationshipType.AssignsToGroup]: 'IfcRelAssignsToGroup',
    [RelationshipType.AssignsToProduct]: 'IfcRelAssignsToProduct',
    [RelationshipType.AssignsToGroupByFactor]: 'IfcRelAssignsToGroupByFactor',
    [RelationshipType.AssignsToActor]: 'IfcRelAssignsToActor',
    [RelationshipType.AssignsToResource]: 'IfcRelAssignsToResource',
    [RelationshipType.AssignsToProcess]: 'IfcRelAssignsToProcess',
    [RelationshipType.AssignsToControl]: 'IfcRelAssignsToControl',
    [RelationshipType.AssignsTasks]: 'IfcRelAssignsTasks',
    [RelationshipType.AssignsToProjectOrder]: 'IfcRelAssignsToProjectOrder',
    [RelationshipType.SchedulesCostItems]: 'IfcRelSchedulesCostItems',
    [RelationshipType.ReferencedInSpatialStructure]: 'IfcRelReferencedInSpatialStructure',
    [RelationshipType.OccupiesSpaces]: 'IfcRelOccupiesSpaces',
    [RelationshipType.Declares]: 'IfcRelDeclares',
    [RelationshipType.Positions]: 'IfcRelPositions',
    [RelationshipType.FlowControlElements]: 'IfcRelFlowControlElements',
    [RelationshipType.Sequence]: 'IfcRelSequence',
};
/** Return the exact IFC EXPRESS entity name for a stored relationship kind. */
export function relationshipTypeName(type) {
    return NAMES[type] ?? 'Unknown';
}
//# sourceMappingURL=relationship-type.js.map