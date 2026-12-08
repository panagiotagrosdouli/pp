// Coarse regional context from NASA/USGS SRTM v3 via Open Topo Data.
// The source raster is ~30 m; this visual overview samples at 300 m.
import {readFile,writeFile,rename,rm} from "node:fs/promises";
import {setTimeout as delay} from "node:timers/promises";
const path="public/media/duth-regional-elevation.json";
const size=21,step=300,lat=41.13966,lon=24.91409,source="srtm30m";
const points=[];
for(let row=0;row<size;row++)for(let col=0;col<size;col++){
 const north=(10-row)*step,east=(col-10)*step;
 points.push([lat+north/111319.49,lon+east/(111319.49*Math.cos(lat*Math.PI/180))]);
}
const valid=d=>d?.source===source&&d.size===size&&d.step===step&&d.lat===lat&&d.lon===lon&&
 Array.isArray(d.elevations)&&d.elevations.length===size*size&&d.elevations.every(h=>Number.isFinite(h)&&h>=-100&&h<=3000);
try{
 let cached;
 try{cached=JSON.parse(await readFile(path,"utf8"));}catch{}
 if(valid(cached))console.log("Regional SRTM samples: verified cached grid");
 else{
  const elevations=[];
  for(let offset=0;offset<points.length;offset+=90){
   if(offset)await delay(1100); // Public API limit: 1 request per second.
   const chunk=points.slice(offset,offset+90);
   const url=new URL("https://api.opentopodata.org/v1/srtm30m");
   url.searchParams.set("locations",chunk.map(p=>p.map(v=>v.toFixed(7)).join(",")).join("|"));
   const response=await fetch(url,{signal:AbortSignal.timeout(10000),headers:{"User-Agent":"DUTH-Academic-Portfolio/1.0 (build-time elevation)"}});
   if(!response.ok)throw Error("Elevation API HTTP "+response.status);
   const data=await response.json();
   if(data.status!=="OK"||data.results?.length!==chunk.length)throw Error("Incomplete elevation response");
   for(const [i,result] of data.results.entries()){
    if(result.dataset!==source||Math.abs(result.location.lat-chunk[i][0])>1e-5||Math.abs(result.location.lng-chunk[i][1])>1e-5||!Number.isFinite(result.elevation))throw Error("Invalid elevation sample");
    elevations.push(result.elevation);
   }
  }
  const grid={source,size,step,lat,lon,elevations,attribution:"NASA/USGS SRTM v3 via Open Topo Data",url:"https://www.opentopodata.org/datasets/srtm/"};
  if(!valid(grid))throw Error("Invalid elevation grid");
  await writeFile(path+".tmp",JSON.stringify(grid)+"\n");
  await rename(path+".tmp",path);
  console.log("Regional SRTM samples:",elevations.length,"range",Math.min(...elevations),Math.max(...elevations),"m");
 }
}catch(error){
 console.warn("Optional regional SRTM terrain unavailable:",error.message);
 await rm(path,{force:true});await rm(path+".tmp",{force:true});
}
