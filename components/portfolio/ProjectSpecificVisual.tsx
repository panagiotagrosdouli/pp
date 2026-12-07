import Image from "next/image";

type Figure = {
  src: string;
  alt: string;
  title: string;
  caption: string;
  type: "Simulated experiment" | "Architecture diagram";
  source?: string;
};

type ProjectVisual = {
  eyebrow: string;
  heading: string;
  narrative: string;
  stages: readonly string[];
  question: string;
  figures?: readonly Figure[];
};

const registry: Record<string, ProjectVisual> = {
  "aegis-vio": {
    eyebrow:"Visual-inertial estimator prototype",
    heading:"Track estimation confidence, not only pose.",
    narrative:"The AEGIS-VIO prototype focuses on error-state filtering, covariance consistency and translating degraded visual-inertial estimates into protective decisions.",
    stages:["Camera / IMU", "15-state error-state estimation", "NIS / NEES monitoring", "Continue / slow / halt / relocalize"],
    question:"When do consistency diagnostics warrant a change in navigation behavior?",
  },
  "adaptive-multimodal-slam": {
    eyebrow:"Adaptive multimodal localization",
    heading:"Weight sensing by reliability.",
    narrative:"The sensor-fusion project investigates reliability-aware measurements, adaptive covariance and uncertainty consistency when camera, inertial or other sensory inputs degrade.",
    stages:["Multimodal sensor streams", "Quality / degradation diagnosis", "Adaptive covariance + fusion", "State + uncertainty evaluation"],
    question:"When should an estimator reduce confidence in a degraded modality?",
    figures:[{src:"/project-media/adaptive-slam-pipeline.svg",alt:"Adaptive sensor-fusion SLAM research architecture showing sensing, reliability weighting and estimation",title:"Adaptive SLAM research pipeline",caption:"Project architecture for reliability-aware multimodal localization.",type:"Architecture diagram"}],
  },
  "dynnav": {
    eyebrow:"Recoverability-aware planning",
    heading:"Plan for the way back, not just the way forward.",
    narrative:"DynNav compares geometric feasibility, risk and loss of recovery options during online navigation. Its repository contains reproducible grid-world research experiments.",
    stages:["Map + candidate routes", "Risk / irreversibility cost", "Constraint-aware planning", "Returnability analysis"],
    question:"Can preserving returnability avoid brittle route commitments?",
    figures:[
      {src:"/project-media/dynnav-routes.png",alt:"DynNav experimental grid-world route comparison with hard irreversibility constraint and soft risk penalty",title:"Hard constraint vs soft penalty",caption:"DynNav Contribution 04: simulated comparison of hard irreversibility constraints and soft penalties.",type:"Simulated experiment",source:"https://github.com/panagiotagrosdouli/DynNav"},
      {src:"/project-media/dynnav-returnability.png",alt:"DynNav simulated grid-world returnability heatmap",title:"Returnability heatmap",caption:"DynNav simulated grid-world returnability analysis.",type:"Simulated experiment",source:"https://github.com/panagiotagrosdouli/DynNav"},
    ],
  },
  "safecrossai": {
    eyebrow:"Completed diploma thesis · motion forecasting",
    heading:"Forecast trajectories and examine uncertainty.",
    narrative:"The diploma thesis compares recurrent, attention-based, graph-based and probabilistic sequence models for predicting vulnerable road-user motion at smart intersections.",
    stages:["Observed trajectories + context", "LSTM / GRU / Transformer / GNN", "Deterministic + MDN forecasts", "ADE / FDE / uncertainty"],
    question:"How does contextual information change prediction accuracy and uncertainty?",
  },
  "openuwoc-ai": {
    eyebrow:"Underwater optical communication",
    heading:"Account for uncertainty in an optical channel.",
    narrative:"OpenUWOC-AI studies channel modelling and AI-assisted receiver adaptation for underwater links, with a simulation-first experimental strategy.",
    stages:["Information + modulation", "Underwater optical channel", "Receiver / AI adaptation", "BER and reliability evaluation"],
    question:"How might channel-state uncertainty inform robust communication decisions?",
    figures:[{src:"/project-media/openuwoc-pipeline.svg",alt:"Project-specific underwater optical link and AI-assisted receiver research pipeline",title:"Underwater communication pipeline",caption:"OpenUWOC-AI research architecture for the underwater optical link and adaptive receiver.",type:"Architecture diagram"}],
  },
  "urban-segmentation-delivery-robot": {
    eyebrow:"Urban-scene perception · CamVid",
    heading:"Look beyond global segmentation accuracy.",
    narrative:"This separate segmentation study compares label-space choices and segmentation architectures, with special attention to pedestrian-class failures.",
    stages:["CamVid image + labels", "U-Net / DeepLabV3+ / SegFormer", "Predicted semantic mask", "mIoU + class-wise failure review"],
    question:"Does high aggregate segmentation accuracy conceal failures on safety-relevant classes?",
  },
  "risk-aware-uav-return-to-home": {
    eyebrow:"UAV contingency planning · simulation",
    heading:"Make return decisions under uncertain energy.",
    narrative:"The return-to-home prototype combines battery-state estimation, wind uncertainty and path-energy modelling to study risk-aware mission decisions.",
    stages:["Battery state belief", "Wind + path-energy model", "Monte Carlo safe-return estimate", "Return / reroute / land"],
    question:"When does uncertainty make early return safer than continuing the mission?",
  },
  "real-time-driving-scene-segmentation": {
    eyebrow:"Efficient computer vision",
    heading:"Evaluate accuracy alongside runtime cost.",
    narrative:"The real-time segmentation prototype includes configurable training, inference and timing utilities for examining perception-performance trade-offs.",
    stages:["Image + model configuration", "Segmentation inference", "Latency / FPS profiling", "Accuracy–runtime comparison"],
    question:"Which architectures best balance class-wise performance and compute requirements?",
  },
  "neuromorphic-robot-snn": {
    eyebrow:"Neuromorphic control · closed-loop simulation",
    heading:"Compare stateful spiking and conventional control.",
    narrative:"The comparative simulation uses ANN and LIF-based SNN policies under a shared 2D task, with controlled observation degradation and repeatability as central requirements.",
    stages:["Robot observations", "ANN vs LIF-SNN policy", "Noise / delay / dropout", "Tracking + activity evaluation"],
    question:"Does internal spiking state change robustness when observations degrade?",
  },
  "formula-1-race-simulation": {
    eyebrow:"Motorsport engineering · simulation outputs",
    heading:"Compare choices before the race unfolds.",
    narrative:"The Formula 1 research platform models lap-by-lap race evolution and strategy alternatives, including tyre, fuel, pit, traffic and stochastic race-event effects.",
    stages:["Race + driver configuration", "Tyre / fuel / event models", "Lap-by-lap strategy engine", "Race-time comparisons"],
    question:"How do compound sequences and pit strategies change simulated race time?",
    figures:[{src:"/project-media/f1-strategy.png",alt:"Formula 1 project-generated race strategy simulation chart comparing compound sequences across laps",title:"Strategy scenarios — simulated lap time",caption:"Simulation output comparing race-strategy scenarios across tyre compounds.",type:"Simulated experiment"}],
  },
  "uncertainty-aware-navigation": {
    eyebrow:"Belief-space navigation",
    heading:"Turn uncertainty into planner decisions.",
    narrative:"This planning prototype studies belief maps, risk signals, recoverability and a supervisory navigation layer under partial observability.",
    stages:["Uncertain map / robot state", "Belief + risk modelling", "Recoverability-aware planner", "Runtime supervision"],
    question:"Can risk and recoverability information reduce fragile navigation choices?",
    figures:[{src:"/project-media/uncertainty-nav-pipeline.svg",alt:"Research architecture linking uncertain observations, belief mapping, risk and recoverability-aware planning",title:"Uncertainty-aware navigation architecture",caption:"Project architecture linking belief, risk and recoverability-aware planning.",type:"Architecture diagram"}],
  },
  "aether": {
    eyebrow:"Future study · research design",
    heading:"Study exploration before claiming results.",
    narrative:"AETHER is an exploration and trajectory-planning research direction. The proposed pipeline can be developed into explicit simulation experiments and evaluated against robust planning baselines.",
    stages:["Environmental belief", "Candidate exploration paths", "Risk heuristics", "Planned comparative evaluation"],
    question:"How should uncertainty and heuristic risk influence exploration?",
  },
};

