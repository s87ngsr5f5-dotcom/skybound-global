"""Import local OSM airport snapshots into runway-relative taxiway files."""
import argparse
import json
import math
import re
import xml.etree.ElementTree as ET
from collections import defaultdict
from pathlib import Path

import osmium

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
SOURCE_LICENSE = "https://www.openstreetmap.org/copyright"
ORIGIN_LAT = 25 + (4 + 10.535/60)/60
ORIGIN_LON = 121 + (33 + 9.085/60)/60


def airport_frames():
    # Resolve arithmetic in the trusted, repository-owned airport coordinates.
    source = (DIST / "region.js").read_text(encoding="utf-8")
    frames = {}
    for match in re.finditer(r"airport\('([A-Z]{4})','[^']*',(.+?),(\d+(?:\.\d+)?),(\d+(?:\.\d+)?),([\d.-]+),'(\d{2}[LRC]?)','(\d{2}[LRC]?)'", source):
        code, coordinate_args, _, _, _, first, second = match.groups()
        if code in frames or code == "CVN78":
            continue
        args = coordinate_args.replace("regionalOrigin.lat", str(ORIGIN_LAT)).replace("regionalOrigin.lon", str(ORIGIN_LON))
        if re.fullmatch(r"[-0-9.,+()/* ]+", args):
            lat, lon, heading = eval("("+args+")", {"__builtins__": {}})
            frames[code] = (lat, lon, math.radians(heading), f"{first}/{second}")
    return frames


def read_xml(path):
    root = ET.parse(path).getroot()
    node_locations = {node.get("id"): (float(node.get("lat")), float(node.get("lon")))
                      for node in root.iter("node")}
    for way in root.iter("way"):
        tags = {tag.get("k"): tag.get("v") for tag in way.iter("tag")}
        if tags.get("aeroway") not in {"taxiway", "apron"}:
            continue
        keys = [node.get("ref") for node in way.iter("nd")]
        if all(key in node_locations for key in keys):
            yield int(way.get("id")), int(way.get("version", 0)), tags, [node_locations[key] for key in keys]


def read_pbf(path):
    filters = osmium.filter.TagFilter(("aeroway", "taxiway"), ("aeroway", "apron"))
    for way in osmium.FileProcessor(str(path)).with_locations().with_filter(filters):
        if way.is_way() and all(node.location.valid() for node in way.nodes):
            yield way.id, way.version, dict(way.tags), [(node.lat, node.lon) for node in way.nodes]


def pavement_width(tags):
    value = tags.get("width", "")
    match = re.fullmatch(r"\s*(\d+(?:\.\d+)?)\s*(m|ft)?\s*", value)
    if match:
        width = float(match[1]) * (.3048 if match[2] == "ft" else 1)
        if 5 <= width <= 85:
            return round(width, 2), True
    narrow = tags.get("taxiway") in {"taxilane", "parking", "stand"} or tags.get("service") == "parking_aisle"
    return (12 if narrow else 23), False


def point_in_frame(latitude, longitude, frame):
    mid_lat, mid_lon, heading, _ = frame
    east = (longitude - mid_lon) * 111319.49 * math.cos(math.radians(mid_lat))
    north = (latitude - mid_lat) * 110772
    sin, cos = math.sin(heading), math.cos(heading)
    return [round(east*cos - north*sin, 2), round(-east*sin - north*cos, 2)]


def import_pavement(inputs, frames):
    records = defaultdict(dict)
    for path, cities in inputs:
        read = read_pbf if path.suffix == ".pbf" else read_xml
        for way_id, version, tags, positions in read(path):
            if len(positions) < 2 or tags.get("construction") or tags.get("disused") == "yes":
                continue
            apron = tags.get("aeroway") == "apron"
            if (apron and positions[0] != positions[-1]) or (not apron and tags.get("area") == "yes"):
                continue
            first = positions[0]
            possible = [(math.hypot(first[0]-frame[0], (first[1]-frame[1])*math.cos(frame[0]*math.pi/180)), code)
                        for code in cities for frame in [frames[code]]
                        if abs(first[0]-frame[0]) <= .068 and abs(first[1]-frame[1]) <= .100]
            if not possible:
                continue
            distance, code = min(possible)
            prior = records[code].get(way_id)
            if distance > .07 or prior and prior[0] >= version:
                continue
            points = []
            for pos in positions:
                point = point_in_frame(*pos, frames[code])
                if not points or point != points[-1]:
                    points.append(point)
            if len(points) < (4 if apron else 2):
                continue
            width, measured = pavement_width(tags)
            record = [way_id, tags.get("ref", ""), width, measured, points]
            records[code][way_id] = (version, apron, record)
    return records



