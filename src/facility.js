import * as THREE from 'three';
function texture(draw,w=512,h=512){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t}
export function finishFacility(scene,floor,stations,gridToWorld,obstacles){
 const tile=texture((c,w,h)=>{c.fillStyle='#a5afae';c.fillRect(0,0,w,h);let s=21;for(let i=0;i<14000;i++){s=(s*1664525+1013904223)>>>0;const x=s%w;s=(s*1664525+1013904223)>>>0;const y=s%h;c.fillStyle=i%2?'#ffffff0d':'#10242e0d';c.fillRect(x,y,2,2)}c.strokeStyle='#657777';c.lineWidth=2;c.strokeRect(1,1,w-2,h-2)});
 tile.wrapS=tile.wrapT=THREE.RepeatWrapping;tile.repeat.set(12,10);floor.material.map=tile;floor.material.color.setHex(0xffffff);floor.material.roughness=.68;floor.material.needsUpdate=true;
 const metal=new THREE.MeshStandardMaterial({color:0x39464d,metalness:.65,roughness:.36}),white=new THREE.MeshStandardMaterial({color:0xd9e1df,roughness:.5}),rubber=new THREE.MeshStandardMaterial({color:0x18272c,roughness:.8});
 const glow=new THREE.MeshBasicMaterial({color:0x95e2d9});
 function block(w,h,d,x,y,z,mat,collide=false){const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;scene.add(o);if(collide)obstacles.push(o);return o}
 for(const x of [-8.45,8.45]){block(.15,.16,15.2,x,.09,0,metal);for(let z=-6;z<=6;z+=3){block(.17,3.55,.18,x,1.8,z,metal);block(.19,.035,1.5,x,2.7,z,glow)}}
 for(const z of [-7.55,7.55])block(17,.13,.12,0,.07,z,metal);
 const names=['STATE ESTIMATION','LEARNED PERCEPTION','AUTONOMOUS NAVIGATION','SAFECROSS AI'];
 stations.forEach((s,i)=>{const p=gridToWorld(s.cell);const screen=texture((c,w,h)=>{c.fillStyle='#10232c';c.fillRect(0,0,w,h);c.fillStyle='#7edccc';c.font='bold 20px monospace';c.fillText(names[i],18,35);c.strokeStyle='#365963';for(let j=0;j<7;j++){c.beginPath();c.moveTo(20,65+j*22);c.lineTo(w-20,65+j*22);c.stroke()}c.strokeStyle='#91e6d7';c.lineWidth=3;c.beginPath();for(let j=0;j<20;j++){const x=20+j*24,y=160+Math.sin(j*.72+i)*35-j*2;j?c.lineTo(x,y):c.moveTo(x,y)}c.stroke();c.fillStyle='#94a9b0';c.font='13px monospace';c.fillText('ILLUSTRATIVE DISPLAY / STATION '+(i+1),18,h-20)},512,256);
 const z=p.z-1;block(1.34,.08,.51,p.x,1.04,z,white);block(.12,.22,.1,p.x,1.16,z,metal);block(.96,.54,.07,p.x,1.52,z,metal);const face=new THREE.Mesh(new THREE.PlaneGeometry(.9,.46),new THREE.MeshBasicMaterial({map:screen}));face.position.set(p.x,1.52,z+.04);scene.add(face);block(.48,.025,.18,p.x,1.09,z+.12,rubber);block(.1,.04,.1,p.x+.39,1.1,z+.13,rubber);
 const sign=texture((c,w,h)=>{c.fillStyle='#d9e1df';c.fillRect(0,0,w,h);c.fillStyle='#17343b';c.font='bold 35px sans-serif';c.fillText('0'+(i+1),18,48);c.font='bold 22px sans-serif';c.fillText(names[i],100,48)},512,72);
 const panel=new THREE.Mesh(new THREE.PlaneGeometry(2.5,.35),new THREE.MeshBasicMaterial({map:sign,side:THREE.DoubleSide}));panel.position.set(p.x,2.32,z);scene.add(panel);
 });
 // Furnishings on existing blocked cabinet footprints, not new obstacles in guide paths.
 for(const o of [...obstacles]){if(o.geometry?.parameters?.height!==1.05)continue;const {x,z}=o.position;block(.62,.06,.65,x,1.13,z,white);block(.3,.18,.28,x,1.25,z,metal);block(.12,.05,.07,x,1.36,z,glow)}
 const banner=texture((c,w,h)=>{c.fillStyle='#20343c';c.fillRect(0,0,w,h);c.fillStyle='#b8e3dc';c.font='bold 48px sans-serif';c.fillText('BEYOND PERCEPTION',25,62);c.font='20px monospace';c.fillText('ROBOTICS / INTELLIGENCE / RESEARCH',27,101)},1024,128);
 const wall=new THREE.Mesh(new THREE.PlaneGeometry(6,.75),new THREE.MeshBasicMaterial({map:banner}));wall.position.set(0,2.9,-7.42);scene.add(wall);
}
