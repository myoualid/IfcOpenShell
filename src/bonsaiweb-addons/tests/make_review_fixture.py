# This file was generated with the assistance of an AI coding tool.
#
# Writes addons/review/files/review_4d5d.ifc: a small three-storey frame building
# with geometry, a work schedule and a cost plan that price the same
# elements, so the 4D/5D review (bim.review) has something to play.
#
#   python tests/make_review_fixture.py
#
# What it holds:
#   - an existing shed that a DEMOLITION task removes (task inputs)
#   - scaffolding that a LOGISTIC task puts up and takes down (task inputs)
#   - footings, ground slab, columns, floor slabs, walls and a roof, each
#     built by a CONSTRUCTION task (task outputs), with FINISH_START links
#   - two milestones, critical flags and progress on early tasks
#   - a cost schedule whose items price those elements (quantity × rate)
#   - a site at a real latitude and longitude, so the sun can follow the date

from datetime import date, timedelta
from pathlib import Path

import ifcopenshell
import ifcopenshell.api.aggregate
import ifcopenshell.api.context
import ifcopenshell.api.control
import ifcopenshell.api.cost
import ifcopenshell.api.geometry
import ifcopenshell.api.owner.settings
import ifcopenshell.api.project
import ifcopenshell.api.root
import ifcopenshell.api.sequence
import ifcopenshell.api.spatial
import ifcopenshell.api.style
import ifcopenshell.api.unit

HERE = Path(__file__).parent
OUT = HERE.parent / "review" / "files" / "review_4d5d.ifc"

model = ifcopenshell.api.project.create_file(version="IFC4")
project = ifcopenshell.api.root.create_entity(model, ifc_class="IfcProject", name="Riverside Studios — 4D/5D review")
length = ifcopenshell.api.unit.add_si_unit(model, unit_type="LENGTHUNIT")
area = ifcopenshell.api.unit.add_si_unit(model, unit_type="AREAUNIT")
volume = ifcopenshell.api.unit.add_si_unit(model, unit_type="VOLUMEUNIT")
euro = ifcopenshell.api.unit.add_monetary_unit(model, currency="EUR")
ifcopenshell.api.unit.assign_unit(model, units=[length, area, volume, euro])

ctx = ifcopenshell.api.context.add_context(model, context_type="Model")
body = ifcopenshell.api.context.add_context(
    model, context_type="Model", context_identifier="Body", target_view="MODEL_VIEW", parent=ctx
)

site = ifcopenshell.api.root.create_entity(model, ifc_class="IfcSite", name="Riverside plot")
# Lyon, France: (degrees, minutes, seconds, millionths)
site.RefLatitude = (45, 45, 50, 0)
site.RefLongitude = (4, 50, 32, 0)
building = ifcopenshell.api.root.create_entity(model, ifc_class="IfcBuilding", name="Studios block")
ifcopenshell.api.aggregate.assign_object(model, relating_object=project, products=[site])
ifcopenshell.api.aggregate.assign_object(model, relating_object=site, products=[building])

H = 3.4  # storey height
storeys = []
for i in range(3):
    s = ifcopenshell.api.root.create_entity(model, ifc_class="IfcBuildingStorey", name=f"Level {i}")
    s.Elevation = i * H
    storeys.append(s)
ifcopenshell.api.aggregate.assign_object(model, relating_object=building, products=storeys)

styles = {}


def style(name, rgb, transparency=0.0):
    if name in styles:
        return styles[name]
    st = ifcopenshell.api.style.add_style(model, name=name)
    ifcopenshell.api.style.add_surface_style(
        model,
        style=st,
        ifc_class="IfcSurfaceStyleShading",
        attributes={
            "SurfaceColour": {"Name": None, "Red": rgb[0], "Green": rgb[1], "Blue": rgb[2]},
            "Transparency": transparency,
        },
    )
    styles[name] = st
    return st


