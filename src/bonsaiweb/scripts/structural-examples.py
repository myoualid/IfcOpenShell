# This file was generated with the assistance of an AI coding tool.

"""Make the example models of the apps: apps/files/ifc/office_frame.ifc, footbridge.ifc and office_services.ifc.

    python scripts/structural-examples.py

The office frame and the footbridge have their building elements and an analysis model with load cases and EN 1990
load combinations, and no results. The services of the office (ducts and pipes) are a second model for Coordinate:
some of them go into the structure. Then
scripts/structural-results.mjs adds the results of the analysis of Bonsai Web (src/structural/solve.ts):

    npm run build && node scripts/structural-results.mjs

Units: metres and newtons. The Axis of a curve member is its local z axis: the up direction across it (global X for
a vertical member).
"""

from __future__ import annotations

import uuid
from pathlib import Path

import numpy as np

import ifcopenshell
import ifcopenshell.api.aggregate
import ifcopenshell.api.context
import ifcopenshell.api.geometry
import ifcopenshell.api.group
import ifcopenshell.api.material
import ifcopenshell.api.pset
import ifcopenshell.api.root
import ifcopenshell.api.spatial
import ifcopenshell.api.structural
import ifcopenshell.guid

OUT = Path(__file__).resolve().parent.parent / "apps" / "files" / "ifc"
STEEL = {"E": 210e9, "G": 81e9, "density": 7850.0, "fy": 355e6}  # S355


# ---------------------------------------------------------------- sections


def i_section(name, h, b, tw, tf):
    return {"name": name, "kind": "I", "dims": (h, b, tw, tf)}


def chs_section(name, d, t):
    return {"name": name, "kind": "CHS", "dims": (d, t)}


# ---------------------------------------------------------------- the frame


def axes(start, end):
    x = end - start
    x = x / np.linalg.norm(x)
    up = np.array([1.0, 0, 0]) if abs(x[2]) > 0.99 else np.array([0, 0, 1.0])
    z = up - x * (up @ x)
    z = z / np.linalg.norm(z)
    return np.array([x, np.cross(z, x), z])  # rows: the local axes in global coordinates


class Frame:
    """Nodes, members and supports."""

    def __init__(self):
        self.nodes: dict[str, np.ndarray] = {}
        self.members: dict[str, dict] = {}
        self.supports: dict[str, tuple] = {}

    def node(self, name, xyz):
        self.nodes[name] = np.array(xyz, dtype=float)

    def member(self, name, start, end, section, pinned=False):
        a, b = self.nodes[start], self.nodes[end]
        self.members[name] = {
            "start": start,
            "end": end,
            "section": section,
            "pinned": pinned,
            "L": float(np.linalg.norm(b - a)),
            "R": axes(a, b),
        }


# ---------------------------------------------------------------- the IFC file