const assetBase = process.env.GITHUB_ACTIONS === "true" ? "/pp" : "";

export function ProjectSpecificVisual({ slug }: { slug: string }) {
  const item = registry[slug];
  if (!item) return null;
  return (
    <section className="grid gap-5 border-t border-[#dce8f0] py-10 md:grid-cols-[195px_minmax(0,1fr)] md:gap-9" aria-label="Project architecture and figures">
      <h2 className="pt-1 text-xs font-semibold uppercase tracking-[.15em] text-[#078da8]">System architecture</h2>
      <div className="min-w-0">
        <p className="max-w-3xl text-sm leading-8 text-[#526780]">{item.narrative}</p>
        <ol className="mt-7 grid gap-5 border-y border-[#dce8f0] py-5 sm:grid-cols-2 lg:grid-cols-4">
          {item.stages.map((stage, i) => <li key={stage}><span className="text-xs font-semibold text-[#078da8]">0{i+1}</span><p className="mt-2 text-sm leading-6 text-[#294764]">{stage}</p></li>)}
        </ol>
        {item.figures?.length ? <div className={"mt-9 grid gap-7 " + (item.figures.length > 1 ? "md:grid-cols-2" : "")}>
          {item.figures.map(fig=><figure key={fig.src} className="min-w-0">
            <div className="overflow-hidden rounded-xl border border-[#dbe8f0] bg-white"><Image src={assetBase + fig.src} alt={fig.alt} width={1200} height={780} className="max-h-[380px] w-full object-contain"/></div>
            <figcaption className="mt-3"><p className="text-xs font-semibold uppercase tracking-[.12em] text-[#078da8]">{fig.type}</p><p className="mt-2 font-serif text-2xl font-semibold">{fig.title}</p><p className="mt-1 text-xs leading-6 text-[#526780]">{fig.caption}</p>{fig.source ? <a href={fig.source} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs font-semibold text-[#078da8] hover:underline">Source repository ↗</a>:null}</figcaption>
          </figure>)}
        </div>:null}
      </div>
    </section>
  );
}
