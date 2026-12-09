"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {localizedPortfolioTopic} from "@/lib/portfolioGuide";
import * as THREE from "three";
import {loadICub,type ICubRig} from "@/lib/icubModel";
import {companionPose,stepCompanion,type CompanionAction} from "@/lib/companionMotion";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

type EyeRig = { eye: THREE.Group; iris: THREE.Group; lid: THREE.Mesh; side: number };

function makeCompanion() {
  const root = new THREE.Group();
  const shell = new THREE.MeshPhysicalMaterial({ color: 0xe7e8e3, metalness: 0.04, roughness: 0.37, clearcoat: 0.22, clearcoatRoughness: 0.22 });
  const trim = new THREE.MeshPhysicalMaterial({ color: 0x34383b, metalness: 0.7, roughness: 0.42, clearcoat: 0.08 });
  const ceramic = new THREE.MeshPhysicalMaterial({ color: 0xf8f8f2, metalness: 0.02, roughness: 0.28, clearcoat: 0.34 });
  const irisMaterial = new THREE.MeshPhysicalMaterial({ color: 0x418c8b, metalness: 0.2, roughness: 0.19, clearcoat: 1 });
  const pupilMaterial = new THREE.MeshBasicMaterial({ color: 0x101b20 });
  const glintMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const lightMaterial = new THREE.MeshStandardMaterial({ color: 0xb6e5dc, emissive: 0x4d9c8b, emissiveIntensity: 0.12, metalness: 0.35, roughness: 0.28 });
  const box = (parent: THREE.Object3D, size: [number, number, number], at: [number, number, number], material: THREE.Material, bevel = 0.1) => {
    const geometry = new RoundedBoxGeometry(...size, 5, bevel);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...at);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const sphere = (parent: THREE.Object3D, radius: number, at: [number, number, number], material: THREE.Material, scale: [number, number, number] = [1, 1, 1]) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 24), material);
    mesh.position.set(...at);
    mesh.scale.set(...scale);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  // Retained from the portfolio's original companion: a compact, friendly biped
  // with a softened shell, articulated limbs and an expressive face.
  sphere(root, 0.28, [0, 1.28, 0], shell, [0.92, 1.08, 0.55]);
  box(root, [0.32, 0.13, 0.22], [0, 0.98, 0], trim, 0.055);
  box(root, [0.3, 0.12, 0.22], [0, 0.86, 0], shell, 0.055);
  sphere(root, 0.084, [0, 1.28, 0.147], trim, [1,1,.24]);
  const core = sphere(root, 0.073, [0, 1.28, 0.163], lightMaterial, [1, 1, 0.3]);

  const head = new THREE.Group();
  head.position.set(0, 1.82, 0);
  root.add(head);
  sphere(head, 0.205, [0, 0, 0], shell, [1, 1.12, 0.92]);
  sphere(head, 0.16, [0, 0.01, 0.081], trim, [1, 0.7, 0.46]);
  const eyes: EyeRig[] = [];
  for (const side of [-1, 1]) {
    const eye = new THREE.Group();
    eye.position.set(side * 0.073, 0.026, 0.192);
    head.add(eye);
    sphere(eye, 0.043, [0, 0, 0], ceramic, [0.9, 1, 0.55]);
    const iris = new THREE.Group();
    iris.position.set(0, 0, 0.025);
    eye.add(iris);
    sphere(iris, 0.023, [0, 0, 0], irisMaterial, [0.92, 1, 0.44]);
    sphere(iris, 0.013, [0, 0, 0.008], pupilMaterial, [0.9, 1, 0.36]);
    sphere(iris, 0.0045, [-0.006, 0.008, 0.014], glintMaterial, [1, 1, 0.5]);
    // Curved shell-coloured eyelid, independent of the ocular assembly.
    const lid=new THREE.Mesh(new THREE.SphereGeometry(.049,24,16,0,Math.PI*2,0,Math.PI/2),shell);
    lid.scale.set(.98,1.05,1);lid.position.z=.006;lid.rotation.x=-Math.PI*.78;
    lid.visible=false;eye.add(lid);
    eyes.push({ eye, iris, lid, side });
  }
  for (const side of [-1, 1]) {
    sphere(head, 0.052, [side * 0.183, 0, 0], trim, [0.72, 0.9, 0.7]);
    sphere(head, 0.038, [side * 0.207, 0, 0], ceramic, [0.35, 0.92, 0.92]);
    sphere(head, 0.014, [side * 0.115, 0.019, 0.18], lightMaterial, [1, 1, 0.5]);
  }

  const shoulders: THREE.Group[] = [];
  const elbows: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.32, 1.48, 0);
    root.add(shoulder);
    sphere(shoulder, 0.09, [0, 0, 0], trim);
    box(shoulder, [0.145, 0.31, 0.15], [0, -0.18, 0], shell, 0.06);
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.35, 0);
    shoulder.add(elbow);
    sphere(elbow, 0.064, [0, 0, 0], trim);
    box(elbow, [0.13, 0.28, 0.135], [0, -0.15, 0], shell, 0.055);
    sphere(elbow, 0.045, [0, -0.303, 0], trim, [1,.75,1]);
    box(elbow,[.095,.105,.065],[0,-.375,.012],ceramic,.028);
    for(let digit=0;digit<4;digit++)box(elbow,[.018,.046,.039],[(digit-1.5)*.021,-.438,.016],ceramic,.008);
    box(elbow,[.024,.065,.044],[side*-.062,-.383,.018],ceramic,.01);
    shoulders.push(shoulder);
    elbows.push(elbow);
    sphere(root, 0.11, [side * 0.14, 0.82, 0], trim, [1, 0.9, 0.9]);
    box(root, [0.18, 0.34, 0.2], [side * 0.14, 0.62, 0], shell, 0.07);
    sphere(root, 0.09, [side * 0.14, 0.42, 0], trim, [1, 0.9, 0.9]);
    box(root, [0.16, 0.28, 0.18], [side * 0.14, 0.23, 0], shell, 0.06);
    box(root, [0.2, 0.09, 0.32], [side * 0.14, 0.065, 0.065], trim, 0.04);
  }
  return { root, head, eyes, shoulders, elbows, core };
}

