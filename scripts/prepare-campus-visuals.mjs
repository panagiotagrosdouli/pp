// Optional CC0 photographic assets from the official Poly Haven file API.
// Never block a portfolio build on third-party asset availability.
import {mkdir,readFile,writeFile,rename,rm} from "node:fs/promises";
import {createHash} from "node:crypto";
import {join} from "node:path";
const dir="public/env";
await mkdir(dir,{recursive:true});
const headers={"User-Agent":"DUTH-Academic-Portfolio/1.0 (build-time visual assets)"};
async function get(url){
 const response=await fetch(url,{headers,signal:AbortSignal.timeout(12000)});
 if(!response.ok)throw Error("HTTP "+response.status);
 return response;
}
const digest=bytes=>createHash("md5").update(bytes).digest("hex");
async function save(record,name){
 if(!record?.url||!record.md5||!Number.isFinite(record.size)||record.size>8_000_000)throw Error("Missing or oversized asset");
 const url=new URL(record.url);
 if(url.protocol!=="https:"||url.hostname!=="dl.polyhaven.org")throw Error("Unexpected asset host");
 const path=join(dir,name);
 const valid=bytes=>bytes.length===record.size&&digest(bytes)===record.md5;
 let cached;
 try{cached=await readFile(path);}catch{}
 if(cached&&valid(cached))return name;
 const bytes=Buffer.from(await (await get(url.href)).arrayBuffer());
 if(!valid(bytes))throw Error("Asset checksum or size mismatch");
 await writeFile(path+".tmp",bytes);
 await rename(path+".tmp",path);
 return name;
}
async function optional(key,work){
 try{return [key,await work()];}
 catch(error){console.warn("Optional campus asset unavailable:",key,error.message);return [key,undefined];}
}
const files=id=>get("https://api.polyhaven.com/files/"+id).then(response=>response.json());
const concrete=files("concrete_wall_004").catch(()=>null);
const results=await Promise.all([
 optional("sky",async()=>save((await files("kloppenheim_03_puresky")).hdri?.["1k"]?.hdr,"campus_daylight_1k.hdr")),
 optional("concreteColor",async()=>save((await concrete)?.diff?.["1k"]?.jpg,"campus_concrete_diff_1k.jpg")),
 optional("concreteNormal",async()=>save((await concrete)?.nor_gl?.["1k"]?.jpg,"campus_concrete_normal_1k.jpg"))
]);
const manifest=Object.fromEntries(results.filter(([,value])=>value));
for(const file of ["campus_daylight_1k.hdr","campus_concrete_diff_1k.jpg","campus_concrete_normal_1k.jpg"]){
 if(!Object.values(manifest).includes(file))await rm(join(dir,file),{force:true});
}
await writeFile(join(dir,"campus-visual-assets.json"),JSON.stringify(manifest,null,2)+"\n");
console.log("Campus photographic assets:",Object.keys(manifest).join(", ")||"procedural fallback");