class Model:
    """An IFC file with an analysis model, built from a Frame and its loads."""

    def __init__(self, project, name=None):
        self.f = f = ifcopenshell.file(schema="IFC4")
        ifcopenshell.api.root.create_entity(f, ifc_class="IfcProject", name=project)
        units = [
            f.create_entity("IfcSIUnit", UnitType=t, Name=n, Prefix=p)
            for t, n, p in (
                ("LENGTHUNIT", "METRE", None),
                ("AREAUNIT", "SQUARE_METRE", None),
                ("VOLUMEUNIT", "CUBIC_METRE", None),
                ("FORCEUNIT", "NEWTON", None),
                ("PRESSUREUNIT", "PASCAL", None),
                ("MASSUNIT", "GRAM", "KILO"),
                ("PLANEANGLEUNIT", "RADIAN", None),
            )
        ]
        f.by_type("IfcProject")[0].UnitsInContext = f.create_entity("IfcUnitAssignment", Units=units)
        model_context = ifcopenshell.api.context.add_context(f, context_type="Model")
        self.body = ifcopenshell.api.context.add_context(
            f, context_type="Model", context_identifier="Body", target_view="MODEL_VIEW", parent=model_context
        )
        self.reference = ifcopenshell.api.context.add_context(
            f, context_type="Model", context_identifier="Reference", target_view="GRAPH_VIEW", parent=model_context
        )
        self.analysis = None
        if name:  # a model with no name has no analysis model
            self.analysis = ifcopenshell.api.structural.add_structural_analysis_model(f)
            self.analysis.Name = name
            self.analysis.PredefinedType = "LOADING_3D"
            self.analysis.SharedPlacement = self.placement()
        self.steel = ifcopenshell.api.material.add_material(f, name="S355", category="steel")
        pset = ifcopenshell.api.pset.add_pset(f, product=self.steel, name="Pset_MaterialMechanical")
        ifcopenshell.api.pset.edit_pset(
            f, pset=pset, properties={"YoungModulus": STEEL["E"], "ShearModulus": STEEL["G"], "PoissonRatio": 0.3}
        )
        pset = ifcopenshell.api.pset.add_pset(f, product=self.steel, name="Pset_MaterialCommon")
        ifcopenshell.api.pset.edit_pset(f, pset=pset, properties={"MassDensity": STEEL["density"]})
        pset = ifcopenshell.api.pset.add_pset(f, product=self.steel, name="Pset_MaterialSteel")
        ifcopenshell.api.pset.edit_pset(f, pset=pset, properties={"YieldStress": STEEL["fy"]})
        self.concrete = ifcopenshell.api.material.add_material(f, name="C30/37", category="concrete")
        self.profile_sets, self.vertices, self.connections, self.members, self.cases, self.combinations = (
            {},
            {},
            {},
            {},
            {},
            {},
        )

    def placement(self, matrix=None):
        f = self.f
        if matrix is None:
            return f.create_entity(
                "IfcLocalPlacement",
                RelativePlacement=f.create_entity(
                    "IfcAxis2Placement3D", Location=f.create_entity("IfcCartesianPoint", Coordinates=(0.0, 0.0, 0.0))
                ),
            )
        location = f.create_entity("IfcCartesianPoint", Coordinates=tuple(float(v) for v in matrix[:3, 3]))
        axis = f.create_entity("IfcDirection", DirectionRatios=tuple(float(v) for v in matrix[:3, 2]))
        ref = f.create_entity("IfcDirection", DirectionRatios=tuple(float(v) for v in matrix[:3, 0]))
        return f.create_entity(
            "IfcLocalPlacement",
            RelativePlacement=f.create_entity("IfcAxis2Placement3D", Location=location, Axis=axis, RefDirection=ref),
        )

    def topology(self, rep_type, item):
        rep = self.f.create_entity(
            "IfcTopologyRepresentation",
            ContextOfItems=self.reference,
            RepresentationIdentifier="Reference",
            RepresentationType=rep_type,
            Items=[item],
        )
        return self.f.create_entity("IfcProductDefinitionShape", Representations=[rep])

    def profile(self, s):
        if s["name"] in self.profile_sets:
            return self.profile_sets[s["name"]]
        f = self.f
        if s["kind"] == "I":
            h, b, tw, tf = s["dims"]
            profile = f.create_entity(
                "IfcIShapeProfileDef",
                ProfileType="AREA",
                ProfileName=s["name"],
                OverallWidth=b,
                OverallDepth=h,
                WebThickness=tw,
                FlangeThickness=tf,
            )
        else:
            d, t = s["dims"]
            profile = f.create_entity(
                "IfcCircleHollowProfileDef", ProfileType="AREA", ProfileName=s["name"], Radius=d / 2, WallThickness=t
            )
        profile_set = ifcopenshell.api.material.add_material_set(
            f, name=f"{s['name']} S355", set_type="IfcMaterialProfileSet"
        )
        ifcopenshell.api.material.add_profile(f, profile_set=profile_set, material=self.steel, profile=profile)
        self.profile_sets[s["name"]] = (profile_set, profile)
        return self.profile_sets[s["name"]]

    def add_frame(self, frame: Frame):
        f = self.f
        for name, xyz in frame.nodes.items():
            vertex = f.create_entity(
                "IfcVertexPoint",
                VertexGeometry=f.create_entity("IfcCartesianPoint", Coordinates=tuple(float(v) for v in xyz)),
            )
            connection = ifcopenshell.api.root.create_entity(f, ifc_class="IfcStructuralPointConnection", name=name)
            connection.ObjectPlacement = self.placement()
            connection.Representation = self.topology("Vertex", vertex)
            self.vertices[name], self.connections[name] = vertex, connection
        for name, m in frame.members.items():
            member = ifcopenshell.api.root.create_entity(
                f,
                ifc_class="IfcStructuralCurveMember",
                name=name,
                predefined_type="PIN_JOINED_MEMBER" if m["pinned"] else "RIGID_JOINED_MEMBER",
            )
            member.ObjectPlacement = self.placement()
            member.Axis = f.create_entity("IfcDirection", DirectionRatios=tuple(float(v) for v in m["R"][2]))
            edge = f.create_entity("IfcEdge", EdgeStart=self.vertices[m["start"]], EdgeEnd=self.vertices[m["end"]])
            member.Representation = self.topology("Edge", edge)
            ifcopenshell.api.material.assign_material(
                f, products=[member], type="IfcMaterialProfileSet", material=self.profile(m["section"])[0]
            )
            for node in (m["start"], m["end"]):
                rel = ifcopenshell.api.structural.add_structural_member_connection(
                    f, relating_structural_member=member, related_structural_connection=self.connections[node]
                )
                if m["pinned"]:
                    rel.AppliedCondition = self.condition("Hinge", (True, True, True, False, False, False))
            self.members[name] = member
        for node, fixity in frame.supports.items():
            self.connections[node].AppliedCondition = self.condition(
                {(1,) * 6: "Fixed", (1, 1, 1, 0, 0, 0): "Pinned"}.get(tuple(int(v) for v in fixity), "Bearing"), fixity
            )
        ifcopenshell.api.structural.assign_structural_analysis_model(
            f, products=[*self.members.values(), *self.connections.values()], structural_analysis_model=self.analysis
        )

    def condition(self, name, fixity):
        keys = (
            "TranslationalStiffnessX",
            "TranslationalStiffnessY",
            "TranslationalStiffnessZ",
            "RotationalStiffnessX",
            "RotationalStiffnessY",
            "RotationalStiffnessZ",
        )
        return self.f.create_entity(
            "IfcBoundaryNodeCondition",
            Name=name,
            **{k: self.f.create_entity("IfcBoolean", bool(v)) for k, v in zip(keys, fixity)},
        )

    def surface(self, name, corners, thickness, nodes=()):
        f = self.f
        points = [
            f.create_entity(
                "IfcVertexPoint",
                VertexGeometry=f.create_entity("IfcCartesianPoint", Coordinates=tuple(float(v) for v in c)),
            )
            for c in corners
        ]
        edges = [
            f.create_entity(
                "IfcOrientedEdge", EdgeElement=f.create_entity("IfcEdge", EdgeStart=a, EdgeEnd=b), Orientation=True
            )
            for a, b in zip(points, points[1:] + points[:1])
        ]
        face = f.create_entity(
            "IfcFace",
            Bounds=[
                f.create_entity(
                    "IfcFaceOuterBound", Bound=f.create_entity("IfcEdgeLoop", EdgeList=edges), Orientation=True
                )
            ],
        )
        member = ifcopenshell.api.root.create_entity(
            f, ifc_class="IfcStructuralSurfaceMember", name=name, predefined_type="SHELL"
        )
        member.ObjectPlacement = self.placement()
        member.Thickness = thickness
        member.Representation = self.topology("Face", face)
        ifcopenshell.api.material.assign_material(f, products=[member], type="IfcMaterial", material=self.concrete)
        for node in nodes:
            ifcopenshell.api.structural.add_structural_member_connection(
                f, relating_structural_member=member, related_structural_connection=self.connections[node]
            )
        ifcopenshell.api.structural.assign_structural_analysis_model(
            f, products=[member], structural_analysis_model=self.analysis
        )
        self.members[name] = member
        return member

    def case(self, name, action_type, source, self_weight=None):
        case = ifcopenshell.api.structural.add_structural_load_case(
            self.f, name=name, action_type=action_type, action_source=source
        )
        if self_weight:
            case.SelfWeightCoefficients = tuple(float(v) for v in self_weight)
        self.cases[name] = case
        return case

    def action(self, case, on, kind, values, name):
        f = self.f
        cls = {
            "point": "IfcStructuralLoadSingleForce",
            "line": "IfcStructuralLoadLinearForce",
            "area": "IfcStructuralLoadPlanarForce",
        }[kind]
        load = ifcopenshell.api.structural.add_structural_load(f, name=name, ifc_class=cls)
        for key, value in values.items():
            setattr(load, key, float(value))
        item = self.connections.get(on) or self.members[on]
        action = ifcopenshell.api.structural.add_structural_activity(
            f,
            applied_load=load,
            structural_member=item,
            ifc_class={
                "point": "IfcStructuralPointAction",
                "line": "IfcStructuralLinearAction",
                "area": "IfcStructuralPlanarAction",
            }[kind],
            predefined_type="NOTDEFINED" if kind == "point" else "CONST",
        )
        action.GlobalOrLocal = "GLOBAL_COORDS"
        if kind != "point":
            action.ProjectedOrTrue = "TRUE_LENGTH"
        ifcopenshell.api.group.assign_group(f, products=[action], group=self.cases[case])

    def combination(self, name, purpose, factors):
        # the released ifcopenshell has no add_structural_load_combination yet: the same entities
        f = self.f
        combination = f.create_entity(
            "IfcStructuralLoadGroup",
            GlobalId=ifcopenshell.guid.new(),
            Name=name,
            PredefinedType="LOAD_COMBINATION",
            ActionType="NOTDEFINED",
            ActionSource="NOTDEFINED",
            Purpose=purpose,
        )
        for factor in sorted(set(factors.values()), reverse=True):
            f.create_entity(
                "IfcRelAssignsToGroupByFactor",
                GlobalId=ifcopenshell.guid.new(),
                RelatingGroup=combination,
                Factor=factor,
                RelatedObjects=[self.cases[case] for case, value in factors.items() if value == factor],
            )
        self.combinations[name] = (combination, factors)

    def sweep(self, ifc_class, name, profile, start, end, container, predefined_type=None):
        """A building element with a profile swept from start to end: the depth of the profile up."""
        f = self.f
        product = ifcopenshell.api.root.create_entity(
            f, ifc_class=ifc_class, name=name, predefined_type=predefined_type
        )
        R = axes(np.array(start, dtype=float), np.array(end, dtype=float))
        matrix = np.eye(4)
        matrix[:3, 2], matrix[:3, 1] = R[0], R[2]
        matrix[:3, 0] = np.cross(R[2], R[0])
        matrix[:3, 3] = start
        ifcopenshell.api.geometry.edit_object_placement(f, product=product, matrix=matrix, is_si=True)
        shape = ifcopenshell.api.geometry.add_profile_representation(
            f, context=self.body, profile=profile, depth=float(np.linalg.norm(np.array(end) - np.array(start)))
        )
        ifcopenshell.api.geometry.assign_representation(f, product=product, representation=shape)
        ifcopenshell.api.spatial.assign_container(f, products=[product], relating_structure=container)
        return product

    def block(self, ifc_class, name, centre, size, container, material, predefined_type=None):
        """A box: centre of its bottom face and size (x, y, z)."""
        f = self.f
        product = ifcopenshell.api.root.create_entity(
            f, ifc_class=ifc_class, name=name, predefined_type=predefined_type
        )
        matrix = np.eye(4)
        matrix[:3, 3] = centre
        ifcopenshell.api.geometry.edit_object_placement(f, product=product, matrix=matrix, is_si=True)
        rectangle = f.create_entity(
            "IfcRectangleProfileDef", ProfileType="AREA", XDim=float(size[0]), YDim=float(size[1])
        )
        shape = ifcopenshell.api.geometry.add_profile_representation(
            f, context=self.body, profile=rectangle, depth=float(size[2])
        )
        ifcopenshell.api.geometry.assign_representation(f, product=product, representation=shape)
        ifcopenshell.api.material.assign_material(f, products=[product], type="IfcMaterial", material=material)
        ifcopenshell.api.spatial.assign_container(f, products=[product], relating_structure=container)
        return product

    def element(self, ifc_class, name, section, start, end, container, member):
        """A building element with the profile of its section from start to end, that the member stands for."""
        profile_set, profile = self.profile(section)
        product = self.sweep(ifc_class, name, profile, start, end, container)
        ifcopenshell.api.material.assign_material(
            self.f, products=[product], type="IfcMaterialProfileSet", material=profile_set
        )
        ifcopenshell.api.structural.assign_product(
            self.f, relating_product=product, related_object=self.members[member]
        )
        return product

    def write(self, filename):
        f = self.f
        if self.analysis:
            self.analysis.LoadedBy = [*self.cases.values(), *(c for c, _ in self.combinations.values())]
        namespace = uuid.UUID("6f1d3a52-2c8e-4b7e-9d2a-5b0c0e57a000")
        for element in sorted(f.by_type("IfcRoot"), key=lambda e: e.id()):
            element.GlobalId = ifcopenshell.guid.compress(uuid.uuid5(namespace, f"{filename}:{element.id()}").hex)
        f.header.file_name.name = filename
        f.header.file_name.time_stamp = "2026-12-12T00:00:00"
        f.header.file_name.author = ("",)
        f.header.file_name.organization = ("",)
        f.header.file_name.originating_system = "Bonsai Web examples"
        f.write(str(OUT / filename))
        return OUT / filename


