// ESA WorldCover 2021 Sentinel-2 annual RGB composite via its documented WMS.
// Source imagery is approximately 10 m, CC BY 4.0; use only for visual context.
import {readFile,writeFile,rename,rm} from "node:fs/promises";
const path="public/media/duth-sentinel-ground";
const source="esa-worldcover-s2rgbnir-10m-2021-v2_tcc",extent=1000,size=100,lat=41.13966,lon=24.91409;
const dx=extent/2/(111319.49*Math.cos(lat*Math.PI/180)),dy=extent/2/111319.49;
const bbox=[lon-dx,lat-dy,lon+dx,lat+dy];
const attribution="© ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium";
const url=new URL("https://mapproxy.terrascope.be/mapproxy/service");
for(const [k,v] of Object.entries({SERVICE:"WMS",VERSION:"1.1.1",REQUEST:"GetMap",LAYERS:source,STYLES:"",SRS:"EPSG:4326",BBOX:bbox.join(","),WIDTH:String(size),HEIGHT:String(size),FORMAT:"image/png",TRANSPARENT:"FALSE"}))url.searchParams.set(k,v);
const meta={source,extent,size,lat,lon,bbox,attribution,license:"CC BY 4.0",url:url.href};
const valid=bytes=>bytes.length>1000&&bytes.length<1_000_000&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&bytes.toString("ascii",12,16)==="IHDR"&&bytes.readUInt32BE(16)===size&&bytes.readUInt32BE(20)===size;
try{
 let cached,old;
 try{cached=await readFile(path+".png");old=JSON.parse(await readFile(path+".json","utf8"));}catch{}
 if(cached&&valid(cached)&&old?.url===meta.url)console.log("Campus Sentinel RGB: cached",size+"x"+size);
 else{
  const response=await fetch(url,{headers:{"User-Agent":"DUTH-Academic-Portfolio/1.0 (build-time satellite context)"},signal:AbortSignal.timeout(20000)});
  if(!response.ok||!response.headers.get("content-type")?.includes("image/png")){const detail=(await response.text()).replace(/\s+/g," ").slice(0,350);throw Error("WMS HTTP "+response.status+" "+response.headers.get("content-type")+" "+detail);}
  const bytes=Buffer.from(await response.arrayBuffer());
  if(!valid(bytes))throw Error("Unexpected WMS PNG dimensions or format");
  await writeFile(path+".png.tmp",bytes);await rename(path+".png.tmp",path+".png");
  await writeFile(path+".json.tmp",JSON.stringify(meta,null,2)+"\n");await rename(path+".json.tmp",path+".json");
  console.log("Campus Sentinel RGB:",size+"x"+size,bytes.length,"bytes");
 }
}catch(error){
 console.warn("Optional campus Sentinel RGB unavailable:",error.message);
 for(const ext of [".png",".json",".png.tmp",".json.tmp"])await rm(path+ext,{force:true});
}