def box(ifc_class, name, x, y, z, dx, dy, dz, container, look, predefined=None):
    """An axis-aligned box element: (x, y, z) is the centre of its base."""
    element = ifcopenshell.api.root.create_entity(model, ifc_class=ifc_class, name=name, predefined_type=predefined)
    profile = model.createIfcRectangleProfileDef("AREA", None, None, dx, dy)
    rep = ifcopenshell.api.geometry.add_profile_representation(model, context=body, profile=profile, depth=dz)
    ifcopenshell.api.geometry.assign_representation(model, product=element, representation=rep)
    ifcopenshell.api.style.assign_representation_styles(model, shape_representation=rep, styles=[style(*look)])
    matrix = [[1, 0, 0, x], [0, 1, 0, y], [0, 0, 1, z], [0, 0, 0, 1]]
    ifcopenshell.api.geometry.edit_object_placement(model, product=element, matrix=matrix, is_si=True)
    ifcopenshell.api.spatial.assign_container(model, relating_structure=container, products=[element])
    return element


CONCRETE = ("Concrete", (0.72, 0.72, 0.70))
SLAB = ("Concrete slab", (0.80, 0.80, 0.78))
STEEL = ("Steel", (0.35, 0.42, 0.52))
BRICK = ("Brick", (0.70, 0.42, 0.32))
GLASS = ("Glazing", (0.55, 0.75, 0.90), 0.55)
ROOF = ("Roof", (0.25, 0.27, 0.30))
TIMBER = ("Old timber", (0.48, 0.36, 0.24))
SCAFF = ("Scaffold", (0.95, 0.75, 0.15))

W, D = 18.0, 10.0  # footprint
XS = [0.0, 6.0, 12.0, 18.0]
YS = [0.0, 5.0, 10.0]

# Existing shed, to be demolished
shed = [
    box("IfcWall", "Shed wall N", 26.0, 4.0, 0, 6.0, 0.15, 2.6, storeys[0], TIMBER),
    box("IfcWall", "Shed wall S", 26.0, 0.0, 0, 6.0, 0.15, 2.6, storeys[0], TIMBER),
    box("IfcWall", "Shed wall E", 29.0, 2.0, 0, 0.15, 4.0, 2.6, storeys[0], TIMBER),
    box("IfcWall", "Shed wall W", 23.0, 2.0, 0, 0.15, 4.0, 2.6, storeys[0], TIMBER),
    box("IfcRoof", "Shed roof", 26.0, 2.0, 2.6, 6.4, 4.4, 0.12, storeys[0], TIMBER),
]

footings = [
    box("IfcFooting", f"Pad footing {xi}{yi}", x, y, -1.0, 1.6, 1.6, 0.6, storeys[0], CONCRETE, "PAD_FOOTING")
    for xi, x in enumerate(XS)
    for yi, y in enumerate(YS)
]
ground_slab = [box("IfcSlab", "Ground slab", W / 2, D / 2, -0.25, W + 0.6, D + 0.6, 0.25, storeys[0], SLAB, "BASESLAB")]

columns, slabs, walls, glazing = {}, {}, {}, {}
for i, storey in enumerate(storeys):
    z = i * H
    columns[i] = [
        box("IfcColumn", f"Column L{i} {xi}{yi}", x, y, z, 0.35, 0.35, H - 0.3, storey, STEEL)
        for xi, x in enumerate(XS)
        for yi, y in enumerate(YS)
    ]
    slabs[i] = [box("IfcSlab", f"Floor slab L{i + 1}", W / 2, D / 2, z + H - 0.3, W + 0.6, D + 0.6, 0.3, storey, SLAB, "FLOOR")]
    t = 0.25
    walls[i] = [
        box("IfcWall", f"Wall L{i} north", W / 2, D + 0.3 - t / 2, z, W + 0.6, t, H - 0.3, storey, BRICK),
        box("IfcWall", f"Wall L{i} east", W + 0.3 - t / 2, D / 2, z, t, D + 0.6 - 2 * t, H - 0.3, storey, BRICK),
        box("IfcWall", f"Wall L{i} west", -0.3 + t / 2, D / 2, z, t, D + 0.6 - 2 * t, H - 0.3, storey, BRICK),
    ]
    # The south face is a curtain wall, one panel per bay
    glazing[i] = [
        box("IfcCurtainWall", f"Curtain wall L{i} bay {b}", 3.0 + 6.0 * b, -0.3 + 0.06, z + 0.1, 5.9, 0.12, H - 0.5, storey, GLASS)
        for b in range(3)
    ]