# ---------------------------------------------------------------- the office building

OFFICE_LEVELS = (0.0, 3.5, 7.0, 10.5)


def office_storeys(model):
    """The site, the building and its storeys: the same in the frame and in the services."""
    f = model.f
    site = ifcopenshell.api.root.create_entity(f, ifc_class="IfcSite", name="Site")
    building = ifcopenshell.api.root.create_entity(f, ifc_class="IfcBuilding", name="Office building")
    ifcopenshell.api.aggregate.assign_object(f, products=[site], relating_object=f.by_type("IfcProject")[0])
    ifcopenshell.api.aggregate.assign_object(f, products=[building], relating_object=site)
    storeys = []
    for k, z in enumerate(OFFICE_LEVELS):
        storey = ifcopenshell.api.root.create_entity(
            f, ifc_class="IfcBuildingStorey", name=["Ground floor", "Level 1", "Level 2", "Roof"][k]
        )
        storey.Elevation = z
        storeys.append(storey)
    ifcopenshell.api.aggregate.assign_object(f, products=storeys, relating_object=building)
    return storeys


def office_frame():
    """A steel office building: 3 x 2 bays, 3 storeys, a concrete slab on each floor, with its building elements."""
    xs, ys, levels = (0.0, 6.0, 12.0, 18.0), (0.0, 7.5, 15.0), OFFICE_LEVELS
    column, girder, tie, brace = (
        i_section("HEB300", 0.3, 0.3, 0.011, 0.019),
        i_section("IPE450", 0.45, 0.19, 0.0094, 0.0146),
        i_section("IPE360", 0.36, 0.17, 0.008, 0.0127),
        chs_section("CHS139.7x6.3", 0.1397, 0.0063),
    )
    frame = Frame()
    grid = lambda i, j, k: f"{'ABCD'[i]}{j + 1}-{k}"
    for k, z in enumerate(levels):
        for i, x in enumerate(xs):
            for j, y in enumerate(ys):
                frame.node(grid(i, j, k), (x, y, z))
    elements = []  # (class, name, section, member, storey)
    for k in range(1, 4):
        for i in range(4):
            for j in range(3):
                name = f"C {grid(i, j, k)}"
                frame.member(name, grid(i, j, k - 1), grid(i, j, k), column)
                elements.append(("IfcColumn", f"Column {'ABCD'[i]}{j + 1}", name, k - 1))
        for j in range(3):  # beams along X: the moment frames
            for i in range(3):
                name = f"BX {grid(i, j, k)}"
                frame.member(name, grid(i, j, k), grid(i + 1, j, k), tie)
                elements.append(("IfcBeam", f"Beam {'ABCD'[i]}{j + 1}-{'ABCD'[i + 1]}{j + 1}", name, k))
        for i in range(4):  # beams along Y: they carry the slab
            for j in range(2):
                name = f"BY {grid(i, j, k)}"
                frame.member(name, grid(i, j, k), grid(i, j + 1, k), girder)
                elements.append(("IfcBeam", f"Beam {'ABCD'[i]}{j + 1}-{'ABCD'[i]}{j + 2}", name, k))
        for i in (0, 3):  # cross bracing in the first bay of the two end walls: the stability along Y
            for a, b in (((i, 0, k - 1), (i, 1, k)), ((i, 1, k - 1), (i, 0, k))):
                name = f"BR {grid(*a)} {grid(*b)}"
                frame.member(name, grid(*a), grid(*b), brace, pinned=True)
                elements.append(("IfcMember", f"Brace {'ABCD'[i]}{a[1] + 1}-{'ABCD'[i]}{b[1] + 1}", name, k - 1))
    frame.supports = {grid(i, j, 0): (1,) * 6 for i in range(4) for j in range(3)}

    model = Model("Office building", "Office frame")
    model.add_frame(frame)
    f = model.f
    storeys = office_storeys(model)
    for ifc_class, name, member, k in elements:
        m = frame.members[member]
        model.element(ifc_class, name, m["section"], frame.nodes[m["start"]], frame.nodes[m["end"]], storeys[k], member)

    # the slabs: a shell in the analysis model, a slab in the building
    slabs = {}
    for k in range(1, 4):
        z = levels[k]
        name = "Roof slab" if k == 3 else f"Slab level {k}"
        corners = [(0, 0, z), (18, 0, z), (18, 15, z), (0, 15, z)]
        model.surface(name, corners, 0.2, [grid(0, 0, k), grid(3, 0, k), grid(3, 2, k), grid(0, 2, k)])
        slab = model.block(
            "IfcSlab",
            name,
            (9.0, 7.5, z - 0.2),
            (18.0, 15.0, 0.2),
            storeys[k],
            model.concrete,
            "ROOF" if k == 3 else "FLOOR",
        )
        ifcopenshell.api.structural.assign_product(f, relating_product=slab, related_object=model.members[name])
        slabs[k] = name

    # the load cases: kN/m² on the slabs, wind on the columns of the two walls across the wind
    model.case("G1 Self weight", "PERMANENT_G", "DEAD_LOAD_G", (0, 0, -1))
    model.case("G2 Slabs and finishes", "PERMANENT_G", "COMPLETION_G1")
    model.case("Q Offices", "VARIABLE_Q", "LIVE_LOAD_Q")
    model.case("S Snow", "VARIABLE_Q", "SNOW_S")
    model.case("WX Wind along X", "VARIABLE_Q", "WIND_W")
    model.case("WY Wind along Y", "VARIABLE_Q", "WIND_W")
    pressures = {
        "G2 Slabs and finishes": {1: 6500, 2: 6500, 3: 6000},
        "Q Offices": {1: 3000, 2: 3000},
        "S Snow": {3: 800},
    }
    for case, by_level in pressures.items():
        for k, pressure in by_level.items():
            model.action(
                case, slabs[k], "area", {"PlanarForceZ": -pressure}, f"{case.split(' ', 1)[1]} on {slabs[k].lower()}"
            )
    for case, axis, windward, leeward, widths in (
        ("WX Wind along X", 0, 0, 3, (3.75, 7.5, 3.75)),
        ("WY Wind along Y", 1, 0, 2, (3.0, 6.0, 6.0, 3.0)),
    ):
        for line, pressure, side in ((windward, 800, "pressure"), (leeward, 500, "suction")):
            for n, width in enumerate(widths):
                i, j = (line, n) if axis == 0 else (n, line)
                for k in range(1, 4):
                    member = f"C {grid(i, j, k)}"
                    model.action(
                        case,
                        member,
                        "line",
                        {f"LinearForce{'XY'[axis]}": pressure * width},
                        f"Wind {side} on {'ABCD'[i]}{j + 1}",
                    )

    # EN 1990, 6.10: ψ0 = 0.7 offices, 0.5 snow, 0.6 wind; ψ1 = 0.5 offices, 0.2 wind; ψ2 = 0.3 offices
    G = {"G1 Self weight": 1.35, "G2 Slabs and finishes": 1.35}
    G1 = {"G1 Self weight": 1.0, "G2 Slabs and finishes": 1.0}
    for name, purpose, factors in (
        ("ULS 1 Offices leading", "ULS", {**G, "Q Offices": 1.5, "S Snow": 0.75, "WX Wind along X": 0.9}),
        ("ULS 2 Snow leading", "ULS", {**G, "S Snow": 1.5, "Q Offices": 1.05, "WX Wind along X": 0.9}),
        ("ULS 3 Wind X leading", "ULS", {**G, "WX Wind along X": 1.5, "Q Offices": 1.05, "S Snow": 0.75}),
        ("ULS 4 Wind Y leading", "ULS", {**G, "WY Wind along Y": 1.5, "Q Offices": 1.05, "S Snow": 0.75}),
        ("ULS 5 Wind X, permanent favourable", "ULS", {**G1, "WX Wind along X": 1.5}),
        ("SLS Characteristic", "SLS", {**G1, "Q Offices": 1.0, "S Snow": 0.5, "WX Wind along X": 0.6}),
        ("SLS Frequent", "SLS", {**G1, "Q Offices": 0.5, "WX Wind along X": 0.2}),
        ("SLS Quasi-permanent", "SLS", {**G1, "Q Offices": 0.3}),
    ):
        model.combination(name, purpose, factors)
    return model.write("office_frame.ifc")


