// Generate browser-friendly derivatives from the pinned original assets.
// Preserve STL geometry and URDF transforms; never overwrite the originals.
import {readFile,readdir,writeFile,rm} from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import * as THREE from "three";
import {STLLoader} from "three/addons/loaders/STLLoader.js";
import {GLTFExporter} from "three/addons/exporters/GLTFExporter.js";
import {mergeVertices} from "three/addons/utils/BufferGeometryUtils.js";
globalThis.FileReader=class {
 result=null;
 onloadend=null;
 readAsArrayBuffer(blob){blob.arrayBuffer().then(result=>{this.result=result;this.onloadend?.();});}
};
for(const width of [480,960,1448]){
 const file=`public/profile-${width}.webp`;
 const result=await sharp("public/profile.png").resize({width,withoutEnlargement:true}).webp({quality:86}).toFile(file);
 console.log(file,result.size);
}
const root="public/models/turtlebot3/meshes/meshes";
const exporter=new GLTFExporter();
const optimized=[];
for(const directory of await readdir(root,{withFileTypes:true})){
 if(!directory.isDirectory())continue;
 const dir=path.join(root,directory.name);
 for(const name of await readdir(dir)){
  if(!name.endsWith(".stl"))continue;
  const source=await readFile(path.join(dir,name));
  const raw=new STLLoader().parse(source.buffer.slice(source.byteOffset,source.byteOffset+source.byteLength));
  const indexed=mergeVertices(raw,1e-7);
  const scene=new THREE.Scene();
  const material=new THREE.MeshStandardMaterial({color:0xffffff});
  scene.add(new THREE.Mesh(indexed,material));
  const binary=await exporter.parseAsync(scene,{binary:true});
  const destination=path.join(dir,name.replace(/\.stl$/,".glb"));
  // Only serve a derivative if it is actually smaller than the original.
  if(binary.byteLength<source.length*.95){
   await writeFile(destination,Buffer.from(binary));
   optimized.push(directory.name+"/"+name);
   console.log(name,source.length,"->",binary.byteLength,"selected GLB");
  }else{
   await rm(destination,{force:true});
   console.log(name,source.length,"bytes; retained STL rather than",binary.byteLength,"byte GLB");
  }
  raw.dispose();indexed.dispose();material.dispose();
 }
}

await writeFile(path.join(root,"optimized-meshes.json"),JSON.stringify(optimized));
