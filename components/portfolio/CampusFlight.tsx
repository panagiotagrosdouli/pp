"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import MappedEceView from "./MappedEceView";
import { campusFrameDistance, campusOverviewWeight } from "@/lib/campusFraming";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { ECE_ELEVATION, facadeOutwardNormal, matchConnectorAnchors } from "@/lib/campusArchitecture";
import { createSurfaceMaps, applySurfaceMaps } from "@/lib/campusMaterials";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RGBELoader } from "three/addons/loaders/RGBELoader.js";
import {
  animateICub,
  animateTurtlebot3,
  createFallbackICub,
  createFallbackTurtlebot3,
  loadICub,
  loadTurtlebot3,
  type ICubRig,
  type RobotRig,
} from "@/lib/icubModel";

import { createRangeNoise, surveyTargetSpeed, surveyCornerRadius, slewHeading, roundedSurveyPath, followSurveyPath, type RoundedSurveyPath, AERIAL_SENSOR_RANGE, } from "@/lib/dronePhysics";
import { createFlightDynamics, advanceFlightDynamics, stopFlightDynamics, sweptFlightBounds, CAMPUS_DRONE } from "@/lib/campusDroneDynamics";
import { walls, lawns, mapToScene, sceneToMap, routeIntersectsFootprint, type Beam, type Pose, type GroundPolygon } from "@/lib/portfolioSlam";

function extractQuadrotorPropellers(root: THREE.Object3D) {
  let mesh: THREE.Mesh | undefined;
  root.traverse((object) => { if (!mesh && object instanceof THREE.Mesh) mesh = object; });
  const geometry = mesh?.geometry;
  const sourceIndex = geometry?.index;
  if (!mesh || !geometry || !sourceIndex) return [] as THREE.Object3D[];
  const position = geometry.getAttribute("position");
  const source = sourceIndex.array;
  const parent = new Int32Array(position.count);
  for (let index = 0; index < parent.length; index += 1) parent[index] = index;
  const find = (value: number): number => {
    while (parent[value] !== value) {
      parent[value] = parent[parent[value]];
      value = parent[value];
    }
    return value;
  };
  const union = (left: number, right: number) => {
    const a = find(left);
    const b = find(right);
    if (a !== b) parent[b] = a;
  };
  for (let offset = 0; offset < source.length; offset += 3) {
    union(source[offset], source[offset + 1]);
    union(source[offset + 1], source[offset + 2]);
  }
  type Piece = { indices: number[]; min: THREE.Vector3; max: THREE.Vector3 };
  const pieces = new Map<number, Piece>();
  for (let offset = 0; offset < source.length; offset += 3) {
    const first = source[offset];
    const second = source[offset + 1];
    const third = source[offset + 2];
    const key = find(first);
    let piece = pieces.get(key);
    if (!piece) {
      piece = { indices: [], min: new THREE.Vector3(Infinity, Infinity, Infinity), max: new THREE.Vector3(-Infinity, -Infinity, -Infinity) };
      pieces.set(key, piece);
    }
    for (const index of [first, second, third]) {
      piece.indices.push(index);
      piece.min.min(new THREE.Vector3(position.getX(index), position.getY(index), position.getZ(index)));
      piece.max.max(new THREE.Vector3(position.getX(index), position.getY(index), position.getZ(index)));
    }
  }

  const hubs = [
    { x: -28, y: -34.8, indices: [] as number[], roots: new Set<number>(), zTotal: 0, pieces: 0 },
    { x: -28, y: 13.85, indices: [] as number[], roots: new Set<number>(), zTotal: 0, pieces: 0 },
    { x: 21.6, y: -34.8, indices: [] as number[], roots: new Set<number>(), zTotal: 0, pieces: 0 },
    { x: 21.6, y: 13.85, indices: [] as number[], roots: new Set<number>(), zTotal: 0, pieces: 0 },
  ];
  for (const [component, piece] of pieces) {
    const center = piece.min.clone().add(piece.max).multiplyScalar(0.5);
    const size = piece.max.clone().sub(piece.min);
    if (size.x < 6.5 || size.x > 9 || size.y < 6.5 || size.y > 9 || size.z > 0.55 || center.z > -25.4 || center.z < -27.2) continue;
    const hub = hubs.find((candidate) => Math.abs(center.x - candidate.x) < 1.5 && Math.abs(center.y - candidate.y) < 1.5);
    if (!hub) continue;
    hub.indices.push(...piece.indices);
    hub.roots.add(component);
    hub.zTotal += center.z;
    hub.pieces += 1;
  }
  const movingFaces = new Set<number>();
  for (const hub of hubs) for (const rootIndex of hub.roots) movingFaces.add(rootIndex);
  if (hubs.some(hub=>!hub.pieces)) return [] as THREE.Object3D[];
  const baseIndices: number[] = [];
  for (let offset = 0; offset < source.length; offset += 3) {
    if (movingFaces.has(find(source[offset]))) continue;
    baseIndices.push(source[offset], source[offset + 1], source[offset + 2]);
  }
  geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(baseIndices), 1));

  const pivots: THREE.Object3D[] = [];
  for (const hub of hubs) {
    if (!hub.pieces) continue;
    const center = new THREE.Vector3(hub.x, hub.y, hub.zTotal / hub.pieces);
    const partGeometry = geometry.clone();
    partGeometry.setIndex(new THREE.BufferAttribute(new Uint32Array(hub.indices), 1));
    partGeometry.translate(-center.x, -center.y, -center.z);
    const pivot = new THREE.Group();
    pivot.name = "propeller rotor";
    pivot.position.copy(center);
    const propeller = new THREE.Mesh(partGeometry, mesh.material);
    propeller.castShadow = true;
    propeller.receiveShadow = true;
    pivot.add(propeller);
    const sweep=new THREE.Mesh(new THREE.RingGeometry(1,5.6,48),new THREE.MeshBasicMaterial({color:0x728c92,transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide}));
    sweep.name="rotor-sweep";pivot.add(sweep);
    mesh.add(pivot);
    pivots.push(pivot);
  }
  return pivots;
}


