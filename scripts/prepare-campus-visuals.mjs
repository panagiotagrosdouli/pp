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
const asphalt=files("asphalt_02").catch(()=>null);
const paving=files("concrete_pavement_02").catch(()=>null);
// The file API does not guarantee that each map is offered as JPEG.
// Preserve the actual file extension and try the available 1K variants.
async function texture(asset,keys,stem){
 if(!asset)throw Error("Texture metadata unavailable");
 const failures=[];
 for(const key of keys){
  for(const [format,extension] of [["jpg","jpg"],["jpeg","jpg"],["png","png"],["webp","webp"]]){
   const actualKey=Object.keys(asset).find(candidate=>candidate.toLowerCase()===key.toLowerCase());
   const record=actualKey?asset[actualKey]?.["1k"]?.[format]:undefined;
   if(!record)continue;
   try{return await save(record,stem+"."+extension);}
   catch(error){failures.push(key+"/"+format+": "+error.message);}
  }
 }
 throw Error(failures.join("; ")||"No supported 1K image; available maps: "+Object.keys(asset).join(", "));
}
const results=await Promise.all([
 optional("sky",async()=>save((await files("kloppenheim_03_puresky")).hdri?.["1k"]?.hdr,"campus_daylight_1k.hdr")),
 optional("concreteColor",async()=>texture(await concrete,["diff","diffuse","albedo","basecolor","base_color"],"campus_concrete_diff_1k")),
 optional("concreteNormal",async()=>texture(await concrete,["nor_gl"],"campus_concrete_normal_1k")),
 ...[["asphalt",asphalt],["paving",paving]].flatMap(([kind,asset])=>[
  optional(kind+"Color",async()=>texture(await asset,["diff","diffuse","albedo"],"campus_"+kind+"_diff_1k")),
  optional(kind+"Normal",async()=>texture(await asset,["nor_gl"],"campus_"+kind+"_normal_1k")),
  optional(kind+"Rough",async()=>texture(await asset,["rough","roughness"],"campus_"+kind+"_rough_1k"))
 ])
]);
const manifest=Object.fromEntries(results.filter(([,value])=>value));
for(const file of ["campus_daylight_1k.hdr",...["concrete","asphalt","paving"].flatMap(surface=>["diff","normal","rough"].flatMap(kind=>["jpg","png","webp"].map(ext=>"campus_"+surface+"_"+kind+"_1k."+ext)))]){
 if(!Object.values(manifest).includes(file))await rm(join(dir,file),{force:true});
}
await writeFile(join(dir,"campus-visual-assets.json"),JSON.stringify(manifest,null,2)+"\n");
console.log("Campus photographic assets:",Object.keys(manifest).join(", ")||"procedural fallback");
