"use client";
import Link from "next/link";

const exhibits=[
 {id:"aerial",number:"01",title:"Aerial perception",tag:"3D / LiDAR",description:"Fly around the mapped ECE buildings A and B in Kimmeria and observe simulated range measurements.",action:"Replay aerial experience",event:"pg-replay-intro"},
 {id:"slam",number:"02",title:"Autonomous navigation",tag:"2D / SLAM",description:"Drive the TurtleBot, build an occupancy map from noisy range data and inspect localization diagnostics.",action:"Open SLAM simulator",event:"pg-open-slam"},
] as const;
export function RoboticsLab(){
 return <section id="robotics-lab" className="clean-section pg-lab-section" aria-labelledby="robotics-lab-heading">
  <header><p className="clean-label">Interactive engineering / browser-based simulation</p><h2 id="robotics-lab-heading">Robotics Lab</h2><p>Explore the algorithms behind perception, mapping and intelligent motion. The virtual environments and sensor measurements are simulated.</p></header>
  <div className="pg-lab-grid">{exhibits.map(item=><article key={item.id}><span className="clean-label">{item.number} / {item.tag}</span><svg viewBox="0 0 240 90" aria-hidden="true" className="pg-lab-diagram">{item.id==="aerial"?<g fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M22 63l48-28 45 26-48 27zM125 54l48-28 45 26-48 27zM98 50l38-8 12 9-38 8z"/><path strokeDasharray="3 4" d="M120 15L65 64M120 15l53 39M120 15l-9 43"/><circle cx="120" cy="15" r="5"/><path d="M103 10l34 10m-34 0l34-10"/></g>:<g fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M25 15h185v60H25zM95 30h53v29H95z"/><path strokeDasharray="3 4" d="M45 62V27h130v35H45"/><circle cx="65" cy="48" r="8"/><path d="M65 48l-40-26m40 26l30-18M65 48l30 11M65 48L25 75"/></g>}</svg><h3>{item.title}</h3><p>{item.description}</p><button className="pg-lab-action" type="button" onClick={()=>window.dispatchEvent(new Event(item.event))}>{item.action} <span aria-hidden="true">↗</span></button></article>)}
  <article><span className="clean-label">03 / Research evidence</span><svg viewBox="0 0 240 90" className="pg-lab-diagram" aria-hidden="true"><g fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M20 70h200M20 10v60M30 58l35-10 35 4 35-20 35-12"/><path strokeDasharray="4 4" d="M135 32l35 2 45-12M135 32l35-10 45-16M135 32l35 16 45 8"/></g></svg><h3>Motion prediction</h3><p>Explore the thesis methodology and documented experimental evaluation of vulnerable road-user trajectories.</p><Link className="pg-lab-action" href="/projects/diploma-thesis">Read the research ↗</Link></article></div>
  <Link className="clean-primary" href="/research/lab">Open Intelligent Systems Lab ↗</Link> <Link className="clean-link" href="/research">Research methodology ↗</Link><p className="pg-case-note">Diagrams are conceptual. Simulation outputs do not establish physical-world robot performance.</p>
 </section>;
}