roof = [box("IfcRoof", "Roof deck", W / 2, D / 2, 3 * H, W + 1.2, D + 1.2, 0.35, storeys[2], ROOF)]

scaffold = []
for i in range(3):
    for side, (x, y, dx, dy) in {
        "north": (W / 2, D + 1.4, W + 3.0, 0.9),
        "east": (W + 1.4, D / 2, 0.9, D + 1.8),
        "west": (-1.4, D / 2, 0.9, D + 1.8),
        "south": (W / 2, -1.4, W + 3.0, 0.9),
    }.items():
        scaffold.append(
            box("IfcBuildingElementProxy", f"Scaffold lift {i} {side}", x, y, i * H, dx, dy, 0.08, storeys[0], SCAFF)
        )
        # posts at each end of the lift
for x in (-1.4, W + 1.4):
    for y in (-1.4, D + 1.4):
        scaffold.append(box("IfcBuildingElementProxy", "Scaffold standard", x, y, 0, 0.12, 0.12, 3 * H + 1.0, storeys[0], SCAFF))

# ---- Work schedule ---------------------------------------------------------

ifcopenshell.api.owner.settings.get_user = lambda f: None
ifcopenshell.api.owner.settings.get_application = lambda f: None

schedule = ifcopenshell.api.sequence.add_work_schedule(model, name="Construction programme", predefined_type="PLANNED")
schedule.StartTime = "2027-03-01T08:00:00"

START = date(2027, 3, 1)


def day(n):
    return (START + timedelta(days=n)).isoformat() + "T08:00:00"


def task(name, ident, parent=None, start=None, finish=None, kind="CONSTRUCTION", critical=False,
         completion=None, status=None, milestone=False):
    t = ifcopenshell.api.sequence.add_task(
        model, work_schedule=None if parent else schedule, parent_task=parent, name=name, identification=ident
    )
    t.PredefinedType = kind
    if milestone:
        t.IsMilestone = True
    if status:
        t.Status = status
    if start is not None:
        time = ifcopenshell.api.sequence.add_task_time(model, task=t)
        attrs = {"ScheduleStart": day(start), "ScheduleFinish": day(finish if finish is not None else start)}
        if critical:
            attrs["IsCritical"] = True
        if completion is not None:
            attrs["Completion"] = completion
        ifcopenshell.api.sequence.edit_task_time(model, task_time=time, attributes=attrs)
    return t


def outputs(t, products):
    for p in products:
        ifcopenshell.api.sequence.assign_product(model, relating_product=p, related_object=t)


def inputs(t, products):
    ifcopenshell.api.sequence.assign_process(model, relating_process=t, related_object=products[0])
    for p in products[1:]:
        ifcopenshell.api.sequence.assign_process(model, relating_process=t, related_object=p)


def link(a, b):
    ifcopenshell.api.sequence.assign_sequence(model, relating_process=a, related_process=b, sequence_type="FINISH_START")


prep = task("Site preparation", "1")
t_demo = task("Demolish existing shed", "1.1", prep, 0, 8, kind="DEMOLITION", critical=True, completion=100, status="COMPLETED")
inputs(t_demo, shed)
t_exc = task("Excavation & setting out", "1.2", prep, 8, 18, kind="CONSTRUCTION", critical=True, completion=100, status="COMPLETED")
link(t_demo, t_exc)

sub = task("Substructure", "2")
t_foot = task("Pad footings", "2.1", sub, 18, 32, critical=True, completion=100, status="COMPLETED")
outputs(t_foot, footings)
t_gs = task("Ground slab", "2.2", sub, 32, 42, critical=True, completion=60, status="IN PROGRESS")
outputs(t_gs, ground_slab)
link(t_exc, t_foot)
link(t_foot, t_gs)

frame = task("Superstructure", "3")
prev = t_gs
frame_tasks = []
s = 42
for i in range(3):
    tc = task(f"Steel columns L{i}", f"3.{2 * i + 1}", frame, s, s + 9, critical=True)
    outputs(tc, columns[i])
    ts = task(f"Floor slab L{i + 1}" if i < 2 else "Roof slab", f"3.{2 * i + 2}", frame, s + 9, s + 21, critical=True)
    outputs(ts, slabs[i])
    link(prev, tc)
    link(tc, ts)
    prev = ts
    frame_tasks.append((tc, ts))
    s += 21
