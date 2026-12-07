"use client";
import {useEffect,useRef,useState} from "react";
import * as THREE from "three";
import {OrbitControls} from "three/addons/controls/OrbitControls.js";

export default function MappedEceView(){
 const host=useRef<HTMLDivElement>(null);
 const view=useRef<(mode:string)=>void>(()=>{});
 const [status,setStatus]=useState("Loading mapped geometry…");
 useEffect(()=>{
  const el=host.current;if(!el)return;
  const abort=new AbortController();
  let renderer:THREE.WebGLRenderer;
  try{renderer=new THREE.WebGLRenderer({antialias:true});}catch{const frame=requestAnimationFrame(()=>setStatus("3D unavailable; use the geographic plan below."));return()=>cancelAnimationFrame(frame);}
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.5));
  const scene=new THREE.Scene();scene.background=new THREE.Color(0xe4e8e9);
  const camera=new THREE.PerspectiveCamera(42,1,.1,2000);
  camera.position.set(80,100,100);
  const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=false;controls.maxPolarAngle=Math.PI/2-.015;
  scene.add(new THREE.HemisphereLight(0xffffff,0x899083,2));
  const sun=new THREE.DirectionalLight(0xffffff,2);sun.position.set(-80,120,60);scene.add(sun);
  const draw=()=>renderer.render(scene,camera);
  controls.addEventListener("change",draw);
  el.appendChild(renderer.domElement);
  const resize=()=>{const w=Math.max(1,el.clientWidth),h=340;renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();draw();};
  const observer=new ResizeObserver(resize);observer.observe(el);resize();
  let disposed=false;
  const base=process.env.GITHUB_ACTIONS==="true"?"/pp":"";
  void fetch(base+"/media/duth-ece-footprint.geojson",{signal:abort.signal}).then(response=>{if(!response.ok)throw Error("source unavailable");return response.json();}).then(data=>{
   if(disposed)return;
   const ring=data.geometry?.coordinates?.[0] as number[][]|undefined;
   if(data.geometry?.type!=="Polygon"||!ring||ring.length<4||ring.some(p=>p.length<2||!Number.isFinite(p[0])||!Number.isFinite(p[1])))throw Error("invalid polygon");
   const lon0=24.91409,lat0=41.13966;
   const points=ring.map(([lon,lat])=>new THREE.Vector2((lon-lon0)*111319.49*Math.cos(lat0*Math.PI/180),(lat-lat0)*111319.49));
   const bounds=new THREE.Box2().setFromPoints(points),center=bounds.getCenter(new THREE.Vector2()),size=bounds.getSize(new THREE.Vector2());
   points.forEach(p=>p.sub(center));
   const shape=new THREE.Shape(points);
   const geometry=new THREE.ExtrudeGeometry(shape,{depth:9,bevelEnabled:false});geometry.rotateX(-Math.PI/2);
   const mesh=new THREE.Mesh(geometry,[new THREE.MeshStandardMaterial({color:0xc2c3bd,roughness:.92}),new THREE.MeshStandardMaterial({color:0xe6e3d9,roughness:.85})]);scene.add(mesh);
   mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometry,20),new THREE.LineBasicMaterial({color:0x626963})));
   const extent=Math.max(size.x,size.y,20);
   const grid=new THREE.GridHelper(Math.ceil(extent*1.6/10)*10,Math.ceil(extent*1.6/10),0x89948d,0xc0c7c1);grid.position.y=-.03;scene.add(grid);
   controls.target.set(0,4,0);controls.minDistance=extent*.15;controls.maxDistance=extent*5;
   view.current=(mode)=>{
    const d=extent*1.65;
    const directions:Record<string,[number,number,number]>={Top:[0,d,.01],North:[0,extent*.35,-d],South:[0,extent*.35,d],East:[d,extent*.35,0],West:[-d,extent*.35,0],Orbit:[d*.65,d*.7,d*.65]};
    camera.position.set(...(directions[mode]||directions.Orbit));controls.update();draw();
   };
   view.current("Orbit");setStatus("Mapped footprint · assumed 9 m height · 10 m ground grid");
  }).catch(()=>{if(!disposed)setStatus("Mapped source unavailable; use the geographic plan below.");});
  return()=>{disposed=true;abort.abort();observer.disconnect();controls.dispose();scene.traverse(o=>{if(o instanceof THREE.Mesh||o instanceof THREE.LineSegments){o.geometry.dispose();(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.dispose());}});renderer.dispose();renderer.domElement.remove();view.current=()=>{};};
 },[]);
 return <section aria-label="Interactive mapped ECE building"><p role="status">{status}</p><div style={{display:"flex",flexWrap:"wrap",gap:6}}>{["Top","North","South","East","West","Orbit"].map(mode=><button type="button" key={mode} onClick={()=>view.current(mode)}>{mode}</button>)}</div><div ref={host} style={{width:"100%",minHeight:340,touchAction:"none"}}/><small>Drag to orbit · scroll to zoom. Geometry is derived from OpenStreetMap; heights, facades and roof details are not measured.</small></section>;
}