export function CampusFlight({
  enabled,
  intro,
  onComplete,
  onSkip,
  onMappedGround,
}: {
  enabled: boolean;
  intro: boolean;
  onComplete: () => void;
  onSkip: () => void;
  onMappedGround?: (polygons:GroundPolygon[]) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const finish = useRef(onComplete);
  const groundCallback=useRef(onMappedGround);
  useEffect(()=>{groundCallback.current=onMappedGround;},[onMappedGround]);
  const introMode = useRef(intro);
  const skipButton = useRef<HTMLButtonElement>(null);
  const storyMarker = useRef<HTMLSpanElement>(null);
  const storyTitle = useRef<HTMLElement>(null);
  const storyText = useRef<HTMLParagraphElement>(null);
  const referenceDialog=useRef<HTMLDialogElement>(null);
  const captureInspection=useRef<(()=>void)|null>(null);
  const [captureStatus,setCaptureStatus]=useState("");
  const [pilot,setPilot]=useState(false);
  const [showFlightStory,setShowFlightStory]=useState(false);
  const pilotRef=useRef(false);
  const [flightCamera,setFlightCamera]=useState("follow");
  const cameraRef=useRef("follow");
  const flightKeys=useRef(new Set<string>());
  const [flightReady,setFlightReady]=useState(false);
  const [flightHud,setFlightHud]=useState("Ready for takeoff");
  const [hasFlightLog,setHasFlightLog]=useState(false);
  const flightLog=useRef<string[]>([]);
  const flightLogStart=useRef<number|null>(null);
  const exportFlightLog=()=>{
    if(!flightLog.current.length)return;
    const header="elapsed_s,position_unit,x,y_altitude,z,speed_per_s,pitch_x_deg,yaw_y_deg,roll_z_deg,total_thrust_N,rotor_0_N,rotor_1_N,rotor_2_N,rotor_3_N";
    const url=URL.createObjectURL(new Blob([header+"\n"+flightLog.current.join("\n")+"\n"],{type:"text/csv;charset=utf-8"}));
    const a=document.createElement("a");a.href=url;a.download="pg-campus-flight-synthetic.csv";a.click();
    window.setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  type SensorView = "auto" | "camera" | "points" | "scan";
  const [sensorView,setSensorView]=useState<SensorView>("auto");
  const sensorViewRef=useRef<SensorView>("auto");
  const selectSensorView=(view:SensorView)=>{sensorViewRef.current=view;setSensorView(view);};
  const chooseFlightCamera=(mode:string)=>{cameraRef.current=mode;setFlightCamera(mode);};
  const takeControl=()=>{pilotRef.current=true;setPilot(true);setShowFlightStory(false);flightKeys.current.clear();if(sensorViewRef.current==="auto")selectSensorView("camera");};
  const viewCampus=()=>{takeControl();chooseFlightCamera("campus");};
  const viewOblique=()=>{takeControl();selectSensorView("camera");setCaptureStatus("");chooseFlightCamera("oblique");};
  const freeOrbit=useRef({yaw:0,pitch:0.45});
  const orbitDrag=useRef<{x:number;y:number}|null>(null);
  const photoSrc=(process.env.GITHUB_ACTIONS==="true"?"/pp":"")+"/media/duth-campus-2026.jpg";

  useEffect(() => { finish.current = onComplete; }, [onComplete]);
  useEffect(() => { introMode.current = intro; }, [intro]);
  useEffect(() => { if (intro) skipButton.current?.focus(); }, [intro]);

  useEffect(() => {
    if (!enabled) return;
    flightLog.current=[];flightLogStart.current=null;
    const element = host.current;
    if (!element) return;

    element.dataset.photoGate="disabled";
    if(introMode.current){element.dataset.storyScene="takeoff";element.dataset.cameraSubject="drone";element.dataset.flightCamera="cinematic-follow";}
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
    } catch {
      let frame=0;
      const tick=()=>finish.current();
      frame=requestAnimationFrame(tick);
      return ()=>cancelAnimationFrame(frame);
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < 700 ? 1 : 1.35));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0xc5cbd0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    element.appendChild(renderer.domElement);

    const basePath = process.env.GITHUB_ACTIONS === "true" ? "/pp" : "";
    const scene = new THREE.Scene();
    // Atmospheric daylight backdrop; decorative, not a reconstruction of Xanthi terrain.
    const sky = new THREE.Mesh(new THREE.SphereGeometry(1,32,16),new THREE.ShaderMaterial({
      side:THREE.BackSide,depthWrite:false,depthTest:false,
      uniforms:{horizon:{value:new THREE.Color(0xe1e0d9)},zenith:{value:new THREE.Color(0x829eaf)}},
      vertexShader:`varying vec3 direction; void main(){direction=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec3 direction; uniform vec3 horizon; uniform vec3 zenith; void main(){float h=max(0.,normalize(direction).y);gl_FragColor=vec4(mix(horizon,zenith,pow(h,.55)),1.); #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`.replace("; #include",";\n#include")
    }));
    sky.scale.setScalar(100);sky.frustumCulled=false;sky.renderOrder=-100;scene.add(sky);
    let environmentTexture: THREE.DataTexture | undefined;
    type VisualAssets = {sky?:string; concreteColor?:string; concreteNormal?:string; asphaltColor?:string; asphaltNormal?:string; asphaltRough?:string; pavingColor?:string; pavingNormal?:string; pavingRough?:string};
    const visualAssets:Promise<VisualAssets> = fetch(basePath+"/env/campus-visual-assets.json")
      .then(response=>response.ok?response.json() as Promise<VisualAssets>:{}).catch(()=>({}));
    element.dataset.environmentReady = "loading";
    element.dataset.environmentSource = "loading";
    const loadEnvironment=(name:string,outdoor:boolean)=>{
      new RGBELoader().load(basePath+"/env/"+name,texture=>{
        if(disposed){texture.dispose();return;}
        environmentTexture = texture;
        texture.mapping = THREE.EquirectangularReflectionMapping;
        scene.environment = texture;
        scene.environmentIntensity = outdoor?.38:.26;
        if(outdoor){
          // A generic photographed midday sky, not a photograph of Xanthi.
          scene.background=texture;
          scene.backgroundIntensity=.78;
          sky.visible=false;
        }
        element.dataset.environmentSource=outdoor?"photographic-outdoor":"workshop-fallback";
        element.dataset.environmentReady="true";
        refreshStatic();
      },undefined,()=>{
        if(disposed)return;
        if(outdoor)loadEnvironment("university_workshop_1k.hdr",false);
        else{element.dataset.environmentReady="false";element.dataset.environmentSource="procedural-sky";}
      });
    };
    void visualAssets.then(assets=>{
      if(!disposed)loadEnvironment(assets.sky??"university_workshop_1k.hdr",Boolean(assets.sky));
    });
    scene.fog = new THREE.Fog(0xc5cbd0, 75, 170);
    const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 180);
    camera.position.set(0, 3.8, 11);
    camera.lookAt(0, 1.3, 0);
    scene.add(new THREE.HemisphereLight(0xe6edf2, 0x9b9383, 0.95));
    const sun = new THREE.DirectionalLight(0xfff8ec, 1.85);
    sun.position.set(-36, 43, 26);
    sun.castShadow = true;
    sun.shadow.mapSize.set(window.innerWidth>=900?2048:1024,window.innerWidth>=900?2048:1024);
    sun.shadow.normalBias=.025;
    sun.shadow.camera.left = -55;
    sun.shadow.camera.right = 55;
    sun.shadow.camera.top = 55;
    sun.shadow.camera.bottom = -55;
    sun.shadow.camera.far = 100;
    sun.shadow.bias = -0.0002;
    scene.add(sun);

    const material = (color: number, metalness = 0, roughness = 0.7) =>
      new THREE.MeshStandardMaterial({ color, metalness, roughness });
    // Build-time photographic PBR maps. Each target has its own UV transform.
    // Keep procedural fallback if any optional asset is missing.
    const photoSurface=(kind:"asphalt"|"paving"|"painted",targets:{mat:THREE.MeshStandardMaterial;repeatX:number;repeatY:number}[])=>{
      void visualAssets.then(assets=>{
        if(disposed)return;
        const names: [keyof VisualAssets,"map"|"normalMap"|"roughnessMap"][]=kind==="painted"
          ?[["concreteNormal","normalMap"]]:kind==="asphalt"
          ?[["asphaltColor","map"],["asphaltNormal","normalMap"],["asphaltRough","roughnessMap"]]
          :[["pavingColor","map"],["pavingNormal","normalMap"],["pavingRough","roughnessMap"]];
        const loaded=new Set<string>();
        const loader=new THREE.TextureLoader();
        for(const [key,slot] of names){
          const name=assets[key];if(!name)continue;
          loader.load(basePath+"/env/"+name,source=>{
            if(disposed){source.dispose();return;}
            source.colorSpace=slot==="map"?THREE.SRGBColorSpace:THREE.NoColorSpace;
            source.wrapS=source.wrapT=THREE.RepeatWrapping;
            source.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
            for(const {mat,repeatX,repeatY} of targets){
              const texture=source.clone();texture.repeat.set(repeatX,repeatY);texture.needsUpdate=true;
              // Some existing fallback maps are shared; do not dispose them here.
              mat[slot]=texture;
              if(slot==="map")mat.color.set(0xdcdcd7);
              if(slot==="normalMap"){mat.normalScale.setScalar(kind==="painted"?.12:.42);mat.bumpMap=null;}
              if(slot==="roughnessMap")mat.roughness=1;
              mat.needsUpdate=true;
            }
            source.dispose();loaded.add(slot);
            element.dataset[kind+"Pbr"]=Array.from(loaded).sort().join("+");
            refreshStatic();
          });
        }
      });
    };
    const vegetationWind={value:0};
    const concrete = material(0xf0f0eb, 0, 0.96);
    const roof = material(0xa6a59d, 0, 0.96);
    const road = material(0x646461, 0, 0.96);
    const grass = material(0x85826a, 0, 0.99);
    const concreteMaps=createSurfaceMaps("concrete",5,renderer.capabilities.getMaxAnisotropy());
    const asphaltMaps=createSurfaceMaps("asphalt",11,renderer.capabilities.getMaxAnisotropy());
    const grassMaps=createSurfaceMaps("grass",13,renderer.capabilities.getMaxAnisotropy());
    applySurfaceMaps(road,asphaltMaps,3,.012);
    applySurfaceMaps(grass,grassMaps,32,.012);
    applySurfaceMaps(roof,concreteMaps,5,.018);
    const box = (
      width: number,
      height: number,
      depth: number,
      x: number,
      y: number,
      z: number,
      mat: THREE.Material,
      parent: THREE.Object3D = scene,
    ) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), mat);
      mesh.position.set(x, y, z);
      mesh.castShadow = height > 0.1;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };
    type CampusObstacle={name:string;bounds:THREE.Box3;triangle?:THREE.Triangle};
    const obstacles: CampusObstacle[] = [];
    // Exact triangle-vs-box narrow phase for the mapped polygon extrusion.
    const intersectsObstacle=(bounds:THREE.Box3, obstacle:CampusObstacle)=>bounds.intersectsBox(obstacle.bounds)&&(!obstacle.triangle||new THREE.Box3(new THREE.Vector3(bounds.min.x-.08,-.01,bounds.min.z-.08),new THREE.Vector3(bounds.max.x+.08,.01,bounds.max.z+.08)).intersectsTriangle(obstacle.triangle));
    const cameraCollisionBox=new THREE.Box3();
    const cameraIntersectsObstacle=(sphere:THREE.Sphere,obstacle:CampusObstacle)=>{
      if(!sphere.intersectsBox(obstacle.bounds))return false;
      if(!obstacle.triangle)return true;
      return intersectsObstacle(cameraCollisionBox.setFromCenterAndSize(sphere.center,new THREE.Vector3().setScalar(sphere.radius*2)),obstacle);
    };
    const registerObstacle = (name: string, mesh: THREE.Mesh, clearance = 0.08) => {
      mesh.updateMatrixWorld(true);
      if (name.startsWith("lab-")) return;
      obstacles.push({ name, bounds: new THREE.Box3().setFromObject(mesh).expandByScalar(clearance) });
    };

    // Fallback scenery only. These meshes are not registered sensor surfaces
    // or obstacles and must not cover the mapped campus terrain.
    const fallbackGround=[
      box(110, 0.25, 110, 0, -0.15, 0, grass),
      box(12, 0.04, 90, 0, 0, 0, road),
      box(85, 0.04, 6, 0, 0.01, 6, road),
      box(3.2,0.07,70, -5.8,0.03,0,material(0xb6b0a1)),
      box(25,0.055,12,-16,0.025,4,material(0xb9b3a5))
    ];
    element.dataset.fallbackGroundVisible="true";
    const takeoffPad = box(4, 0.18, 4, 0, 0.08, 30, roof);
    registerObstacle("takeoff-pad-roof", takeoffPad, 0.005);

    const lab = new THREE.Group();
    lab.name = "Illustrative research lab";
    scene.add(lab);
    // Retired illustrative indoor set: never display it over the courtyard.
    lab.visible = false;
    const concreteTextureCanvas = document.createElement("canvas");
    concreteTextureCanvas.width = 128;
    concreteTextureCanvas.height = 128;
    const textureContext = concreteTextureCanvas.getContext("2d");
    if (textureContext) {
      const image = textureContext.createImageData(128, 128);
      const base = new THREE.Color(0xb9bdb8);
      for (let y = 0; y < 128; y += 1) {
        for (let x = 0; x < 128; x += 1) {
          const index = (y * 128 + x) * 4;
          const grain = Math.sin(x * 0.19 + Math.cos(y * 0.13)) * 2.2 + Math.sin(y * 0.07 + x * 0.04) * 1.8;
          image.data[index] = THREE.MathUtils.clamp(base.r * 255 + grain, 0, 255);
          image.data[index + 1] = THREE.MathUtils.clamp(base.g * 255 + grain, 0, 255);
          image.data[index + 2] = THREE.MathUtils.clamp(base.b * 255 + grain, 0, 255);
          image.data[index + 3] = 255;
        }
      }
      textureContext.putImageData(image, 0, 0);
    }
    const concreteTexture = new THREE.CanvasTexture(concreteTextureCanvas);
    concreteTexture.colorSpace = THREE.SRGBColorSpace;
    concreteTexture.wrapS = THREE.RepeatWrapping;
    concreteTexture.wrapT = THREE.RepeatWrapping;
    concreteTexture.repeat.set(4, 2);
    const labWall = new THREE.MeshStandardMaterial({ color: 0xffffff, map: concreteTexture, bumpMap: concreteTexture, bumpScale: 0.006, roughness: 0.83 });
    applySurfaceMaps(concrete,concreteMaps,6,.012);
    for(const maps of [concreteMaps,asphaltMaps,grassMaps]){maps.color.dispose();maps.height.dispose();}
    element.dataset.concreteAppearance="procedural";
    void visualAssets.then(assets=>{
      if(disposed||(!assets.concreteColor&&!assets.concreteNormal))return;
      const loader=new THREE.TextureLoader();
      let photographicColor=false,photographicNormal=false;
      const report=()=>{
        element.dataset.concreteAppearance=photographicColor
          ?(photographicNormal?"photographic-diffuse-normal":"photographic-diffuse")
          :(photographicNormal?"procedural-color-photographic-normal":"procedural");
        concrete.needsUpdate=true;refreshStatic();
      };
      const configure=(texture:THREE.Texture,srgb:boolean)=>{
        texture.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;
        texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
        texture.repeat.set(6,6);
        texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
        texture.needsUpdate=true;
      };
      if(assets.concreteColor)loader.load(basePath+"/env/"+assets.concreteColor,texture=>{
        if(disposed){texture.dispose();return;}
        configure(texture,true);
        concrete.map?.dispose();concrete.map=texture;
        photographicColor=true;report();
      });
      if(assets.concreteNormal)loader.load(basePath+"/env/"+assets.concreteNormal,normal=>{
        if(disposed){normal.dispose();return;}
        configure(normal,false);
        concrete.normalMap=normal;concrete.normalScale.set(.38,.38);
        concrete.bumpMap?.dispose();concrete.bumpMap=null;
        photographicNormal=true;report();
      });
    });
    const labFloor = new THREE.MeshStandardMaterial({ color: 0x929996, map: concreteTexture, bumpMap: concreteTexture, bumpScale: 0.012, metalness: 0.08, roughness: 0.72 });
    const labGlass = new THREE.MeshPhysicalMaterial({ color: 0x45646a, metalness: 0.24, roughness: 0.18, transmission: 0, transparent: true, opacity: 0.7, side: THREE.DoubleSide });
    const facadeGlass = new THREE.MeshPhysicalMaterial({ color: 0x7f989b, metalness: 0.34, roughness: 0.21, transmission: 0, transparent: true, opacity: 0.78 });
    const labSteel = material(0x687579, 0.68, 0.34);
    const floorPlane = new THREE.Mesh(new THREE.PlaneGeometry(11.8, 6.8), labFloor);
    floorPlane.rotation.x = -Math.PI / 2;
    floorPlane.position.y = 0.035;
    floorPlane.receiveShadow = true;
    lab.add(floorPlane);
    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(11.8, 3.5), labWall);
    backWall.position.set(0, 1.75, -3.42);
    backWall.receiveShadow = true;
    lab.add(backWall);
    registerObstacle("lab-back-wall", backWall, 0.12);
    for (const side of [-1, 1]) {
      const sideWall = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 3.5), labWall);
      sideWall.position.set(side * 5.92, 1.75, 0);
      sideWall.rotation.y = side * Math.PI / 2;
      sideWall.receiveShadow = true;
      lab.add(sideWall);
      registerObstacle(`lab-side-wall-${side}`, sideWall, 0.12);
    }
    for (const x of [-4.1, -1.35, 1.35, 4.1]) {
      const windowPane = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.35), labGlass);
      windowPane.position.set(x, 2.03, -3.39);
      lab.add(windowPane);
      box(2.46, 0.055, 0.08, x, 1.34, -3.34, labSteel, lab);
      box(2.46, 0.055, 0.08, x, 2.72, -3.34, labSteel, lab);
      box(0.055, 1.42, 0.08, x - 1.21, 2.03, -3.34, labSteel, lab);
      box(0.055, 1.42, 0.08, x + 1.21, 2.03, -3.34, labSteel, lab);
    }
    for (const x of [-5.55, 5.55]) for (const z of [-3.05, 3.05]) {
      const column = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 3.35, 16), labSteel);
      column.position.set(x, 1.68, z);
      column.castShadow = true;
      column.receiveShadow = true;
      lab.add(column);
      registerObstacle(`lab-column-${x}-${z}`, column);
    }
    registerObstacle("lab-back-roof-beam", box(11.8, 0.09, 0.16, 0, 3.43, -3.35, labSteel, lab));
    registerObstacle("lab-left-roof-beam", box(0.16, 0.09, 6.8, -5.86, 3.43, 0, labSteel, lab));
    registerObstacle("lab-right-roof-beam", box(0.16, 0.09, 6.8, 5.86, 3.43, 0, labSteel, lab));

    // Photo-inspired DUTH courtyard, built in the same frame as the simulated LiDAR.
    const slamLab = new THREE.Group();
    slamLab.name = "DUTH courtyard simulation";
    // The courtyard is a persistent part of the approximate campus scene.
    slamLab.visible = true;
    scene.add(slamLab);
    const slamFloor = new THREE.Mesh(new THREE.PlaneGeometry(10.8, 6), material(0xb9b7ac,0,0.9));
    slamFloor.rotation.x = -Math.PI / 2;
    slamFloor.position.y = 0.04;
    slamFloor.receiveShadow = true;
    slamLab.add(slamFloor);
    const wallMaterial = new THREE.MeshStandardMaterial({color:0xe9e7df,roughness:0.85,side:THREE.DoubleSide});
    const curbMaterial = new THREE.MeshStandardMaterial({color:0x9b9e91,roughness:0.9,side:THREE.DoubleSide});
    for(const lawn of lawns){
      const lawnShape = new THREE.Shape();
      lawn.forEach(([x,y],k)=>{const a=mapToScene(x,y);if(k===0)lawnShape.moveTo(a.x,-a.z);else lawnShape.lineTo(a.x,-a.z);});
      lawnShape.closePath();
      const lawnMesh=new THREE.Mesh(new THREE.ShapeGeometry(lawnShape),material(0x697d42,0,0.98));
      lawnMesh.rotation.x=-Math.PI/2;lawnMesh.position.y=0.075;lawnMesh.receiveShadow=true;slamLab.add(lawnMesh);
    }
    const courtyardJoints:number[]=[];
    for(let x=-5.4;x<=5.4;x+=0.48)courtyardJoints.push(x,0.05,-3,x,0.05,3);
    for(let z=-3;z<=3;z+=0.48)courtyardJoints.push(-5.4,0.05,z,5.4,0.05,z);
    const courtyardGrid=new THREE.BufferGeometry();
    courtyardGrid.setAttribute("position",new THREE.Float32BufferAttribute(courtyardJoints,3));
    slamLab.add(new THREE.LineSegments(courtyardGrid,new THREE.LineBasicMaterial({color:0x777a73,transparent:true,opacity:0.32})));
    const courtyardGlass=material(0x52636c,0.3,0.32);
    const brick=material(0xaa624b,0,0.85);
    for(const x of [-3.6,-1.8,0,1.8,3.6]){
      box(1.25,0.65,0.035,x,1.55,-2.49,courtyardGlass,slamLab);
      box(0.13,0.68,0.04,x+0.78,1.55,-2.49,brick,slamLab);
    }
    box(1.15,2.1,0.035,0,1.09,-2.48,courtyardGlass,slamLab);
    const edgeMaterial = new THREE.LineBasicMaterial({color:0x70868a,transparent:true,opacity:0.6});
    walls.forEach(([x,y,X,Y],index) => {
      const a = mapToScene(x,y), b = mapToScene(X,Y);
      const length = Math.hypot(b.x-a.x,b.z-a.z);
      const height = index === 0 ? 2.8 : 0.48;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(length,height),index===0 ? wallMaterial : curbMaterial);
      mesh.position.set((a.x+b.x)/2,height/2+0.04,(a.z+b.z)/2);
      mesh.rotation.y = -Math.atan2(b.z-a.z,b.x-a.x);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry),edgeMaterial));
      slamLab.add(mesh);
    });
    const slamRayGeometry = new THREE.BufferGeometry();
    const slamRayData = new Float32Array(90*6);
    slamRayGeometry.setAttribute("position",new THREE.BufferAttribute(slamRayData,3));
    const slamRays = new THREE.LineSegments(slamRayGeometry,new THREE.LineBasicMaterial({color:0x43c9cf,transparent:true,opacity:0.32}));
    slamRays.frustumCulled = false;
    slamRays.visible = false;
    slamLab.add(slamRays);

    const surfaces: THREE.Mesh[] = [];
    slamLab.traverse(object => {
      if (object instanceof THREE.Mesh) {
        surfaces.push(object);
        if (object.geometry instanceof THREE.PlaneGeometry && object.position.y > 0.1) {
          registerObstacle("courtyard-surface-" + object.id, object);
        }
      }
    });
    const illustrativeStart = new Set(scene.children);
    const illustrativeObstacleStart = obstacles.length;
    const illustrativeSurfaceStart = surfaces.length;
    const windowPanes: THREE.Matrix4[] = [];
    const windowFrames: THREE.Matrix4[] = [];
    const windowObject = new THREE.Object3D();
    const addWindowPart = (target: THREE.Matrix4[], x: number, y: number, z: number, width: number, height: number, depth: number, rotationY: number) => {
      windowObject.position.set(x, y, z);
      windowObject.rotation.set(0, rotationY, 0);
      windowObject.scale.set(width, height, depth);
      windowObject.updateMatrix();
      target.push(windowObject.matrix.clone());
    };
    for (const [x, z, width, depth, height] of [
      // Diagram-derived massing, aligned approximately with north along -Z.
      // A: broad teaching wing, two auditorium volumes and southern wing.
      [-22, -15, 24, 8, 6.4],
      [-13, -24, 9, 10, 6.4],
      [-3.5, -24, 10, 10, 6.4],
      [-8, -9, 6, 12, 6.4],
      // B: office/lab base with two north-facing wings.
      [-15, 24, 19, 8, 6.4],
      [-19, 16, 5, 10, 6.4],
      [-11, 16, 5, 10, 6.4],
    ]) {
      const building = box(width, height, depth, x, height / 2, z, concrete);
      const buildingRoof = box(width + 0.3, 0.3, depth + 0.3, x, height + 0.15, z, roof);
      surfaces.push(building, buildingRoof);
      registerObstacle(`building-${x}-${z}`, building);
      registerObstacle(`roof-${x}-${z}`, buildingRoof);
      box(width + 0.42, 0.32, depth + 0.42, x, 0.16, z, material(0x899195, 0.08, 0.82));
      const floors = Math.floor(height / 2.8);
      for (let floor = 0; floor < floors; floor += 1) {
        const windowY = 1.35 + floor * 2.8;
        for (let offset = -width / 2 + 1.7; offset < width / 2 - 1.2; offset += 2.65) {
          for (const sign of [-1, 1]) {
            const frontZ = z + sign * (depth / 2 + 0.045);
            addWindowPart(windowPanes, x + offset, windowY, frontZ, 1.36, 1.45, 0.08, 0);
            const frameZ = frontZ + sign * 0.045;
            addWindowPart(windowFrames, x + offset, windowY - 0.74, frameZ, 1.48, 0.07, 0.09, 0);
            addWindowPart(windowFrames, x + offset, windowY + 0.74, frameZ, 1.48, 0.07, 0.09, 0);
            addWindowPart(windowFrames, x + offset - 0.74, windowY, frameZ, 0.07, 1.48, 0.09, 0);
            addWindowPart(windowFrames, x + offset + 0.74, windowY, frameZ, 0.07, 1.48, 0.09, 0);
          }
        }
        for (let offset = -depth / 2 + 1.5; offset < depth / 2 - 1; offset += 2.7) {
          for (const sign of [-1, 1]) {
            const sideX = x + sign * (width / 2 + 0.045);
            const paneRotation = Math.PI / 2;
            addWindowPart(windowPanes, sideX, windowY, z + offset, 1.36, 1.45, 0.08, paneRotation);
            const frameX = sideX + sign * 0.045;
            addWindowPart(windowFrames, frameX, windowY - 0.74, z + offset, 1.48, 0.07, 0.09, paneRotation);
            addWindowPart(windowFrames, frameX, windowY + 0.74, z + offset, 1.48, 0.07, 0.09, paneRotation);
            addWindowPart(windowFrames, frameX, windowY, z + offset - 0.74, 0.07, 1.48, 0.09, paneRotation);
            addWindowPart(windowFrames, frameX, windowY, z + offset + 0.74, 0.07, 1.48, 0.09, paneRotation);
          }
        }
      }
    }
    const paneInstances = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), facadeGlass, windowPanes.length);
    const frameInstances = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), labSteel, windowFrames.length);
    windowPanes.forEach((matrix, index) => paneInstances.setMatrixAt(index, matrix));
    windowFrames.forEach((matrix, index) => frameInstances.setMatrixAt(index, matrix));
    paneInstances.instanceMatrix.needsUpdate = true;
    frameInstances.instanceMatrix.needsUpdate = true;
    paneInstances.receiveShadow = true;
    frameInstances.castShadow = true;
    frameInstances.receiveShadow = true;
    scene.add(paneInstances, frameInstances);

    // Campus wayfinding: textual labels identify the two documented buildings.
    const addCampusSign = (label:string,x:number,z:number) => {
      const canvas = document.createElement("canvas");
      canvas.width=1024;canvas.height=256;
      const ctx=canvas.getContext("2d");
      if (!ctx) return;
      ctx.fillStyle="#e9e5db";ctx.fillRect(0,0,1024,256);
      ctx.fillStyle="#20363b";ctx.font="bold 80px sans-serif";ctx.fillText(label,48,105);
      ctx.font="40px sans-serif";ctx.fillText("DUTH  ·  ECE  ·  KIMMERIA",48,184);
      const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
      const sign=new THREE.Mesh(new THREE.PlaneGeometry(5.2,1.3),new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide}));
      sign.rotation.y=Math.PI/2;sign.position.set(x,2.4,z);scene.add(sign);
    };
    addCampusSign("BUILDING A",1.58,-24);
    addCampusSign("BUILDING B",-5.38,24);
    // Photo-informed entrance treatment; dimensions remain illustrative.
    const columnRed = material(0xb24d32,0.06,0.67);
    const entranceGlass = new THREE.MeshStandardMaterial({color:0x557c88,metalness:0.35,roughness:0.24});
    const paving = material(0xc9c6bb,0,0.92);
    applySurfaceMaps(paving,concreteMaps,5,.009);
    box(9,0.06,12,-10.4,0.055,-1.7,paving);
    const entryCanopy = box(3.2,0.28,7.6,-3.45,3.8,-9,concrete);
    registerObstacle("A-entry-canopy",entryCanopy);
    surfaces.push(entryCanopy);
    for(const z of [-12,-6]){
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.25,0.25,3.65,24),columnRed);
      pillar.position.set(-2.2,1.825,z);
      pillar.castShadow=true;pillar.receiveShadow=true;
      scene.add(pillar);registerObstacle("A-entry-column-"+z,pillar);surfaces.push(pillar);
    }
    const entrance = box(0.06,2.65,5.6,-4.94,1.36,-9,entranceGlass);
    surfaces.push(entrance);
    for(const z of [-11.8,-10.4,-9,-7.6,-6.2])box(0.08,2.65,0.05,-4.88,1.36,z,labSteel);
    box(0.09,0.06,5.6,-4.88,2.7,-9,labSteel);
    // Flat-roof parapets and rooftop equipment, derived from the campus photo.
    const roofEquipment = material(0x8c9495,0.16,0.75);
    for(const [x,z,w,depth] of [[-22,-15,24,8],[-15,24,19,8]]){
      for(const side of [-1,1]){
        const edge = box(w,0.28,0.18,x,6.86,z+side*(depth/2-0.1),concrete);
        registerObstacle("roof-parapet-"+x+"-"+side,edge);surfaces.push(edge);
      }
      const unit=box(2.4,0.55,1.2,x-3,6.98,z,roofEquipment);
      registerObstacle("roof-equipment-"+x,unit);surfaces.push(unit);
    }
    // Subtle pavement joints, merged in one line geometry.
    const joints:number[]=[];
    for(let x=-28;x<=-5;x+=1.2)joints.push(x,0.065,-2,x,0.065,10);
    for(let z=-2;z<=10;z+=1.2)joints.push(-28,0.065,z,-5,0.065,z);
    const pavingGeometry=new THREE.BufferGeometry();
    pavingGeometry.setAttribute("position",new THREE.Float32BufferAttribute(joints,3));
    scene.add(new THREE.LineSegments(pavingGeometry,new THREE.LineBasicMaterial({color:0x90928b,transparent:true,opacity:0.5})));
    const illustrativeObjects = scene.children.filter(object=>!illustrativeStart.has(object));
    const illustrativeObstacles = new Set(obstacles.slice(illustrativeObstacleStart));
    const illustrativeSurfaces = new Set(surfaces.slice(illustrativeSurfaceStart));
    const landscapeStart=new Set(scene.children);
    const landscapeObstacleStart=obstacles.length,landscapeSurfaceStart=surfaces.length;
    const treeMaterial = material(0x536343, 0, 0.96);
    const foliageGeometry=new THREE.IcosahedronGeometry(1,2);
    const foliageMaterials=[treeMaterial,material(0x65774b,0,.98),material(0x465b3c,0,.94)];
    const trunkMaterial = material(0x6a5546);
    for (let index = 0; index < 24; index += 1) {
      const x = (index % 2 ? 1 : -1) * (8 + (index % 3) * 1.8);
      const z = -36 + index * 3;
      if (Math.abs(z - 6) <= 4.5) continue;
      const foliageBounds = new THREE.Box3(
        new THREE.Vector3(x - 1.25, 0, z - 1.25),
        new THREE.Vector3(x + 1.25, 4.25, z + 1.25),
      );
      if (obstacles.some((obstacle) => foliageBounds.intersectsBox(obstacle.bounds))) continue;
      const trunk = box(0.22, 1.4, 0.22, x, 0.7, z, trunkMaterial);
      const crown = new THREE.Group();
      crown.position.set(x,2.4,z);
      scene.add(crown);
      for(let j=0;j<7;j++){
        const a=j*2.399963+index*.73,radius=j===0?0:.61;
        const lobe=new THREE.Mesh(foliageGeometry,foliageMaterials[(j+index)%3]);
        lobe.position.set(Math.cos(a)*radius,j===0?.34:.13*Math.sin(a),Math.sin(a)*radius);
        lobe.scale.set(.58+.12*Math.sin(a*2),.82+.14*Math.cos(a),.62);
        lobe.castShadow=true;lobe.receiveShadow=true;crown.add(lobe);
        surfaces.push(lobe);
        registerObstacle(`tree-canopy-${index}-${j}`,lobe,.04);
      }
      surfaces.push(trunk);
      registerObstacle(`tree-trunk-${index}`, trunk);
    }

    const illustrativeLandscape=scene.children.filter(object=>!landscapeStart.has(object));
    const landscapeObstacles=new Set(obstacles.slice(landscapeObstacleStart));
    const landscapeSurfaces=new Set(surfaces.slice(landscapeSurfaceStart));
    const drone = new THREE.Group();
    drone.rotation.order="YXZ";
    drone.position.set(0, 0.18, 30);
    drone.visible = false;
    scene.add(drone);
    const robot = new THREE.Group();
    robot.visible = false;
    scene.add(robot);
    let modelReady = false;
    let disposed = false;
    let droneLocalBounds: THREE.Box3 | undefined;
    let fallbackDrone: THREE.Group | undefined;
    let humanoid: ICubRig | undefined;
    let mobileRig: RobotRig | undefined;
    let fallbackHumanoid: ICubRig | undefined;
    let fallbackMobile: RobotRig | undefined;
    let refreshStatic = () => {};
    // Mapped horizontal geometry, with an explicitly assumed vertical extent.
    // The local placement relative to the synthetic courtyard is not surveyed.
    let mappedReady=false;
    const distantCampusGroups: THREE.Object3D[]=[];
    let flightLimit=42;
    const footprintAbort=new AbortController();
    element.dataset.campusGeometry="loading";
    void fetch(basePath+"/media/duth-ece-footprint.geojson",{signal:footprintAbort.signal})
      .then(response=>{if(!response.ok)throw Error("footprint unavailable");return response.json();})
      .then(data=>{
        if(disposed||mappedReady||element.dataset.pilotAvailable||start)return;
        const ring=data.geometry?.coordinates?.[0] as number[][]|undefined;
        if(data.geometry?.type!=="Polygon"||data.properties?.osm_way!==468190902||!ring||ring.length<4||ring.some(p=>!Number.isFinite(p[0])||!Number.isFinite(p[1])))throw Error("invalid ECE footprint");
        const points=ring.map(([lon,lat])=>new THREE.Vector2((lon-24.91409)*111319.49*Math.cos(41.13966*Math.PI/180),(lat-41.13966)*111319.49));
        const bounds=new THREE.Box2().setFromPoints(points);
        const anchors=matchConnectorAnchors(points.slice(0,-1));
        if(!anchors)throw Error("Mapped connector anchors changed; architectural review required");
        const [innerStart,innerEnd,outerStart,outerEnd]=anchors;
        // Align the local SLAM demonstration within the mapped central opening.
        // Origin corresponds to an inferred courtyard point, not surveyed control.
        points.forEach(p=>{p.x+=3;p.y+=10;});
        illustrativeObjects.forEach(object=>{object.visible=false;});
        illustrativeLandscape.forEach(object=>{object.visible=false;});
        for(let i=obstacles.length-1;i>=0;i--)if(landscapeObstacles.has(obstacles[i]))obstacles.splice(i,1);
        for(let i=surfaces.length-1;i>=0;i--)if(landscapeSurfaces.has(surfaces[i]))surfaces.splice(i,1);
        element.dataset.architectureScope="ece-buildings-a-b-and-connector";
        for(let i=obstacles.length-1;i>=0;i--)if(illustrativeObstacles.has(obstacles[i]))obstacles.splice(i,1);
        for(let i=surfaces.length-1;i>=0;i--)if(illustrativeSurfaces.has(surfaces[i]))surfaces.splice(i,1);
        // The uploaded aerial photograph shows the long western connector
        // elevated on slender green supports. Its mapped plan is part of the
        // single OSM polygon. Infer the connector span from the two inner
        // corners of that polygon; vertical dimensions remain approximate.
        const vertices=points.slice(0,-1);
        const triangles=THREE.ShapeUtils.triangulateShape(vertices.slice(),[]);
        const bridgeStart=vertices[innerStart],bridgeEnd=vertices[innerEnd];
        const axis=bridgeEnd.clone().sub(bridgeStart).normalize();
        const span=bridgeStart.distanceTo(bridgeEnd);
        const along=(p:THREE.Vector2)=>p.clone().sub(bridgeStart).dot(axis);
        const across=(p:THREE.Vector2)=>{const d=p.clone().sub(bridgeStart);return d.x*axis.y-d.y*axis.x;};
        const clip=(poly:THREE.Vector2[],f:(p:THREE.Vector2)=>number)=>{
          const out:THREE.Vector2[]=[];
          for(let i=0;i<poly.length;i++){
            const a=poly[i],b=poly[(i+1)%poly.length],fa=f(a),fb=f(b);
            if(fa>=-1e-7)out.push(a.clone());
            if((fa>1e-7&&fb< -1e-7)||(fa< -1e-7&&fb>1e-7))out.push(a.clone().lerp(b,fa/(fa-fb)));
          }
          return out;
        };
        const buildingGroup=new THREE.Group();buildingGroup.name="Mapped ECE wings and elevated connector";scene.add(buildingGroup);distantCampusGroups.push(buildingGroup);
        // The local September 2026 reference photograph shows painted
        // off-white elevations, not exposed dark weathered concrete.
        // Keep the photographic concrete on other details; do not multiply
        // its dark diffuse texture across the large painted building surfaces.
        const paintedWall=material(0xeceee9,0,.89);
        paintedWall.envMapIntensity=.65;
        photoSurface("painted",[{mat:paintedWall,repeatX:5,repeatY:5}]);
        const mappedRoof=material(0xc8cdcb,0,.94);
        applySurfaceMaps(mappedRoof,concreteMaps,3,.002);
        // Keep only the fine relief; a dark aggregate albedo obscures the
        // pale roof finish visible in the reference aerial photograph.
        mappedRoof.map?.dispose();mappedRoof.map=null;mappedRoof.needsUpdate=true;
        const bridgeMat=material(0xe4e7e5,0,.91);
        element.dataset.facadeFinish="photo-informed-painted-off-white";
        let routeFootprintOverlap=false;
        const groundPolygons:GroundPolygon[]=[];
        const addPrism=(poly:THREE.Vector2[],bottom:number,top:number,name:string)=>{
          if(poly.length<3||Math.abs(THREE.ShapeUtils.area(poly))<1e-5)return;
          if(bottom<.5){const ground=poly.map(p=>{const q=sceneToMap(p.x,-p.y);return [q.x,q.y] as const;});groundPolygons.push(ground);if(routeIntersectsFootprint(ground))routeFootprintOverlap=true;}
          const g=new THREE.ExtrudeGeometry(new THREE.Shape(poly),{depth:top-bottom,bevelEnabled:false});
          g.rotateX(-Math.PI/2);g.translate(0,bottom,0);
          // ExtrudeGeometry UVs are expressed in local metres rather than 0–1.
          // Normalize to an approximately 3 m repeat for the existing material maps.
          const uv=g.getAttribute("uv");
          for(let k=0;k<uv.count;k++)uv.setXY(k,uv.getX(k)/15,uv.getY(k)/15);
          uv.needsUpdate=true;
          const part=new THREE.Mesh(g,[mappedRoof,bottom>0?bridgeMat:paintedWall]);
          part.name=name;part.castShadow=true;part.receiveShadow=true;buildingGroup.add(part);part.updateWorldMatrix(true,false);surfaces.push(part);
          for(const [a,b,c] of THREE.ShapeUtils.triangulateShape(poly.slice(),[])){
            const tri=new THREE.Triangle(...[a,b,c].map(i=>new THREE.Vector3(poly[i].x,0,-poly[i].y)) as [THREE.Vector3,THREE.Vector3,THREE.Vector3]);
            const bb=new THREE.Box3().setFromPoints([tri.a,tri.b,tri.c]);bb.min.y=bottom;bb.max.y=top;bb.expandByScalar(.08);
            obstacles.push({name,bounds:bb,triangle:tri});
          }
        };
        // Across is positive on the western side for this ordered mapped edge.
        const westSign=Math.sign(across(vertices[outerStart]))||1;
        const isBridge=(p:THREE.Vector2)=>along(p)>0&&along(p)<span&&across(p)*westSign>=-.15;
        for(const [a,b,c] of triangles){
          const tri=[vertices[a],vertices[b],vertices[c]];
          addPrism(clip(tri,p=>-along(p)),0,9,"mapped-north-wing");
          addPrism(clip(tri,p=>along(p)-span),0,9,"mapped-south-wing");
          const middle=clip(clip(tri,p=>along(p)),p=>span-along(p));
          addPrism(clip(middle,p=>-across(p)*westSign),0,9,"mapped-wing-return");
          addPrism(clip(middle,p=>across(p)*westSign),3.3,6.35,"mapped-elevated-connector");
        }
        // Flat roofs in the supplied oblique photograph have parapets,
        // light grey weathered membranes and clustered mechanical equipment.
        // Positions are authored approximations within the mapped roof mass.
        const roofEquipment=material(0xb0b1ad,.28,.78);
        const ventDark=material(0x505653,.22,.85);
        const parapetMat=material(0xe4e3db,0,.91);
        const roofContains=(x:number,y:number)=>{
          const p=new THREE.Vector2(x,y);let inside=false;
          for(let i=0,j=vertices.length-1;i<vertices.length;j=i++){
            const a=vertices[i],b=vertices[j];
            if((a.y>y)!==(b.y>y)&&x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x)inside=!inside;
          }
          return inside&&!isBridge(p)&&vertices.every((a,i)=>{
            const b=vertices[(i+1)%vertices.length],ab=b.clone().sub(a);
            const t=THREE.MathUtils.clamp(p.clone().sub(a).dot(ab)/Math.max(1e-8,ab.lengthSq()),0,1);
            return p.distanceTo(a.clone().addScaledVector(ab,t))>2.2;
          });
        };
        for(let i=0;i<vertices.length;i++){
          const a=vertices[i],b=vertices[(i+1)%vertices.length],mid=a.clone().lerp(b,.5);
          if(isBridge(mid))continue;
          const dx=b.x-a.x,dz=a.y-b.y,length=Math.hypot(dx,dz);
          if(length<.1)continue;
          const cap=box(length+.08,.28,.18,mid.x,9.13,-mid.y,parapetMat,buildingGroup);
          cap.rotation.y=-Math.atan2(dz,dx);cap.updateWorldMatrix(true,false);registerObstacle("roof-parapet",cap);surfaces.push(cap);
        }
        const roofBounds=new THREE.Box2().setFromPoints(vertices);
        const roofCenters:THREE.Vector2[]=[];
        for(let y=roofBounds.min.y+3;y<roofBounds.max.y-2;y+=5.5)for(let x=roofBounds.min.x+3;x<roofBounds.max.x-2;x+=6.5){
          if(roofContains(x,y))roofCenters.push(new THREE.Vector2(x,y));
        }
        const wings=[roofCenters.filter(p=>along(p)<0),roofCenters.filter(p=>along(p)>span)];
        for(const wing of wings){
          if(!wing.length)continue;
          const center=wing[Math.floor(wing.length*.5)];
          for(const [dx,dz] of [[0,0],[1.55,0],[0,1.35]]){
            if(!roofContains(center.x+dx,center.y+dz))continue;
            const x=center.x+dx,z=-(center.y+dz);
            const unit=box(1.05,.72,.92,x,9.4,z,roofEquipment,buildingGroup);
            registerObstacle("illustrative-roof-mechanical-unit",unit);surfaces.push(unit);
            box(.75,.025,.62,x,9.775,z,ventDark,buildingGroup);
            for(let k=0;k<5;k++)box(.025,.025,.63,x-.3+k*.15,9.795,z,roofEquipment,buildingGroup);
          }
          const distant=wing[Math.floor(wing.length*.22)];
          const hatch=box(1.65,.32,1.25,distant.x,9.16,-distant.y,roofEquipment,buildingGroup);
          registerObstacle("illustrative-roof-hatch",hatch);surfaces.push(hatch);
        }
        // Fig. 3.2, Zourmpanos (2019): two adjacent polygonal roof forms
        // on the north end of Building A, with different muted roof finishes.
        // Match their exterior corners against the actual OSM outline instead
        // of generating generic octagons. Closing edges and vertical profiles
        // are inferred; the image does not establish roof pitch or elevation.
        const roofAnchors=[
          [[14.361,-46.309],[26.526,-48.435],[34.029,-54.246],[32.193,-64.699],[21.093,-68.773],[8.669,-64.977]],
          [[8.669,-64.977],[1.442,-68.161],[-7.922,-65.122],[-11.771,-60.235],[-6.749,-48.146]]
        ];
        const roofFinishes=[0xb8bca7,0xc3b69b];
        let amphitheatreCount=0;
        roofAnchors.forEach((anchors,index)=>{
          const outline=anchors.map(([x,z])=>vertices.find(p=>Math.hypot(p.x-(x+3),p.y-(-z+10))<.25));
          if(outline.some(p=>!p))return;
          const polygon=outline as THREE.Vector2[];
          const center=polygon.reduce((sum,p)=>sum.add(p),new THREE.Vector2()).multiplyScalar(1/polygon.length);
          // Keep the decorative cap inside the current parapet height envelope.
          const inner=polygon.map(p=>center.clone().lerp(p,.96));
          const upper=inner.map(p=>center.clone().lerp(p,.74));
          const positions:number[]=[],triangles:number[]=[];
          for(const [ring,height] of [[inner,9.035],[upper,9.22]] as const){
            for(const p of ring)positions.push(p.x,height,-p.y);
          }
          const n=inner.length;
          for(let k=0;k<n;k++){
            const next=(k+1)%n;
            triangles.push(k,next,n+k,next,n+next,n+k);
          }
          for(const [a,b,c] of THREE.ShapeUtils.triangulateShape(upper.slice(),[]))triangles.push(n+a,n+b,n+c);
          const geo=new THREE.BufferGeometry();
          geo.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
          geo.setIndex(triangles);geo.computeVertexNormals();
          const cap=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:roofFinishes[index],roughness:.89,side:THREE.DoubleSide}));
          cap.name="Building A polygonal roof "+(index+1)+" (2019 aerial-informed, unmeasured)";
          cap.receiveShadow=true;buildingGroup.add(cap);
          // No change to sensor or collision geometry: cap is visual-only.
          amphitheatreCount++;
        });
        element.dataset.amphitheatreRoofCount=String(amphitheatreCount);
        element.dataset.roofGeometry="photo-referenced-unmeasured";
        const supportMat=material(0x456b56,.20,.68);
        const bridgeWindowMat=new THREE.MeshPhysicalMaterial({color:0x66777e,metalness:.08,roughness:.25,clearcoat:.32,clearcoatRoughness:.24,envMapIntensity:1.05});
        const bridgeFrameMat=material(0xb5b7b2,.26,.56);
        const direction=new THREE.Vector2(axis.y,-axis.x).multiplyScalar(westSign);
        const angle=Math.atan2(axis.y,axis.x);
        const bridgeWidth=Math.min(Math.abs(across(vertices[outerStart])),Math.abs(across(vertices[outerEnd])));
        const bridgeRoofMat=material(0x9ca8a9,.33,.74);
        const ridge=.32;
        // Two shallow pitched roof panels and regular raised seam detail,
        // reflecting the metal-clad connector visible in the supplied image.
        for(const side of [0,1]){
          const offsets=side===0?[0,bridgeWidth/2]:[bridgeWidth/2,bridgeWidth];
          const roofPoints=offsets.flatMap(offset=>[0,span].map(t=>{
            const p=bridgeStart.clone().addScaledVector(axis,t).addScaledVector(direction,offset);
            return [p.x,6.38+(Math.abs(offset-bridgeWidth/2)<.01?ridge:0),-p.y];
          }));
          const g=new THREE.BufferGeometry();
          g.setAttribute("position",new THREE.Float32BufferAttribute(roofPoints.flat(),3));
          g.setIndex([0,2,1,1,2,3]);g.computeVertexNormals();
          const sheet=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:0xa2adae,metalness:.33,roughness:.74,side:THREE.DoubleSide}));
          sheet.castShadow=true;sheet.receiveShadow=true;buildingGroup.add(sheet);sheet.updateWorldMatrix(true,false);surfaces.push(sheet);
        }
        const seam=new THREE.Object3D();
        const seamCount=Math.floor(span/.42);
        const seams=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),bridgeRoofMat,seamCount*2);
        for(let i=0;i<seamCount;i++)for(let side=0;side<2;side++){
          const p=bridgeStart.clone().addScaledVector(axis,(i+.5)*.42).addScaledVector(direction,(side+.5)*bridgeWidth/2);
          seam.position.set(p.x,6.38+ridge/2+.03,-p.y);seam.rotation.set(0,angle,0);
          seam.scale.set(.035,.045,bridgeWidth/2);seam.updateMatrix();seams.setMatrixAt(i*2+side,seam.matrix);
        }
        seams.instanceMatrix.needsUpdate=true;seams.computeBoundingSphere();buildingGroup.add(seams);
        for(let t=2;t<span-1;t+=3.1){
          const p=bridgeStart.clone().addScaledVector(axis,t);
          for(const offset of [.5,Math.max(.7,bridgeWidth-.5)]){
            const q=p.clone().addScaledVector(direction,offset);
            const support=box(.16,3.3,.16,q.x,1.65,-q.y,supportMat,buildingGroup);
            support.updateWorldMatrix(true,false);registerObstacle("connector-support",support);surfaces.push(support);
            groundPolygons.push([[-.08,-.08],[.08,-.08],[.08,.08],[-.08,.08]].map(([dx,dz])=>{const p=sceneToMap(q.x+dx,-q.y+dz);return [p.x,p.y] as const;}));
          }
        }
        // A regular horizontal band of glazing on the elevated passage.
        // This is a photo-informed facade treatment, not measured window positions.
        const bridgeBays=Math.max(1,Math.floor((span-1.6)/1.45));
        const bayWidth=(span-1.6)/bridgeBays;
        if(bayWidth>.16)for(const offset of [-.065,bridgeWidth+.065]){
          for(let k=0;k<bridgeBays;k++){
            const t=.8+(k+.5)*bayWidth;
            const q=bridgeStart.clone().addScaledVector(axis,t).addScaledVector(direction,offset);
            const win=box(bayWidth-.055,1.12,.08,q.x,4.95,-q.y,bridgeWindowMat,buildingGroup);
            win.rotation.y=angle;win.castShadow=false;win.updateWorldMatrix(true,false);
          }
          for(const y of [4.36,5.54]){
            const q=bridgeStart.clone().addScaledVector(axis,span/2).addScaledVector(direction,offset);
            const rail=box(span-1.6,.055,.10,q.x,y,-q.y,bridgeFrameMat,buildingGroup);
            rail.rotation.y=angle;rail.updateWorldMatrix(true,false);
          }
        }
        element.dataset.connectorGlazing="illustrative-ribbon";
        element.dataset.connectorGeometry="photo-referenced-elevated-approximation";
        element.dataset.slamFootprintCheck=routeFootprintOverlap?"route-overlaps-ground-mass":"no-sampled-route-overlap";
        // Reference-inspired facade treatment. The plan is mapped; glazing
        // spacing, floor elevations and facade dimensions are illustrative.
        const facadeGroup=new THREE.Group();
        facadeGroup.name="ECE reference-inspired architectural elevations";
        scene.add(facadeGroup);distantCampusGroups.push(facadeGroup);
        const glazing=new THREE.MeshPhysicalMaterial({color:0x819297,metalness:.03,roughness:.24,clearcoat:.35,clearcoatRoughness:.25,envMapIntensity:1.05});
        // Illustrative variation in reflected sky and interior shading, not surveyed glazing types.
        const shadedGlazing=glazing.clone();shadedGlazing.color.set(0x687579);shadedGlazing.roughness=.44;
        const brightGlazing=glazing.clone();brightGlazing.color.set(0x9ca9aa);brightGlazing.roughness=.34;
        const recessMat=material(0x666967,.02,.88);
        const frameMat=material(0x8b8e88,.32,.54);
        const slabMat=material(0xe9e9e4,0,.92);
        const plinthMat=material(0xaaa79e,0,.91);
        const columnMat=material(0x9e5945,.02,.85);
        const panels: {width:number;height:number;depth:number;x:number;y:number;z:number;angle:number;mat:THREE.Material}[]=[];
        const addPanel=(width:number,height:number,depth:number,x:number,y:number,z:number,angle:number,mat:THREE.Material)=>panels.push({width,height,depth,x,y,z,angle,mat});
        // ShapeUtils determines winding so the facade normal is always outward.
        const clockwise=THREE.ShapeUtils.isClockWise(vertices);
        for(let i=0;i<vertices.length;i++){
          const a=vertices[i],b=vertices[(i+1)%vertices.length];
          const dx=b.x-a.x,dz=-(b.y-a.y),length=Math.hypot(dx,dz);
          if(length<.35||isBridge(a.clone().lerp(b,.5))||((i===outerStart&&(i+1)%vertices.length===outerEnd)||(i===outerEnd&&(i+1)%vertices.length===outerStart)))continue;
          const tx=dx/length,tz=dz/length;
          // The map Y axis becomes negative world Z: account for this reflection.
          const {x:nx,z:nz}=facadeOutwardNormal(tx,tz,clockwise);
          const angle=-Math.atan2(tz,tx);
          const cx=(a.x+b.x)/2,cz=-(a.y+b.y)/2;
          const band=(y:number,h:number,offset:number,depth:number,mat:THREE.Material)=>addPanel(length,h,depth,cx+nx*offset,y,cz+nz*offset,angle,mat);
          band(.22,.44,.03,.12,plinthMat);
          for(const floor of ECE_ELEVATION.floorBands){
            band(floor,.26,.12,.28,slabMat);
            // Illustrative recessed shadow line under the projecting slab edge.
            // These facade-only details are not measured and do not enter the sensor geometry.
            band(floor-.145,.024,.10,.08,recessMat);
          }
          band(8.83,.34,.15,.34,slabMat);
          band(9.12,.24,.05,.20,plinthMat);
          if(length<2.8)continue;
          // Model each visible window as a layered architectural assembly.
          // Bay dimensions are estimated, not measured from an elevation.
          const count=Math.max(1,Math.floor(length/2.5));
          const pitch=length/count;
          const frameWidth=Math.min(.055,pitch*.033);
          const gasketMat=recessMat;
          for(const y of ECE_ELEVATION.windowCenters){
            // Official 2021–22 guide, PDF page 4: long courtyard-facing upper
            // elevations use horizontal ribbon glazing, not isolated punched windows.
            // Assignment to long inward edges and all dimensions are estimates.
            const inward=(nx*(-cx)+nz*(-cz))/Math.max(.001,Math.hypot(cx,cz));
            if(length>=10&&inward>.55&&y>3){
              const ribbonWidth=length-2.0,ribbonHeight=.90;
              const ribbonBays=Math.max(2,Math.round(ribbonWidth/1.35));
              const module=ribbonWidth/ribbonBays;
              // Leave the ends of the wall opaque.
              addPanel(ribbonWidth+.10,ribbonHeight+.09,.045,cx+nx*.035,y,cz+nz*.035,angle,recessMat);
              for(let k=0;k<ribbonBays;k++){
                const along=(k+.5)*module-ribbonWidth/2;
                const gm=k%9===3?shadedGlazing:k%13===5?brightGlazing:glazing;
                addPanel(module-.045,ribbonHeight,.035,cx+tx*along+nx*.065,y,cz+tz*along+nz*.065,angle,gm);
                addPanel(.045,ribbonHeight+.04,.07,cx+tx*(along-module/2)+nx*.09,y,cz+tz*(along-module/2)+nz*.09,angle,frameMat);
              }
              for(const s of [-1,1])addPanel(ribbonWidth+.10,.055,.09,cx+nx*.08,y+s*(ribbonHeight/2+.03),cz+nz*.08,angle,frameMat);
              continue;
            }
            for(let j=0;j<count;j++){
              const u=(j+.5)*pitch-length/2;
              const px=cx+tx*u,pz=cz+tz*u;
              const part=(w:number,h:number,d:number,along:number,vertical:number,out:number,mat:THREE.Material)=>addPanel(w,h,d,px+tx*along+nx*out,y+vertical,pz+tz*along+nz*out,angle,mat);
              // The photographed external elevations show more opaque wall between bays.
              const w=pitch*.63,h=1.30;
              // Vary window shading by bay, preserving the documented floor rhythm.
              const bayHash=(Math.imul(i+1,73856093)^Math.imul(j+1,19349663)^Math.imul(Math.round(y*100),83492791))>>>0;
              const windowMat=bayHash%11===0?brightGlazing:bayHash%5===0?shadedGlazing:glazing;
              // Recessed backing, individually framed twin panes and sill.
              part(w+.13,h+.14,.035,0,0,.03,recessMat);
              for(const sign of [-1,1]){
                part(w/2-frameWidth*1.6,h-frameWidth*2,.035,sign*w/4,0,.055,windowMat);
                part(frameWidth,h+.08,.09,sign*(w/2+.015),0,.085,frameMat);
                part(w+.08,frameWidth,.09,0,sign*(h/2+.025),.085,frameMat);
                part(frameWidth*.35,h-frameWidth*2,.025,sign*(w/2-frameWidth),0,.076,gasketMat);
              }
              part(frameWidth,h,.10,0,0,.09,frameMat);
              part(w+.25,.085,.29,0,-h/2-.095,.14,slabMat);
              part(w+.12,.035,.16,0,-h/2-.15,.09,recessMat);
              part(w+.20,.10,.19,0,h/2+.10,.12,slabMat);
            }
          }
        }
        // Batch all architectural panels by material for inexpensive draw calls.
        const transform=new THREE.Object3D();
        for(const mat of [glazing,shadedGlazing,brightGlazing,recessMat,frameMat,slabMat,plinthMat]){
          const batch=panels.filter(p=>p.mat===mat);
          if(!batch.length)continue;
          const instanced=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),mat,batch.length);
          const tint=new THREE.Color();
          batch.forEach((p,i)=>{
            // Fixed, subtle variation between panes and facade elements; no flicker.
            const variation=(Math.sin(p.x*19.73+p.z*31.17+p.y*7.31)*43758.5453);
            const shade=variation-Math.floor(variation);
            const isGlass=mat===glazing||mat===shadedGlazing||mat===brightGlazing;
            const factor=isGlass?.90+shade*.10:.97+shade*.03;
            tint.setRGB(factor,factor,factor);instanced.setColorAt(i,tint);
            transform.position.set(p.x,p.y,p.z);transform.rotation.set(0,p.angle,0);
            transform.scale.set(p.width,p.height,p.depth);transform.updateMatrix();instanced.setMatrixAt(i,transform.matrix);
          });
          instanced.instanceMatrix.needsUpdate=true;if(instanced.instanceColor)instanced.instanceColor.needsUpdate=true;instanced.computeBoundingSphere();
          instanced.castShadow=false;instanced.receiveShadow=true;facadeGroup.add(instanced);
          // The opaque mapped wall prisms represent the facade in the synthetic sensor.
          // Decorative mullions and window instances are excluded from expensive per-beam intersections.
          instanced.updateWorldMatrix(true,false);
        }
        // One east-facing representative entrance: inspired by the documented
        // white canopy and terracotta cylindrical columns, not a surveyed gate.
        const eastEdges=vertices.map((a,i)=>{
          const b=vertices[(i+1)%vertices.length],dx=b.x-a.x,dz=a.y-b.y,length=Math.hypot(dx,dz);
          return {a,b,length,normal:facadeOutwardNormal(dx/Math.max(length,.001),dz/Math.max(length,.001),clockwise)};
        }).filter(({a,b,length,normal})=>length>8&&normal.x>.65&&a.y+b.y>0&&!isBridge(a.clone().lerp(b,.5)));
        eastEdges.sort((p,q)=>q.length*q.normal.x-p.length*p.normal.x);
        const entry=eastEdges[0];
        if(entry){
          const x=(entry.a.x+entry.b.x)/2,z=-(entry.a.y+entry.b.y)/2;
          const width=Math.min(8,entry.length-1);
          const entryGroup=new THREE.Group();entryGroup.position.set(x,0,z);entryGroup.rotation.y=-Math.atan2(entry.normal.z,entry.normal.x);facadeGroup.add(entryGroup);
          const entryBox=(w:number,h:number,d:number,X:number,Y:number,Z:number,mat:THREE.Material)=>box(w,h,d,X-x,Y,Z-z,mat,entryGroup);
          // Cover of the official 2010–11 study guide: full-height glazed lobby,
          // deep white upper-storey overhang and broad shallow entrance steps.
          // Dimensions and placement remain illustrative, not photogrammetric.
          const entryGlass=material(0x465b63,.22,.21);
          const canopy=entryBox(3.4,.48,width,x+1.7,4.4,z,slabMat);
          const upper=entryBox(3.1,4.0,width,x+1.55,6.6,z,slabMat);
          const ribbon=entryBox(.08,1.35,width-.32,x+3.12,6.78,z,glazing);
          const lobby=entryBox(.12,3.8,width-.5,x+.12,2.1,z,entryGlass);
          const entryParts=[canopy,upper,ribbon,lobby];
          for(let step=0;step<3;step++){
            const depth=3.9-step*.38;
            entryParts.push(entryBox(depth,.12*(step+1),width+.65-step*.18,x+depth/2,.06*(step+1),z,plinthMat));
          }
          for(let j=0;j<=8;j++){
            const p=z-width/2+.24+(width-.48)*j/8;
            entryParts.push(entryBox(.10,1.43,.055,x+3.18,6.78,p,frameMat));
            entryParts.push(entryBox(.10,3.78,.075,x+.21,2.1,p,frameMat));
          }
          for(const y of [1.1,2.1,3.1]){
            entryParts.push(entryBox(.12,.06,width-.5,x+.23,y,z,frameMat));
          }
          // Visual-only door leaves, transom and paired handles; the existing
          // entry envelope remains the only corresponding collision geometry.
          const doorFrame=material(0x757b78,.45,.48);
          const doorGlass=new THREE.MeshPhysicalMaterial({color:0x526469,roughness:.24,clearcoat:.35,envMapIntensity:1});
          for(const sign of [-1,1]){
            entryBox(.045,2.1,.78,x+.26,1.4,z+sign*.43,doorGlass);
            entryBox(.09,2.18,.045,x+.31,1.4,z+sign*.84,doorFrame);
            entryBox(.12,.32,.035,x+.39,1.28,z+sign*.13,doorFrame);
          }
          entryBox(.09,.065,1.72,x+.32,2.48,z,doorFrame);
          for(const part of entryParts){part.updateWorldMatrix(true,false);surfaces.push(part);}
          for(const part of [canopy,upper,lobby])registerObstacle("reference-entry-structure",part);
          for(const side of [-1,1]){
            const column=new THREE.Mesh(new THREE.CylinderGeometry(.28,.28,3.83,32),columnMat);
            column.position.set(2.7,2.275,side*(width/2-.65));column.castShadow=true;column.receiveShadow=true;
            entryGroup.add(column);column.updateWorldMatrix(true,false);registerObstacle("reference-entry-column",column);surfaces.push(column);
          }
        }
        // Study guide p.122 shows a road west of both buildings, turning
        // around the south wing. This is a schematic alignment only:
        // no surveyed road centerline or entrance gate has been obtained.
        const planBounds=new THREE.Box3().setFromObject(buildingGroup);
        const roadWest=planBounds.min.x-7;
        const roadSouth=planBounds.max.z+9;
        // Official facilities plan and Zourmpanos (2019), Fig. 3.2:
        // the north road links Xanthi (west) to Architecture (east).
        // It meets the western access road at a shallow angle.
        // Width, offset and slope are read approximately from the diagram.
        const northRoadSlope=-.16;
        const northRoadZ=(x:number)=>planBounds.min.z-12+(x-planBounds.max.x)*northRoadSlope;
        const roadNorth=northRoadZ(roadWest);
        const roadPath=new THREE.CatmullRomCurve3([
          new THREE.Vector3(roadWest,.035,roadNorth),
          new THREE.Vector3(roadWest,.035,(roadNorth+roadSouth)/2),
          new THREE.Vector3(roadWest,.035,roadSouth-9),
          new THREE.Vector3(roadWest+8,.035,roadSouth),
          new THREE.Vector3(planBounds.max.x-8,.035,roadSouth),
          new THREE.Vector3(planBounds.max.x+5,.035,roadSouth-12)
        ]);
        const roadSamples=roadPath.getPoints(96);
        const roadVertices:number[]=[],roadIndices:number[]=[],roadUV:number[]=[];
        let roadLength=0;
        for(let i=0;i<roadSamples.length;i++){
          const p=roadSamples[i],t=roadPath.getTangent(i/96);
          if(i>0)roadLength+=p.distanceTo(roadSamples[i-1]);
          for(const side of [-1,1]){roadVertices.push(p.x-side*t.z*3.1,p.y,p.z+side*t.x*3.1);roadUV.push((side+1)/2,roadLength/6.2);}
          if(i<96){const k=i*2;roadIndices.push(k,k+2,k+1,k+1,k+2,k+3);}
        }
        const roadGeometry=new THREE.BufferGeometry();
        roadGeometry.setAttribute("position",new THREE.Float32BufferAttribute(roadVertices,3));
        roadGeometry.setAttribute("uv",new THREE.Float32BufferAttribute(roadUV,2));
        roadGeometry.setIndex(roadIndices);roadGeometry.computeVertexNormals();
        const accessRoad=new THREE.Mesh(roadGeometry,new THREE.MeshStandardMaterial({color:0x777873,roughness:.97,side:THREE.DoubleSide,map:road.map,bumpMap:road.bumpMap,bumpScale:.025}));
        accessRoad.name="Illustrative road alignment from official site diagram";
        accessRoad.receiveShadow=true;scene.add(accessRoad);surfaces.push(accessRoad);
        const mainRoadStart=planBounds.min.x-100,mainRoadEnd=planBounds.max.x+130;
        const roadDx=mainRoadEnd-mainRoadStart,roadDz=northRoadZ(mainRoadEnd)-northRoadZ(mainRoadStart);
        const mainRoadLength=Math.hypot(roadDx,roadDz);
        const roadMid=(mainRoadStart+mainRoadEnd)/2;
        const northRoadMat=material(0x92918a,0,.98);
        applySurfaceMaps(northRoadMat,asphaltMaps,Math.max(1,mainRoadLength/8),.004);
        if(northRoadMat.map){northRoadMat.map.repeat.set(mainRoadLength/8,1);northRoadMat.map.needsUpdate=true;}
        if(northRoadMat.bumpMap){northRoadMat.bumpMap.repeat.set(mainRoadLength/8,1);northRoadMat.bumpMap.needsUpdate=true;}
        const northRoad=box(mainRoadLength,.025,6.4,roadMid,.019,northRoadZ(roadMid),northRoadMat);
        northRoad.rotation.y=-Math.atan2(roadDz,roadDx);
        northRoad.castShadow=false;
        northRoad.name="Northern access road toward Architecture (reference-informed)";
        // Rendering context only; preserve the experiment's sensor geometry.
        element.dataset.northAccessGeometry="official-plan-and-2019-aerial-approximation";
        // The official study-guide photograph (PDF page 4) shows a marked
        // asphalt parking area along the outside of the western connector.
        // Recreate that relationship; stall dimensions and count are illustrative.
        const parkingLength=Math.max(0,span-5);
        const asphaltTargets=[{mat:accessRoad.material,repeatX:6.2/3,repeatY:6.2/3},{mat:northRoadMat,repeatX:mainRoadLength/3,repeatY:6.4/3}];
        element.dataset.illustrativeParkedCars="0";
        if(parkingLength>8){
          const parkingWidth=13.2,parkingOffset=bridgeWidth+1.6;
          const center=bridgeStart.clone().addScaledVector(axis,span/2).addScaledVector(direction,parkingOffset+parkingWidth/2);
          const parkingMat=material(0x66696b,0,.95);
          applySurfaceMaps(parkingMat,asphaltMaps,Math.max(3,parkingLength/8),.006);
          const parking=box(parkingLength,.035,parkingWidth,center.x,.045,-center.y,parkingMat);
          parking.rotation.y=angle;
          parking.name="Reference-informed western parking apron (unmeasured)";
          parking.castShadow=false;
          const stripes:number[]=[];
          const mark=(a:number,b:number,c:number,d:number)=>{
            const p=bridgeStart.clone().addScaledVector(axis,a).addScaledVector(direction,b);
            const q=bridgeStart.clone().addScaledVector(axis,c).addScaledVector(direction,d);
            stripes.push(p.x,.068,-p.y,q.x,.068,-q.y);
          };
          const stalls=Math.floor(parkingLength/2.6);
          const begin=(span-stalls*2.6)/2,end=begin+stalls*2.6;
          for(const row of [parkingOffset,parkingOffset+parkingWidth-4.6]){
            mark(begin,row,end,row);mark(begin,row+4.6,end,row+4.6);
            for(let k=0;k<=stalls;k++)mark(begin+k*2.6,row,begin+k*2.6,row+4.6);
          }
          const markings=new THREE.BufferGeometry();
          markings.setAttribute("position",new THREE.Float32BufferAttribute(stripes,3));
          scene.add(new THREE.LineSegments(markings,new THREE.LineBasicMaterial({color:0xe1e0d7,transparent:true,opacity:.8})));
          asphaltTargets.push({mat:parkingMat,repeatX:parkingLength/3,repeatY:parkingWidth/3});
          // Representative parked compact cars, not mapped vehicles. Decorative
          // and excluded from LiDAR and collision geometry by design.
          const cars:{p:THREE.Vector2;yaw:number;color:number}[]=[];
          const carColors=[0xd4d8d8,0x535c67,0x9ca2a3,0xe6e4dd,0x465b68,0x81706a];
          for(let row=0;row<2;row++)for(let k=0;k<stalls;k++){
            if((k+row*2)%4===1)continue;
            const t=begin+(k+.5)*2.6;
            const offset=parkingOffset+(row===0?2.3:parkingWidth-2.3);
            cars.push({p:bridgeStart.clone().addScaledVector(axis,t).addScaledVector(direction,offset),
              yaw:Math.atan2(direction.x,-direction.y)+row*Math.PI,color:carColors[(k+row*3)%carColors.length]});
          }
          if(cars.length){
            const carGroup=new THREE.Group();carGroup.name="Illustrative parking occupancy (visual only)";
            const transform=new THREE.Object3D(),tint=new THREE.Color();
            const bodyMat=new THREE.MeshPhysicalMaterial({color:0xffffff,roughness:.34,metalness:.24,clearcoat:.52,clearcoatRoughness:.25});
            const glassMat=new THREE.MeshPhysicalMaterial({color:0x3e4d54,roughness:.21,metalness:.08,clearcoat:.4});
            const tyreMat=material(0x222525,0,.98),rimMat=material(0xa6a7a4,.6,.43);
            const lampMat=material(0xd8dcd9,.15,.3),tailMat=material(0x863a33,.12,.43);
            // Rounded lower body and tapered cabin, shared across every car.
            const profile=new THREE.Shape();
            profile.moveTo(-1.83,.34);profile.lineTo(1.83,.34);profile.quadraticCurveTo(2.04,.34,2.04,.52);
            profile.lineTo(1.94,.76);profile.quadraticCurveTo(1.84,.85,1.65,.85);
            profile.lineTo(-1.68,.85);profile.quadraticCurveTo(-1.98,.82,-2.03,.60);
            profile.quadraticCurveTo(-2.04,.34,-1.83,.34);
            const bodyGeo=new THREE.ExtrudeGeometry(profile,{depth:1.64,bevelEnabled:true,bevelThickness:.055,bevelSize:.055,bevelSegments:1,curveSegments:4});
            bodyGeo.translate(0,0,-.82);bodyGeo.rotateY(-Math.PI/2);
            const cabinProfile=new THREE.Shape();
            cabinProfile.moveTo(-1.32,.82);cabinProfile.lineTo(1.12,.82);cabinProfile.lineTo(.64,1.42);cabinProfile.lineTo(-.70,1.42);cabinProfile.closePath();
            const cabinGeo=new THREE.ExtrudeGeometry(cabinProfile,{depth:1.43,bevelEnabled:true,bevelThickness:.025,bevelSize:.025,bevelSegments:1,curveSegments:2});
            cabinGeo.translate(0,0,-.715);cabinGeo.rotateY(-Math.PI/2);
            const body=new THREE.InstancedMesh(bodyGeo,bodyMat,cars.length);
            const cabin=new THREE.InstancedMesh(cabinGeo,glassMat,cars.length);
            const roofTop=new THREE.InstancedMesh(new THREE.BoxGeometry(1.38,.065,1.34),bodyMat,cars.length);
            const wheel=new THREE.InstancedMesh(new THREE.CylinderGeometry(.31,.31,.21,12),tyreMat,cars.length*4);
            const rim=new THREE.InstancedMesh(new THREE.CylinderGeometry(.19,.19,.04,10),rimMat,cars.length*4);
            const head=new THREE.InstancedMesh(new THREE.BoxGeometry(.37,.13,.06),lampMat,cars.length*2);
            const tail=new THREE.InstancedMesh(new THREE.BoxGeometry(.34,.13,.06),tailMat,cars.length*2);
            const local=new THREE.Vector3(),rotation=new THREE.Quaternion(),aroundY=new THREE.Vector3(0,1,0);
            cars.forEach((car,i)=>{
              rotation.setFromAxisAngle(aroundY,car.yaw);
              const place=(mesh:THREE.InstancedMesh,index:number,x:number,y:number,z:number,roll=0)=>{
                local.set(x,y,z).applyQuaternion(rotation);
                transform.position.set(car.p.x+local.x,.065+local.y,-car.p.y+local.z);
                transform.rotation.set(0,car.yaw,0);if(roll)transform.rotateZ(roll);
                transform.scale.set(1,1,1);transform.updateMatrix();mesh.setMatrixAt(index,transform.matrix);
              };
              place(body,i,0,0,0);place(cabin,i,0,0,0);place(roofTop,i,0,1.43,-.03);
              tint.setHex(car.color);body.setColorAt(i,tint);roofTop.setColorAt(i,tint);
              for(let j=0;j<4;j++){
                const side=j%2===0?-1:1,axle=j<2?-1:1;
                place(wheel,i*4+j,side*.80,.30,axle*1.25,Math.PI/2);
                place(rim,i*4+j,side*.92,.30,axle*1.25,Math.PI/2);
              }
              for(let j=0;j<2;j++){const x=j===0?-.57:.57;place(head,i*2+j,x,.64,2.035);place(tail,i*2+j,x,.64,-2.035);}
            });
            for(const mesh of [body,cabin,roofTop,wheel,rim,head,tail]){
              mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
              mesh.computeBoundingSphere();mesh.receiveShadow=true;mesh.castShadow=mesh===body;carGroup.add(mesh);
            }
            scene.add(carGroup);distantCampusGroups.push(carGroup);
            element.dataset.illustrativeParkedCars=String(cars.length);
          }
          element.dataset.parkingGeometry="official-photo-informed-unmeasured";
        }
        photoSurface("asphalt",asphaltTargets);
        photoSurface("paving",[{mat:paving,repeatX:19/1.8,repeatY:16/1.8}]);
        element.dataset.roadGeometry="study-guide-schematic";
        element.dataset.facadeGeometry="layered-window-assemblies-unmeasured";
        const groundExtent=Math.max(160,bounds.getSize(new THREE.Vector2()).length()*2.5+40);
        // One continuous flat visual terrain avoids the rectangular textured
        // island seen in the Chromium aerial captures. This is illustrative,
        // not mapped land cover or an elevation model; sensor geometry is unchanged.
        const terrainExtent=Math.max(1600,groundExtent*8);
        const terrainGeometry=new THREE.PlaneGeometry(terrainExtent,terrainExtent,160,160);
        terrainGeometry.rotateX(-Math.PI/2);
        const terrainPositions=terrainGeometry.getAttribute("position");
        const terrainColors=new Float32Array(terrainPositions.count*3);
        const lattice=(x:number,z:number)=>{
          let n=(Math.imul(x,374761393)+Math.imul(z,668265263))|0;
          n=Math.imul(n^(n>>>13),1274126177);
          return ((n^(n>>>16))>>>0)/4294967295;
        };
        const terrainNoise=(x:number,z:number,scale:number)=>{
          const px=x/scale,pz=z/scale,ix=Math.floor(px),iz=Math.floor(pz);
          const u=THREE.MathUtils.smoothstep(px-ix,0,1),v=THREE.MathUtils.smoothstep(pz-iz,0,1);
          return THREE.MathUtils.lerp(THREE.MathUtils.lerp(lattice(ix,iz),lattice(ix+1,iz),u),THREE.MathUtils.lerp(lattice(ix,iz+1),lattice(ix+1,iz+1),u),v);
        };
        const dryEarth=new THREE.Color(0x9b947c),grassTint=new THREE.Color(0x727d55),terrainTint=new THREE.Color();
        for(let i=0;i<terrainPositions.count;i++){
          const x=terrainPositions.getX(i),z=terrainPositions.getZ(i);
          const blend=THREE.MathUtils.clamp(.12+.68*terrainNoise(x,z,43)+.20*terrainNoise(x+37,z-19,97),0,1);
          terrainTint.copy(dryEarth).lerp(grassTint,blend);
          terrainTint.toArray(terrainColors,i*3);
        }
        terrainGeometry.setAttribute("color",new THREE.BufferAttribute(terrainColors,3));
        const terrainMaterial=new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:1});
        // No repeated texture on the broad terrain: aerial screenshots showed obvious stripes.
        // World-space vertex colors supply the nonperiodic variation.
        const terrain=new THREE.Mesh(terrainGeometry,terrainMaterial);
        terrain.position.y=-.155;terrain.receiveShadow=true;scene.add(terrain);
        element.dataset.terrainAppearance="continuous-nonperiodic-land-cover";
        // Optional real Sentinel-2 2021 RGB annual composite, approximately 10 m.
        // Match the exact metric origin used by the OSM footprint. Fade inside
        // the experiment and at the edge; the image is not a surveyed orthophoto.
        element.dataset.sentinelGround="unavailable";
        void fetch(basePath+"/media/duth-sentinel-ground.json",{signal:footprintAbort.signal})
          .then(response=>{if(!response.ok)throw Error("Sentinel metadata unavailable");return response.json();})
          .then((meta:{source:string;extent:number;size:number;lat:number;lon:number})=>{
            if(disposed||meta.source!=="esa-worldcover-s2rgbnir-10m-2021-v2_tcc"||meta.extent!==1000||meta.size!==100||meta.lat!==41.13966||meta.lon!==24.91409)return;
            new THREE.TextureLoader().load(basePath+"/media/duth-sentinel-ground.png",raw=>{
              if(disposed){raw.dispose();return;}
              try{
                const image=raw.image as HTMLImageElement;
                if(image.width!==meta.size||image.height!==meta.size)throw Error("Unexpected satellite image size");
                const canvas=document.createElement("canvas");canvas.width=canvas.height=meta.size;
                const ctx=canvas.getContext("2d");if(!ctx)throw Error("No 2D context");
                ctx.drawImage(image,0,0);
                const pixels=ctx.getImageData(0,0,meta.size,meta.size);
                let min=255,max=0,valid=0;
                for(let row=0;row<meta.size;row++)for(let col=0;col<meta.size;col++){
                  const i=(row*meta.size+col)*4;
                  const lum=(pixels.data[i]+pixels.data[i+1]+pixels.data[i+2])/3;
                  if(pixels.data[i+3]>200){valid++;min=Math.min(min,lum);max=Math.max(max,lum);}
                  const x=(col+.5-meta.size/2)*10,z=(row+.5-meta.size/2)*10;
                  const edge=meta.extent/2-Math.max(Math.abs(x),Math.abs(z));
                  const fade=THREE.MathUtils.smoothstep(edge,10,80)*THREE.MathUtils.smoothstep(Math.hypot(x,z),85,145);
                  pixels.data[i+3]=Math.round(pixels.data[i+3]*fade*.92);
                }
                if(valid<meta.size*meta.size*.9||max-min<15)throw Error("Empty or invalid satellite image");
                ctx.putImageData(pixels,0,0);
                const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
                texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
                // Blend the RGB into the existing opaque terrain material,
                // rather than adding a second nearly coplanar transparent mesh.
                // PlaneGeometry u increases east and v increases north.
                const repeat=terrainExtent/meta.extent;
                texture.wrapS=texture.wrapT=THREE.ClampToEdgeWrapping;
                texture.repeat.set(repeat,repeat);
                texture.offset.set(.5-.5*repeat-3/meta.extent,.5-.5*repeat-10/meta.extent);
                texture.needsUpdate=true;
                terrainMaterial.map=texture;
                terrainMaterial.onBeforeCompile=shader=>{
                  // Retain vertex-color ground outside the satellite alpha mask.
                  // The stock map_fragment would multiply RGB AND material alpha.
                  shader.fragmentShader=shader.fragmentShader
                    .replace("#include <map_fragment>","")
                    .replace("#include <color_fragment>",`#include <color_fragment>
                      #ifdef USE_MAP
                        vec4 satelliteSample = texture2D(map, vMapUv);
                        diffuseColor.rgb = mix(diffuseColor.rgb, satelliteSample.rgb, satelliteSample.a);
                      #endif`);
                };
                terrainMaterial.customProgramCacheKey=()=>"sentinel-opaque-alpha-blend-v1";
                terrainMaterial.needsUpdate=true;
                terrain.name="ESA WorldCover Sentinel-2 2021 RGB composite (visual context)";
                element.dataset.sentinelGround="worldcover-sentinel2-2021-10m";
                element.dataset.sentinelBlend="opaque-terrain-material";
                refreshStatic();
              }catch{element.dataset.sentinelGround="unavailable";}
              finally{raw.dispose();}
            },undefined,()=>{if(!disposed)element.dataset.sentinelGround="unavailable";});
          }).catch(()=>{if(!disposed)element.dataset.sentinelGround="unavailable";});
        // Real surrounding OSM building outlines. Context only: no invented
        // footprint if unavailable and no changes to the experimental surfaces.
        element.dataset.neighbourBuildingCount="0";
        element.dataset.mappedRoadCount="0";
        element.dataset.mappedLandcoverCount="0";element.dataset.mappedTreeCount="0";
        void fetch(basePath+"/media/duth-neighbour-buildings.json",{signal:footprintAbort.signal})
          .then(response=>{if(!response.ok)throw Error("neighbour footprints unavailable");return response.json();})
          .then((data:{source:string;buildings:{id:number;ring:number[][];height:number;roofColor?:string}[];roads?:{id:number;points:number[][];width:number;kind:string}[];landcover?:{id:number;kind:string;ring:number[][]}[];trees?:{id:number;lon:number;lat:number}[]})=>{
            if(disposed||data.source!=="openstreetmap"||!Array.isArray(data.buildings)||data.buildings.length>150)return;
            const context=new THREE.Group();context.name="OSM surrounding buildings (context only)";
            const wallMat=material(0xd6d5ce,0,.94),defaultRoof=material(0xb7b7ad,0,.92);
            let count=0;
            for(const b of data.buildings){
              if(b.id===468190902||!Array.isArray(b.ring)||b.ring.length<4||b.ring.length>500||
                !Number.isFinite(b.height)||b.height<2||b.height>40||
                b.ring.some(p=>!Array.isArray(p)||p.length!==2||!Number.isFinite(p[0])||!Number.isFinite(p[1])||Math.abs(p[0]-24.91409)>.005||Math.abs(p[1]-41.13966)>.005))continue;
              const polygon=b.ring.slice(0,-1).map(([lon,lat])=>new THREE.Vector2((lon-24.91409)*111319.49*Math.cos(41.13966*Math.PI/180)+3,(lat-41.13966)*111319.49+10));
              const bb=new THREE.Box2().setFromPoints(polygon);
              if(Math.abs(THREE.ShapeUtils.area(polygon))<10||bb.intersectsBox(new THREE.Box2(new THREE.Vector2(planBounds.min.x-12,-planBounds.max.z-12),new THREE.Vector2(planBounds.max.x+12,-planBounds.min.z+12))))continue;
              const geometry=new THREE.ExtrudeGeometry(new THREE.Shape(polygon),{depth:b.height,bevelEnabled:false});
              geometry.rotateX(-Math.PI/2);
              const roofMat=b.roofColor&&/^#[0-9a-f]{6}$/i.test(b.roofColor)?material(Number.parseInt(b.roofColor.slice(1),16),0,.92):defaultRoof;
              const mesh=new THREE.Mesh(geometry,[roofMat,wallMat]);mesh.name="OSM building "+b.id;mesh.receiveShadow=true;context.add(mesh);count++;
            }
            // Mapped road centerlines outside the local experiment. Retain the
            // existing photo-informed access and sensor road near ECE.
            const roadPositions:number[]=[],pathPositions:number[]=[];
            let mappedRoadCount=0;
            const protectedBounds=new THREE.Box2(
              new THREE.Vector2(planBounds.min.x-22,planBounds.min.z-22),
              new THREE.Vector2(planBounds.max.x+22,planBounds.max.z+22));
            // Mapped surface polygons and individual tree locations only.
            // Their colors, tree sizes and species are illustrative, not survey data.
            const landColors:Record<string,number>={wood:0x606e4e,forest:0x606e4e,scrub:0x798260,grassland:0x8c946c,grass:0x8c946c,meadow:0x93966d,farmland:0xa99d7d,orchard:0x858d65,parking:0x85837d};
            const toWorld=(lon:number,lat:number)=>new THREE.Vector2((lon-24.91409)*111319.49*Math.cos(41.13966*Math.PI/180)+3,-(lat-41.13966)*111319.49-10);
            const validPoint=(lon:number,lat:number)=>Number.isFinite(lon)&&Number.isFinite(lat)&&Math.abs(lon-24.91409)<=.005&&Math.abs(lat-41.13966)<=.005;
            let landcoverCount=0;
            for(const area of Array.isArray(data.landcover)?data.landcover.slice(0,100):[]){
              if(!Object.hasOwn(landColors,area.kind)||!Array.isArray(area.ring)||area.ring.length<4||area.ring.length>500||
                area.ring.some(p=>!Array.isArray(p)||p.length!==2||!validPoint(p[0],p[1])))continue;
              const polygon=area.ring.slice(0,-1).map(([lon,lat])=>toWorld(lon,lat));
              if(Math.abs(THREE.ShapeUtils.area(polygon))<1)continue;
              // Keep the entire mapped patch outside the local experiment.
              if(new THREE.Box2().setFromPoints(polygon).intersectsBox(protectedBounds))continue;
              const shape=new THREE.Shape(polygon.map(p=>new THREE.Vector2(p.x,-p.y)));
              const geo=new THREE.ShapeGeometry(shape);geo.rotateX(-Math.PI/2);
              const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:landColors[area.kind],roughness:1,side:THREE.DoubleSide}));
              mesh.position.y=-.14+landcoverCount*.00005;mesh.receiveShadow=true;mesh.name="OSM landcover "+area.id+" "+area.kind;scene.add(mesh);landcoverCount++;
            }
            const mappedTrees=(Array.isArray(data.trees)?data.trees.slice(0,500):[]).filter(t=>validPoint(t.lon,t.lat)&&!protectedBounds.clone().expandByScalar(5).containsPoint(toWorld(t.lon,t.lat)));
            if(mappedTrees.length){
              const trunk=new THREE.InstancedMesh(new THREE.CylinderGeometry(.13,.21,2.4,8),material(0x75634d,0,.98),mappedTrees.length);
              const crown=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,2),material(0x61754c,0,.96),mappedTrees.length*3);
              const obj=new THREE.Object3D(),color=new THREE.Color();
              mappedTrees.forEach((t,i)=>{
                const p=toWorld(t.lon,t.lat),seed=((t.id%997)+997)%997/997;
                obj.position.set(p.x,1.05,p.y);obj.scale.set(1,1+seed*.5,1);obj.updateMatrix();trunk.setMatrixAt(i,obj.matrix);
                for(let j=0;j<3;j++){
                  const angle=seed*6.28+j*2.094;
                  obj.position.set(p.x+Math.cos(angle)*.65,2.8+seed*1.1+j*.35,p.y+Math.sin(angle)*.65);
                  obj.rotation.set(0,angle,0);obj.scale.set(1.35+seed*.8,1.3+seed*.7,1.35+seed*.8);obj.updateMatrix();
                  crown.setMatrixAt(i*3+j,obj.matrix);color.setHSL(.23+seed*.06,.23+seed*.15,.30+j*.025);crown.setColorAt(i*3+j,color);
                }
                obj.rotation.set(0,0,0);
              });
              trunk.instanceMatrix.needsUpdate=true;crown.instanceMatrix.needsUpdate=true;
              if(crown.instanceColor)crown.instanceColor.needsUpdate=true;
              trunk.computeBoundingSphere();crown.computeBoundingSphere();trunk.receiveShadow=true;crown.receiveShadow=true;
              trunk.name="Mapped tree trunks (illustrative dimensions)";crown.name="Mapped tree crowns (illustrative form)";
              scene.add(trunk,crown);
            }
            element.dataset.mappedLandcoverCount=String(landcoverCount);element.dataset.mappedTreeCount=String(mappedTrees.length);
            for(const r of Array.isArray(data.roads)?data.roads.slice(0,200):[]){
              if(!Array.isArray(r.points)||r.points.length<2||r.points.length>500||
                !Number.isFinite(r.width)||r.width<.8||r.width>12||
                r.points.some(p=>!Array.isArray(p)||p.length!==2||!Number.isFinite(p[0])||!Number.isFinite(p[1])||Math.abs(p[0]-24.91409)>.005||Math.abs(p[1]-41.13966)>.005))continue;
              const points=r.points.map(([lon,lat])=>new THREE.Vector2((lon-24.91409)*111319.49*Math.cos(41.13966*Math.PI/180)+3,-(lat-41.13966)*111319.49-10));
              const vertices=r.kind==="footway"||r.kind==="path"?pathPositions:roadPositions;
              const start=vertices.length;
              for(let i=1;i<points.length;i++){
                const a=points[i-1],b=points[i],len=a.distanceTo(b);
                if(len<.05)continue;
                // Subdivide long segments so the local exclusion is respected.
                const segments=Math.ceil(len/4),normal=new THREE.Vector2(-(b.y-a.y),b.x-a.x).multiplyScalar(r.width/(2*len));
                for(let k=0;k<segments;k++){
                  const p=a.clone().lerp(b,k/segments),q=a.clone().lerp(b,(k+1)/segments);
                  const bb=new THREE.Box2().setFromPoints([p,q]).expandByScalar(r.width/2);
                  if(bb.intersectsBox(protectedBounds))continue;
                  const l=p.clone().add(normal),m=p.clone().sub(normal),n=q.clone().add(normal),o=q.clone().sub(normal);
                  vertices.push(l.x,-.12,l.y,m.x,-.12,m.y,n.x,-.12,n.y,m.x,-.12,m.y,o.x,-.12,o.y,n.x,-.12,n.y);
                }
              }
              if(vertices.length>start)mappedRoadCount++;
            }
            for(const [positions,color] of [[roadPositions,0x777873],[pathPositions,0xa9a498]] as const){
              if(!positions.length)continue;
              const geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));geo.computeVertexNormals();
              const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color,roughness:.97,side:THREE.DoubleSide}));
              mesh.name="Mapped OSM road context";mesh.receiveShadow=true;scene.add(mesh);
            }
            element.dataset.mappedRoadCount=String(mappedRoadCount);
            if(count){scene.add(context);element.dataset.neighbourBuildingCount=String(count);}
            else{wallMat.dispose();defaultRoof.dispose();}
            refreshStatic();
          }).catch(()=>{if(!disposed)element.dataset.neighbourBuildingCount="0";});
        // Optional SRTM v3 elevation samples around the real ECE coordinates.
        // Only the distant visual context uses these elevations. The campus
        // foreground stays level for the existing synthetic robotics experiment.
        element.dataset.regionalTerrain="unavailable";
        void fetch(basePath+"/media/duth-regional-elevation.json",{signal:footprintAbort.signal})
          .then(response=>{if(!response.ok)throw Error("regional elevation unavailable");return response.json();})
          .then((dem:{source:string;size:number;step:number;lat:number;lon:number;elevations:number[]})=>{
            if(disposed||dem.source!=="srtm30m"||dem.size!==21||dem.step!==300||dem.lat!==41.13966||dem.lon!==24.91409||
              !Array.isArray(dem.elevations)||dem.elevations.length!==441||dem.elevations.some(h=>!Number.isFinite(h)||h< -100||h>3000))return;
            const size=dem.size,extent=(size-1)*dem.step;
            const centerElevation=dem.elevations[Math.floor(size*size/2)];
            // Subdivide the regional visual mesh, interpolating the existing
            // 300 m samples without inventing additional measured elevations.
            const subdivisions=(size-1)*4;
            const sample=(x:number,z:number)=>{
              const u=THREE.MathUtils.clamp((x+extent/2)/dem.step,0,size-1);
              const v=THREE.MathUtils.clamp((z+extent/2)/dem.step,0,size-1);
              const i=Math.min(size-2,Math.floor(u)),j=Math.min(size-2,Math.floor(v));
              const a=THREE.MathUtils.lerp(dem.elevations[j*size+i],dem.elevations[j*size+i+1],u-i);
              const b=THREE.MathUtils.lerp(dem.elevations[(j+1)*size+i],dem.elevations[(j+1)*size+i+1],u-i);
              return THREE.MathUtils.lerp(a,b,v-j);
            };
            const geo=new THREE.PlaneGeometry(extent,extent,subdivisions,subdivisions);
            geo.rotateX(-Math.PI/2);
            const pos=geo.getAttribute("position"),colors=new Float32Array(pos.count*3);
            const nearColor=new THREE.Color(0x7d8267),farColor=new THREE.Color(0x8d9da2),tint=new THREE.Color();
            for(let i=0;i<pos.count;i++){
              const x=pos.getX(i),z=pos.getZ(i),r=Math.hypot(x,z);
              // Plane rows run north to south after the X rotation.
              // Flatten and blend the inner 350–950 m to avoid altering campus geometry.
              const blend=THREE.MathUtils.smoothstep(r,350,950);
              const h=sample(x,z)-centerElevation;
              pos.setY(i,-.45+blend*h);
              tint.copy(nearColor).lerp(farColor,THREE.MathUtils.smoothstep(r,700,3900)*.75);
              tint.toArray(colors,i*3);
            }
            pos.needsUpdate=true;geo.computeVertexNormals();
            geo.setAttribute("color",new THREE.BufferAttribute(colors,3));
            const land=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,fog:false}));
            land.name="SRTM regional elevation context (coarse; visual only)";
            land.position.set(3,0,-10);
            scene.add(land);
            camera.far=Math.max(camera.far,6500);camera.updateProjectionMatrix();
            element.dataset.regionalTerrain="srtm30m-300m-sampled-visual";
            element.dataset.regionalMesh="bilinear-75m-visual-grid";
            refreshStatic();
          }).catch(()=>{if(!disposed)element.dataset.regionalTerrain="unavailable";});
        // Photo-informed courtyard: pale paving around irregular dry planting
        // islands. Local coordinates are illustrative; not surveyed boundaries.
        const plaza=box(19,.035,16,0,.005,0,paving);surfaces.push(plaza);
        const beds: [number,number][][]=[
          [[-8.5,-6.8],[-4.0,-6.8],[-2.8,-3.1],[-6.9,-2.0],[-8.5,-3.7]],
          [[2.3,-6.7],[8.2,-6.7],[8.2,-2.2],[5.3,-1.7],[2.3,-4.2]],
          [[-8.2,2.1],[-4.6,2.1],[-2.2,6.8],[-8.2,6.8]],
          [[2.6,3.8],[5.4,1.8],[8.1,2.5],[8.1,6.8],[4.2,6.8]]
        ];
        const courtyardBed=material(0x7d8060,0,.99);applySurfaceMaps(courtyardBed,grassMaps,2,.013);
        for(const polygon of beds){
          const shape=new THREE.Shape(polygon.map(([x,z])=>new THREE.Vector2(x,-z)));
          const geo=new THREE.ShapeGeometry(shape);geo.rotateX(-Math.PI/2);
          const uv=geo.getAttribute("uv");for(let k=0;k<uv.count;k++)uv.setXY(k,uv.getX(k)/5,uv.getY(k)/5);uv.needsUpdate=true;
          const mesh=new THREE.Mesh(geo,courtyardBed);mesh.position.y=.026;mesh.receiveShadow=true;scene.add(mesh);surfaces.push(mesh);
        }
        // Thin paving joints, visually interrupted by planting beds.
        const insideBed=(x:number,z:number)=>beds.some(poly=>{
          let inside=false;
          for(let i=0,j=poly.length-1;i<poly.length;j=i++){
            const [a,b]=poly[i],[c,d]=poly[j];
            if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)inside=!inside;
          }return inside;
        });
        // Low ground cover is illustrative decoration only; keep it out of the
        // collision and LiDAR surface lists so the experiment remains unchanged.
        const coverGeometry=new THREE.BufferGeometry();
        coverGeometry.setAttribute("position",new THREE.Float32BufferAttribute([-.045,0,0,.045,0,0,.012,.22,0,0,0,-.045,0,0,.045,0,.18,.012],3));
        coverGeometry.computeVertexNormals();
        const coverMaterial=new THREE.MeshStandardMaterial({color:0xffffff,roughness:1,side:THREE.DoubleSide});
        // Small GPU-only wind displacement; no per-instance CPU updates and
        // no changes to physical obstacles or LiDAR. Respect reduced motion.
        coverMaterial.onBeforeCompile=shader=>{
          shader.uniforms.uCampusWind=vegetationWind;
          shader.vertexShader="uniform float uCampusWind;\n"+shader.vertexShader.replace("#include <begin_vertex>",`#include <begin_vertex>
            #ifdef USE_INSTANCING
              float phase = instanceMatrix[3].x * 0.71 + instanceMatrix[3].z * 0.53;
              transformed.x += 0.035 * sin(uCampusWind * 1.65 + phase) * pow(clamp(position.y / 0.22, 0.0, 1.0), 2.0);
              transformed.z += 0.02 * sin(uCampusWind * 1.21 + phase) * clamp(position.y / 0.22, 0.0, 1.0);
            #endif`);
        };
        coverMaterial.customProgramCacheKey=()=>"campus-low-cover-wind-v1";
        element.dataset.vegetationMotion="decorative-gpu-wind";
        const cover=new THREE.InstancedMesh(coverGeometry,coverMaterial,720);
        const blade=new THREE.Object3D(),bladeColor=new THREE.Color();
        let coverCount=0,seed=1337;
        const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
        for(let attempt=0;attempt<5200&&coverCount<720;attempt++){
          const x=-8.5+17*random(),z=-6.8+13.6*random();
          if(!insideBed(x,z))continue;
          const patch=.5+.5*Math.sin(x*1.13+Math.cos(z*.91)*1.6);
          if(random()>.30+patch*.65)continue;
          const size=.28+random()*.95;
          blade.position.set(x,.03,z);blade.rotation.set(0,random()*Math.PI*2,0);blade.scale.set(size,size,size);blade.updateMatrix();
          cover.setMatrixAt(coverCount,blade.matrix);
          bladeColor.setHSL(.16+random()*.09,.18+random()*.17,.25+random()*.16);cover.setColorAt(coverCount++,bladeColor);
        }
        cover.count=coverCount;cover.instanceMatrix.needsUpdate=true;if(cover.instanceColor)cover.instanceColor.needsUpdate=true;cover.computeBoundingSphere();cover.receiveShadow=true;scene.add(cover);
        // Small irregular Mediterranean-style ground-cover shrubs, confined to
        // illustrative planting beds. These are rendering details, not surveyed
        // trees or obstacles. Keep their height below the existing low cover scale.
        const shrubGeometry=new THREE.IcosahedronGeometry(1,1);
        const shrubMaterial=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.96});
        const shrubs=new THREE.InstancedMesh(shrubGeometry,shrubMaterial,432);
        const shoot=new THREE.Object3D(),leafTint=new THREE.Color();
        const centres:THREE.Vector2[]=[];
        let shrubCount=0;
        for(let attempt=0;attempt<400&&centres.length<24;attempt++){
          const x=-8.2+16.4*random(),z=-6.5+13*random(),r=.16+random()*.08;
          // Keep the entire crown in the planting bed, away from pavement.
          if(!insideBed(x,z)||!insideBed(x-r,z)||!insideBed(x+r,z)||!insideBed(x,z-r)||!insideBed(x,z+r))continue;
          if(centres.some(p=>p.distanceToSquared(new THREE.Vector2(x,z))<.55*.55))continue;
          centres.push(new THREE.Vector2(x,z));
          const hue=.18+random()*.075;
          for(let j=0;j<18;j++){
            const angle=j*2.399963+random()*.3;
            const radius=r*.74*Math.sqrt(j/18);
            const h=.045+(.07+random()*.07)*(1-radius/r);
            const width=.05+random()*.035;
            shoot.position.set(x+Math.cos(angle)*radius,.031+h,z+Math.sin(angle)*radius);
            shoot.rotation.set(random()*.6,angle,random()*.6);
            shoot.scale.set(width,.035+random()*.055,width*(.75+random()*.35));
            shoot.updateMatrix();
            shrubs.setMatrixAt(shrubCount,shoot.matrix);
            leafTint.setHSL(hue+(random()-.5)*.035,.14+random()*.23,.19+random()*.19);
            shrubs.setColorAt(shrubCount++,leafTint);
          }
        }
        shrubs.count=shrubCount;shrubs.instanceMatrix.needsUpdate=true;
        if(shrubs.instanceColor)shrubs.instanceColor.needsUpdate=true;
        shrubs.computeBoundingSphere();shrubs.receiveShadow=true;scene.add(shrubs);
        element.dataset.decorativeShrubCount=String(centres.length);
        const joints:number[]=[];
        for(let x=-9;x<=9;x+=1.05)for(let z=-7.8;z<7.8;z+=.35)if(!insideBed(x,z+.175))joints.push(x,.031,z,x,.031,z+.35);
        for(let z=-7.5;z<=7.5;z+=1.05)for(let x=-9.3;x<9.3;x+=.35)if(!insideBed(x+.175,z))joints.push(x,.031,z,x+.35,.031,z);
        const jointsGeo=new THREE.BufferGeometry();jointsGeo.setAttribute("position",new THREE.Float32BufferAttribute(joints,3));
        scene.add(new THREE.LineSegments(jointsGeo,new THREE.LineBasicMaterial({color:0x8c8a83,transparent:true,opacity:.32})));
        element.dataset.courtyardGeometry="photo-informed-unmeasured";
        camera.far=Math.max(180,groundExtent*2);camera.updateProjectionMatrix();
        // Keep nearby buildings clear instead of veiling them in grey at the inspection distance.
        scene.fog=new THREE.Fog(0xc5cbd0,Math.max(150,groundExtent*1.25),Math.max(400,groundExtent*3));

        // Batch static architectural meshes by material; preserve the exact
        // source triangle positions and the independent collision geometry.
        // Ray casting now sees the same merged surfaces, with fewer draw calls.
        buildingGroup.updateMatrixWorld(true);
        const batches=new Map<THREE.Material,{geometry:THREE.BufferGeometry;source:THREE.Mesh}[]>();
        for(const child of [...buildingGroup.children]){
          if(!(child instanceof THREE.Mesh)||child instanceof THREE.InstancedMesh)continue;
          if(Array.isArray(child.material)){
            const original=child.geometry.index?child.geometry.toNonIndexed():child.geometry.clone();
            for(const group of original.groups){
              const piece=new THREE.BufferGeometry();
              for(const key of ["position","normal","uv"]){
                const attr=original.getAttribute(key);if(!attr)continue;
                piece.setAttribute(key,new THREE.BufferAttribute(new Float32Array(attr.array.slice(group.start*attr.itemSize,(group.start+group.count)*attr.itemSize)),attr.itemSize));
              }
              piece.applyMatrix4(child.matrixWorld);const mat=child.material[group.materialIndex??0];const batch=batches.get(mat)??[];batch.push({geometry:piece,source:child});batches.set(mat,batch);
            }
            original.dispose();
          }else if(child.geometry.getAttribute("uv")&&child.geometry.getAttribute("normal")){
            const piece=child.geometry.index?child.geometry.toNonIndexed():child.geometry.clone();
            piece.clearGroups();piece.applyMatrix4(child.matrixWorld);const batch=batches.get(child.material)??[];batch.push({geometry:piece,source:child});batches.set(child.material,batch);
          }
        }
        const mergedSources=new Set<THREE.Mesh>();
        for(const [mat,batch] of batches){
          const combined=mergeGeometries(batch.map(x=>x.geometry),false);
          batch.forEach(x=>x.geometry.dispose());
          if(!combined)throw Error("Static architecture batch could not be merged");
          const mesh=new THREE.Mesh(combined,mat);mesh.castShadow=true;mesh.receiveShadow=true;buildingGroup.add(mesh);mesh.updateWorldMatrix(true,false);
          if(batch.some(x=>surfaces.includes(x.source)))surfaces.push(mesh);
          batch.forEach(x=>mergedSources.add(x.source));
        }
        for(const source of mergedSources){source.removeFromParent();source.geometry.dispose();const i=surfaces.indexOf(source);if(i>=0)surfaces.splice(i,1);}
        element.dataset.architectureBatches=String(batches.size);
        const mappedBounds=new THREE.Box3().setFromObject(buildingGroup).union(new THREE.Box3().setFromObject(facadeGroup));
        campusFramingBounds.copy(mappedBounds);
        campusOverview.copy(mappedBounds.getCenter(new THREE.Vector3()));
        campusOverviewRadius=mappedBounds.getSize(new THREE.Vector3()).length()/2;
        const west=mappedBounds.min.x-8,east=mappedBounds.max.x+8;
        const north=mappedBounds.min.z-8,south=mappedBounds.max.z+8;
        const altitude=mappedBounds.max.y+12;
        flightLimit=Math.max(42,Math.abs(west)+10,Math.abs(east)+10,Math.abs(north)+10,Math.abs(south)+10);
        surveyRoute.splice(0,surveyRoute.length,
          new THREE.Vector3(0,.18,4),
          new THREE.Vector3(0,altitude,4),
          new THREE.Vector3(0,altitude,26),
          new THREE.Vector3(Math.min(12,east),altitude,26),
          new THREE.Vector3(Math.min(12,east),altitude,4),
          new THREE.Vector3(0,altitude,4),
          new THREE.Vector3(0,2.2,4),
          new THREE.Vector3(0,.35,4));
        drone.position.copy(surveyRoute[0]);
        element.dataset.surveyGeometry="mapped-bounds";
        fallbackGround.forEach(mesh=>{mesh.visible=false;});
        element.dataset.fallbackGroundVisible="false";
        mappedReady=true;element.dataset.campusGeometry="osm-footprint-assumed-height";
        groundCallback.current?.(groundPolygons);element.dataset.sharedGroundPolygons=String(groundPolygons.length);refreshStatic();
      }).catch(()=>{if(!disposed)element.dataset.campusGeometry="illustrative-fallback";});

    let ambientDroneFlying = false;
    element.dataset.droneReady = "loading";
    element.dataset.icubReady = "loading";
    element.dataset.turtlebotReady = "loading";
    let pointerX = 0;
    let slamPose: Pose | undefined;
    let physicalPose: Pose | undefined;
    let scanPose: Pose | undefined;
    let mobilePoseInitialized=false;
    let sensorBeams: Beam[] = [];
    // Dynamic import may mount after the parent has dispatched its initial state event.
    let slamActive = Boolean(document.querySelector('.pg-intro-overlay'));
    let introScene = Number(document.querySelector<HTMLElement>('.pg-intro-overlay')?.dataset.stage ?? 0);
    element.dataset.droneCollision = "none";
    element.dataset.cameraCollision = "none";
    element.dataset.collisionFrames = "0";
    const rotorParts: { node: THREE.Object3D; axis: 'y' | 'z'; direction: number }[] = [];
    let rotorAngle = 0;
    let rotorLastFrame = 0;
    const spinRotors = (now: number, throttle: number) => {
      const dt = rotorLastFrame ? Math.min(0.25, Math.max(0, (now - rotorLastFrame) / 1000)) : 0;
      rotorLastFrame = now;
      rotorAngle = (rotorAngle + dt * 48 * throttle) % (Math.PI * 2);
      rotorParts.forEach(({ node, axis, direction },index) => {
        node.rotation[axis] = rotorAngle * direction+index*.47;
        const sweep=node.getObjectByName("rotor-sweep");
        if(sweep instanceof THREE.Mesh){const mat=sweep.material as THREE.MeshBasicMaterial;mat.opacity=THREE.MathUtils.smoothstep(throttle,.12,.65)*.22;}
      });
      element.dataset.rotorCount = String(rotorParts.length);
      element.dataset.rotorAngle = rotorAngle.toFixed(3);
    };
    const loader = new GLTFLoader();
    const disposeRig = (rig: RobotRig) => {
      rig.root.removeFromParent();
      rig.root.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach((entry) => entry.dispose());
      });
    };
    const attachHumanoid = (rig: ICubRig, authored: boolean) => {
      if (disposed) return;
      if (fallbackHumanoid && fallbackHumanoid !== rig) {
        disposeRig(fallbackHumanoid);
        fallbackHumanoid = undefined;
      }
      humanoid = rig;
      rig.root.scale.setScalar(1.12);
      rig.root.position.set(1.05, 0, 4.5);
      if (authored) rig.root.rotation.y = Math.PI / 2;
      rig.root.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.castShadow = true;
          object.receiveShadow = true;
        }
      });
      scene.add(rig.root);
      element.dataset.icubReady = "true";
      element.dataset.icubModel = authored ? "authored-urdf" : "procedural-fallback";
      refreshStatic();
    };
    const attachMobile = (rig: RobotRig, authored: boolean) => {
      if (disposed) return;
      if (fallbackMobile && fallbackMobile !== rig) {
        disposeRig(fallbackMobile);
        fallbackMobile = undefined;
      }
      mobileRig = rig;
      rig.root.scale.setScalar(authored ? 2.4 : 1);
      rig.root.position.set(0, 0, 0);
      rig.root.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.castShadow = true;
          object.receiveShadow = true;
        }
      });
      robot.add(rig.root);
      robot.visible = true;
      element.dataset.turtlebotReady = "true";
      element.dataset.turtlebotModel = authored ? "authored-urdf" : "procedural-fallback";
      refreshStatic();
    };
    const humanoidFallbackTimer = window.setTimeout(() => {
      if (!humanoid && !disposed) {
        fallbackHumanoid = createFallbackICub();
        attachHumanoid(fallbackHumanoid, false);
      }
    }, 1400);
    const mobileFallbackTimer = window.setTimeout(() => {
      if (!mobileRig && !disposed) {
        fallbackMobile = createFallbackTurtlebot3();
        attachMobile(fallbackMobile, false);
      }
    }, 1400);
    const mountFallbackDrone = () => {
      if (disposed || modelReady) return;
      const fallback = new THREE.Group();
      const shell = new THREE.MeshStandardMaterial({ color: 0xe7ece8, metalness: 0.38, roughness: 0.42 });
      const carbon = new THREE.MeshStandardMaterial({ color: 0x26373e, metalness: 0.55, roughness: 0.38 });
      const accent = new THREE.MeshStandardMaterial({ color: 0x4fe0d1, metalness: 0.25, roughness: 0.32 });
      const mesh = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number) => {
        const part = new THREE.Mesh(geometry, material);
        part.position.set(x, y, z);
        part.castShadow = true;
        part.receiveShadow = true;
        fallback.add(part);
        return part;
      };
      mesh(new THREE.BoxGeometry(0.52, 0.16, 0.38), shell, 0, 0.13, 0);
      mesh(new THREE.BoxGeometry(0.22, 0.07, 0.2), accent, 0, 0.245, -0.02);
      const propellerGeometry = new THREE.BoxGeometry(0.64, 0.018, 0.075);
      for (const x of [-0.52, 0.52]) for (const z of [-0.42, 0.42]) {
        const arm = mesh(new THREE.BoxGeometry(Math.hypot(x,z)+.08, 0.065, 0.09), carbon, x * 0.5, 0.09, z * 0.5);
        arm.rotation.y = -Math.atan2(z, x);
        mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.11, 12), carbon, x, 0.12, z);
        const propeller = mesh(propellerGeometry, accent, x, 0.19, z);
        const sweep=new THREE.Mesh(new THREE.RingGeometry(.045,.32,40),new THREE.MeshBasicMaterial({color:0x649b96,transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide}));
        sweep.rotation.x=-Math.PI/2;sweep.name="rotor-sweep";propeller.add(sweep);
        rotorParts.push({ node: propeller, axis: 'y', direction: Math.sign(x * z) });
      }
      fallbackDrone = fallback;
      drone.add(fallback);
      drone.updateMatrixWorld(true);
      droneLocalBounds = new THREE.Box3().setFromObject(fallback).applyMatrix4(drone.matrixWorld.clone().invert());
      droneLocalBounds.expandByVector(new THREE.Vector3(0.12, 0, 0.12));
      drone.visible = true;
      modelReady = true;
      element.dataset.droneReady = "true";
      element.dataset.droneModel = "procedural-fallback";
      refreshStatic();
    };
    const fallbackTimer = window.setTimeout(mountFallbackDrone, 15000);
    loader.load(
      basePath + "/models/drone/drone.glb",
      (gltf) => {
        if (disposed) { gltf.scene.traverse(object => { if (object instanceof THREE.Mesh) { object.geometry.dispose(); (Array.isArray(object.material) ? object.material : [object.material]).forEach(material => material.dispose()); } }); return; }
        try {
          window.clearTimeout(fallbackTimer);
          const model = gltf.scene;
          if(fallbackDrone&&start){
            // Preserve model identity and collision bounds for the entire active flight.
            model.traverse(object=>{if(object instanceof THREE.Mesh){object.geometry.dispose();(Array.isArray(object.material)?object.material:[object.material]).forEach(material=>material.dispose());}});
            return;
          }
          const extracted = extractQuadrotorPropellers(model);
          if (extracted.length !== 4) {
            element.dataset.droneError = `Authored model has ${extracted.length} of 4 separable rotors`;
            model.traverse(object => { if (object instanceof THREE.Mesh) { object.geometry.dispose(); (Array.isArray(object.material) ? object.material : [object.material]).forEach(material => material.dispose()); } });
            mountFallbackDrone();
            return;
          }
          if (fallbackDrone) {
            drone.remove(fallbackDrone);
            fallbackDrone.traverse((object) => {
              if (object instanceof THREE.Mesh) {
                object.geometry.dispose();
                const materials = Array.isArray(object.material) ? object.material : [object.material];
                materials.forEach((entry) => entry.dispose());
              }
            });
            fallbackDrone = undefined;
            rotorParts.length = 0;
          }
          rotorParts.push(...extracted.map((node, index) => ({ node, axis: 'z' as const, direction: index === 0 || index === 3 ? 1 : -1 })));
          model.updateMatrixWorld(true);
          const rawBounds = new THREE.Box3().setFromObject(model);
          const rawSize = rawBounds.getSize(new THREE.Vector3());
          model.scale.setScalar(1.65 / Math.max(rawSize.x, rawSize.y, rawSize.z));
          model.updateMatrixWorld(true);
          const bounds = new THREE.Box3().setFromObject(model);
          const center = bounds.getCenter(new THREE.Vector3());
          const size = bounds.getSize(new THREE.Vector3());
          model.position.sub(center);
          model.position.y += size.y / 2;
          model.updateMatrixWorld(true);
          droneLocalBounds = new THREE.Box3().setFromObject(model).expandByVector(new THREE.Vector3(0.12, 0, 0.12));
          model.traverse((node) => {
            if (node instanceof THREE.Mesh) {
              node.castShadow = true;
              node.receiveShadow = true;
            }
          });
          drone.add(model);
          drone.visible = true;
          element.dataset.droneReady = "true";
          element.dataset.droneModel = "authored-glb";
          modelReady = true;
          refreshStatic();
        } catch (error) {
          element.dataset.droneError = error instanceof Error ? error.message : String(error);
          mountFallbackDrone();
        }
      },
      (progress) => {
        if (progress.total > 0) element.dataset.droneLoadProgress = (progress.loaded / progress.total).toFixed(3);
      },
      (error) => {
        element.dataset.droneError = error instanceof Error ? error.message : String(error);
        window.clearTimeout(fallbackTimer);
        mountFallbackDrone();
      },
    );

    let humanoidRequested=false,mobileRequested=false;
    const requestHumanoid=()=>{
      if(humanoidRequested||disposed)return;humanoidRequested=true;
      void loadICub(basePath).then((rig) => {
      if (disposed) { disposeRig(rig); return; }
      window.clearTimeout(humanoidFallbackTimer);
      attachHumanoid(rig, true);
    }).catch(() => {
      window.clearTimeout(humanoidFallbackTimer);
      if (!humanoid && !disposed) {
        fallbackHumanoid = createFallbackICub();
        attachHumanoid(fallbackHumanoid, false);
      }
    });

    };
    const requestMobile=()=>{
      if(mobileRequested||disposed)return;mobileRequested=true;
      void loadTurtlebot3(basePath).then((rig) => {
      if (disposed) { disposeRig(rig); return; }
      window.clearTimeout(mobileFallbackTimer);
      attachMobile(rig, true);
    }).catch(() => {
      window.clearTimeout(mobileFallbackTimer);
      if (!mobileRig && !disposed) {
        fallbackMobile = createFallbackTurtlebot3();
        attachMobile(fallbackMobile, false);
      }
    });

    };
    const stagedMobileTimer=window.setTimeout(requestMobile,introMode.current?3500:0);
    const stagedHumanoidTimer=window.setTimeout(requestHumanoid,introMode.current?7500:2500);
    const poseListener = (event: Event) => {
      const detail = (event as CustomEvent<Pose>).detail;
      if (detail && Number.isFinite(detail.x) && Number.isFinite(detail.y) && Number.isFinite(detail.a)) {
        slamPose = detail;
        element.dataset.slamPose = `${detail.x.toFixed(2)},${detail.y.toFixed(2)},${detail.a.toFixed(2)}`;
      }
    };
    const sensorListener = (event: Event) => {
      const detail = (event as CustomEvent<{pose:Pose;beams:Beam[]}>).detail;
      if (detail?.pose && Array.isArray(detail.beams)) {
        scanPose = detail.pose;
        if(!physicalPose)physicalPose=detail.pose;
        sensorBeams = detail.beams;
      }
    };
    const motionListener=(event:Event)=>{const pose=(event as CustomEvent<Pose>).detail;if(pose&&Number.isFinite(pose.x)&&Number.isFinite(pose.y)&&Number.isFinite(pose.a)){physicalPose=pose;slamActive=true;}};
    window.addEventListener("pg-slam-motion",motionListener);
    window.addEventListener("pg-slam-sensor",sensorListener);
    let wheelAngles = {left:0, right:0};
    const wheelsListener = (event: Event) => {
      const detail = (event as CustomEvent<{left:number;right:number}>).detail;
      if (Number.isFinite(detail?.left) && Number.isFinite(detail?.right)) wheelAngles = detail;
    };
    window.addEventListener("pg-slam-wheels", wheelsListener);
    const stateListener = (event: Event) => {
      slamActive = Boolean((event as CustomEvent<{ active: boolean }>).detail?.active);
      if (!slamActive) { physicalPose = undefined; scanPose=undefined; sensorBeams = []; slamPose = undefined; mobilePoseInitialized=false; }
    };
    const sceneListener = (event: Event) => {
      const sceneIndex = (event as CustomEvent<{ stage: number }>).detail?.stage;
      if (Number.isInteger(sceneIndex)) { introScene = sceneIndex; element.dataset.storyStage = String(sceneIndex); }
    };
    window.addEventListener("pg-slam-pose", poseListener);
    window.addEventListener("pg-slam-state", stateListener);
    window.addEventListener("pg-intro-stage", sceneListener);
    const onPointerMove = (event: PointerEvent) => {
      pointerX = (event.clientX / window.innerWidth) * 2 - 1;
      element.dataset.pointerX = pointerX.toFixed(3);
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    const chapterNodes = Array.from(document.querySelectorAll(".pg-narrative-hero,#thesis-heading,.clean-experience,.folio-contact-band"));
    let chapter = 0;
    const chapterObserver = new IntersectionObserver((entries) => {
      const current = entries.filter((entry) => entry.isIntersecting).sort((left, right) => right.intersectionRatio - left.intersectionRatio)[0];
      if (current) chapter = Math.max(0, chapterNodes.indexOf(current.target as Element));
    }, { threshold: [0.25, 0.5, 0.75] });
    chapterNodes.forEach((node) => chapterObserver.observe(node));
    const cameraGoal = new THREE.Vector3(0, 3.8, 11);
    const campusOverview=new THREE.Vector3();
    const campusFramingBounds=new THREE.Box3();
    const projectedCorner=new THREE.Vector3();
    let campusOverviewRadius=0;
    const cinematicTarget=new THREE.Vector3(0,1.3,0);
    const cinematicLook=new THREE.Vector3();
    let slamCameraMode = document.querySelector(".pg-camera-panel button[aria-pressed=true]")?.textContent?.trim().toLowerCase() || "orbit";
    let orbitAngle = 0.7;
    let orbitPitch = 0.65;
    const cameraModeListener = (event:Event) => {
      const mode=(event as CustomEvent<{mode:string}>).detail?.mode;
      if(["orbit","follow","top","front","left","right","rear"].includes(mode))slamCameraMode=mode;
    };
    const cameraRotateListener=(event:Event)=>{
      const detail=(event as CustomEvent<{dx:number;dy:number}>).detail;
      if(!detail || !Number.isFinite(detail.dx) || !Number.isFinite(detail.dy))return;
      slamCameraMode="free";
      orbitAngle+=detail.dx*0.012;
      orbitPitch=THREE.MathUtils.clamp(orbitPitch+detail.dy*0.008,0.28,1.35);
    };
    window.addEventListener("pg-slam-camera",cameraModeListener);
    window.addEventListener("pg-slam-camera-rotate",cameraRotateListener);
    const robotTarget = new THREE.Vector3();
    const robotEuler = new THREE.Euler(0, 0, 0);
    const robotQuaternion = new THREE.Quaternion();

    const maxPoints = 12000;
    const scanChannels=4, beamsPerScan=24;
    let scanNumber=0, pointCursor=0, missedReturns=0;
    const measuredPoint=new THREE.Vector3();
    const rangeNoise=createRangeNoise(2026,.035);
    const pointPositions = new Float32Array(maxPoints * 3);
    const pointColors = new Float32Array(maxPoints * 3);
    const pointColor = new THREE.Color();
    const pointGeometry = new THREE.BufferGeometry();
    pointGeometry.setAttribute("position", new THREE.BufferAttribute(pointPositions, 3));
    pointGeometry.setAttribute("color",new THREE.BufferAttribute(pointColors,3));
    pointGeometry.setDrawRange(0, 0);
    const pointCloud = new THREE.Points(
      pointGeometry,
      new THREE.PointsMaterial({ color: 0xffffff, vertexColors:true, size: 0.075, transparent: true, opacity: 0.68, sizeAttenuation: true }),
    );
    pointCloud.frustumCulled = false;
    scene.add(pointCloud);

    const scanBounds=new Map<THREE.Mesh,THREE.Box3>();
    const scanBoxHit=new THREE.Vector3();
    const raycaster = new THREE.Raycaster();
    raycaster.far = AERIAL_SENSOR_RANGE;
    const droneBounds = new THREE.Box3();
    const cameraProbe = new THREE.Sphere(new THREE.Vector3(), 0.18);
    const previousCamera = new THREE.Vector3();
    const cameraSample = new THREE.Vector3();
    const cameraCandidate = new THREE.Vector3();
    let cameraInitialized = false;
    const cameraClear = (point: THREE.Vector3) => { cameraProbe.center.copy(point); return !obstacles.some(obstacle => cameraIntersectsObstacle(cameraProbe,obstacle)); };
    let collisionFrames = 0;
    const origin = new THREE.Vector3();
    const direction = new THREE.Vector3();
    // The analytical ground plane below is the explicit fallback surface.
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    let pointCount = 0;
    let architectureHits = 0;
    let lastScan = 0;
    const hitPoint = new THREE.Vector3();

    const rayData = new Float32Array(24 * 6);
    const rayGeometry = new THREE.BufferGeometry();
    rayGeometry.setAttribute("position", new THREE.BufferAttribute(rayData, 3));
    const beams = new THREE.LineSegments(
      rayGeometry,
      new THREE.LineBasicMaterial({ color: 0x81b9c5, transparent: true, opacity: 0.1 }),
    );
    beams.frustumCulled = false;
    scene.add(beams);

    const resize = () => {
      const width = element.clientWidth;
      const height = element.clientHeight;
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    // A one-shot full-resolution rendering of the actual inspection scene,
    // independent of the interactive adaptive pixel ratio. No new simulation
    // step or sensor sample is created by a still-image export.
    captureInspection.current=()=>{
      if(disposed||element.dataset.flightCamera!=="campus-oblique"||element.dataset.inspectionSettled!=="true"||element.dataset.campusFullyFramed!=="true"){
        setCaptureStatus("Wait for the aerial view to settle.");return;
      }
      const width=element.clientWidth,height=element.clientHeight;
      if(!width||!height)return;
      const previousRatio=renderer.getPixelRatio(),previousShadows=renderer.shadowMap.enabled;
      const ratio=Math.min(1.5,2048/Math.max(width,height),Math.max(1,window.devicePixelRatio||1));
      try{
        renderer.setPixelRatio(ratio);resize();
        renderer.shadowMap.enabled=true;renderer.shadowMap.needsUpdate=true;
        renderer.render(scene,camera);
        const png=renderer.domElement.toDataURL("image/png");
        if(!png.startsWith("data:image/png;base64,"))throw Error("PNG capture unavailable");
        const link=document.createElement("a");
        link.href=png;link.download="duth-ece-simulated-aerial.png";document.body.appendChild(link);
        link.click();link.remove();
        element.dataset.inspectionCaptureSize=renderer.domElement.width+"x"+renderer.domElement.height;
        setCaptureStatus("PNG exported · simulated aerial view");
      }catch{
        setCaptureStatus("Image export failed on this device.");
      }finally{
        renderer.shadowMap.enabled=previousShadows;
        renderer.setPixelRatio(previousRatio);resize();
        renderer.shadowMap.needsUpdate=previousShadows;
        renderer.render(scene,camera);
      }
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(element);
    resize();

    let start = 0;
    let flightElapsed = 0;
    let pilotInitialized=false;
    let pilotYaw=0;
    let pilotOrbit=0;
    let lastManualCameraMode="";
    const previousAim=new THREE.Quaternion();
    let lastHud=0;
    const pilotVelocity=new THREE.Vector3();
    const pilotTarget=new THREE.Vector3();
    const pilotCandidate=new THREE.Vector3();
    const pilotBounds=new THREE.Box3();
    const flightDynamics=createFlightDynamics();
    const flightLocalBounds=new THREE.Box3(new THREE.Vector3(-1,-.5,-1),new THREE.Vector3(1,.5,1));
    let targetYaw=0;
    const keyDown=(event:KeyboardEvent)=>{
      if(referenceDialog.current?.open||!introMode.current||!pilotRef.current||event.altKey||event.ctrlKey||event.metaKey)return;
      if(event.target instanceof HTMLElement&&event.target.closest("input,textarea,select,[contenteditable=true]"))return;
      // Space activates a focused button rather than stealing keyboard access.
      if(event.key===" "&&event.target instanceof HTMLElement&&event.target.closest("button,a"))return;
      const key=event.key.toLowerCase();
      if(["w","a","s","d","q","e","arrowup","arrowdown","arrowleft","arrowright"," "].includes(key)){event.preventDefault();flightKeys.current.add(key);}
    };
    const keyUp=(event:KeyboardEvent)=>flightKeys.current.delete(event.key.toLowerCase());
    const clearFlightKeys=()=>flightKeys.current.clear();
    window.addEventListener("keydown",keyDown);
    window.addEventListener("keyup",keyUp);
    window.addEventListener("blur",clearFlightKeys);
    const surveyRoute = [
      new THREE.Vector3(0, 0.18, 30),
      new THREE.Vector3(0, 12, 30),
      new THREE.Vector3(-15, 12, 24),
      new THREE.Vector3(-30, 12, 12),
      new THREE.Vector3(-29, 12, -16),
      new THREE.Vector3(-12, 12, -30),
      new THREE.Vector3(5, 12, -16),
      new THREE.Vector3(5, 12, 4),
      new THREE.Vector3(0, 12, 4),
      new THREE.Vector3(0, 4, 4),
    ];
    const surveyVelocity = new THREE.Vector3();
    const surveyPreviousVelocity = new THREE.Vector3();
    const surveyAcceleration = new THREE.Vector3();
    const nextDirection = new THREE.Vector3();
    const incomingLeg = new THREE.Vector3();
    const outgoingLeg = new THREE.Vector3();
    let cameraYaw=0;
    const cameraHeading = new THREE.Vector3(0,0,1);
    let surveyProgress = 0;
    const surveyDelta = new THREE.Vector3();
    let surveyIndex = 1;
    let cruisePath:RoundedSurveyPath|null=null;
    let cruiseProgress=0;
    let surveyBlocked = false;
    let surveyBlockedTime = 0;
    let previouslyManual = false;
    let lastFlightFrame = 0;
    let lastRenderFrame = 0;
    let slowFrames = 0;
    let fastFrames=0;
    const nativeRatio=Math.min(window.devicePixelRatio || 1, window.innerWidth < 700 ? 1 : 1.35);
    let reducedResolution = false;
    let lastShadowUpdate=-Infinity;
    let lastMetricsUpdate=-Infinity;
    const frameHistory=new Float32Array(120);
    let frameHistoryCount=0,frameHistoryIndex=0;
    let wasFlight = introMode.current;
    let ambientStart = 0;
    let frame = 0;
    let completed = false;
    let lastStoryChapter=-1;
    const flightStory=[
  {
    "at": 0,
    "label": "01 / THE BEGINNING",
    "title": "Hello. I'm Panagiota.",
    "text": "And this… is my world. Instead of asking you to read about me, I'd like to take you on a little journey. This is Democritus University of Thrace, in Xanthi, Greece, where I studied Electrical and Computer Engineering from 2020 to 2026."
  },
  {
    "at": 0.2,
    "label": "02 / CURIOSITY",
    "title": "A different way to see the world.",
    "text": "From mathematics and physics to microelectronics, machine learning and computer vision, I explored many ways of understanding the world. But one field fascinated me most: robotics. How can a machine perceive its surroundings, learn and decide what to do next?"
  },
  {
    "at": 0.43,
    "label": "03 / BEYOND THE CLASSROOM",
    "title": "Putting curiosity into practice.",
    "text": "In the summer of 2025, I interned at OZZIE Robotics in Thessaloniki. I worked on computer vision for an autonomous last-mile delivery robot, contributing to dataset preparation and segmentation model evaluation."
  },
  {
    "at": 0.65,
    "label": "04 / RESEARCH",
    "title": "Understanding motion. Thinking ahead.",
    "text": "In November 2026, I completed my five-year Integrated Master's degree. My diploma thesis explored how to predict the trajectories of vulnerable road users at smart intersections, to help autonomous vehicles make safer decisions."
  },
  {
    "at": 0.85,
    "label": "05 / THE NEXT CHAPTER",
    "title": "There is still so much to discover.",
    "text": "What draws me to intelligent systems is the possibility of bringing mathematics, technology and human safety together. My journey is far from over. And if you're curious to know more about me… welcome to my world."
  }
];
    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let motionAllowed = !motionPreference.matches;
    const resume = () => {
      if (document.visibilityState === "visible") { lastFlightFrame = 0; lastRenderFrame = 0; if (!frame) frame = requestAnimationFrame(draw); } else { cancelAnimationFrame(frame); frame = 0; lastFlightFrame = 0; lastRenderFrame = 0; }
    };
    const motionChange = () => {
      motionAllowed = !motionPreference.matches;
      if (!motionAllowed) {
        cancelAnimationFrame(frame);
        frame = 0;
        if (introMode.current && !completed) {
          completed = true;
          finish.current();
        } else {
          frame = requestAnimationFrame(draw);
        }
      } else if (document.visibilityState === "visible") {
        frame = requestAnimationFrame(draw);
      }
    };
    motionPreference.addEventListener("change", motionChange);
    const draw = (now: number) => {
      frame = 0;
      if (!ambientStart) ambientStart = now;
      const frameMs = lastRenderFrame ? Math.max(0, now - lastRenderFrame) : 16.7;
      lastRenderFrame = now;
      // Keep the scripted flight on elapsed time when software rendering is slow.
      // The survey collision check below covers the full swept drone bounds.
      const dt = Math.min(0.5, frameMs / 1000);
      if (frameMs > 50) slowFrames += 1; else slowFrames = Math.max(0, slowFrames - 1);
      if (!reducedResolution && slowFrames >= 3) {
        reducedResolution = true; renderer.setPixelRatio(0.65); resize();
        // Software rendering or a constrained GPU: prioritize interaction over dynamic shadows.
        // Keep the cached shadow map on constrained GPUs; update it less often below.
        renderer.shadowMap.needsUpdate=true;
        element.dataset.renderQuality="adaptive-low";
      }
      if(reducedResolution&&slowFrames>=12&&frameMs>180&&renderer.shadowMap.enabled){
        renderer.shadowMap.enabled=false;
        renderer.setPixelRatio(.4);resize();
        element.dataset.renderQuality="adaptive-essential";
      }
      // Restore quality after a sustained fast interval instead of remaining
      // permanently blurry after an initial loading spike.
      fastFrames=frameMs<24?fastFrames+1:0;
      if(reducedResolution&&fastFrames>=150){
        fastFrames=0;slowFrames=0;
        if(!renderer.shadowMap.enabled){
          renderer.shadowMap.enabled=true;renderer.shadowMap.needsUpdate=true;
          renderer.setPixelRatio(.65);resize();element.dataset.renderQuality="adaptive-low";
        }else{
          renderer.setPixelRatio(nativeRatio);resize();reducedResolution=false;
          element.dataset.renderQuality="native-recovered";
        }
      }
      vegetationWind.value=motionAllowed?(now-ambientStart)*.001:0;
      frameHistory[frameHistoryIndex]=frameMs;frameHistoryIndex=(frameHistoryIndex+1)%frameHistory.length;frameHistoryCount=Math.min(frameHistoryCount+1,frameHistory.length);
      if (wasFlight && !introMode.current) { pilotVelocity.set(0,0,0); }
      wasFlight = introMode.current;
      let progress = 0;
      if (introMode.current) {
        drone.visible = modelReady && element.dataset.droneReady === "true";
        robot.visible = false;
        if (humanoid) humanoid.root.visible = false;
        pointCloud.visible = true;
        beams.visible = true;
        // Hold the opening tableau until the licensed aircraft is actually in the
        // scene. The GLB load must never consume the takeoff or hide its subject.
        const photoFinished=true;
        if (!start && photoFinished && modelReady && (element.dataset.campusGeometry!=="loading" || now-ambientStart>5000) && (element.dataset.environmentReady !== "loading" || now - ambientStart > 4000)) start = now;
        if (start && motionAllowed && !pilotRef.current && !referenceDialog.current?.open) {
          if (lastFlightFrame) flightElapsed += Math.min(500,Math.max(0, now - lastFlightFrame));
          lastFlightFrame = now;
        }else lastFlightFrame=0;
        // Continuous, monotonic narrative progress, rather than discrete waypoint jumps.
        if(surveyIndex>=surveyRoute.length)surveyProgress=1;
        else if(mappedReady&&surveyIndex===2&&cruisePath){
          surveyProgress=Math.max(surveyProgress,(1+4*cruiseProgress/cruisePath.length)/(surveyRoute.length-1));
        }else {
          const a=surveyRoute[surveyIndex-1],b=surveyRoute[surveyIndex];
          const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
          const fraction=THREE.MathUtils.clamp(((drone.position.x-a.x)*dx+(drone.position.y-a.y)*dy+(drone.position.z-a.z)*dz)/Math.max(1e-6,dx*dx+dy*dy+dz*dz),0,1);
          surveyProgress=Math.max(surveyProgress,(surveyIndex-1+fraction)/(surveyRoute.length-1));
        }
        progress=surveyProgress;
        if(progress>.12)requestMobile();
        if(progress>.35)requestHumanoid();
        element.dataset.flightProgress = progress.toFixed(3);
        element.dataset.storyScene = progress < 0.48 ? "takeoff" : "perception";
        element.dataset.cameraSubject = "drone";
        if (modelReady && progress < 0.48 && !element.dataset.takeoffPosition) element.dataset.takeoffPosition = drone.position.toArray().map(value => value.toFixed(2)).join(",");
        const chapter=flightStory.reduce((current,item,i)=>progress>=item.at?i:current,0);
        if(chapter!==lastStoryChapter){
          lastStoryChapter=chapter;
          const story=flightStory[chapter];
          if(storyMarker.current)storyMarker.current.textContent=story.label;
          if(storyTitle.current)storyTitle.current.textContent=story.title;
          if(storyText.current)storyText.current.textContent=story.text;
          element.dataset.narrativeChapter=String(chapter+1);
        }
        if(!pilotRef.current){
          if(previouslyManual){surveyVelocity.copy(pilotVelocity);pilotInitialized=false;previouslyManual=false;}
          if(start && motionAllowed && !referenceDialog.current?.open && flightElapsed > 1500 && surveyIndex < surveyRoute.length){
            surveyDelta.subVectors(surveyRoute[surveyIndex],drone.position);
            const distance=surveyDelta.length();
            element.dataset.waypointDistance=distance.toFixed(3);
            element.dataset.surveySpeed=surveyVelocity.length().toFixed(3);
            const next=surveyRoute[surveyIndex+1];
            // Round cruise corners, but require a settled stop at lift-off/descent gates.
            const verticalGate=!next||Math.abs(surveyRoute[surveyIndex].y-surveyRoute[surveyIndex-1].y)>1||Math.abs(next.y-surveyRoute[surveyIndex].y)>1;
            incomingLeg.subVectors(surveyRoute[surveyIndex],surveyRoute[surveyIndex-1]);
            if(next)outgoingLeg.subVectors(next,surveyRoute[surveyIndex]);else outgoingLeg.set(0,0,0);
            const mappedCruise=mappedReady&&surveyIndex===2;
            if(mappedCruise&&!cruisePath)cruisePath=roundedSurveyPath(surveyRoute.slice(1,6));
            const cruise=mappedCruise&&cruisePath?followSurveyPath(cruisePath,drone.position,cruiseProgress):null;
            if(cruise){cruiseProgress=cruise.progress;element.dataset.cruiseProgress=cruiseProgress.toFixed(2);}
            const cornerRadius=verticalGate?0:surveyCornerRadius(incomingLeg,outgoingLeg);
            const canBlend=cornerRadius>0;
            const landing=surveyIndex===surveyRoute.length-1&&mappedReady;
            const settled=surveyVelocity.length()<.35&&flightDynamics.commandAcceleration.length()<.55;
            if(cruise?cruise.nearEnd&&settled:(canBlend&&distance<cornerRadius)||(distance<.32&&settled)){
              surveyIndex=cruise?6:surveyIndex+1;
              // Preserve velocity and attitude continuity between legs.
            }else{
              surveyDelta.normalize();
              // Reach the waypoint acceptance sphere before changing the target.
              // Acceleration limiting provides the continuous turn into the next leg.
              const verticalFraction=Math.abs(surveyDelta.y);
              const cruiseSpeed=canBlend?2.8:3.0;
              const brakingSpeed=canBlend?Math.max(1.7,Math.min(cruiseSpeed,distance*.9)):distance*1.1;
              surveyDelta.multiplyScalar(Math.min(landing?.45:cruiseSpeed,verticalFraction>.65?1.35:cruiseSpeed,brakingSpeed,surveyTargetSpeed(distance,canBlend,verticalFraction)));
              surveyPreviousVelocity.copy(surveyVelocity);
              // Yaw follows the planned cruise leg, not noisy position-error corrections.
              // Hold heading during takeoff, braking at the gate and descent.
              if(cruise){surveyDelta.copy(cruise.target);targetYaw=cruise.yaw;}
              else if(distance>1.5&&!verticalGate&&Math.hypot(incomingLeg.x,incomingLeg.z)>.5)targetYaw=Math.atan2(-incomingLeg.x,-incomingLeg.z);
              const delta=advanceFlightDynamics(flightDynamics,surveyVelocity,surveyDelta,dt,targetYaw,cruise?2.0:verticalGate?1.5:2.2);
              surveyAcceleration.copy(surveyVelocity).sub(surveyPreviousVelocity).multiplyScalar(1/Math.max(dt,.001));
              pilotCandidate.copy(drone.position).add(delta);
              pilotBounds.copy(sweptFlightBounds(droneLocalBounds??flightLocalBounds,drone.position,pilotCandidate,drone.quaternion,flightDynamics.attitude));
              // The launch pad is the intentional support surface during vertical lift-off.
              surveyBlocked=obstacles.some(obstacle=>!(surveyIndex===1&&obstacle.name==="takeoff-pad-roof")&&intersectsObstacle(pilotBounds,obstacle));
              if(!surveyBlocked){drone.position.copy(pilotCandidate);drone.quaternion.copy(flightDynamics.attitude);surveyBlockedTime=0;}
              else {stopFlightDynamics(flightDynamics,surveyVelocity);flightDynamics.attitude.copy(drone.quaternion);surveyBlockedTime+=dt;}
              if(surveyBlockedTime>2){pilotRef.current=true;setPilot(true);setFlightHud("Survey blocked · Manual recovery required");surveyBlockedTime=0;}
            }
          }
          element.dataset.surveyWaypoint=String(mappedReady&&surveyIndex===2&&cruisePath?1+Math.min(3,Math.floor(4*cruiseProgress/cruisePath.length)):surveyIndex-1);
          element.dataset.surveyBlocked=String(surveyBlocked);
        }else if(photoFinished&&modelReady&&!referenceDialog.current?.open){
          previouslyManual=true;
          if(!pilotInitialized){pilotInitialized=true;pilotYaw=drone.rotation.y;pilotVelocity.copy(surveyVelocity);}
          const keys=flightKeys.current;
          const forward=Number(keys.has("w")||keys.has("arrowup"))-Number(keys.has("s")||keys.has("arrowdown"));
          const side=Number(keys.has("d"))-Number(keys.has("a"));
          const vertical=Number(keys.has("e"))-Number(keys.has("q"));
          pilotYaw+=(Number(keys.has("arrowleft"))-Number(keys.has("arrowright")))*dt*.65;
          targetYaw=pilotYaw;
          pilotTarget.set(side,vertical,-forward).applyAxisAngle(new THREE.Vector3(0,1,0),pilotYaw);
          if(pilotTarget.length()>1)pilotTarget.normalize();
          pilotTarget.multiplyScalar(keys.has(" ")?0:3.5);pilotTarget.y=THREE.MathUtils.clamp(pilotTarget.y,-1.2,1.8);
          const delta=advanceFlightDynamics(flightDynamics,pilotVelocity,pilotTarget,dt,targetYaw,2.2);
          pilotCandidate.copy(drone.position).add(delta);
          pilotCandidate.x=THREE.MathUtils.clamp(pilotCandidate.x,-flightLimit,flightLimit);
          pilotCandidate.y=THREE.MathUtils.clamp(pilotCandidate.y,Math.min(1.8,drone.position.y),28);
          pilotCandidate.z=THREE.MathUtils.clamp(pilotCandidate.z,-flightLimit,flightLimit);
          pilotBounds.copy(sweptFlightBounds(droneLocalBounds??flightLocalBounds,drone.position,pilotCandidate,drone.quaternion,flightDynamics.attitude));
          if(!obstacles.some(obstacle=>intersectsObstacle(pilotBounds,obstacle))){drone.position.copy(pilotCandidate);drone.quaternion.copy(flightDynamics.attitude);}
          else{stopFlightDynamics(flightDynamics,pilotVelocity);flightDynamics.attitude.copy(drone.quaternion);}

        }
        if(photoFinished&&modelReady&&(element.dataset.campusGeometry!=="loading"||now-ambientStart>5000)&&!element.dataset.pilotAvailable){element.dataset.pilotAvailable="true";setFlightReady(true);}
        element.dataset.dronePosition = drone.position.toArray().map((value) => value.toFixed(2)).join(",");
        const velocity=pilotRef.current?pilotVelocity:surveyVelocity;
        const unit=mappedReady?"m":"u";
        element.dataset.flightPhysics="rigid-body-6dof";
        element.dataset.droneThrustNewtons=flightDynamics.thrust.toFixed(3);
        element.dataset.droneRotorThrusts=flightDynamics.rotorThrusts.map(v=>v.toFixed(3)).join(",");
        if(now-lastHud>250){
          lastHud=now;
          const deg=180/Math.PI;
          const attitude=drone.rotation;
          const pitch=attitude.x*deg,yaw=attitude.y*deg,roll=attitude.z*deg;
          setFlightHud(`Altitude ${drone.position.y.toFixed(1)} ${unit} · Speed ${velocity.length().toFixed(1)} ${unit}/s · Thrust ${flightDynamics.thrust.toFixed(1)} N · Pitch ${pitch.toFixed(1)}° · Yaw ${yaw.toFixed(1)}° · Roll ${roll.toFixed(1)}°`);
          if(modelReady&&start&&(flightElapsed>1500||pilotRef.current)){
            if(flightLogStart.current===null){flightLogStart.current=now;setHasFlightLog(true);}
            const elapsed=(now-flightLogStart.current)/1000;
            flightLog.current.push([elapsed.toFixed(3),unit,...[drone.position.x,drone.position.y,drone.position.z,velocity.length(),pitch,yaw,roll,flightDynamics.thrust,...flightDynamics.rotorThrusts].map(v=>v.toFixed(4))].join(","));
            if(flightLog.current.length>7200)flightLog.current.shift();
          }
        }
        const rotorRamp = THREE.MathUtils.smootherstep(flightElapsed,0,1350);
        const thrustCue=Math.sqrt(flightDynamics.thrust/(CAMPUS_DRONE.mass*CAMPUS_DRONE.gravity));
        if(motionAllowed)spinRotors(now,(pilotRef.current?1:rotorRamp)*THREE.MathUtils.clamp(thrustCue,0,1.5));
        if (progress >= 0.48 && modelReady) element.dataset.perceptionPosition = drone.position.toArray().map(value => value.toFixed(2)).join(",");

      } else {
        drone.visible = false;
        const seconds = motionAllowed ? (now - ambientStart) / 1000 : 0;
        const scrollOffset = motionAllowed ? window.scrollY * 0.00022 : 0;
        const cycle = seconds % 26;
        let progress = 0;
        let startX = 4;
        let startZ = -5;
        let endX = -4;
        let endZ = 4;
        if (cycle < 10) {
          progress = THREE.MathUtils.smoothstep(cycle, 0, 10);
          ambientDroneFlying = motionAllowed;
        } else if (cycle < 16) {
          progress = 1;
          ambientDroneFlying = false;
        } else if (cycle < 24) {
          startX = -4;
          startZ = 4;
          endX = 4;
          endZ = -5;
          progress = THREE.MathUtils.smoothstep(cycle, 16, 24);
          ambientDroneFlying = motionAllowed;
        } else {
          progress = 0;
          ambientDroneFlying = false;
        }
        const x = THREE.MathUtils.lerp(startX, endX, progress) + scrollOffset;
        const z = THREE.MathUtils.lerp(startZ, endZ, progress);
        drone.position.set(x, 3.7 + Math.sin(progress * Math.PI) * 0.28, z);
        element.dataset.dronePosition = [drone.position.x, drone.position.y, drone.position.z].map((v) => v.toFixed(2)).join(",");
        drone.rotation.set(-0.07 * (1 - 2 * progress), 0.32 + progress * 0.25, 0.08 * Math.sin(progress * Math.PI * 2));
      }

      const showSlamLab = !introMode.current && slamActive && introScene !== 3;
      // Preserve the full aerial campus and normal-GPU rendering. On persistently
      // constrained renderers, the independent local courtyard geometry is enough
      // for SLAM and greeting; avoid drawing the distant decorative campus.
      const localDetailOnly=!mappedReady&&!introMode.current&&slamActive&&reducedResolution&&slowFrames>=12;
      for(const group of distantCampusGroups)group.visible=!localDetailOnly;
      element.dataset.campusDetail=localDetailOnly?"local-courtyard":"full-campus";
      lab.visible = false;
      slamLab.visible = !introMode.current;
      slamRays.visible = showSlamLab && Boolean(scanPose) && sensorBeams.length > 0;
      if (slamRays.visible && scanPose) {
        const p = scanPose;
        const start = mapToScene(p.x,p.y);
        sensorBeams.slice(0,90).forEach((beam,index) => {
          const end = mapToScene(p.x+beam.r*Math.cos(p.a+beam.a),p.y+beam.r*Math.sin(p.a+beam.a));
          slamRayData.set([start.x,0.43,start.z,end.x,0.43,end.z],index*6);
        });
        slamRayGeometry.setDrawRange(0,Math.min(90,sensorBeams.length)*2);
        slamRayGeometry.attributes.position.needsUpdate = true;
      }
      element.dataset.slamGeometry = showSlamLab ? (mappedReady?"shared-mapped-ground-and-courtyard":"shared-wall-segments") : "inactive";
      element.dataset.slamLocation = showSlamLab ? "duth-courtyard-approximation" : "inactive";
      const activeChapter = motionAllowed ? chapter : 0;
      const perceptionReveal = introMode.current && motionAllowed ? THREE.MathUtils.smoothstep(progress, 0.48, 0.92) : 0;
      // Perception is an overlay: physical surfaces remain opaque in every stage.
      concrete.transparent = false;
      concrete.opacity = 1;
      concrete.depthWrite = true;
      roof.transparent = false;
      roof.opacity = 1;
      roof.depthWrite = true;
      facadeGlass.opacity = 0.78;
      facadeGlass.depthWrite = true;
      grass.transparent = false;
      grass.opacity = 1;
      grass.depthWrite = true;
      const cloudMaterial = pointCloud.material as THREE.PointsMaterial;
      const display=sensorViewRef.current;
      cloudMaterial.opacity = display==="auto" ? 0.05 + perceptionReveal * 0.32 : .62;
      const beamMaterial = beams.material as THREE.LineBasicMaterial;
      beamMaterial.opacity = display==="auto" ? 0.02 + perceptionReveal * 0.10 : .24;

      if (humanoid) {
        humanoid.root.visible = !introMode.current && slamActive && introScene === 3;
        const elapsed = start ? (now - start) / 1000 : (now - ambientStart) / 1000;
        const chapterAttention = (activeChapter - 2) * 0.08;
        const greeting = introScene === 3;
        element.dataset.humanoidGreeting = greeting ? "true" : "false";
        if (humanoid.root.visible) animateICub(humanoid, elapsed, motionAllowed ? pointerX * 0.65 + chapterAttention : 0, greeting);
        const head = humanoid.joints.get("neck_yaw")?.node;
        element.dataset.humanoidPosition = humanoid.root.position.toArray().map((value) => value.toFixed(2)).join(",");
        element.dataset.humanoidYaw = humanoid.root.rotation.y.toFixed(3);
        element.dataset.humanoidAttention = head?.quaternion.toArray().map((value) => value.toFixed(3)).join(",") ?? "untracked";
      }
      if (mobileRig) {
        robot.visible = !introMode.current && slamActive && introScene !== 3;
        const seconds = motionAllowed ? (now - ambientStart) / 1000 : 0;
        let yaw = 0;
        let moving = false;
        if (slamActive && slamPose) {
          const pose = physicalPose ?? slamPose;
          const world = mapToScene(pose.x,pose.y);
          robotTarget.set(world.x,0.04,world.z);
          yaw = -pose.a;
          moving = true;
        } else {
          const chapters = [[3.8, 2.4], [2.4, -1.6], [-2.4, 1.8], [3.2, -2.2], [-3.6, 0.4]];
          const waypoint = chapters[activeChapter] ?? chapters[0];
          robotTarget.set(waypoint[0], 0, waypoint[1]);
          moving = robot.position.distanceTo(robotTarget) > 0.08;
          yaw = moving ? -Math.atan2(robotTarget.x - robot.position.x, robotTarget.z - robot.position.z) : robot.rotation.y;
        }
        if(showSlamLab&&physicalPose&&!mobilePoseInitialized){robot.position.copy(robotTarget);mobilePoseInitialized=true;}
        else robot.position.lerp(robotTarget, 1 - Math.exp(-(slamActive ? 12 : 3.4) * dt));
        element.dataset.turtlebotPosition = [robot.position.x, robot.position.y, robot.position.z].map((v) => v.toFixed(2)).join(",");
        robotEuler.set(0, yaw, 0);
        robotQuaternion.setFromEuler(robotEuler);
        robot.quaternion.slerp(robotQuaternion, 1 - Math.exp(-(slamActive ? 12 : 3.4) * dt));
        if (robot.visible) animateTurtlebot3(mobileRig, seconds, moving, slamActive ? wheelAngles : undefined);
      }

      const automaticOverlay=progress>=.43||pilotRef.current;
      pointCloud.visible = introMode.current && (display==="points"||display==="scan"||(display==="auto"&&automaticOverlay));
      beams.visible = introMode.current && (display==="scan"||(display==="auto"&&automaticOverlay));
      element.dataset.sensorView=display;
      element.dataset.pointCloudVisible=String(pointCloud.visible);
      element.dataset.scanRaysVisible=String(beams.visible);
      // Sensor sampling runs independently of display visibility.
      if (!introMode.current && ambientDroneFlying && motionAllowed) spinRotors(now, 1);
      else if (!introMode.current) rotorLastFrame = 0;

      origin.set(0, 0.24, 0).applyQuaternion(drone.quaternion).add(drone.position);
      scene.updateMatrixWorld(true);
      if (introMode.current && modelReady && now - lastScan > (reducedResolution?Math.max(250,Math.min(1500,frameMs*2)):100) && (motionAllowed || pointCount === 0)) {
        lastScan = now;
        scanNumber++;
        const scanSurfaces=surfaces.filter(surface=>{for(let node:THREE.Object3D|null=surface;node;node=node.parent)if(!node.visible)return false;return true;});
        const scanStart=performance.now();
        // Broad-phase bounds are computed once per geometry and transformed once per scan.
        // The narrow phase remains the original triangle raycast, not an approximate box hit.
        const boundedSurfaces=scanSurfaces.map(surface=>{
          if(!surface.geometry.boundingBox)surface.geometry.computeBoundingBox();
          let bounds=scanBounds.get(surface);if(!bounds){bounds=new THREE.Box3();scanBounds.set(surface,bounds);}
          bounds.copy(surface.geometry.boundingBox!).applyMatrix4(surface.matrixWorld);
          return {surface,bounds};
        });
        for (let index = 0; index < beamsPerScan; index += 1) {
          // Interleaved downward channels with rotating azimuth, not a certified hardware model.
          const angle = (Math.floor(index/scanChannels)*scanChannels+index%scanChannels)*Math.PI*2/beamsPerScan + scanNumber*.381966;
          const spread = [0.18,.42,.75,1.15][index%scanChannels];
          direction.set(Math.cos(angle) * spread, -1, Math.sin(angle) * spread).normalize().applyQuaternion(drone.quaternion);
          raycaster.set(origin, direction);
          const candidates:{surface:THREE.Mesh;distance:number}[]=[];
          for(const {surface,bounds} of boundedSurfaces){
            const intersection=raycaster.ray.intersectBox(bounds,scanBoxHit);
            if(intersection){const distance=bounds.containsPoint(origin)?0:origin.distanceTo(intersection);if(distance<=AERIAL_SENSOR_RANGE)candidates.push({surface,distance});}
          }
          candidates.sort((a,b)=>a.distance-b.distance);
          let nearest:THREE.Intersection|undefined;
          for(const candidate of candidates){if(nearest&&candidate.distance>nearest.distance)break;
            const hit=raycaster.intersectObject(candidate.surface,false)[0];if(hit&&(!nearest||hit.distance<nearest.distance))nearest=hit;
          }
          if (nearest) architectureHits += 1;
          const point = nearest?.point ?? raycaster.ray.intersectPlane(groundPlane, hitPoint);
          if (!point || origin.distanceTo(point) > AERIAL_SENSOR_RANGE || origin.distanceTo(point)<.12) {
            missedReturns++;
            rayData.set([origin.x,origin.y,origin.z,origin.x,origin.y,origin.z], index*6);
            continue;
          }
          const measuredRange=THREE.MathUtils.clamp(origin.distanceTo(point)+rangeNoise(),.12,AERIAL_SENSOR_RANGE);
          measuredPoint.copy(origin).addScaledVector(direction,measuredRange);
          rayData.set([origin.x,origin.y,origin.z,measuredPoint.x,measuredPoint.y,measuredPoint.z],index*6);
          pointPositions.set([measuredPoint.x,measuredPoint.y,measuredPoint.z],pointCursor*3);
          pointColor.setHSL(.56-.36*THREE.MathUtils.clamp(measuredPoint.y/18,0,1),.43,.57);
          pointColors.set([pointColor.r,pointColor.g,pointColor.b],pointCursor*3);
          pointCursor=(pointCursor+1)%maxPoints;
          pointCount=Math.min(maxPoints,pointCount+1);
        }
        pointGeometry.attributes.position.needsUpdate = true;
        pointGeometry.attributes.color.needsUpdate = true;
        pointGeometry.setDrawRange(0, pointCount);
        element.dataset.pointCloudSamples = String(pointCount);
        element.dataset.architectureHits = String(architectureHits);
        element.dataset.lidarMissedReturns=String(missedReturns);
        element.dataset.lidarScanCount=String(scanNumber);
        element.dataset.lidarComputeMs=(performance.now()-scanStart).toFixed(1);
        rayGeometry.attributes.position.needsUpdate = true;
      }
      if (introMode.current && pilotRef.current) {
        const mode=cameraRef.current;
        if(mode!==lastManualCameraMode){
          // Start orbit/free views at the current azimuth instead of jumping to a preset angle.
          const dx=camera.position.x-drone.position.x,dz=camera.position.z-drone.position.z;
          if(Math.hypot(dx,dz)>.25){
            if(mode==="orbit")pilotOrbit=Math.atan2(dz,dx);
            if(mode==="free"){
              freeOrbit.current.yaw=Math.atan2(dz,dx);
              freeOrbit.current.pitch=THREE.MathUtils.clamp(Math.atan2(camera.position.y-drone.position.y,Math.hypot(dx,dz)),.1,1.4);
            }
          }
          lastManualCameraMode=mode;
        }
        if(mode==="orbit")pilotOrbit+=dt*.28;
        else if(mode==="front")pilotOrbit=-pilotYaw-Math.PI/2;
        else if(mode==="left")pilotOrbit=Math.PI-pilotYaw;
        else if(mode==="right")pilotOrbit=-pilotYaw;
        else if(mode==="free")pilotOrbit=freeOrbit.current.yaw;
        else pilotOrbit=Math.PI/2-pilotYaw;
        if((mode==="campus"||mode==="oblique")&&mappedReady){
          // PR22 audit: the oblique campus occupied only 36.2% of screen width.
          // On wide screens use a closer view; retain conservative portrait framing.
          const inspectionFactor=THREE.MathUtils.lerp(.95,.72,THREE.MathUtils.smoothstep(camera.aspect,.8,1.45));
          const distance=campusFrameDistance(campusOverviewRadius,camera.fov,camera.aspect)*(mode==="oblique"?inspectionFactor:1);
          const requiredFar=distance+campusOverviewRadius*3;
          if(camera.far<requiredFar){camera.far=requiredFar;camera.updateProjectionMatrix();}
          if(mode==="oblique"){
            // East-southeast looking toward the courtyard and western connector.
            // This reproducible inspection view is not a calibrated photo pose.
            const elevation=THREE.MathUtils.degToRad(26),azimuth=THREE.MathUtils.degToRad(20);
            cameraGoal.set(campusOverview.x+distance*Math.cos(elevation)*Math.cos(azimuth),campusOverview.y+distance*Math.sin(elevation),campusOverview.z+distance*Math.cos(elevation)*Math.sin(azimuth));
            // Rise clear of the roof before a long horizontal transition.
            if(camera.position.y<campusFramingBounds.max.y+5)cameraGoal.set(camera.position.x,campusFramingBounds.max.y+8,camera.position.z);
          }else cameraGoal.set(campusOverview.x,campusOverview.y+distance,campusOverview.z+.01);
        }else if(mode==="top"||mode==="campus"||mode==="oblique")cameraGoal.set(drone.position.x,drone.position.y+Math.max(15,mappedReady?flightLimit*.85:15),drone.position.z+.01);
        else if(mode==="onboard")cameraGoal.set(drone.position.x,drone.position.y+.35,drone.position.z);
        else {
          const pitch=mode==="free"?freeOrbit.current.pitch:0.42;
          const radius=mode==="third"?4.5:8;
          cameraGoal.set(drone.position.x+Math.cos(pilotOrbit)*radius*Math.cos(pitch),drone.position.y+radius*Math.sin(pitch),drone.position.z+Math.sin(pilotOrbit)*radius*Math.cos(pitch));
        }
        // Independent, frame-rate-adjusted damping for the virtual gimbal and eye.
        // Existing swept collision checks still constrain the final camera position.
        if(cameraClear(cameraGoal))camera.position.lerp(cameraGoal,1-Math.exp(-(mode==="onboard"?7:3.5)*dt));
        if(mode==="onboard")cinematicLook.set(drone.position.x-Math.sin(pilotYaw)*10,drone.position.y-.8,drone.position.z-Math.cos(pilotYaw)*10);
        else if((mode==="campus"||mode==="oblique")&&mappedReady)cinematicLook.copy(campusOverview);
        else cinematicLook.copy(drone.position);
        previousAim.copy(camera.quaternion);
        if(camera.position.distanceToSquared(cinematicLook)>.0001){
          camera.lookAt(cinematicLook);
          camera.quaternion.slerp(previousAim,Math.exp(-(mode==="onboard"?9:5)*dt));
        }
        cinematicTarget.copy(cinematicLook);
        element.dataset.flightCamera=mappedReady&&mode==="campus"?"campus-overview":mappedReady&&mode==="oblique"?"campus-oblique":mode;
        element.closest(".pg-campus-flight")?.setAttribute("data-camera-composition",mappedReady&&mode==="campus"?"campus-overview":mappedReady&&mode==="oblique"?"campus-oblique":"aircraft-follow");
        element.dataset.inspectionSettled=String(mode==="oblique"&&mappedReady&&camera.position.distanceTo(cameraGoal)<.35&&camera.position.y>campusFramingBounds.max.y+8);
        element.dataset.flightControl="manual";
      } else if (introMode.current) {
        lastManualCameraMode="";
        // Follow the takeoff and landing, but during the survey use a wide
        // aerial composition derived from the actual mapped bounds and aspect.
        const blend=mappedReady?campusOverviewWeight(progress):0;
        const opening=1-THREE.MathUtils.smootherstep(progress,.025,.13);
        // Track the aircraft's slew-limited heading rather than the instantaneous
        // velocity (which can reverse when braking). Avoid zero-vector lerp at 180°.
        cameraYaw=slewHeading(cameraYaw,flightDynamics.commandYaw,.42*dt);
        nextDirection.set(Math.sin(cameraYaw),0,Math.cos(cameraYaw));
        cameraHeading.copy(nextDirection);
        const chaseDistance=THREE.MathUtils.lerp(5.2,3.8,opening);
        const chaseHeight=THREE.MathUtils.lerp(2.2,1.35,opening);
        const sideOffset=THREE.MathUtils.lerp(1.6,1.15,opening);
        cameraGoal.set(drone.position.x+cameraHeading.x*chaseDistance+cameraHeading.z*sideOffset,drone.position.y+chaseHeight,drone.position.z+cameraHeading.z*chaseDistance-cameraHeading.x*sideOffset);
        cinematicLook.set(drone.position.x,drone.position.y+THREE.MathUtils.lerp(-.45,.18,opening),drone.position.z);
        if(!cameraInitialized&&modelReady&&cameraClear(cameraGoal)){camera.position.copy(cameraGoal);cinematicTarget.copy(cinematicLook);}
        if(blend>0){
          const distance=campusFrameDistance(campusOverviewRadius,camera.fov,camera.aspect);
          // Portrait screens require a much higher eye position than desktop.
          const requiredFar=distance+campusOverviewRadius*3;
          if(camera.far<requiredFar){camera.far=requiredFar;camera.updateProjectionMatrix();}
          const angle=-Math.PI*.32+progress*Math.PI*.46;
          const eye=new THREE.Vector3(campusOverview.x+Math.cos(angle)*distance*.65,campusOverview.y+distance*Math.sqrt(1-.65**2),campusOverview.z+Math.sin(angle)*distance*.65);
          cameraGoal.lerp(eye,blend);
          cinematicLook.lerp(campusOverview,blend);
        }
        if(cameraClear(cameraGoal))camera.position.lerp(cameraGoal,1-Math.exp(-1.85*dt));
        cinematicTarget.lerp(cinematicLook,1-Math.exp(-3*dt));
        previousAim.copy(camera.quaternion);
        camera.lookAt(cinematicTarget);
        camera.quaternion.slerp(previousAim,Math.exp(-5*dt));
        element.dataset.flightCamera=blend>.98?"campus-overview":"cinematic-follow";
        element.dataset.overviewBlend=blend.toFixed(3);
        element.parentElement?.setAttribute("data-camera-composition",blend>.98?"campus-overview":"aircraft-follow");
      } else if (slamActive && introScene === 3 && humanoid) {
        element.dataset.storyScene = "humanoid";
        element.dataset.cameraSubject = "humanoid";
        cameraGoal.set(humanoid.root.position.x + 3.2, 2.7, humanoid.root.position.z + 4.7);
        camera.position.lerp(cameraGoal, 1 - Math.exp(-4 * dt));
        cinematicLook.set(humanoid.root.position.x,1.05,humanoid.root.position.z);
        cinematicTarget.lerp(cinematicLook,1-Math.exp(-3.2*dt));camera.lookAt(cinematicTarget);
        sun.intensity = 1.85;
      } else if (slamActive && mobileRig) {
        element.dataset.storyScene = "slam";
        element.dataset.cameraSubject = "turtlebot3";
        const heading=physicalPose?.a ?? 0;
        if(slamCameraMode==="orbit")orbitAngle+=dt*0.48;
        else if(slamCameraMode==="follow"||slamCameraMode==="rear")orbitAngle=heading+Math.PI;
        else if(slamCameraMode==="front")orbitAngle=heading;
        else if(slamCameraMode==="left")orbitAngle=heading-Math.PI/2;
        else if(slamCameraMode==="right")orbitAngle=heading+Math.PI/2;
        if(slamCameraMode==="top")cameraGoal.set(robot.position.x,10.5,robot.position.z+0.01);
        else {
          const pitch=slamCameraMode==="free"?orbitPitch:0.52;
          const radius=slamCameraMode==="follow"||slamCameraMode==="rear"?3.5:4.2;
          cameraGoal.set(robot.position.x+Math.cos(orbitAngle)*Math.cos(pitch)*radius,0.7+Math.sin(pitch)*radius,robot.position.z+Math.sin(orbitAngle)*Math.cos(pitch)*radius);
        }
        // Keep the eye above the courtyard facade when traversing the north side.
        if(cameraGoal.z < -2.35) cameraGoal.y=Math.max(cameraGoal.y,3.8);
        if(cameraClear(cameraGoal))camera.position.lerp(cameraGoal, 1 - Math.exp(-3.4 * dt));
        else {
          // Keep the robot visible from above if an architectural wall blocks the requested orbit.
          cameraGoal.set(robot.position.x,12,robot.position.z+.01);
          if(cameraClear(cameraGoal))camera.position.lerp(cameraGoal,1-Math.exp(-3.4*dt));
        }
        cinematicLook.set(robot.position.x,.5,robot.position.z);
        cinematicTarget.lerp(cinematicLook,1-Math.exp(-5*dt));camera.lookAt(cinematicTarget);
        element.dataset.slamCamera=slamCameraMode;
        sun.intensity = 1.85;
      } else {
        element.dataset.storyScene = "homepage";
        element.dataset.cameraSubject = "campus";
        const perspective = (activeChapter - 2) * 0.22;
        cameraGoal.set(perspective, 3.8, 11);
        camera.position.lerp(cameraGoal, 0.025);
        camera.lookAt((activeChapter - 2) * 0.066, 1.3 + Math.sin(activeChapter * 0.7) * 0.05, 0);
        sun.intensity = 1.85;
      }
      sky.position.copy(camera.position);sky.scale.setScalar(Math.max(100,camera.far*.85));
      scene.updateMatrixWorld(true);
      let droneCollision = "none";
      if (drone.visible && droneLocalBounds) {
        droneBounds.copy(droneLocalBounds).applyMatrix4(drone.matrixWorld);
        droneCollision = obstacles.find((obstacle) => intersectsObstacle(droneBounds,obstacle))?.name ?? "none";
      }
      if (cameraInitialized) {
        const candidate = cameraCandidate.copy(camera.position);
        const steps = Math.max(1, Math.ceil(previousCamera.distanceTo(candidate) / 0.12));
        for (let step = 1; step <= steps; step += 1) {
          cameraSample.lerpVectors(previousCamera, candidate, step / steps);
          if (!cameraClear(cameraSample)) { camera.position.lerpVectors(previousCamera, candidate, (step - 1) / steps); break; }
        }
      }
      if (!cameraClear(camera.position)) camera.position.set(0, 4.5, 9.5);
      previousCamera.copy(camera.position);
      cameraInitialized = true;
      cameraProbe.center.copy(camera.position);
      const cameraCollision = obstacles.find((obstacle) => cameraIntersectsObstacle(cameraProbe,obstacle))?.name ?? "none";
      if (droneCollision !== "none" || cameraCollision !== "none") collisionFrames += 1;
      element.dataset.droneCollision = droneCollision;
      element.dataset.cameraCollision = cameraCollision;
      element.dataset.collisionFrames = String(collisionFrames);
      renderer.shadowMap.needsUpdate = renderer.shadowMap.enabled&&now-lastShadowUpdate>=(reducedResolution?4000:100);
      if(renderer.shadowMap.needsUpdate)lastShadowUpdate=now;
      if(introMode.current&&mappedReady&&(element.dataset.flightCamera==="campus-overview"||element.dataset.flightCamera==="campus-oblique")){
        camera.updateMatrixWorld(true);
        let maxX=0,maxY=0,allInFront=true;
        for(const x of [campusFramingBounds.min.x,campusFramingBounds.max.x])
          for(const y of [campusFramingBounds.min.y,campusFramingBounds.max.y])
            for(const z of [campusFramingBounds.min.z,campusFramingBounds.max.z]){
              projectedCorner.set(x,y,z).project(camera);
              maxX=Math.max(maxX,Math.abs(projectedCorner.x));maxY=Math.max(maxY,Math.abs(projectedCorner.y));
              allInFront=allInFront&&projectedCorner.z>=-1&&projectedCorner.z<=1;
            }
        element.dataset.campusFrameX=maxX.toFixed(3);
        element.dataset.campusFrameY=maxY.toFixed(3);
        element.dataset.campusFullyFramed=String(allInFront&&maxX<.95&&maxY<.95);
      }else element.dataset.campusFullyFramed="false";
      const renderStart=performance.now();
      renderer.render(scene, camera);
      element.dataset.renderSubmitMs=(performance.now()-renderStart).toFixed(1);
      element.dispatchEvent(new CustomEvent('pg-rendered-frame',{bubbles:true}));
      element.dataset.frameMs = frameMs.toFixed(1);
      if(now-lastMetricsUpdate>=1000){
        lastMetricsUpdate=now;
        const samples=Array.from(frameHistory.subarray(0,frameHistoryCount)).sort((a,b)=>a-b);
        element.dataset.frameMedianMs=samples[Math.floor((samples.length-1)*.5)].toFixed(1);
        element.dataset.frameP95Ms=samples[Math.floor((samples.length-1)*.95)].toFixed(1);
        element.dataset.slowFrameFraction=(samples.filter(t=>t>50).length/samples.length).toFixed(3);
        element.dataset.drawCalls=String(renderer.info.render.calls);
        element.dataset.triangles=String(renderer.info.render.triangles);
      }
      if (introMode.current && !pilotRef.current && surveyIndex >= surveyRoute.length && !completed) { completed = true; finish.current(); }
      if (document.visibilityState === "visible" && (motionAllowed || !modelReady)) frame = requestAnimationFrame(draw);
    };

    refreshStatic = () => { if (!motionAllowed && document.visibilityState === "visible" && !frame) frame = requestAnimationFrame(draw); };
    frame = requestAnimationFrame(draw);
    document.addEventListener("visibilitychange", resume);
    return () => {
      disposed = true;
      captureInspection.current=null;
      footprintAbort.abort();
      window.clearTimeout(fallbackTimer);
      window.clearTimeout(humanoidFallbackTimer);
      window.clearTimeout(mobileFallbackTimer);
      window.clearTimeout(stagedMobileTimer);
      window.clearTimeout(stagedHumanoidTimer);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pg-slam-pose", poseListener);
      window.removeEventListener("pg-slam-sensor",sensorListener);
      window.removeEventListener("pg-slam-motion",motionListener);
      window.removeEventListener("pg-slam-wheels", wheelsListener);
      window.removeEventListener("keydown",keyDown);
      window.removeEventListener("keyup",keyUp);
      window.removeEventListener("blur",clearFlightKeys);
      window.removeEventListener("pg-slam-state", stateListener);
      window.removeEventListener("pg-slam-camera",cameraModeListener);
      window.removeEventListener("pg-slam-camera-rotate",cameraRotateListener);
      window.removeEventListener("pg-intro-stage", sceneListener);
      document.removeEventListener("visibilitychange", resume);
      motionPreference.removeEventListener("change", motionChange);
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      chapterObserver.disconnect();
      const materials = new Set<THREE.Material>();
      const geometries = new Set<THREE.BufferGeometry>();
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.Points || object instanceof THREE.LineSegments) {
          geometries.add(object.geometry);
          (Array.isArray(object.material) ? object.material : [object.material]).forEach((mat) => materials.add(mat));
        }
      });
      geometries.forEach((geometry) => geometry.dispose());
      materials.forEach((mat) => {
        for (const value of Object.values(mat)) if (value instanceof THREE.Texture) value.dispose();
        mat.dispose();
      });
      environmentTexture?.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [enabled]);

  return (
    <div
      className={enabled ? (intro ? "pg-campus-flight" : "pg-campus-flight--story") : "pg-campus-flight--idle"}
      aria-hidden={intro ? "false" : "true"}
    >
      <div className="pg-campus-render" ref={host} />
      <div className="pg-campus-caption" hidden={pilot&&!showFlightStory}>
        <span ref={storyMarker}>01 / THE BEGINNING</span>
        <strong ref={storyTitle}>Hello. I&apos;m Panagiota.</strong>
        <p ref={storyText} aria-live="polite">{"And this… is my world. Instead of asking you to read about me, I'd like to take you on a little journey. This is Democritus University of Thrace, in Xanthi, Greece, where I studied Electrical and Computer Engineering from 2020 to 2026."}</p>
        <small>ECE buildings A &amp; B · mapped footprint, estimated elevations · simulated 6-DOF flight and LiDAR</small>
      </div>
      {intro && pilot && !showFlightStory && <div className="pg-flight-location"><strong>DUTH · ECE campus</strong><small>Illustrative reconstruction · simulated flight</small></div>}
      {intro && <dialog ref={referenceDialog} aria-labelledby="campus-reference-title" onClose={()=>flightKeys.current.clear()} style={{width:"min(92vw, 900px)",maxHeight:"86dvh",overflow:"auto",background:"#f5f4ef",color:"#222",border:"1px solid #aaa",borderRadius:8,padding:20}}>
        <button type="button" onClick={()=>referenceDialog.current?.close()} style={{float:"right"}}>Return to simulation</button>
        <h2 id="campus-reference-title">Electrical and Computer Engineering · Xanthi</h2>
        <p>Original photographic reference of the ECE department in its campus context, not AI-generated. The interactive 3D environment is an approximate reconstruction, not a measured digital twin.</p>
        <p>Building A (north): teaching rooms, amphitheatres and secretariat — 6,606.43 m². Building B (south): offices and student workspaces — 5,119.71 m². Both are described as two-storey buildings by the department; model heights are estimated. <a href="https://www.ee.duth.gr/en/the-department/facilities/" target="_blank" rel="noreferrer">Official facilities description</a> · <a href="https://www.ee.duth.gr/wp-content/uploads/diataksi_ktiriwn_tmimatos.jpg" target="_blank" rel="noreferrer">Official site plan</a> · <a href="https://repo.lib.duth.gr/jspui/bitstream/123456789/16186/1/ZourmpanosD_2019.pdf#page=41" target="_blank" rel="noreferrer">2019 aerial reference, Fig. 3.2</a>.</p>
        <figure style={{margin:"16px 0"}}>
          <Image src={photoSrc} alt="Kimmeria campus aerial photograph, with Electrical and Computer Engineering in the right background" width={3829} height={1934} unoptimized style={{width:"100%",height:"auto"}} />
          <figcaption>Gepsimos, September 2026 · <a href="https://commons.wikimedia.org/wiki/File:Democritus_University_of_Thrace_buildings_in_Xanthi.jpg" target="_blank" rel="noreferrer">Original photograph</a> · <a href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noreferrer">CC0 1.0</a></figcaption>
        </figure>
        <h3>Official campus site arrangement</h3>
        <p>Building A (6,606.43 m²) houses teaching spaces and administration; Building B (5,119.71 m²) contains offices and laboratories. These are reported floor areas, not footprint measurements. The department wiki identifies ground level, first and second floors, and a western elevated passage. Floor heights and exact window locations are estimated.</p>
        <p><a href="https://www.ee.duth.gr/wp-content/uploads/diataksi_ktiriwn_tmimatos.jpg" target="_blank" rel="noreferrer">View the official A/B campus arrangement drawing ↗</a> · <a href="https://www.ee.duth.gr/en/the-department/facilities/" target="_blank" rel="noreferrer">Department facilities ↗</a> · <a href="https://www.ee.duth.gr/wp-content/uploads/HMMY-2021-22.pdf" target="_blank" rel="noreferrer">2021–22 study guide ↗</a></p>
        <h3>Mapped building footprint</h3>
        <MappedEceView />
        <p>Original OpenStreetMap polygon projected into a local metric frame. Building heights and facade details are not derived from this data. Parked cars, entrance details and vegetation motion are illustrative visual context, excluded from the experimental sensor and collision model.</p>
        <p>Optional CC0 photographic PBR materials: <a href="https://polyhaven.com/a/asphalt_02" target="_blank" rel="noreferrer">Asphalt 02</a> (Rob Tuytel) and <a href="https://polyhaven.com/a/concrete_pavement_02" target="_blank" rel="noreferrer">Concrete Pavement 02</a>, Poly Haven. These are generic materials, not photographs of DUTH surfaces.</p>
        <p>Optional surrounding ground imagery: © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium. <a href="https://esa-worldcover.org/en/data-access" target="_blank" rel="noreferrer">Annual RGB composite</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>. Approximately 10 m source resolution; faded and color-rendered for visual context, not a current survey.</p>
        <figure style={{margin:"16px 0"}}>
          <Image src={(process.env.GITHUB_ACTIONS==="true"?"/pp":"")+"/media/duth-ece-footprint.svg"} alt="North-up plan of the actual mapped Electrical and Computer Engineering building footprint with a ten metre scale bar" width={720} height={410} unoptimized loading="lazy" style={{width:"100%",height:"auto"}} />
          <figcaption>© <a href="https://www.openstreetmap.org/way/468190902" target="_blank" rel="noreferrer">OpenStreetMap contributors</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">ODbL 1.0</a> · <a href={(process.env.GITHUB_ACTIONS==="true"?"/pp":"")+"/media/duth-ece-footprint.geojson"} download>Source GeoJSON</a></figcaption>
        </figure>
        <p><a href="https://www.ee.duth.gr/en/the-department/facilities/" target="_blank" rel="noreferrer">Official ECE facilities and building layouts</a></p>
      </dialog>}
      {intro && flightReady && pilot && flightCamera==="oblique" && <aside className="pg-flight-console pg-flight-inspection" aria-label="Campus inspection controls">
        <small>ECE · aerial inspection · simulated geometry</small>
        <button type="button" onClick={()=>captureInspection.current?.()}>Export clear aerial PNG</button>
        {captureStatus&&<small role="status">{captureStatus}</small>}
        <button type="button" onClick={()=>{flightKeys.current.clear();referenceDialog.current?.showModal();}}>Environment references</button>
        <button type="button" onClick={viewCampus}>ECE buildings A &amp; B · overhead view</button>
        <button type="button" onClick={()=>chooseFlightCamera("follow")}>Return to drone controls</button>
        <button type="button" onClick={()=>{flightKeys.current.clear();pilotRef.current=false;setPilot(false);selectSensorView("auto");}}>Resume autonomous survey</button>
      </aside>}
      {intro && flightReady && !(pilot&&flightCamera==="oblique") && <aside className="pg-flight-console" aria-label="Drone flight controls">
        <button type="button" onClick={()=>{flightKeys.current.clear();referenceDialog.current?.showModal();}}>Environment references</button>
        <details className="pg-flight-telemetry"><summary>Live flight telemetry</summary><span className="pg-flight-readout" aria-live="off">{flightHud}</span><button type="button" onClick={exportFlightLog} disabled={!hasFlightLog}>Export flight CSV ↓</button><small>Simulated measurements · approx. 4 Hz display samples · Y-up frame · pitch X, yaw Y, roll Z · latest 7,200 samples.</small></details>
        <div className="pg-flight-sensor" role="group" aria-label="Sensor display">
          <span>DISPLAY</span>
          <div className="pg-flight-views">
            {([["auto","Auto"],["camera","Camera"],["points","Points"],["scan","Scan"]] as const).map(([view,label])=><button type="button" key={view} aria-pressed={sensorView===view} onClick={()=>selectSensorView(view)}>{label}</button>)}
          </div>
          <small>{sensorView==="camera"?"Scene only · sampling continues":sensorView==="points"?"Synthetic LiDAR returns · height-coloured":sensorView==="scan"?"Synthetic returns and measurement rays":"Overlays follow the flight sequence"}</small>
        </div>
        <button type="button" aria-pressed={pilot&&flightCamera==="campus"} onClick={viewCampus}>ECE buildings A &amp; B · overhead view</button>
        <button type="button" aria-pressed={pilot&&flightCamera==="oblique"} onClick={viewOblique}>ECE · oblique aerial view</button>
        {!pilot ? <button type="button" onClick={takeControl}>Explore campus · Fly the drone</button> : <>
          <strong>MANUAL FLIGHT</strong><span className="pg-flight-readout" aria-live="off">{flightHud}</span>
          <button type="button" aria-pressed={showFlightStory} onClick={()=>setShowFlightStory(value=>!value)}>{showFlightStory?"Hide story":"Show story"}</button>
          <button type="button" onClick={()=>{flightKeys.current.clear();pilotRef.current=false;setPilot(false);}}>Resume autonomous survey</button>
          <div className="pg-flight-views">{["follow","third","orbit","top","onboard","front","rear","left","right","free"].map(mode=><button type="button" key={mode} aria-pressed={flightCamera===mode} onClick={()=>chooseFlightCamera(mode)}>{mode[0].toUpperCase()+mode.slice(1)}</button>)}</div>
          {flightCamera==="free" && <button type="button" aria-label="Rotate drone camera with arrow keys or drag" onKeyDown={event=>{const delta:Record<string,[number,number]>={ArrowLeft:[-.15,0],ArrowRight:[.15,0],ArrowUp:[0,.12],ArrowDown:[0,-.12]};if(!delta[event.key])return;event.preventDefault();event.stopPropagation();freeOrbit.current.yaw+=delta[event.key][0];freeOrbit.current.pitch=THREE.MathUtils.clamp(freeOrbit.current.pitch+delta[event.key][1],.1,1.4);}} onPointerDown={event=>{event.currentTarget.setPointerCapture(event.pointerId);orbitDrag.current={x:event.clientX,y:event.clientY};}} onPointerMove={event=>{if(!orbitDrag.current)return;freeOrbit.current.yaw+=(event.clientX-orbitDrag.current.x)*.012;freeOrbit.current.pitch=THREE.MathUtils.clamp(freeOrbit.current.pitch+(event.clientY-orbitDrag.current.y)*.008,.1,1.4);orbitDrag.current={x:event.clientX,y:event.clientY};}} onPointerUp={()=>{orbitDrag.current=null;}} onPointerCancel={()=>{orbitDrag.current=null;}} onLostPointerCapture={()=>{orbitDrag.current=null;}}>Rotate camera ↔</button>}
          <div className="pg-flight-pad">{[["w","Forward"],["a","Left"],["s","Back"],["d","Right"],["e","Ascend"],["q","Descend"],["arrowleft","Yaw left"],["arrowright","Yaw right"],[" ","Brake"]].map(([key,label])=><button type="button" key={key} onPointerDown={event=>{event.currentTarget.setPointerCapture(event.pointerId);flightKeys.current.add(key);}} onPointerUp={()=>flightKeys.current.delete(key)} onPointerCancel={()=>flightKeys.current.delete(key)} onLostPointerCapture={()=>flightKeys.current.delete(key)}>{label}</button>)}</div>
          <small>WASD · Q/E altitude · ←/→ yaw · Space brake</small>
          <button type="button" onClick={()=>{flightKeys.current.clear();finish.current();}}>Continue to courtyard SLAM ↗</button>
        </>}
      </aside>}
      {intro && (
        <button ref={skipButton} className="pg-flight-skip" type="button" onClick={onSkip}>
          Skip intro <span aria-hidden="true">↗</span>
        </button>
      )}
    </div>
  );
}
