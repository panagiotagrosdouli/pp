"use client";
export function WorldLaunch(){return <button id="world-replay" type="button" className="pg-world-launch pg-signature-launch" onClick={()=>window.dispatchEvent(new Event("pg-replay-intro"))}>Explore my world (simulation) <span aria-hidden="true">↗</span></button>;}
