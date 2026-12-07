import * as THREE from 'three';
import {moveWithCollision} from './walk.js';
export function createVisitor(camera,controls,renderer,obstacles,robot,onChange){
 const keys=new Set();let active=false,yaw=0,pitch=0,drag=null,position=[-6,5];const canvas=renderer.domElement,ui=document.querySelector('#walk-controls');
 const clear=()=>{keys.clear();drag=null};const key=e=>{if(!active||/INPUT|SELECT|TEXTAREA|BUTTON/.test(e.target.tagName)||e.ctrlKey||e.metaKey||e.altKey)return;const k=e.key.toLowerCase();if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(k)){e.preventDefault();e.type==='keydown'?keys.add(k):keys.delete(k)}if(k==='escape')stop()};
 window.addEventListener('keydown',key);window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));window.addEventListener('blur',clear);
 const look=(dx,dy)=>{yaw-=dx*.003;pitch=Math.max(-1.35,Math.min(1.35,pitch-dy*.003))};
 canvas.addEventListener('pointerdown',e=>{if(!active||renderer.xr.isPresenting)return;drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)});
 canvas.addEventListener('pointermove',e=>{if(!active||!drag)return;look(e.clientX-drag[0],e.clientY-drag[1]);drag=[e.clientX,e.clientY]});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,()=>{drag=null});
 ui.querySelectorAll('[data-key]').forEach(b=>{const k=b.dataset.key;b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(k)});for(const type of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(type,()=>keys.delete(k));b.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();keys.add(k)}});b.addEventListener('keyup',()=>keys.delete(k));b.addEventListener('blur',()=>keys.delete(k))});
 function start(){if(active)return;active=true;controls.enabled=false;ui.hidden=false;canvas.style.touchAction='none';onChange(true);update(0)}
 function stop(){if(!active)return;active=false;clear();ui.hidden=true;canvas.style.touchAction='';controls.enabled=true;camera.position.set(13,11,15);controls.target.set(0,0,0);controls.update();onChange(false)}
 function update(dt){if(!active||renderer.xr.isPresenting)return;const f=Number(keys.has('w')||keys.has('arrowup'))-Number(keys.has('s')||keys.has('arrowdown')),s=Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('arrowleft'));const length=Math.hypot(f,s)||1,step=2.2*dt/length;
 const boxes=obstacles.map(o=>{const b=new THREE.Box3().setFromObject(o);return {minX:b.min.x,maxX:b.max.x,minZ:b.min.z,maxZ:b.max.z}});if(robot){const p=robot.position;boxes.push({minX:p.x-.35,maxX:p.x+.35,minZ:p.z-.35,maxZ:p.z+.35})}
 position=moveWithCollision(position,(-Math.sin(yaw)*f+Math.cos(yaw)*s)*step,(-Math.cos(yaw)*f-Math.sin(yaw)*s)*step,boxes);camera.position.set(position[0],1.65,position[1]);camera.rotation.set(pitch,yaw,0,'YXZ')}
 return {start,stop,update,get active(){return active}}
}
