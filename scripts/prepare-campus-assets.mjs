// Shared production asset preparation for GitHub Pages and Vercel.
// Keep the original photo hash verification and OSM validation in their source scripts.
import {spawnSync} from "node:child_process";
import {existsSync,readFileSync} from "node:fs";
import {createHash} from "node:crypto";
const photo="public/media/duth-campus-2026.jpg";
const outline="public/media/duth-ece-footprint.geojson";
const expected="be33ef5aac499b5dc4c17269bea11b22f085c47d";
function run(command,args){
 const result=spawnSync(command,args,{stdio:"inherit"});
 if(result.error)throw result.error;
 if(result.status!==0)throw new Error(command+" failed: "+result.status);
}
function validOutline(){
 try{
  const data=JSON.parse(readFileSync(outline,"utf8"));
  const ring=data.geometry?.coordinates?.[0];
  return data.geometry?.type==="Polygon"&&data.properties?.osm_way===468190902&&Array.isArray(ring)&&ring.length>=4&&ring.every(p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1])&&Math.abs(p[0]-24.91409)<.01&&Math.abs(p[1]-41.13966)<.01)&&JSON.stringify(ring[0])===JSON.stringify(ring.at(-1))&&["svg","geojson"].every(ext=>existsSync("public/media/duth-ece-footprint."+ext))&&existsSync("public/media/duth-ece-metrics.json")&&existsSync("public/media/duth-ece-axonometric.svg");
 }catch{return false;}
}
if(!validOutline())run("python3",["scripts/fetch-campus-footprint.py"]);
if(!validOutline())throw new Error("Missing or invalid ECE mapped assets");
if(!existsSync(photo)||createHash("sha1").update(readFileSync(photo)).digest("hex")!==expected)run("bash",["scripts/fetch-campus-photo.sh"]);
if(createHash("sha1").update(readFileSync(photo)).digest("hex")!==expected)throw new Error("Campus photo checksum mismatch");
console.log("Campus reference photograph and OSM geometry verified for production build.");

// Optional photographic rendering assets; procedural materials remain a safe fallback.
await import('./prepare-campus-visuals.mjs');

// Optional real regional elevations; no third-party runtime requests.
await import('./prepare-campus-elevation.mjs');

// Optional mapped neighbouring buildings; no third-party runtime requests.
await import('./prepare-campus-neighbours.mjs');

// Optional Sentinel-2 annual RGB composite, local asset only.
await import('./prepare-campus-sentinel.mjs');
