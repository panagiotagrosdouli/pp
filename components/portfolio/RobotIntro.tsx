"use client";

import { useEffect, useRef, useState } from "react";
import { createCourtyardSimulation, advanceCourtyardSimulation, courtyardRouteComplete, SLAM_DT, SCENE_SCALE, simulationDiagnostics, occupancyProbability, route, cameraFrame, W, H, CELL, NX, NY, type GroundPolygon } from "@/lib/portfolioSlam";
import dynamic from "next/dynamic";

const CampusFlight = dynamic(() => import("./CampusFlight").then(module => module.CampusFlight), { ssr: false });

const INTRO_STORAGE_KEY = "pg-cinematic-intro-v2";
const WELCOME = "Every journey begins somewhere. Mine began at Democritus University of Thrace, known as DUTH, a public university in Greece, where I studied Electrical and Computer Engineering in Xanthi. Through engineering, I discovered the fascinating relationship between perception, intelligence and motion. My studies led to practical experience in robotics and computer vision during my internship in 2025. After completing my five-year Integrated MEng in 2026, I carry that same curiosity into the next chapter of my professional journey. Welcome to my world.";
const phases = [
  "03 / UNDERSTAND · DUTH courtyard · simulated SLAM",
  "03 / UNDERSTAND · geometric LiDAR and noisy odometry",
  "03 / UNDERSTAND · occupancy mapping and scan matching",
  "04 / MEET PANAGIOTA",
];

function markIntroductionSeen() {
  try {
    window.localStorage.setItem(INTRO_STORAGE_KEY, "done");
  } catch {
    // Keep the in-memory fallback when browser storage is unavailable.
  }
}

