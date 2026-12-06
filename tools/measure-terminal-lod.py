"""Measure silhouette continuity between shipped near and far terminal groups."""
import csv
import json
import struct
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
VIEWS = {
    "plan": ((1, 0, 0), (0, 0, 1)),
    "front": ((1, 0, 0), (0, 1, 0)),
    "side": ((0, 0, 1), (0, 1, 0)),
    "approach": ((0.8, 0, -0.6), (-0.12, 0.9797959, -0.16)),
}


def terminal_groups(path):
    data = path.read_bytes()
    end = 20 + struct.unpack_from("<I", data, 12)[0]
    doc = json.loads(data[20:end])
    nodes = doc["nodes"]
    lookup = {n["name"]: i for i, n in enumerate(nodes)}
    names = ("Mapped_Terminals", "Mapped_Terminals_Far")
    if not all(n in lookup for n in names):
        return None

    def accessor(index):
        a = doc["accessors"][index]
        v = doc["bufferViews"][a["bufferView"]]
        dtype = np.dtype({5121: "u1", 5123: "<u2", 5125: "<u4", 5126: "<f4"}[a["componentType"]])
        size = {"VEC3": 3, "SCALAR": 1}[a["type"]]
        return np.ndarray((a["count"], size), dtype, buffer=data,
                          offset=end+8+v.get("byteOffset", 0)+a.get("byteOffset", 0),
                          strides=(v.get("byteStride", size*dtype.itemsize), dtype.itemsize))

    def gather(index, parent):
        n = nodes[index]
        x, y, z, w = n.get("rotation", [0, 0, 0, 1])
        local = np.eye(4)
        local[:3, :3] = [[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)],
                         [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)],
                         [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]]
        local[:3, :3] *= n.get("scale", [1, 1, 1])
        local[:3, 3] = n.get("translation", [0, 0, 0])
        matrix = parent @ (np.array(n["matrix"]).reshape(4, 4).T if "matrix" in n else local)
        if "mesh" in n:
            for p in doc["meshes"][n["mesh"]]["primitives"]:
                assert p.get("mode", 4) == 4
                pts = accessor(p["attributes"]["POSITION"]) @ matrix[:3, :3].T + matrix[:3, 3]
                yield pts[accessor(p["indices"]).reshape(-1, 3)]
        for child in n.get("children", []):
            yield from gather(child, matrix)

    return [np.concatenate(list(gather(lookup[name], np.eye(4)))) for name in names]


def overlap(groups, axes):
    projected = [triangles @ np.array(axes).T for triangles in groups]
    points = np.concatenate(projected).reshape(-1, 2)
    lower = points.min(axis=0)
    span = points.max(axis=0) - lower
    scale = 1536 / span.max()
    size = tuple(np.ceil(span * scale).astype(int) + 3)
    masks = []
    for triangles in projected:
        im = Image.new("1", size)
        draw = ImageDraw.Draw(im)
        for triangle in np.rint((triangles-lower)*scale+1).astype(int).reshape(-1, 6):
            draw.polygon(triangle.tolist(), fill=1)
        masks.append(np.asarray(im))
    return round(100 * np.count_nonzero(masks[0] & masks[1]) / np.count_nonzero(masks[0] | masks[1]), 3)


if __name__ == "__main__":
    rows = []
    for path in sorted((ROOT / "dist/models/airports").glob("*.glb")):
        groups = terminal_groups(path)
        if groups:
            rows.append([path.stem, *(len(g) for g in groups), *(overlap(groups, axes) for axes in VIEWS.values())])
    with (ROOT / "docs/airport-terminal-lod-comparison.csv").open("w", newline="", encoding="utf-8") as out:
        writer = csv.writer(out)
        writer.writerow(["airport", "near_triangles", "far_triangles", *(v+"_IoU_pct" for v in VIEWS)])
        writer.writerows(rows)
    print(len(rows), sorted(rows, key=lambda row: min(row[3:]))[:5])