def exclusion_cells(records_by_airport, frames):
    size = 96
    east_scale = 111319.49 * math.cos(math.radians(ORIGIN_LAT))
    cells = set()
    for code, records in records_by_airport.items():
        latitude, longitude, heading, _ = frames[code]
        x0 = (longitude-ORIGIN_LON)*east_scale
        z0 = (ORIGIN_LAT-latitude)*110772
        sin, cos = math.sin(heading), math.cos(heading)

        def world(points):
            return [(x0+x*cos-z*sin,z0+x*sin+z*cos) for x,z in points]

        for _,is_apron,record in records.values():
            points = world(record[-1])
            if is_apron:
                low_z, high_z = min(z for _,z in points), max(z for _,z in points)
                for row in range(math.floor(low_z/size),math.floor(high_z/size)+1):
                    for offset in (.15,.5,.85):
                        z=(row+offset)*size
                        edges=sorted(x+(z-y)*(u-x)/(v-y) for (x,y),(u,v) in zip(points,points[1:])
                                     if min(y,v)<=z<max(y,v))
                        for left,right in zip(edges[::2],edges[1::2]):
                            cells.update((col,row) for col in range(math.floor(left/size),math.floor(right/size)+1))
            else:
                padding=record[2]/2+7
                for (x,z),(u,v) in zip(points,points[1:]):
                    segments=max(1,math.ceil(math.hypot(u-x,v-z)/(size/3)))
                    for step in range(segments+1):
                        cx=x+(u-x)*step/segments
                        cz=z+(v-z)*step/segments
                        cells.update((col,row) for col in range(math.floor((cx-padding)/size),math.floor((cx+padding)/size)+1)
                                     for row in range(math.floor((cz-padding)/size),math.floor((cz+padding)/size)+1))
    bands=defaultdict(list)
    for col,row in sorted(cells):
        if bands[col] and row == bands[col][-1]+1:
            bands[col][-1]=row
        else:
            bands[col].extend((row,row))
    return size, dict(bands)


def write_zones(records, frames):
    size,bands = exclusion_cells(records, frames)
    geometry = json.dumps([size,bands],separators=(",",":"))
    (DIST/"airport-pavement-zones.js").write_text(
        "// Airport pavement coverage cells derived from OpenStreetMap under ODbL 1.0.\n"
        "const [pavementCellSize,pavementCellBands]="+geometry+";\n"
        "function inMappedAirportPavement(x,z){\n"
        "  const ranges=pavementCellBands[Math.floor(x/pavementCellSize)];\n"
        "  if(!ranges)return false;\n"
        "  const row=Math.floor(z/pavementCellSize);\n"
        "  for(let i=0;i<ranges.length;i+=2)if(row>=ranges[i]&&row<=ranges[i+1])return true;\n"
        "  return false;\n"
        "}\n",encoding="utf-8",newline="\n")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("snapshots", type=Path, help="Directory with ICAO-*.osm snapshots")
    parser.add_argument("--extract", action="append", default=[], metavar="PBF:ICAO,ICAO")
    options = parser.parse_args()
    frames = airport_frames()
    inputs = [(item, [item.name.split("-")[0]]) for item in sorted(options.snapshots.glob("*.osm"))
              if item.name.split("-")[0] in frames and "pavement-map" not in item.name]
    for argument in options.extract:
        path, codes = argument.rsplit(":", 1)
        inputs.append((Path(path), codes.split(",")))
    airports = import_pavement(inputs, frames)
    folder = DIST / "models" / "airport-pavement"
    folder.mkdir(parents=True, exist_ok=True)
    exported = []
    for code, records in sorted(airports.items()):
        taxiways = [record for _, apron, record in sorted(records.values(),key=lambda row:row[2][0]) if not apron]
        aprons = [[record[0], record[-1]] for _, apron, record in sorted(records.values(),key=lambda row:row[2][0]) if apron]
        if not taxiways and not aprons:
            continue
        output = {"source": SOURCE_LICENSE, "runway": frames[code][3], "taxiways": taxiways, "aprons": aprons}
        (folder / f"{code}.json").write_text(json.dumps(output,separators=(",",":"),ensure_ascii=False)+"\n",encoding="utf-8")
        exported.append(code)
        print(code, len(taxiways), len(aprons))
    (folder / "index.json").write_text(json.dumps(exported)+"\n",encoding="utf-8")
    write_zones({code: airports[code] for code in exported}, frames)


if __name__ == "__main__":
    main()

