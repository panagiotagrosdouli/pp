// Retrieve mapped surrounding building outlines from the OSM map API.
// ODbL 1.0; heights are tag-based or explicitly assumed, never measured here.
import {readFile,writeFile,rename,rm} from "node:fs/promises";
const path="public/media/duth-neighbour-buildings.json";
const bbox=[24.9105,41.1365,24.9177,41.1428];
const validRing=ring=>Array.isArray(ring)&&ring.length>=4&&ring.length<=500&&ring.every(p=>Array.isArray(p)&&p.length===2&&Number.isFinite(p[0])&&Number.isFinite(p[1])&&Math.abs(p[0]-24.91409)<=.005&&Math.abs(p[1]-41.13966)<=.005)&&JSON.stringify(ring[0])===JSON.stringify(ring.at(-1));
const validRoad=r=>Number.isSafeInteger(r.id)&&Array.isArray(r.points)&&r.points.length>=2&&r.points.length<=500&&r.points.every(p=>Array.isArray(p)&&p.length===2&&Number.isFinite(p[0])&&Number.isFinite(p[1])&&Math.abs(p[0]-24.91409)<=.005&&Math.abs(p[1]-41.13966)<=.005)&&Number.isFinite(r.width)&&r.width>=.8&&r.width<=12;
const landKinds=new Set(["wood","scrub","grassland","forest","meadow","grass","farmland","orchard","parking"]);
const validLand=r=>Number.isSafeInteger(r.id)&&landKinds.has(r.kind)&&validRing(r.ring);
const validTree=t=>Number.isSafeInteger(t.id)&&Number.isFinite(t.lon)&&Number.isFinite(t.lat)&&Math.abs(t.lon-24.91409)<=.005&&Math.abs(t.lat-41.13966)<=.005;
const valid=d=>d?.source==="openstreetmap"&&Array.isArray(d.buildings)&&d.buildings.length>0&&d.buildings.length<=150&&d.buildings.every(b=>Number.isSafeInteger(b.id)&&b.id!==468190902&&validRing(b.ring)&&Number.isFinite(b.height)&&b.height>=2&&b.height<=40)&&Array.isArray(d.roads)&&d.roads.length<=200&&d.roads.every(validRoad)&&Array.isArray(d.landcover)&&d.landcover.length<=100&&d.landcover.every(validLand)&&Array.isArray(d.trees)&&d.trees.length<=500&&d.trees.every(validTree);
try{
 let cached;
 try{cached=JSON.parse(await readFile(path,"utf8"));}catch{}
 if(valid(cached))console.log("Campus neighbour footprints: cached",cached.buildings.length);
 else{
  const url="https://api.openstreetmap.org/api/0.6/map.json?bbox="+bbox.join(",");
  const response=await fetch(url,{signal:AbortSignal.timeout(25000),headers:{"User-Agent":"DUTH-campus-portfolio/1.0 (github.com/panagiotagrosdouli/pp)"}});
  if(!response.ok)throw Error("OSM HTTP "+response.status);
  const raw=await response.json();
  if(!Array.isArray(raw.elements))throw Error("Invalid OSM response");
  const nodes=new Map(raw.elements.filter(e=>e.type==="node").map(e=>[e.id,[e.lon,e.lat]]));
  const buildings=[];
  const palette={blue:"#527bb1",white:"#e6e5df",grey:"#989d9e",gray:"#989d9e",red:"#a76d56",brown:"#917b67",green:"#82916f"};
  for(const way of raw.elements){
   if(way.type!=="way"||way.id===468190902||!way.tags?.building||way.tags.building==="no"||!Array.isArray(way.nodes))continue;
   const ring=way.nodes.map(n=>nodes.get(n));
   if(!validRing(ring))continue;
   const heightTag=Number.parseFloat(way.tags.height),levels=Number.parseFloat(way.tags["building:levels"]);
   const explicitHeight=typeof way.tags.height==="string"&&/^\d+(\.\d+)?\s*m?$/.test(way.tags.height)&&heightTag>=2&&heightTag<=40;
   const validLevels=Number.isFinite(levels)&&levels>=1&&levels<=12;
   const height=explicitHeight?heightTag:validLevels?Math.min(40,levels*3.2):7;
   const rawColor=way.tags["roof:colour"]||way.tags["roof:color"]||"";
   const roofColor=/^#[0-9a-f]{6}$/i.test(rawColor)?rawColor:palette[rawColor];
   buildings.push({id:way.id,ring,height,heightSource:explicitHeight?"osm-height-tag":validLevels?"osm-levels-estimate":"assumed-7m",...(roofColor?{roofColor}:{})});
  }
  const roads=[];
  const assumedWidths={primary:7,secondary:6.5,tertiary:6,residential:5.5,unclassified:5.5,service:4,track:3,footway:1.6,path:1.4,living_street:4.5};
  for(const way of raw.elements){
   if(way.type!=="way"||!Array.isArray(way.nodes)||!Object.hasOwn(assumedWidths,way.tags?.highway))continue;
   if(way.tags.bridge==="yes"||way.tags.tunnel==="yes"||way.tags.area==="yes")continue;
   const kind=way.tags.highway,tag=way.tags.width,measured=Number.parseFloat(tag);
   const tagged=typeof tag==="string"&&/^\d+(\.\d+)?\s*m?$/.test(tag)&&measured>=.8&&measured<=12;
   const r={id:way.id,kind,points:way.nodes.map(n=>nodes.get(n)),width:tagged?measured:assumedWidths[kind],widthSource:tagged?"osm-width-tag":"class-based-assumption"};
   if(validRoad(r))roads.push(r);
  }
  const landcover=[],trees=[];
  for(const e of raw.elements){
   if(e.type==="node"&&e.tags?.natural==="tree"){
    const tree={id:e.id,lon:e.lon,lat:e.lat};
    if(validTree(tree))trees.push(tree);
   }
   if(e.type!=="way"||!Array.isArray(e.nodes))continue;
   const kind=e.tags?.amenity==="parking"?"parking":e.tags?.natural||e.tags?.landuse;
   if(!landKinds.has(kind))continue;
   const area={id:e.id,kind,ring:e.nodes.map(n=>nodes.get(n))};
   if(validLand(area))landcover.push(area);
  }
  const data={source:"openstreetmap",landcover:landcover.slice(0,100),trees:trees.slice(0,500),roads:roads.slice(0,200),attribution:"© OpenStreetMap contributors",license:"ODbL 1.0",url,buildings:buildings.slice(0,150)};
  if(!valid(data))throw Error("No validated nearby building outlines");
  await writeFile(path+".tmp",JSON.stringify(data)+"\n");await rename(path+".tmp",path);
  console.log("Campus neighbour footprints:",data.buildings.length,"height tags:",data.buildings.filter(b=>b.heightSource==="osm-height-tag").length);
  console.log("Campus mapped road centerlines:",data.roads.length);
  console.log("Campus mapped landcover polygons:",data.landcover.length,"mapped individual trees:",data.trees.length);
 }
}catch(error){
 console.warn("Optional campus neighbour footprints unavailable:",error.message);
 await rm(path,{force:true});await rm(path+".tmp",{force:true});
}