# ---------------------------------------------------------------- the footbridge


def footbridge():
    """A steel truss footbridge, 30 m in 10 panels: two Pratt trusses 3 m apart, on two concrete abutments."""
    panels, panel, height, width = 10, 3.0, 3.0, 3.0
    chord, post, diagonal = (
        i_section("HEB200", 0.2, 0.2, 0.009, 0.015),
        i_section("HEB160", 0.16, 0.16, 0.008, 0.013),
        chs_section("CHS114.3x6.3", 0.1143, 0.0063),
    )
    cross, bracing = i_section("IPE240", 0.24, 0.12, 0.0062, 0.0098), chs_section("CHS76.1x4", 0.0761, 0.004)
    frame = Frame()
    for side, y in (("S", 0.0), ("N", width)):
        for i in range(panels + 1):
            frame.node(f"{side}B{i}", (i * panel, y, 0.0))
        for i in range(1, panels):
            frame.node(f"{side}T{i}", (i * panel, y, height))
    for side in "SN":
        for i in range(panels):
            frame.member(f"{side} bottom chord {i + 1}", f"{side}B{i}", f"{side}B{i + 1}", chord)
        for i in range(1, panels - 1):
            frame.member(f"{side} top chord {i + 1}", f"{side}T{i}", f"{side}T{i + 1}", chord)
        for i in range(1, panels):
            frame.member(
                f"{side} post {i}", f"{side}B{i}", f"{side}T{i}", post
            )  # with the cross beam and the strut: a U-frame
        frame.member(f"{side} end post W", f"{side}B0", f"{side}T1", post)
        frame.member(f"{side} end post E", f"{side}B{panels}", f"{side}T{panels - 1}", post)
        for i in range(1, panels - 1):  # Pratt: the diagonals go down to the middle, in tension under the deck load
            a, b = (f"{side}T{i}", f"{side}B{i + 1}") if i < panels / 2 else (f"{side}T{i + 1}", f"{side}B{i}")
            frame.member(f"{side} diagonal {i + 1}", a, b, diagonal, pinned=True)
    for i in range(panels + 1):
        frame.member(f"Cross beam {i}", f"SB{i}", f"NB{i}", cross)
    for i in range(1, panels):
        frame.member(f"Top strut {i}", f"ST{i}", f"NT{i}", cross)
    for i in range(panels):
        a, b = (f"SB{i}", f"NB{i + 1}") if i % 2 == 0 else (f"NB{i}", f"SB{i + 1}")
        frame.member(f"Deck bracing {i + 1}", a, b, bracing, pinned=True)
    for i in range(1, panels - 1):
        a, b = (f"ST{i}", f"NT{i + 1}") if i % 2 else (f"NT{i}", f"ST{i + 1}")
        frame.member(f"Top bracing {i + 1}", a, b, bracing, pinned=True)
    # bearings: one fixed point, one guided along X, two free to slide
    frame.supports = {
        "SB0": (1, 1, 1, 0, 0, 0),
        "NB0": (1, 0, 1, 0, 0, 0),
        f"SB{panels}": (0, 1, 1, 0, 0, 0),
        f"NB{panels}": (0, 0, 1, 0, 0, 0),
    }

    model = Model("Footbridge", "Truss footbridge")
    model.add_frame(frame)
    half = panels // 2
    model.surface(
        "Deck west half",
        [(0, 0, 0), (half * panel, 0, 0), (half * panel, width, 0), (0, width, 0)],
        0.08,
        ["SB0", f"SB{half}", f"NB{half}", "NB0"],
    )
    model.surface(
        "Deck east half",
        [(half * panel, 0, 0), (panels * panel, 0, 0), (panels * panel, width, 0), (half * panel, width, 0)],
        0.08,
        [f"SB{half}", f"SB{panels}", f"NB{panels}", f"NB{half}"],
    )

    # the building elements: a member of the truss for each member of the analysis model, the deck on the cross beams
    f = model.f
    site = ifcopenshell.api.root.create_entity(f, ifc_class="IfcSite", name="Footbridge")
    ifcopenshell.api.aggregate.assign_object(f, products=[site], relating_object=f.by_type("IfcProject")[0])
    for name, m in frame.members.items():
        ifc_class = "IfcBeam" if name.startswith(("Cross beam", "Top strut")) else "IfcMember"
        label = name.replace("S ", "South ", 1).replace("N ", "North ", 1) if name[:2] in ("S ", "N ") else name
        model.element(
            ifc_class,
            label[0].upper() + label[1:],
            m["section"],
            frame.nodes[m["start"]],
            frame.nodes[m["end"]],
            site,
            name,
        )
    top = cross["dims"][0] / 2
    for name, x in (("Deck west half", half * panel / 2), ("Deck east half", 1.5 * half * panel)):
        deck = model.block(
            "IfcSlab", name, (x, width / 2, top), (half * panel, width + 0.4, 0.08), site, model.concrete, "FLOOR"
        )
        ifcopenshell.api.structural.assign_product(f, relating_product=deck, related_object=model.members[name])
    for name, x in (("West abutment", -0.6), ("East abutment", panels * panel + 0.6)):
        model.block(
            "IfcFooting",
            name,
            (x, width / 2, -2.5),
            (2.0, width + 1.6, 2.5 - top),
            site,
            model.concrete,
            "STRIP_FOOTING",
        )

    model.case("G1 Self weight", "PERMANENT_G", "DEAD_LOAD_G", (0, 0, -1))
    model.case("G2 Deck and parapets", "PERMANENT_G", "COMPLETION_G1")
    model.case("Q1 Crowd, full span", "VARIABLE_Q", "LIVE_LOAD_Q")
    model.case("Q2 Crowd, west half", "VARIABLE_Q", "LIVE_LOAD_Q")
    model.case("Q3 Service vehicle", "VARIABLE_Q", "TRANSPORT")
    model.case("W Wind across", "VARIABLE_Q", "WIND_W")
    for name in ("Deck west half", "Deck east half"):
        model.action(
            "G2 Deck and parapets",
            name,
            "area",
            {"PlanarForceZ": -2000},
            f"Deck and surfacing, {name.split(' ', 1)[1]}",
        )
        model.action("Q1 Crowd, full span", name, "area", {"PlanarForceZ": -5000}, f"Crowd, {name.split(' ', 1)[1]}")
    model.action("Q2 Crowd, west half", "Deck west half", "area", {"PlanarForceZ": -5000}, "Crowd, west half")
    for node in (f"SB{half}", f"NB{half}"):  # the axles of a 10 kN vehicle at mid-span
        model.action("Q3 Service vehicle", node, "point", {"ForceZ": -5000}, f"Vehicle wheel at {node}")
    for name in [f"S bottom chord {i + 1}" for i in range(panels)] + [
        f"S top chord {i + 1}" for i in range(1, panels - 1)
    ]:
        model.action("W Wind across", name, "line", {"LinearForceY": 1200}, f"Wind on {name.split(' ', 1)[1]}")

    # EN 1990 A2, footbridges: γQ = 1.35 for the crowd, 1.5 for the wind; ψ0 = 0.4 crowd, 0.3 wind; ψ1 = 0.4 crowd
    G = {"G1 Self weight": 1.35, "G2 Deck and parapets": 1.35}
    G1 = {"G1 Self weight": 1.0, "G2 Deck and parapets": 1.0}
    for name, purpose, factors in (
        ("ULS 1 Crowd leading", "ULS", {**G, "Q1 Crowd, full span": 1.35, "W Wind across": 0.45}),
        ("ULS 2 Crowd on half the span", "ULS", {**G, "Q2 Crowd, west half": 1.35, "W Wind across": 0.45}),
        ("ULS 3 Service vehicle", "ULS", {**G, "Q3 Service vehicle": 1.35}),
        ("ULS 4 Wind leading", "ULS", {**G, "W Wind across": 1.5, "Q1 Crowd, full span": 0.54}),
        ("ULS 5 Wind, permanent favourable", "ULS", {**G1, "W Wind across": 1.5}),
        ("SLS Characteristic", "SLS", {**G1, "Q1 Crowd, full span": 1.0, "W Wind across": 0.3}),
        ("SLS Frequent", "SLS", {**G1, "Q1 Crowd, full span": 0.4}),
        ("SLS Quasi-permanent", "SLS", {**G1}),
    ):
        model.combination(name, purpose, factors)
    return model.write("footbridge.ifc")


