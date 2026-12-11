# This file was generated with the assistance of an AI coding tool.
#
# A small tileset for the geo tests: a globe of one level, and one region
# (a z12 tile and its four z13 children) at 34.02 N, 6.84 W. Each tile has
# its .info.json sidecar. The files are in this folder; run this script again
# only to change them.
#
# globe/0.ifcview is level 0 of the world build (Natural Earth 1:10m
# countries, public domain: land and ocean in cells of 2.5 degrees). This
# script does not write it; it reads its size.
#
#   set PYTHONPATH=<ifcview-rs>/crates/ifcview-py/python
#   python tests/fixtures/world/make.py
import json, math, os
import numpy as np
import ifcview

HERE = os.path.dirname(os.path.abspath(__file__))
A, F = 6378137.0, 1 / 298.257223563
E2 = F * (2 - F)
IDENT = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
LAT0, LON0 = 34.02, -6.84


def ecef(lat, lon, h=0.0):
    la, lo = np.radians(lat), np.radians(lon)
    n = A / np.sqrt(1 - E2 * np.sin(la) ** 2)
    return np.stack([(n + h) * np.cos(la) * np.cos(lo), (n + h) * np.cos(la) * np.sin(lo), (n * (1 - E2) + h) * np.sin(la)], axis=-1)


def enu_basis(lat, lon):
    la, lo = math.radians(lat), math.radians(lon)
    return np.array([[-math.sin(lo), math.cos(lo), 0.0],
                     [-math.sin(la) * math.cos(lo), -math.sin(la) * math.sin(lo), math.cos(la)],
                     [math.cos(la) * math.cos(lo), math.cos(la) * math.sin(lo), math.sin(la)]])


def tile_xy(lon, lat, z):
    n = 2 ** z
    return int((lon + 180) / 360 * n), int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n)


def tile_bounds(z, x, y):
    n = 2 ** z
    lat = lambda yy: math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * yy / n))))
    return x / n * 360 - 180, lat(y + 1), (x + 1) / n * 360 - 180, lat(y)


def box(x0, y0, x1, y1, h, rgb):
    """A box on z = 0 to h: positions, normals, colours, indices."""
    p, n, i = [], [], []
    faces = [((0, 0, 1), [(x0, y0, h), (x1, y0, h), (x1, y1, h), (x0, y1, h)]),
             ((0, -1, 0), [(x0, y0, 0), (x1, y0, 0), (x1, y0, h), (x0, y0, h)]),
             ((1, 0, 0), [(x1, y0, 0), (x1, y1, 0), (x1, y1, h), (x1, y0, h)]),
             ((0, 1, 0), [(x1, y1, 0), (x0, y1, 0), (x0, y1, h), (x1, y1, h)]),
             ((-1, 0, 0), [(x0, y1, 0), (x0, y0, 0), (x0, y0, h), (x0, y1, h)])]
    for normal, quad in faces:
        k = len(p)
        p += quad; n += [normal] * 4; i += [k, k + 1, k + 2, k, k + 2, k + 3]
    c = np.tile(np.array([*rgb, 255], np.uint8), (len(p), 1))
    return (np.asarray(p, np.float32), np.asarray(n, np.float32), c, np.asarray(i, np.uint32))


def write(path, elements):
    """elements: [(guid, name, ifc class, mesh, card values)]. Writes the tile and its sidecar."""
    w = ifcview.Writer()
    side = {}
    for gid, name, cls, mesh, values in elements:
        w.add_instance(w.add_mesh(*mesh), w.add_element(name, cls, gid, 0), IDENT)
        side[gid] = {'name': name, 'cls': cls, **values}
    os.makedirs(os.path.dirname(path), exist_ok=True)
    w.save(path, 9)
    json.dump(side, open(path.replace('.ifcview', '.info.json'), 'w', encoding='utf-8'), separators=(',', ':'))
    return os.path.getsize(path)


# the globe: copied from the world build
globe_bytes = os.path.getsize(os.path.join(HERE, 'globe', '0.ifcview'))

# the region: ENU metres at (LAT0, LON0)
o, r = ecef(LAT0, LON0), enu_basis(LAT0, LON0)
m = np.eye(4); m[:3, :3] = r.T; m[:3, 3] = o
enu_to_ecef = [float(v) for v in m.T.ravel()]
kx, ky = math.radians(1) * A * math.cos(math.radians(LAT0)), math.radians(1) * A
plan = lambda lon, lat: ((lon - LON0) * kx, (lat - LAT0) * ky)

tiles = []
x12, y12 = tile_xy(LON0, LAT0, 12)
for z, x, y in [(12, x12, y12)] + [(13, 2 * x12 + dx, 2 * y12 + dy) for dy in (0, 1) for dx in (0, 1)]:
    west, south, east, north = tile_bounds(z, x, y)
    (x0, y0), (x1, y1) = plan(west, south), plan(east, north)
    cx, cy, size = (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) * (0.4 if z == 12 else 0.2)
    rgb = (236, 180, 70) if z == 12 else (61, 196, 132)
    elements = [(f'building.height:site/{z}/{x}/{y}', f'Block {z}/{x}/{y}', 'IfcBuilding', box(cx - size, cy - size, cx + size, cy + size, 30 if z == 12 else 60, rgb), {'Height': '60 m' if z == 13 else '30 m'}),
                (f'ground:site/{z}/{x}/{y}', 'Ground', 'IfcGeographicElement', box(x0, y0, x1, y1, 0.5, (200, 196, 188)), {})]
    file = f'site/{z}/{x}/{y}.ifcview'
    size_bytes = write(os.path.join(HERE, file), elements)
    tiles.append({'z': z, 'x': x, 'y': y, 'south': south, 'west': west, 'north': north, 'east': east, 'file': file, 'bytes': size_bytes})

tileset = {
    'version': 1,
    'switch_distance_m': {'12': 60000, '13': 6000},
    'globe': {'levels': {'0': {'file': 'globe/0.ifcview', 'bytes': globe_bytes}}},
    'regions': {'site': {'name': 'Site', 'frame': {'origin_lat': LAT0, 'origin_lon': LON0, 'enu_to_ecef': enu_to_ecef}, 'tiles': tiles}},
}
json.dump(tileset, open(os.path.join(HERE, 'tileset.json'), 'w', encoding='utf-8'), indent=1)
print('tiles', len(tiles), 'globe bytes', globe_bytes)