export function RobotIntro() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [active, setActive] = useState(false);
  const [mappedGround,setMappedGround]=useState<GroundPolygon[]>([]);
  const [bootstrapped,setBootstrapped]=useState(false);
  const [automatic, setAutomatic] = useState(false);
  const [flight, setFlight] = useState(false);
  const [summary, setSummary] = useState(false);
  const [run, setRun] = useState(0);
  const [stage, setStage] = useState(0);
  const [voice, setVoice] = useState(false);
  const [manual, setManual] = useState(false);
  const [engineering, setEngineering] = useState(false);
  const [cameraMode,setCameraMode]=useState("orbit");
  const cameraDrag=useRef<{x:number;y:number}|null>(null);
  const engineeringRef = useRef(false);
  const doneAtRef = useRef(0);
  const flightPending = useRef(false);
  const startupDismissed = useRef(false);
  const briefPreview=useRef(false);
  const [stats, setStats] = useState({ scans: 0, cells: 0, error: 0, drift: 0, edges: 0, velocity: 0, limited: false, rmse: 0, baselineRmse: 0, headingRmse: 0, loops:0, rpe:0, waypoint: 0, totalWaypoints: route.length-1, simTime: 0, blocked: 0, support: 0, observability: 0, recovery: 0, recovering: false, routeComplete:false });
  const keys = useRef(new Set<string>());
  const manualRef = useRef(false);
  const summaryClose = useRef<HTMLButtonElement>(null);
  const summaryReturnFocus = useRef(false);

  useEffect(() => { engineeringRef.current = engineering; }, [engineering]);

  const finish = () => {
    setMappedGround([]);
    flightPending.current = false;
    markIntroductionSeen();
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setVoice(false);
    setAutomatic(false);
    setManual(false);
    keys.current.clear();
    manualRef.current = false;
    setFlight(false);
    setActive(false);
    setSummary(false);
    setEngineering(false);
    requestAnimationFrame(() => document.getElementById("world-replay")?.focus());
  };

  useEffect(() => {
    // The simulation is the homepage entrance on every visit. Deep links and
    // the explicit portfolio-only view bypass it, regardless of earlier visits.
    const directPortfolio = new URLSearchParams(window.location.search).get("view") === "portfolio" || Boolean(window.location.hash);
    // Defer client-only initialization until after the hydration effect.
    // Cancel the scheduled frame on unmount (including Strict Mode replay).
    const frame=requestAnimationFrame(()=>{
      if(!directPortfolio && !startupDismissed.current){
        if(window.matchMedia("(prefers-reduced-motion: reduce)").matches){
          summaryReturnFocus.current=true;
          setSummary(true);
        }else{
          briefPreview.current=false;
          flightPending.current=true;
          setAutomatic(true);
          setFlight(true);
        }
      }
      setBootstrapped(true);
    });
    return () => {
      cancelAnimationFrame(frame);
      delete document.documentElement.dataset.cinematicIntroReady;
    };
  }, []);

  useEffect(()=>{
    if(bootstrapped)document.documentElement.dataset.cinematicIntroReady="true";
    return ()=>{delete document.documentElement.dataset.cinematicIntroReady;};
  },[bootstrapped]);

  useEffect(() => {
    const launch = () => {
      setMappedGround([]);
      briefPreview.current=false;
      setAutomatic(true);
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        summaryReturnFocus.current = true;
        setSummary(true);
        return;
      }
      manualRef.current = false;
      doneAtRef.current = 0;
      setManual(false);
      setEngineering(false);
      setStats({ scans: 0, cells: 0, error: 0, drift: 0, edges: 0, velocity: 0, limited: false, rmse: 0, baselineRmse: 0, headingRmse: 0, loops:0, rpe:0, waypoint: 0, totalWaypoints: route.length-1, simTime: 0, blocked: 0, support: 0, observability: 0, recovery: 0, recovering: false, routeComplete:false });
      setStage(0);
      keys.current.clear();
      setSummary(false);
      setActive(false);
      flightPending.current = true;
      setFlight(true);
    };
    const launchSlam = () => {
      setMappedGround([]);
      briefPreview.current=false;
      setAutomatic(false);
      flightPending.current = false;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        summaryReturnFocus.current = true;
        setSummary(true);
        return;
      }
      manualRef.current = true;
      doneAtRef.current = 0;
      setManual(true);
      setEngineering(false);
      keys.current.clear();
      setStats({ scans: 0, cells: 0, error: 0, drift: 0, edges: 0, velocity: 0, limited: false, rmse: 0, baselineRmse: 0, headingRmse: 0, loops:0, rpe:0, waypoint: 0, totalWaypoints: route.length-1, simTime: 0, blocked: 0, support: 0, observability: 0, recovery: 0, recovering: false, routeComplete:false });
      setStage(0);
      setSummary(false);
      setFlight(false);
      setRun(value => value + 1);
      setActive(true);
    };
    window.addEventListener("pg-open-slam", launchSlam);
    window.addEventListener("pg-launch-world", launch);
    window.addEventListener("pg-replay-intro", launch);
    return () => {
      window.removeEventListener("pg-open-slam", launchSlam);
      window.removeEventListener("pg-launch-world", launch);
      window.removeEventListener("pg-replay-intro", launch);
    };
  }, []);

  useEffect(() => {
    if (!active) return;
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context) return;

    const sim=createCourtyardSimulation(2026,1.2,mappedGround);
    const map=sim.map;
    const pressed = keys.current;
    const cameraCanvas = document.createElement("canvas");
    cameraCanvas.width = 160;
    cameraCanvas.height = 80;
    const cameraContext = cameraCanvas.getContext("2d");
    const edgeCanvas = document.createElement("canvas");
    edgeCanvas.width = 160;
    edgeCanvas.height = 80;
    const edgeContext = edgeCanvas.getContext("2d");
    let edgeCount = 0;
    let animationFrame=0;
    let lastFrame=0;
    let accumulator=0;
    let lastTelemetry=-1;
    let lastStage=0;
    const occupancyCanvas = document.createElement("canvas");
    occupancyCanvas.width = W;
    occupancyCanvas.height = H;
    const occupancyContext = occupancyCanvas.getContext("2d");
    let mapDirty = true;
    let observedCells = 0;
    const cameraPixels = cameraContext?.createImageData(160, 80);
    const edgePixels = edgeContext?.createImageData(160, 80);


    const keyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || (event.target instanceof HTMLElement && event.target.closest("input,textarea,select,[contenteditable=true]"))) return;
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "w", "a", "s", "d"].includes(event.key)) {
        event.preventDefault();
        briefPreview.current=false;
        manualRef.current = true;
        setAutomatic(false);
        doneAtRef.current=0;
        setManual(true);
        pressed.add(event.key);
      }
    };
    const keyUp = (event: KeyboardEvent) => pressed.delete(event.key);
    const clearKeys = () => pressed.clear();
    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);
    window.addEventListener("blur", clearKeys);

    const draw = (now: number) => {
      if (document.hidden) { lastFrame = 0; animationFrame = requestAnimationFrame(draw); return; }

      const elapsed=Math.max(0,Math.min(.25,(now-(lastFrame||now))/1000));
      lastFrame=now;
      accumulator+=elapsed;
      const command=manualRef.current?{
        speed:(pressed.has("ArrowUp")||pressed.has("w")?105:0)-(pressed.has("ArrowDown")||pressed.has("s")?75:0),
        turn:(pressed.has("ArrowRight")||pressed.has("d")?2.3:0)-(pressed.has("ArrowLeft")||pressed.has("a")?2.3:0)
      }:doneAtRef.current?{speed:0,turn:0}:undefined;
      let scanned=false;
      while(accumulator+1e-9>=SLAM_DT){
        scanned=advanceCourtyardSimulation(sim,command)||scanned;
        accumulator-=SLAM_DT;
      }
      const {truth,estimate,rawOdometry:biasedOdometry,beams,trail}=sim;
      window.dispatchEvent(new CustomEvent("pg-slam-motion",{detail:{...truth}}));
      window.dispatchEvent(new CustomEvent("pg-slam-wheels",{detail:{left:sim.leftWheel,right:sim.rightWheel}}));
      // Keep each range scan fixed at its own acquisition pose.
      if(scanned||sim.scans===0){
        window.dispatchEvent(new CustomEvent("pg-slam-pose",{detail:{...estimate}}));
        window.dispatchEvent(new CustomEvent("pg-slam-sensor",{detail:{pose:{...sim.scanPose},beams}}));
        mapDirty=true;
        observedCells=map.reduce((count,value)=>count+(Math.abs(value)>.2?1:0),0);
        if(engineeringRef.current){
          const image=cameraFrame(sim.scanPose,160,80,sim.world.segments);
          edgeCount=image.features;
          if(cameraContext&&cameraPixels){cameraPixels.data.set(image.rgb);cameraContext.putImageData(cameraPixels,0,0);}
          if(edgeContext&&edgePixels){edgePixels.data.set(image.edges);edgeContext.putImageData(edgePixels,0,0);}
        }
      }
      const routeDone=courtyardRouteComplete(sim);
      const previewDone=false;
      const nextStage=(!manualRef.current&&!engineeringRef.current&&(routeDone||previewDone))||doneAtRef.current?3:sim.scans<8?1:2;
      if(nextStage!==lastStage){
        lastStage=nextStage;
        if(nextStage===3)doneAtRef.current=now;
        setStage(nextStage);
      }
      if(sim.time-lastTelemetry>=.25||(nextStage===3&&lastTelemetry<sim.time)){
        lastTelemetry=sim.time;
        setStats({scans:sim.scans,cells:observedCells,error:Math.hypot(estimate.x-sim.scanPose.x,estimate.y-sim.scanPose.y),drift:Math.hypot(biasedOdometry.x-truth.x,biasedOdometry.y-truth.y),edges:edgeCount,velocity:sim.linearVelocity,limited:sim.limited,rmse:simulationDiagnostics(sim).positionRmse,baselineRmse:simulationDiagnostics(sim).rawOdometryRmse,headingRmse:simulationDiagnostics(sim).headingRmseDeg,loops:sim.loopClosures,rpe:simulationDiagnostics(sim).rpeMeters,waypoint:Math.min(sim.waypoint-1,sim.plannedRoute.length-1),totalWaypoints:sim.plannedRoute.length-1,simTime:sim.time,blocked:sim.blockedSteps,support:sim.scanSupport,observability:sim.observability,recovery:sim.recoveryAttempts,recovering:sim.recoveryTicks>0,routeComplete:routeDone});
      }

      if (mapDirty && occupancyContext) {
        occupancyContext.fillStyle = "#091a2b";
        occupancyContext.fillRect(0, 0, W, H);
        for (let y = 0; y < NY; y += 1) for (let x = 0; x < NX; x += 1) {
          const value = map[y * NX + x];
          if (Math.abs(value) < 0.2) continue;
          const probability = occupancyProbability(value);
          occupancyContext.fillStyle = value > 0 ? `rgba(111,225,230,${(probability-0.5)*1.9})` : `rgba(42,112,137,${(0.5-probability)*0.8})`;
          occupancyContext.fillRect(x * CELL + 1, y * CELL + 1, CELL - 2, CELL - 2);
        }
        mapDirty = false;
      }
      context.drawImage(occupancyCanvas, 0, 0);
      // Keep diagnostic trajectories distinct from occupancy probabilities.
      if(engineeringRef.current){
        for(const [poses,color,dash] of [[sim.truthTrail,"#e8ebee",[6,5]],[sim.rawTrail,"#e6ad68",[3,5]]] as const){
          context.save();context.strokeStyle=color;context.lineWidth=1.6;context.setLineDash([...dash]);context.beginPath();
          poses.forEach((p,i)=>i?context.lineTo(p.x,p.y):context.moveTo(p.x,p.y));context.stroke();context.restore();
        }
      }
      context.strokeStyle = "#4bc7d7";
      context.lineWidth = 2;
      context.beginPath();
      trail.forEach((pose, index) => index ? context.lineTo(pose.x, pose.y) : context.moveTo(pose.x, pose.y));
      context.stroke();
      for (let index = 0; index < beams.length; index += 2) {
        const beam = beams[index];
        const beamAngle = estimate.a + beam.a;
        const x = estimate.x + beam.r * Math.cos(beamAngle);
        const y = estimate.y + beam.r * Math.sin(beamAngle);
        context.strokeStyle = "rgba(121,217,229,0.14)";
        context.lineWidth = 1;
        context.beginPath();
        context.moveTo(estimate.x, estimate.y);
        context.lineTo(x, y);
        context.stroke();
        if (beam.hit) {
          context.fillStyle = "#b6ffff";
          context.fillRect(x - 1, y - 1, 2, 2);
        }
      }
      context.save();
      context.translate(estimate.x, estimate.y);
      context.rotate(estimate.a);
      context.strokeStyle = "#c8eeec";
      context.lineWidth = 2;
      context.beginPath();
      context.arc(0, 0, 8, 0, Math.PI * 2);
      context.stroke();
      context.beginPath();
      context.moveTo(0, 0);
      context.lineTo(17, 0);
      context.lineTo(11, -5);
      context.moveTo(17, 0);
      context.lineTo(11, 5);
      context.stroke();
      context.restore();

      if (engineeringRef.current) {
        context.fillStyle = "rgba(7,20,33,0.95)";
        context.fillRect(585, 338, 303, 150);
        context.strokeStyle = "#366074";
        context.strokeRect(585, 338, 303, 150);
        context.font = "10px monospace";
        context.fillStyle = "#a9d8e2";
        context.fillText("SYNTHETIC CAMERA", 595, 354);
        context.fillText("SOBEL / EDGES", 744, 354);
        context.drawImage(cameraCanvas, 595, 363, 140, 80);
        context.drawImage(edgeCanvas, 744, 363, 134, 80);
        context.fillText(`Pixel processing · ${edgeCount} edge pixels`, 595, 463);
      }
      context.strokeStyle = "#f3b77b";
      context.setLineDash([4, 4]);
      context.beginPath();
      context.moveTo(truth.x, truth.y);
      context.lineTo(biasedOdometry.x, biasedOdometry.y);
      context.stroke();
      context.setLineDash([]);
      context.strokeRect(biasedOdometry.x - 5, biasedOdometry.y - 5, 10, 10);
      context.strokeStyle = "#e5eef5";
      context.beginPath();
      context.arc(truth.x, truth.y, 7, 0, Math.PI * 2);
      context.stroke();

      animationFrame = requestAnimationFrame(draw);
    };

    animationFrame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(animationFrame);
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp);
      window.removeEventListener("blur", clearKeys);
      pressed.clear();
    };
  }, [active, run, mappedGround]);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent("pg-slam-state", { detail: { active } }));
    return () => { window.dispatchEvent(new CustomEvent("pg-slam-state", { detail: { active: false } })); };
  }, [active]);
  useEffect(() => { window.dispatchEvent(new CustomEvent("pg-intro-stage", { detail: { stage } })); }, [stage]);
  useEffect(() => {
    if (!active || !automatic || stage !== 3) return;
    const timer = window.setTimeout(() => {
      markIntroductionSeen();
      setAutomatic(false);
      setActive(false);
      setEngineering(false);
      setVoice(false);
      keys.current.clear();
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
      requestAnimationFrame(() => document.getElementById("world-replay")?.focus());
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [active, automatic, stage]);
  useEffect(() => () => { if ("speechSynthesis" in window) window.speechSynthesis.cancel(); }, []);
  useEffect(() => {
    if (!summary || !summaryReturnFocus.current) return;
    summaryClose.current?.focus();
    summaryReturnFocus.current = false;
  }, [summary]);

  const toggleNarration = () => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    if (voice) {
      setVoice(false);
      return;
    }
    setAutomatic(false);
    const utterance = new SpeechSynthesisUtterance(WELCOME);
    utterance.lang = "en-US";
    utterance.rate = 0.92;
    utterance.onend = () => setVoice(false);
    utterance.onerror = () => setVoice(false);
    setVoice(true);
    window.speechSynthesis.speak(utterance);
  };

  const setManualMode = (enabled: boolean) => {
    briefPreview.current=false;
    setAutomatic(false);
    manualRef.current = enabled;
    doneAtRef.current = 0;
    if(!enabled){setStage(0);setRun(value=>value+1);setStats({scans:0,cells:0,error:0,drift:0,edges:0,velocity:0,limited:false,rmse:0,baselineRmse:0,headingRmse:0,loops:0,rpe:0,waypoint:0,totalWaypoints:route.length-1,simTime:0,blocked:0,support:0,observability:0,recovery:0,recovering:false,routeComplete:false});}
    setManual(enabled);
    keys.current.clear();
  };

  return <>
    {(!bootstrapped || flight) && <div className="pg-opening-cover" role="dialog" aria-modal="true" aria-label="Preparing campus flight">
      <div className="pg-campus-caption"><span>01 / THE BEGINNING</span><strong>Hello. I&apos;m Panagiota.</strong><p>{"And this… is my world. Instead of asking you to read about me, I'd like to take you on a little journey. This is Democritus University of Thrace, in Xanthi, Greece, where I studied Electrical and Computer Engineering from 2020 to 2026."}</p><small>Preparing the interactive campus reconstruction…</small></div>
      <button type="button" className="pg-loading-skip" onClick={() => { startupDismissed.current = true; setBootstrapped(true); finish(); }}>Skip intro ↗</button>
    </div>}
    {(flight || active) && <CampusFlight
      enabled={flight || active}
      intro={flight}
      onComplete={() => {
        if (!flightPending.current) return;
        flightPending.current = false;
        setFlight(false);
        setStage(0);
        setRun((value) => value + 1);
        setActive(true);
      }}
      onSkip={finish}
      onMappedGround={setMappedGround}
    />}
    {active && <div className="pg-intro-overlay" data-stage={stage} data-waypoint={stats.waypoint} data-sim-time={stats.simTime.toFixed(2)} data-blocked-steps={stats.blocked} data-route-complete={stats.routeComplete} data-preview-complete={automatic&&stage===3&&stats.simTime>=10} role="dialog" aria-labelledby="beyond-map-title" aria-modal="false">
      <div className="pg-intro-top">
        <h2 id="beyond-map-title">Understanding the world</h2>
        <button type="button" onClick={finish}>Continue to portfolio ↗</button>
      </div>
      <div className="pg-intro-scene">
        <div className="pg-live-map"><canvas ref={canvas} width={900} height={500} aria-hidden="true" /></div>
        <div className="pg-intro-scan-label"><i />{phases[stage]}</div>
        {stage === 3 && <div className="pg-intro-reveal">
          <strong>Panagiota Grosdouli</strong>
          <span>Electrical &amp; Computer Engineer</span>
          <p className="pg-narration-caption" aria-live="polite">From perception to intelligent motion. Welcome to my world.</p>
          <p>Integrated MEng · Democritus University of Thrace · 2026</p>
          <button type="button" onClick={toggleNarration}>{voice ? "Stop narration" : "Listen to the welcome"}</button>
        </div>}
      </div>
      <div className="pg-intro-bottom">
        <span>{mappedGround.length?"MAPPED BUILDING + APPROXIMATE COURTYARD SLAM":"SYNTHETIC 2D SLAM"} · {stats.scans} scans · {stats.cells} observed cells · {stats.waypoint}/{stats.totalWaypoints} waypoints</span>
        <div>
          <button type="button" onClick={() => { briefPreview.current=false; setAutomatic(false); engineeringRef.current = !engineeringRef.current; doneAtRef.current = 0; setEngineering(engineeringRef.current); }} aria-expanded={engineering}>{engineering ? "Hide engineering details" : "Engineering details"}</button>
          <button type="button" onClick={() => setManualMode(!manualRef.current)}>{manual ? "Autonomous demo" : "Drive simulation"}</button>
        </div>
      </div>
      {engineering && <>
        <div className="pg-telemetry" aria-label="Live simulation diagnostics">
          <div><span>MAP OBSERVED</span><strong>{(stats.cells / (NX * NY) * 100).toFixed(1)}%</strong></div>
          <div><span>SLAM POSITION ERROR</span><strong>{(stats.error*SCENE_SCALE).toFixed(3)} m*</strong></div>
          <div><span>ODOMETRY BASELINE ERROR</span><strong>{(stats.drift*SCENE_SCALE).toFixed(3)} m*</strong></div>
          <div><span>SOBEL EDGE PIXELS</span><strong>{stats.edges}</strong></div>
          <div><span>SLAM POSITION RMSE</span><strong>{stats.scans?`${stats.rmse.toFixed(3)} m*`:"—"}</strong></div>
           <div><span>ODOMETRY POSITION RMSE</span><strong>{stats.scans?`${stats.baselineRmse.toFixed(3)} m*`:"—"}</strong></div>
           <div><span>ACCEPTED LOOP CONSTRAINTS</span><strong>{stats.loops}</strong></div>
           <div><span>ADJACENT-SCAN RPE</span><strong>{stats.scans?`${stats.rpe.toFixed(3)} m*`:"—"}</strong></div>
           <div><span>HEADING RMSE</span><strong>{stats.scans?`${stats.headingRmse.toFixed(2)}°`:"—"}</strong></div>
           <div><span>SCAN SAMPLES</span><strong>{stats.scans}</strong></div>
          <div><span>LINEAR SPEED</span><strong>{stats.velocity.toFixed(1)} u/s</strong></div>
          <div><span>LiDAR BRAKING</span><strong>{stats.limited ? "LIMITING" : "CLEAR"}</strong></div>
          <div><span>ROUTE PROGRESS</span><strong>{stats.waypoint}/{route.length-1}</strong></div>
          <div><span>CONTACT STOPS</span><strong>{stats.blocked}</strong></div>
          <div><span>SCAN–MAP SUPPORT</span><strong>{(stats.support*100).toFixed(1)}%</strong></div>
          <div title="Normalized local translational information eigenvalue ratio; not a calibrated covariance"><span>SCAN OBSERVABILITY</span><strong>{stats.observability.toFixed(3)}</strong></div>
          <div><span>RECOVERY ATTEMPTS</span><strong>{stats.recovery}{stats.recovering ? " · TURNING" : ""}</strong></div>
          <div><span>SIMULATION TIME</span><strong>{stats.simTime.toFixed(1)} s</strong></div>
        </div>
        <p className="pg-sim-legend">Map and pose marker: SLAM estimate · white outline: simulated ground truth · amber: uncorrected odometry baseline. * Metres use the illustrative rendering scale (1 u = 0.012 m), not surveyed distances. RMSE is sampled at scan updates in the known initial frame. The uncorrected odometry baseline integrates the same biased encoder increments as the scan-corrected estimator, without scan updates. Dashed white and amber paths indicate simulated truth and uncorrected odometry. Loop constraints use conservative scan-to-scan registration and anchored linearized keyframe correction, not a full nonlinear pose graph. Online RMSE is not retrospectively aligned. RPE uses adjacent scan poses. Camera imagery is synthetic. The 3D TurtleBot shows simulated ground truth; the map marker shows the estimated pose. Cyan 3D rays show noisy LiDAR measurements in the shared courtyard geometry, inspired by a campus photograph; dimensions are illustrative.</p>
      </>}
      {stage!==3 && (!automatic||engineering) && <div className="pg-camera-panel" aria-label="SLAM camera controls">
        <span>CAMERA VIEW</span>
        {["orbit","follow","top","front","left","right","rear"].map(mode=><button type="button" key={mode} aria-pressed={cameraMode===mode} onClick={()=>{setCameraMode(mode);window.dispatchEvent(new CustomEvent("pg-slam-camera",{detail:{mode}}));}}>{mode[0].toUpperCase()+mode.slice(1)}</button>)}
        <button type="button" className="pg-camera-drag" aria-label="Rotate camera; use arrow keys or drag" aria-pressed={cameraMode==="free"} onKeyDown={event=>{const delta:Record<string,[number,number]>={ArrowLeft:[-15,0],ArrowRight:[15,0],ArrowUp:[0,15],ArrowDown:[0,-15]};if(!delta[event.key])return;event.preventDefault();event.stopPropagation();const [dx,dy]=delta[event.key];setCameraMode("free");window.dispatchEvent(new CustomEvent("pg-slam-camera-rotate",{detail:{dx,dy}}));}} onPointerDown={event=>{event.currentTarget.setPointerCapture(event.pointerId);cameraDrag.current={x:event.clientX,y:event.clientY};}} onPointerMove={event=>{if(!cameraDrag.current)return;const dx=event.clientX-cameraDrag.current.x,dy=event.clientY-cameraDrag.current.y;cameraDrag.current={x:event.clientX,y:event.clientY};setCameraMode("free");window.dispatchEvent(new CustomEvent("pg-slam-camera-rotate",{detail:{dx,dy}}));}} onPointerUp={()=>{cameraDrag.current=null;}} onPointerCancel={()=>{cameraDrag.current=null;}}>Drag to rotate ↔</button>
      </div>}
      {(!automatic||manual||engineering) && <div className="pg-drive-controls">
        <span>{manual ? "Manual mode" : "Autonomous demo"} · WASD / arrows</span>
        {[["ArrowLeft", "←"], ["ArrowUp", "↑"], ["ArrowDown", "↓"], ["ArrowRight", "→"]].map(([key, label]) =>
          <button key={key} type="button" aria-label={`Drive simulation ${key}`} onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            setManualMode(true);
            keys.current.add(key);
          }} onPointerUp={() => keys.current.delete(key)} onPointerCancel={() => keys.current.delete(key)}>{label}</button>,
        )}
      </div>}
    </div>}
    {summary && <div className="pg-reduced-summary" role="dialog" aria-modal="true" aria-labelledby="reduced-story-title">
      <div>
        <p className="clean-label">A reduced-motion introduction</p>
        <h2 id="reduced-story-title">A journey through robotics</h2>
        <ol>
          <li><strong>Where it all began.</strong> The journey begins in Xanthi, Greece, in a simulated environment inspired by the engineering campus of Democritus University of Thrace (DUTH).</li>
          <li><strong>Perceive.</strong> Geometric range observations reveal the surrounding architecture.</li>
          <li><strong>Understand.</strong> A mobile robot builds a map and estimates its position.</li>
          <li><strong>Meet Panagiota.</strong> A friendly humanoid connects her academic journey, industry experience and passion for robotics.</li>
        </ol>
        <button ref={summaryClose} type="button" onClick={finish}>Continue to portfolio</button>
        <button type="button" onClick={toggleNarration}>{voice ? "Stop narration" : "Listen to the welcome"}</button>
      </div>
    </div>}
  </>;
}
