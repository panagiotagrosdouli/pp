#!/usr/bin/env python3
"""Retrieve the real OSM ECE footprint; never substitute invented coordinates."""
import json
import math
import pathlib
import urllib.request

WAY = 468190902
URL = f"https://api.openstreetmap.org/api/0.6/way/{WAY}/full.json"
with urllib.request.urlopen(urllib.request.Request(URL, headers={"User-Agent":"DUTH-campus-portfolio/1.0 (github.com/panagiotagrosdouli/personalportfolio)"}), timeout=30) as response:
    raw = json.load(response)
way = next(e for e in raw["elements"] if e["type"] == "way" and e["id"] == WAY)
nodes = {e["id"]: e for e in raw["elements"] if e["type"] == "node"}
assert way["nodes"][0] == way["nodes"][-1], "Expected closed building footprint"
assert len(set(way["nodes"])) >= 3
ring = [[nodes[n]["lon"], nodes[n]["lat"]] for n in way["nodes"]]
assert all(abs(lon-24.91409)<0.01 and abs(lat-41.13966)<0.01 for lon,lat in ring)
assert all(math.isfinite(v) for p in ring for v in p)
assert way.get("tags",{}).get("building"), "Expected mapped building"
out = {"type":"Feature","geometry":{"type":"Polygon","coordinates":[ring]},"properties":{"osm_way":WAY,"osm_version":way.get("version"),"osm_timestamp":way.get("timestamp"),"source":URL,"attribution":"© OpenStreetMap contributors","license":"ODbL 1.0","tags":way.get("tags",{})}}
path = pathlib.Path("public/media/duth-ece-footprint.geojson")
path.parent.mkdir(parents=True,exist_ok=True)
path.write_text(json.dumps(out,ensure_ascii=False,indent=2)+"\n")
print(f"Verified mapped footprint: {len(ring)-1} vertices; {path}")

# Generate a true-scale plan and an explicitly illustrative extrusion preview.
# Local equirectangular projection; appropriate for a small campus extent.
lon0,lat0=24.91409,41.13966
xy=[((lon-lon0)*111319.49*math.cos(math.radians(lat0)),(lat0-lat)*111319.49) for lon,lat in ring]
xmin=min(x for x,y in xy); xmax=max(x for x,y in xy)
ymin=min(y for x,y in xy); ymax=max(y for x,y in xy)
scale=min(630/max(xmax-xmin,1),290/max(ymax-ymin,1))
pts=[(45+(x-xmin)*scale,35+(y-ymin)*scale) for x,y in xy]
poly=" ".join(f"{x:.2f},{y:.2f}" for x,y in pts)
bar=10*scale
svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 410" role="img" aria-label="Mapped ECE building footprint, north up"><rect width="720" height="410" fill="#f3f1e9"/><polygon points="{poly}" fill="#b9c9c0" stroke="#293e38" stroke-width="2"/><path d="M690 65V25l-6 10m6-10 6 10" stroke="#293e38" fill="none" stroke-width="2"/><text x="690" y="18" text-anchor="middle" font-family="sans-serif" font-size="12">N</text><path d="M45 355h{bar:.2f}" stroke="#293e38" stroke-width="3"/><text x="45" y="373" font-family="sans-serif" font-size="12">10 m</text><text x="45" y="395" font-family="sans-serif" font-size="12">© OpenStreetMap contributors · ODbL 1.0 · mapped footprint, not surveyed</text></svg>'
path.with_name("duth-ece-footprint.svg").write_text(svg)

# Orthographic axonometric view from the same measured plan.
# Vertical extent is a visualization assumption, not measured height.
height=9.0
cx=(xmin+xmax)/2
cy=(ymin+ymax)/2
def axon(x,y,h):
    return ((x-cx)-(y-cy))*0.866, ((x-cx)+(y-cy))*0.5-h
projected=[axon(x,y,h) for x,y in xy for h in (0,height)]
lo_x=min(x for x,y in projected); hi_x=max(x for x,y in projected)
lo_y=min(y for x,y in projected); hi_y=max(y for x,y in projected)
s=min(650/max(hi_x-lo_x,1),295/max(hi_y-lo_y,1))
def screen(x,y,h):
    a,b=axon(x,y,h)
    return 35+(a-lo_x)*s,25+(b-lo_y)*s
def points(coords):
    return " ".join(f"{a:.2f},{b:.2f}" for a,b in coords)
faces=[]
for (x,y),(X,Y) in zip(xy,xy[1:]):
    faces.append(((x+y+X+Y)/2,points([screen(x,y,0),screen(X,Y,0),screen(X,Y,height),screen(x,y,height)])))
walls_svg="".join(f'<polygon points="{p}" fill="#b9b8af" stroke="#74776e" stroke-width=".6"/>' for _,p in sorted(faces))
roof_svg=points([screen(x,y,height) for x,y in xy])
svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 380" role="img" aria-label="Axonometric volume based on mapped ECE footprint; assumed height"><rect width="720" height="380" fill="#f3f1e9"/>{walls_svg}<polygon points="{roof_svg}" fill="#e1dfd4" stroke="#535c56" stroke-width="1"/><text x="35" y="346" font-family="sans-serif" font-size="12">Mapped plan · illustrative 9 m extrusion · not measured facade or roof</text><text x="35" y="365" font-family="sans-serif" font-size="12">© OpenStreetMap contributors · ODbL 1.0</text></svg>'
path.with_name("duth-ece-axonometric.svg").write_text(svg)

# Record reproducible geometric diagnostics for the source polygon.
area=abs(sum(x*Y-X*y for (x,y),(X,Y) in zip(xy,xy[1:])))/2
perimeter=sum(math.hypot(X-x,Y-y) for (x,y),(X,Y) in zip(xy,xy[1:]))
metrics={"source_way":WAY,"vertices":len(ring)-1,"east_west_m":round(xmax-xmin,2),"north_south_m":round(ymax-ymin,2),"mapped_plan_area_m2":round(area,2),"perimeter_m":round(perimeter,2),"projection":"local equirectangular approximation","height_assumed_m":height,"scope":"mapped polygon only; not a verified survey or gross floor area"}
assert area>0 and perimeter>0
path.with_name("duth-ece-metrics.json").write_text(json.dumps(metrics,indent=2)+"\n")
print("ECE geometry metrics:",json.dumps(metrics))

# Preserve the actual projected outline in workflow logs for architectural review.
print("ECE north-up outline (meters):",json.dumps([[round(x,3),round(y,3)] for x,y in xy]))
print("ECE OSM tags:",json.dumps(way.get("tags",{}),ensure_ascii=False))