# ---------------------------------------------------------------- the services of the office


def office_services():
    """Ducts and pipes under the slabs of the office frame. A few go into the structure: clashes for Coordinate."""
    model = Model("Office building")
    f = model.f
    storeys = office_storeys(model)
    steel = ifcopenshell.api.material.add_material(f, name="Galvanised steel", category="steel")
    duct = lambda w, h: f.create_entity(
        "IfcRectangleHollowProfileDef", ProfileType="AREA", XDim=w, YDim=h, WallThickness=0.001
    )
    pipe = lambda d: f.create_entity("IfcCircleHollowProfileDef", ProfileType="AREA", Radius=d / 2, WallThickness=0.004)
    for k in (1, 2, 3):
        z, storey = OFFICE_LEVELS[k], storeys[k - 1]
        # the supply duct along the middle: on level 2 it is too high and goes into the beams across it
        top = z - (0.15 if k == 2 else 0.5)
        items = [
            (
                "IfcDuctSegment",
                f"Supply duct L{k}",
                duct(0.6, 0.3),
                (1.0, 7.0, top - 0.15),
                (17.0, 7.0, top - 0.15),
                "RIGIDSEGMENT",
            ),
            (
                "IfcDuctSegment",
                f"Extract duct L{k}",
                duct(0.4, 0.25),
                (1.0, 11.0, z - 0.65),
                (17.0, 11.0, z - 0.65),
                "RIGIDSEGMENT",
            ),
        ]
        for i, x in enumerate((3.0, 9.0, 15.0)):  # the branches across
            items.append(
                (
                    "IfcDuctSegment",
                    f"Supply branch {i + 1} L{k}",
                    duct(0.3, 0.2),
                    (x, 1.0, z - 0.6),
                    (x, 7.0, z - 0.6),
                    "FLEXIBLESEGMENT",
                )
            )
        items.append(
            (
                "IfcPipeSegment",
                f"Sprinkler main L{k}",
                pipe(0.08),
                (0.5, 3.0, z - 0.3),
                (17.5, 3.0, z - 0.3),
                "RIGIDSEGMENT",
            )
        )
        for cls, name, profile, start, end, kind in items:
            product = model.sweep(cls, name, profile, start, end, storey, kind)
            ifcopenshell.api.material.assign_material(f, products=[product], type="IfcMaterial", material=steel)
    # the risers: the slabs have no openings for them yet, and riser 2 is 1 cm into column B2
    for name, x, y, d in (("Riser 1", 9.0, 13.0, 0.15), ("Riser 2", 6.2, 7.75, 0.12)):
        product = model.sweep("IfcPipeSegment", name, pipe(d), (x, y, 0.1), (x, y, 10.4), storeys[0], "RIGIDSEGMENT")
        ifcopenshell.api.material.assign_material(f, products=[product], type="IfcMaterial", material=steel)
    return model.write("office_services.ifc")


if __name__ == "__main__":
    for path in (office_frame(), footbridge(), office_services()):
        print(path, f"{path.stat().st_size / 1e6:.1f} MB")
