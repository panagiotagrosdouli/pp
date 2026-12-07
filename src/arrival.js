import * as THREE from 'three';
export function createArrival(scene,camera,controls,done){
 const group=new THREE.Group();scene.add(group);const drone=new THREE.Group();group.add(drone);
 const mat=new THREE.MeshStandardMaterial({color:0x9fe5db,metalness:.6,roughness:.3});
 const body=new THREE.Mesh(new THREE.BoxGeometry(.8,.22,.55),mat);drone.add(body);
 const rotors=[];for(const x of [-.65,.65])for(const z of [-.55,.55]){const arm=new THREE.Mesh(new THREE.BoxGeometry(.95,.07,.07),mat);arm.rotation.y=-Math.atan2(z,x);arm.position.set(x/2,0,z/2);drone.add(arm);const p=new THREE.Mesh(new THREE.BoxGeometry(.6,.025,.08),mat);p.position.set(x,.12,z);drone.add(p);rotors.push(p)}
 const points=[];for(let x=-8;x<=8;x+=.4)for(let z=-7;z<=7;z+=.4){points.push(x,0,z);if(Math.abs(x)>7.5||Math.abs(z)>6.5)points.push(x,2.8,z)}
 const geometry=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(points,3));const cloud=new THREE.Points(geometry,new THREE.PointsMaterial({color:0x67f8d7,size:.055,transparent:true,opacity:.8}));group.add(cloud);
 let start=null,finished=false;controls.enabled=false;
 function finish(){if(finished)return;finished=true;scene.remove(group);group.traverse(o=>{o.geometry?.dispose();if(o.material&&o.material!==mat)o.material.dispose()});mat.dispose();camera.position.set(13,11,15);controls.target.set(0,0,0);controls.enabled=true;done()}
 return {finish,update(t){if(finished)return;if(start===null)start=t;const u=Math.min(1,(t-start)/6500);drone.position.set(-7+13*u,7*(1-u)+.2,5-9*u);rotors.forEach(p=>p.rotation.y=t*.025);geometry.setDrawRange(0,Math.floor(points.length/3*Math.min(1,u*2)));camera.position.copy(drone.position).add(new THREE.Vector3(-3,2.5,4));camera.lookAt(drone.position);if(u===1)finish()}}
}