m_top = task("Topping out", "3.9", frame, s, s, milestone=True, critical=True)
link(prev, m_top)

t_roof = task("Roof deck & waterproofing", "4", None, s, s + 14, critical=True)
outputs(t_roof, roof)
link(m_top, t_roof)

env = task("Envelope", "5")
env_tasks = []
for i in range(3):
    a = 66 + i * 21
    tw = task(f"Brickwork L{i}", f"5.{2 * i + 1}", env, a, a + 18)
    outputs(tw, walls[i])
    tg = task(f"Curtain wall L{i}", f"5.{2 * i + 2}", env, a + 10, a + 24)
    outputs(tg, glazing[i])
    link(frame_tasks[i][1], tw)
    env_tasks += [tw, tg]
m_wt = task("Watertight", "5.9", env, 140, 140, milestone=True)
link(env_tasks[-1], m_wt)
link(t_roof, m_wt)

t_scaff = task("Scaffolding (erect → strike)", "6", None, 60, 146, kind="LOGISTIC")
inputs(t_scaff, scaffold)

# ---- Cost plan -------------------------------------------------------------

cost = ifcopenshell.api.cost.add_cost_schedule(model, name="Cost plan — Stage 4", predefined_type="BUDGET")


def item(name, ident, parent=None, rate=None, qty=None, qty_class="IfcQuantityCount", products=(), process=None):
    ci = ifcopenshell.api.cost.add_cost_item(model, cost_schedule=None if parent else cost, cost_item=parent)
    ci.Name = name
    ci.Identification = ident
    if rate is not None:
        value = ifcopenshell.api.cost.add_cost_value(model, parent=ci)
        ifcopenshell.api.cost.edit_cost_value(model, cost_value=value, attributes={"AppliedValue": float(rate)})
        q = ifcopenshell.api.cost.add_cost_item_quantity(model, cost_item=ci, ifc_class=qty_class)
        q[3] = float(qty)
    if products:
        ifcopenshell.api.control.assign_control(model, relating_control=ci, related_objects=list(products))
    if process is not None:
        ifcopenshell.api.control.assign_control(model, relating_control=ci, related_objects=[process])
    return ci


c1 = item("Enabling works", "A")
item("Demolition of existing shed", "A.1", c1, 18500, 1, products=shed)
item("Bulk excavation", "A.2", c1, 38, 620, "IfcQuantityVolume", process=t_exc)
item("Scaffolding hire", "A.3", c1, 1650, 12, products=scaffold)

c2 = item("Substructure", "B")
item("Pad footings C30/37", "B.1", c2, 420, 1.6 * 1.6 * 0.6 * len(footings), "IfcQuantityVolume", products=footings)
item("Ground-bearing slab", "B.2", c2, 95, (W + 0.6) * (D + 0.6), "IfcQuantityArea", products=ground_slab)

c3 = item("Frame", "C")
item("Steel columns", "C.1", c3, 2900, sum(len(c) for c in columns.values()), products=[c for v in columns.values() for c in v])
item("Composite floor slabs", "C.2", c3, 165, (W + 0.6) * (D + 0.6) * 3, "IfcQuantityArea", products=[s for v in slabs.values() for s in v])

c4 = item("Envelope & roof", "D")
item("Facing brickwork", "D.1", c4, 210, (2 * W + 2 * D) * H * 3 * 0.75, "IfcQuantityArea", products=[w for v in walls.values() for w in v])
item("Curtain walling", "D.2", c4, 780, W * H * 3, "IfcQuantityArea", products=[g for v in glazing.values() for g in v])
item("Roof deck & membrane", "D.3", c4, 140, (W + 1.2) * (D + 1.2), "IfcQuantityArea", products=roof)

OUT.parent.mkdir(parents=True, exist_ok=True)
model.write(str(OUT))
print(f"wrote {OUT} ({OUT.stat().st_size // 1024} kB)")