function disposeScene(scene: THREE.Scene) {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  scene.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      geometries.add(object.geometry);
      (Array.isArray(object.material) ? object.material : [object.material]).forEach((material) => materials.add(material));
    }
  });
  geometries.forEach((geometry) => geometry.dispose());
  materials.forEach((material) => material.dispose());
}

export function PortfolioRobot() {
  const host = useRef<HTMLDivElement>(null);
  const [unavailable, setUnavailable] = useState(false);
  const waveRequest = useRef(0);
  const actionRequest=useRef<CompanionAction>("wave");
  const requestAction=(action:CompanionAction)=>{actionRequest.current=action;waveRequest.current+=1;};
  const [modelReady,setModelReady]=useState(false);
  const speaking = useRef(false);
  const speechBeat = useRef(0);
  const speechSession = useRef(0);
  const guideOpen = useRef(false);
  const [guide, setGuide] = useState(false);
  const [message, setMessage] = useState(0);
  const [question,setQuestion]=useState("");
  const [language,setLanguage]=useState<"en"|"el">("en");
  const [answer,setAnswer]=useState<ReturnType<typeof localizedPortfolioTopic>|undefined>(undefined);
  const [voice, setVoice] = useState(false);
  const guideButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (guide) closeButton.current?.focus(); }, [guide]);
  const messages = language==="el" ? [
    {title:"Γνώρισε την Παναγιώτα",body:"Καλώς ήρθες στο προσωπικό ερευνητικό portfolio της Παναγιώτας Γροσδούλη, Ηλεκτρολόγου Μηχανικού και Μηχανικού Υπολογιστών, αποφοίτου του ΔΠΘ το 2026."},
    {title:"Από τις σπουδές στην πράξη",body:"Το 2025 πραγματοποίησε πρακτική στη ρομποτική και την υπολογιστική όραση στην OZZIE Robotics."},
    {title:"Εξερεύνησε την έρευνα",body:"Η διπλωματική της αφορά την πρόβλεψη τροχιών ευάλωτων χρηστών του δρόμου σε έξυπνες διασταυρώσεις."},
    {title:"Επικοινωνία",body:"Επισκέψου τη σελίδα Contact για επιστημονική ή επαγγελματική συνεργασία."},
  ] : [
    { title: "Meet Panagiota", body: "Welcome to my world. Meet Panagiota Grosdouli, an Electrical and Computer Engineer who completed her five-year Integrated MEng at Democritus University of Thrace, known as DUTH, a public university in Greece, in 2026. Her passion is robotics and intelligent systems." },
    { title: "From university to industry", body: "Her journey began in Xanthi, where she studied electrical and computer engineering. In 2025, she brought her academic knowledge into industry during a robotics and computer vision internship at OZZIE Robotics. After completing her degree in 2026, she is building her career around intelligent systems, perception and robotics." },
    { title: "Explore her research", body: "Her diploma thesis is titled Trajectory Prediction of Vulnerable Road Users at Smart Intersections for Road Safety and Autonomous Driving Applications." },
    { title: "Connect", body: "Connect with Panagiota about robotics and intelligent systems through the Contact page." },
  ];
  function stopVoice() {
    speechSession.current += 1;
    speaking.current = false;
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setVoice(false);
  }
  function openGuide() {
    requestAction("wave");
    guideOpen.current = true;
    setGuide(true);
  }
  function closeGuide() {
    stopVoice();
    guideOpen.current = false;
    setGuide(false);
    guideButton.current?.focus();
  }
  function listen() {
    if (!("speechSynthesis" in window)) return;
    if (voice) { stopVoice(); return; }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(answer?.body??messages[message].body);
    utterance.lang = language==="el"?"el-GR":"en-US";
    utterance.rate = 0.92;
    const voices = window.speechSynthesis.getVoices();
    const matches=(v:SpeechSynthesisVoice)=>language==="el"?/^el/i.test(v.lang):/^en[-_]US/i.test(v.lang);
    const preferred = voices.find(v => matches(v) && /natural|premium|enhanced|neural/i.test(v.name)) ?? voices.find(matches);
    if (preferred) utterance.voice = preferred;
    const session = ++speechSession.current;
    utterance.onstart = () => { if (session === speechSession.current) speaking.current = true; };
    utterance.onboundary = () => { if (session === speechSession.current) speechBeat.current += 1; };
    utterance.onend = utterance.onerror = () => { if (session === speechSession.current) { speaking.current = false; setVoice(false); } };
    setVoice(true);
    window.speechSynthesis.speak(utterance);
  }
  useEffect(() => () => { if ("speechSynthesis" in window) window.speechSynthesis.cancel(); }, []);
  useEffect(() => {
    const hide = () => { speechSession.current += 1; speaking.current = false; guideOpen.current = false; if ("speechSynthesis" in window) window.speechSynthesis.cancel(); setVoice(false); setGuide(false); };
    window.addEventListener("pg-launch-world", hide);
    window.addEventListener("pg-replay-intro", hide);
    return () => { window.removeEventListener("pg-launch-world", hide); window.removeEventListener("pg-replay-intro", hide); };
  }, []);

  const [renderEnabled,setRenderEnabled]=useState(false);
  useEffect(()=>{
    const element=host.current;if(!element)return;
    let visible=false,frame=0;
    const reconcile=()=>{
      if(frame)return;
      frame=requestAnimationFrame(()=>{
        frame=0;
        const blocked=document.querySelector(".pg-opening-cover,.pg-campus-flight,.pg-intro-overlay");
        if(visible&&!blocked&&document.documentElement.dataset.cinematicIntroReady==="true")setRenderEnabled(true);
      });
    };
    const observer=new IntersectionObserver(entries=>{visible=entries.some(e=>e.isIntersecting);reconcile();},{rootMargin:"120px"});
    observer.observe(element);
    const lifecycle=new MutationObserver(reconcile);
    lifecycle.observe(document.body,{childList:true,subtree:true});
    lifecycle.observe(document.documentElement,{attributes:true,attributeFilter:["data-cinematic-intro-ready"]});
    reconcile();
    return()=>{observer.disconnect();lifecycle.disconnect();cancelAnimationFrame(frame);};
  },[]);
  useEffect(() => {
    if(!renderEnabled)return;
    const element = host.current;
    if (!element) return;
    let renderer: THREE.WebGLRenderer;
    let fallbackFrame = 0;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
    } catch {
      fallbackFrame = window.requestAnimationFrame(() => setUnavailable(true));
      return () => window.cancelAnimationFrame(fallbackFrame);
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < 700 ? 1 : 1.4));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x000000, 0);
    element.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const studio = new RoomEnvironment();
    const environment = pmrem.fromScene(studio, 0.06);
    scene.environment = environment.texture;
    scene.environmentIntensity = 0.75;
    studio.dispose();
    pmrem.dispose();
    const camera = new THREE.PerspectiveCamera(33, 1, 0.1, 30);
    camera.position.set(0.45, 1.42, 4.65);
    camera.lookAt(0, 1.04, 0);
    scene.add(new THREE.HemisphereLight(0xf6f5ee, 0x777777, 0.65));
    const key = new THREE.DirectionalLight(0xfff5e8, 2.1);
    key.position.set(-3.5, 5, 4.5);
    key.castShadow = true;
    key.shadow.mapSize.set(512, 512);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xe5eaff, 0.85);
    rim.position.set(3, 2.4, -3);
    scene.add(rim);

    const robot = makeCompanion();
    scene.add(robot.root);
    let actual:ICubRig|undefined,disposed=false;
    const jointAngles=new Map<string,number>();
    const modelStage=new THREE.Group();scene.add(modelStage);
    const base=process.env.GITHUB_ACTIONS==="true"?"/pp":"";
    void loadICub(base).then(rig=>{
      if(disposed){const temporary=new THREE.Scene();temporary.add(rig.root);disposeScene(temporary);return;}
      rig.root.rotation.y=Math.PI/2;rig.root.updateMatrixWorld(true);
      const bounds=new THREE.Box3().setFromObject(rig.root),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
      if(!Number.isFinite(size.y)||size.y<.01)throw Error("Invalid iCub geometry");
      const scale=1.99/size.y;rig.root.scale.setScalar(scale);rig.root.position.set(-center.x*scale,.012-bounds.min.y*scale,-center.z*scale);
      modelStage.add(rig.root);actual=rig;robot.root.visible=false;setModelReady(true);element.dataset.robotModel="icub-genova03-urdf";
    }).catch(()=>{if(!disposed)element.dataset.robotModel="procedural-fallback";});
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.ShadowMaterial({ opacity: 0.24 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.012;
    floor.receiveShadow = true;
    scene.add(floor);
    key.shadow.camera.left = -1.6;
    key.shadow.camera.right = 1.6;
    key.shadow.camera.top = 2.5;
    key.shadow.camera.bottom = -1.6;
    key.shadow.normalBias = 0.012;
    const resize = () => {
      if (!element.clientWidth || !element.clientHeight) return;
      renderer.setSize(element.clientWidth, element.clientHeight, false);
      camera.aspect = element.clientWidth / element.clientHeight;
      camera.updateProjectionMatrix();
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(element);
    resize();

    const pointer = { x: 0, y: 0 };
    const projectedHead = new THREE.Vector3();
    let proximity = 0;
    const onTouch = (event: PointerEvent) => { if (event.pointerType === 'touch') onPointerMove(event); };
    const onPointerMove = (event: PointerEvent) => {
      const rect = element.getBoundingClientRect();
      robot.head.getWorldPosition(projectedHead).project(camera);
      const cx = rect.left + (projectedHead.x + 1) * rect.width / 2;
      const cy = rect.top + (1 - projectedHead.y) * rect.height / 2;
      pointer.x = THREE.MathUtils.clamp((event.clientX - cx) / Math.max(100, rect.width * 0.55), -1, 1);
      pointer.y = THREE.MathUtils.clamp((event.clientY - cy) / Math.max(100, rect.height * 0.55), -1, 1);
      proximity = Math.max(0, 1 - Math.hypot(event.clientX - cx, event.clientY - cy) / 180);
    };
    const onPointerLeave = () => { pointer.x = 0; pointer.y = 0; proximity = 0; };
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("blur", onPointerLeave);
    element.addEventListener("pointerdown", onTouch);

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    let frame = 0;
    let blinkAt = 0;
    let nextSaccade=0,microX=0,microY=0,gazeX=0,gazeY=0;
    let previous = 0;
    let elapsed = 0;
    let seenWave = waveRequest.current;
    let waveStart = -10;
    let action:CompanionAction="wave";
    let lastAuto=-20;
    let talking = 0;
    let curiosity = 0;
    let attentionX = 0;
    let attentionY = 0;
    let beat = 0;
    let lastBeat = speechBeat.current;
    let portraitAttention=0;
    let lastSpeaking=false;
    let introductionStart=-10;
    let cinematic = false;
    const damp = THREE.MathUtils.damp;
    const draw = (milliseconds: number) => {
      frame = 0;
      if (!visible || document.hidden || cinematic) return;
      const interval=speaking.current||guideOpen.current||proximity>.15?16:33;
      if(previous&&milliseconds-previous<interval-1){schedule();return;}
      const dt = Math.min(0.05, previous ? (milliseconds - previous) / 1000 : 1 / 60);
      previous = milliseconds;
      elapsed += dt;
      const time = elapsed;
      if (!blinkAt) blinkAt = time + 2.4;
      if (seenWave !== waveRequest.current) { seenWave = waveRequest.current; waveStart = time;action=actionRequest.current; }
      if(!reducedMotion.matches&&proximity>.45&&time-lastAuto>15&&time-waveStart>4&&!speaking.current){action="wave";waveStart=time;lastAuto=time;}
      const waveTime = time - waveStart;
      const motion = reducedMotion.matches ? 0 : 1;
      const wave = waveTime >= 0 && waveTime < 2.4 ? THREE.MathUtils.smootherstep(waveTime,0,.46)*(1-THREE.MathUtils.smootherstep(waveTime,1.85,2.4))*motion : 0;
      talking = damp(talking, speaking.current ? motion : 0, 5, dt);
      curiosity = damp(curiosity, proximity * motion, 4, dt);
      attentionX = damp(attentionX, pointer.x, 3.8, dt);
      attentionY = damp(attentionY, pointer.y, 3.8, dt);
      if (lastBeat !== speechBeat.current) { lastBeat = speechBeat.current; beat = 1; }
      beat = damp(beat, 0, 7, dt);
      if(speaking.current && !lastSpeaking) introductionStart=time;
      lastSpeaking=speaking.current;
      const introductionAge=time-introductionStart;
      // A brief glance during introduction, not a periodic head oscillation.
      portraitAttention=damp(portraitAttention,guideOpen.current&&speaking.current&&introductionAge>.8&&introductionAge<2.1?.2:0,4,dt);
      const portrait=portraitAttention;
      const activity=wave>.02?"greeting":talking>.05?"introducing":guideOpen.current?"attentive":curiosity>.15?"observing":"resting";
      element.dataset.behavior=activity;
      robot.head.rotation.y = damp(robot.head.rotation.y, (attentionX * 0.43 * (1 - 0.65 * talking) + portrait) * motion, 5, dt);
      robot.head.rotation.x = damp(robot.head.rotation.x, (attentionY * 0.22 + talking * (0.025 * Math.sin(time * 3) + 0.035 * beat)) * motion, 5, dt);
      robot.head.rotation.z = damp(robot.head.rotation.z, (-pointer.x * 0.055 + curiosity * 0.035) * motion, 4, dt);
      robot.root.position.y = (.004+.004*Math.sin(time*1.35))*motion;
      robot.root.rotation.y = damp(robot.root.rotation.y, attentionX * curiosity * 0.035 * motion, 2.8, dt);
      robot.root.rotation.z = damp(robot.root.rotation.z, (Math.sin(time*.8)*.008+attentionX*.009)*motion, 3.2, dt);
      robot.shoulders[0].rotation.z = -0.13 - Math.sin(time * 0.72) * 0.018 * motion;
      robot.shoulders[1].rotation.z = damp(robot.shoulders[1].rotation.z,0.13 + Math.sin(time * 0.72) * 0.018 * motion + wave * 1.75,9,dt);
      robot.elbows[0].rotation.x = Math.sin(time * 0.6) * 0.018 * motion - talking * (0.14 + 0.1 * Math.sin(time * 2.2));
      robot.elbows[1].rotation.x = -Math.sin(time * 0.6) * 0.018 * motion - wave * 0.25;
      robot.elbows[1].rotation.z = damp(robot.elbows[1].rotation.z,wave * (0.52 + Math.sin(waveTime * 8.5 - .35) * 0.28) + talking * (1 - wave) * (0.09 + 0.12 * beat),12,dt);
      (robot.core.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.12 + talking * (0.08 + 0.12 * beat);
      const pulse = 1 + (0.012 * Math.sin(time * 1.4) + talking * beat * 0.02) * motion;
      robot.core.scale.set(pulse, pulse, 0.3);

      // Eyes lead the head and converge independently on nearby attention targets.
      if(time>=nextSaccade){microX=(Math.random()-.5)*.045;microY=(Math.random()-.5)*.035;nextSaccade=time+1.2+Math.random()*1.8;}
      gazeX=damp(gazeX,pointer.x+microX,19,dt);
      gazeY=damp(gazeY,pointer.y+microY,19,dt);
      for (const eye of robot.eyes) {
        const targetX = THREE.MathUtils.clamp((gazeX * (1 - 0.65 * talking) + portrait - eye.side*.07*proximity) * (eye.side < 0 ? 0.016 : 0.018),-.018,.018);
        const targetY = THREE.MathUtils.clamp(-gazeY * (eye.side < 0 ? 0.013 : 0.015),-.015,.015);
        eye.iris.position.x = damp(eye.iris.position.x, targetX*motion, 13, dt);
        eye.iris.position.y = damp(eye.iris.position.y, targetY*motion, 13, dt);
        const blinkPhase = time - blinkAt;
        const blink = !reducedMotion.matches && blinkPhase > 0 && blinkPhase < 0.17
          ? (blinkPhase<.065?THREE.MathUtils.smootherstep(blinkPhase,0,.065):1-THREE.MathUtils.smootherstep(blinkPhase,.065,.17))
          : 0;
        eye.lid.visible=blink>.015;
        eye.lid.rotation.x=-Math.PI*.78+blink*Math.PI*.78;
      }
      const gaze = robot.eyes.map((eye) => `${eye.iris.position.x.toFixed(4)},${eye.iris.position.y.toFixed(4)}`).join(";");
      element.dataset.eyeGaze = gaze;
      if (element.parentElement) element.parentElement.dataset.eyeGaze = gaze;
      if (time > blinkAt + 0.17) blinkAt = time + 2.8 + Math.random()*2.2;
      if(actual){const pose=companionPose(action,reducedMotion.matches?-1:time-waveStart,reducedMotion.matches?0:attentionX,speaking.current&&!reducedMotion.matches);stepCompanion(actual,jointAngles,pose,dt);element.dataset.robotAction=time-waveStart<3.6?action:"tracking";element.dataset.jointCount=String(actual.joints.size);}
      renderer.render(scene, camera);
      schedule();
    };
    const schedule = () => {
      if (visible && !document.hidden && !cinematic && !frame) frame = requestAnimationFrame(draw);
    };
    const pause = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      previous = 0;
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) schedule();
      else pause();
    });
    const onVisibilityChange = () => {
      if (document.hidden) pause();
      else schedule();
    };
    observer.observe(element);
    const checkCinematic = () => { cinematic = !!document.querySelector(".pg-opening-cover, .pg-intro-overlay, .pg-campus-flight, .pg-reduced-summary"); if (cinematic) pause(); else schedule(); };
    const sceneObserver = new MutationObserver(checkCinematic);
    sceneObserver.observe(document.body, { childList: true, subtree: true });
    checkCinematic();
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      observer.disconnect();
      sceneObserver.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("blur", onPointerLeave);
      element.removeEventListener("pointerdown", onTouch);
      disposed=true;
      disposeScene(scene);
      environment.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [renderEnabled]);

  return (
    <>
    <div className="pg-robot-companion" role="button" tabIndex={0} style={{ cursor: "pointer", pointerEvents: "auto" }} aria-label="Interactive robot companion. Activate to meet Panagiota." aria-expanded={guide} onClick={openGuide} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); openGuide(); } }}>
      <div ref={host} className="pg-robot-canvas" aria-hidden="true" />
      {unavailable && <div className="pg-robot-fallback">
        <svg viewBox="0 0 160 220" role="img" aria-label="White humanoid robot companion">
          <ellipse cx="80" cy="207" rx="37" ry="6" fill="#18313a" opacity=".1" />
          <path d="M59 139h18v48H63zM83 139h18l-1 48H80z" fill="#f2f4ef" stroke="#9caeaa" strokeWidth="2" />
          <path d="M60 181h17v18H56q-5 0-5-5v-2q0-8 9-11ZM83 181h17l8 11q2 6-4 7H83z" fill="#dfe6e2" stroke="#91a39f" strokeWidth="2" strokeLinejoin="round" />
          <path d="M53 91q-9 2-12 12l-4 39q0 8 7 9 7 0 8-7l5-30M107 91q9 2 12 12l4 39q0 8-7 9-7 0-8-7l-5-30" fill="#f2f4ef" stroke="#9caeaa" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="39" cy="151" r="6" fill="#e3e8e4" stroke="#91a39f" strokeWidth="2" />
          <circle cx="121" cy="151" r="6" fill="#e3e8e4" stroke="#91a39f" strokeWidth="2" />
          <path d="M58 84h44q9 0 12 10l5 39q2 11-8 14l-20 5H67l-20-5q-10-3-8-14l5-39q3-10 14-10Z" fill="#f7f8f4" stroke="#9caeaa" strokeWidth="2.5" />
          <path d="M63 84h34v9H63z" fill="#d5ddd8" />
          <circle cx="80" cy="115" r="7" fill="#9dd7cf" stroke="#6eaaa1" strokeWidth="1.5" />
          <circle cx="80" cy="115" r="3" fill="#fff" />
          <rect x="55" y="23" width="50" height="59" rx="23" fill="#f7f8f4" stroke="#9caeaa" strokeWidth="2.5" />
          <rect x="61" y="46" width="38" height="26" rx="11" fill="#dddcd3" />
          <ellipse cx="72" cy="57" rx="5" ry="6" fill="#fff" />
          <ellipse cx="88" cy="57" rx="5" ry="6" fill="#fff" />
          <circle cx="73" cy="58" r="2.4" fill="#294950" />
          <circle cx="87" cy="58" r="2.4" fill="#294950" />
          <path d="M75 67q5 3 10 0" fill="none" stroke="#568f88" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="53" cy="54" r="5" fill="#d7dfdb" stroke="#9caeaa" />
          <circle cx="107" cy="54" r="5" fill="#d7dfdb" stroke="#9caeaa" />
        </svg>
        <span>Interactive 3D is unavailable in this browser.</span>
      </div>}
    </div>
    <aside className="pg-guide pg-companion-guide" aria-label="Portfolio profile guide" onKeyDown={(event) => { if (event.key === "Escape" && guide) closeGuide(); }}>
      {guide && <section id="pg-companion-guide-panel" className="pg-guide-panel" aria-labelledby="pg-guide-title">
        <div className="pg-guide-head"><span>PG / PROFILE GUIDE</span><button ref={closeButton} type="button" onClick={closeGuide} aria-label="Close guide">×</button></div>
        <div className="pg-guide-actions" role="group" aria-label="Guide language">{(["en","el"] as const).map(lang=><button type="button" key={lang} aria-pressed={language===lang} onClick={()=>{stopVoice();setLanguage(lang);setAnswer(undefined);setMessage(0);}}>{lang==="en"?"English":"Ελληνικά"}</button>)}</div>
        <strong id="pg-guide-title">{messages[message].title}</strong>
        <p aria-live="polite">{messages[message].body}</p>
        <form className="pg-guide-search" onSubmit={event=>{event.preventDefault();stopVoice();setAnswer(localizedPortfolioTopic(question,language));waveRequest.current+=1;}}>
          <label htmlFor="pg-guide-question">{language==="el"?"Ρώτησε για την έρευνά μου":"Ask about my work"}</label><input id="pg-guide-question" value={question} onChange={event=>setQuestion(event.target.value)} placeholder={language==="el"?"Διπλωματική, SLAM, εμπειρία…":"Thesis, SLAM, experience…"} maxLength={240} required/><button type="submit">{language==="el"?"Ρώτησε ↗":"Ask ↗"}</button>
        </form>
        {answer!==undefined&&<div className="pg-guide-answer" aria-live="polite">{answer?<><strong>{answer.title}</strong><p>{answer.body}</p><Link className="clean-link" href={answer.href}>Read source ↗</Link></>:<p>{language==="el"?"Δεν βρέθηκε αντίστοιχη απάντηση. Δοκίμασε διπλωματική, SLAM ή σπουδές.":"I could not match that question. Try thesis, SLAM, education or experience."}</p>}</div>}
        <small>Local portfolio knowledge guide · not generative AI</small>
        <small>{modelReady?"iCub Genova03 · articulated URDF simulation · ":"Illustrative fallback model · "}{modelReady&&<a href="https://github.com/robotology/icub-models" target="_blank" rel="noreferrer">Model source (CC BY-SA 4.0)</a>}</small>
        <div className="pg-guide-actions" aria-label="Robot gestures">{(["wave","nod","present","scan"] as const).map(action=><button type="button" key={action} onClick={()=>requestAction(action)} disabled={!modelReady}>{({wave:"Wave",nod:"Nod",present:"Present",scan:"Look around"})[action]}</button>)}</div>
        <div className="pg-guide-actions">
          <button type="button" onClick={() => { stopVoice(); setMessage(n => (n + 1) % messages.length); waveRequest.current += 1; }}>Next ↗</button>
          <button type="button" onClick={listen}>{voice ? (language==="el"?"Διακοπή":"Stop voice") : (language==="el"?"Άκουσε":"Listen")}</button>
          <button type="button" onClick={() => { closeGuide(); window.dispatchEvent(new Event("pg-open-slam")); }}>SLAM demo</button>
        </div>
      </section>}
      <button type="button" className="pg-world-replay" onClick={() => { closeGuide(); window.dispatchEvent(new Event("pg-open-slam")); }}>Open SLAM simulator ↗</button>
      <button ref={guideButton} type="button" className="pg-guide-button" aria-expanded={guide} aria-controls={guide ? "pg-companion-guide-panel" : undefined} onClick={() => guide ? closeGuide() : openGuide()}>
        <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true"><rect x="5" y="6" width="24" height="22" rx="10" fill="#e9ece8" stroke="#71878a"/><circle cx="12" cy="16" r="2.5" fill="#273c43"/><circle cx="22" cy="16" r="2.5" fill="#273c43"/><path d="M14 22q3 2 6 0" fill="none" stroke="#418c8b" strokeWidth="1.5"/></svg>
        <span>Meet me</span>
      </button>
    </aside>
    </>
  );
}
