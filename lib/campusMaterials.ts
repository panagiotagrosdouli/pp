import * as THREE from "three";
// Authored procedural material samples, not measured DUTH materials.
type Surface = "concrete" | "asphalt" | "grass";
export function createSurfaceMaps(kind:Surface,seed:number,anisotropy:number){
 const size=256,color=new Uint8Array(size*size*4),height=new Uint8Array(size*size*4);
 let state=seed>>>0;
 const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
 // Periodic multiscale value noise avoids the conspicuous sinusoidal/checker pattern.
 const fields=[4,9,23].map(n=>({n,values:Float32Array.from({length:n*n},()=>rand())}));
 const sample=(field:typeof fields[number],x:number,y:number)=>{
  const {n,values}=field,px=x/size*n,py=y/size*n,ix=Math.floor(px),iy=Math.floor(py);
  const smooth=(v:number)=>v*v*(3-2*v),u=smooth(px-ix),v=smooth(py-iy);
  const at=(a:number,b:number)=>values[(b%n)*n+a%n];
  return THREE.MathUtils.lerp(THREE.MathUtils.lerp(at(ix,iy),at(ix+1,iy),u),THREE.MathUtils.lerp(at(ix,iy+1),at(ix+1,iy+1),u),v)-.5;
 };
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=(y*size+x)*4;
  const broad=sample(fields[0],x,y)*1.3+sample(fields[1],x,y)*.75+sample(fields[2],x,y)*.35;
  const grain=rand()-.5,fleck=rand()<.035?-.12:0;
  // Low-frequency weathering plus fine aggregate, rather than uniform plastic colour.
  const v=kind==="concrete"?.87+grain*.08+broad*.105+fleck*.55:kind==="asphalt"?.76+grain*.20+broad*.09+fleck:.86+grain*.13+broad*.085;
  const relief=kind==="concrete"?.5+grain*.25+fleck:kind==="asphalt"?.5+grain*.55+fleck:.5+grain*.6;
  const byte=(n:number)=>Math.round(255*THREE.MathUtils.clamp(n,0,1));
  const dry=kind==="grass"?Math.max(0,broad+.15)*.045:0;
  color.set([byte(v+dry),byte(v*(kind==="grass"?1.025:1)-dry*.28),byte(v*(kind==="grass"?.86:.98)+dry*.35),255],i);
  height.set([byte(relief),byte(relief),byte(relief),255],i);
 }
 const make=(data:Uint8Array,srgb:boolean)=>{const t=new THREE.DataTexture(data,size,size);t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=Math.min(8,anisotropy);t.needsUpdate=true;return t;};
 return {color:make(color,true),height:make(height,false)};
}
export function applySurfaceMaps(material:THREE.MeshStandardMaterial,maps:ReturnType<typeof createSurfaceMaps>,repeat:number,bump:number){
 material.map=maps.color.clone();material.bumpMap=maps.height.clone();
 for(const t of [material.map,material.bumpMap]){t.repeat.set(repeat,repeat);t.needsUpdate=true;}
 material.bumpScale=bump;material.needsUpdate=true;
}
