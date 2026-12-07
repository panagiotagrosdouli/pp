"use client";
import { useState } from "react";

export function RoboticsVignette() {
  const [paused, setPaused] = useState(false);
  return (
    <figure className="robot-vignette" data-paused={paused}>
      <svg viewBox="0 0 640 164" role="img" aria-labelledby="robot-title robot-desc">
        <title id="robot-title">Autonomous mobile robot illustration</title>
        <desc id="robot-desc">A stylized mobile robot with rotating sensor, scanning rays and a dotted navigation path. Decorative illustration, not experimental data.</desc>
        <defs>
          <pattern id="robot-grid" width="36" height="24" patternUnits="userSpaceOnUse"><path d="M36 0H0V24" fill="none" stroke="currentColor" strokeOpacity=".09"/></pattern>
          <linearGradient id="robot-shell" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#d8e6f4"/><stop offset="1" stopColor="#819ab5"/></linearGradient>
          <linearGradient id="robot-front" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#314b68"/><stop offset="1" stopColor="#142438"/></linearGradient>
          <radialGradient id="robot-shadow"><stop stopColor="#071526" stopOpacity=".25"/><stop offset="1" stopColor="#071526" stopOpacity="0"/></radialGradient>
        </defs>
        <rect width="640" height="164" fill="url(#robot-grid)"/>
        <g fill="none" stroke="currentColor" strokeWidth="1.2" opacity=".23">
          <path d="M18 127H622M18 133H622"/><path d="M44 111L99 97 155 108 214 88 289 99 350 70 433 92 496 56 595 56" strokeDasharray="3 7"/>
          <circle cx="595" cy="56" r="13"/><circle cx="595" cy="56" r="4"/>
          <path d="M579 56h32m-16-16v32"/>
        </g>
        <path className="robot-trace" d="M44 111L99 97 155 108 214 88 289 99 350 70 433 92 496 56 595 56" fill="none" stroke="currentColor" strokeWidth="1.7" strokeDasharray="8 12"/>
        <g className="robot-travel">
          <ellipse cx="273" cy="132" rx="74" ry="15" fill="url(#robot-shadow)"/>
          <g className="robot-scan" fill="none" stroke="currentColor" strokeWidth="1">
            <path d="M269 55L340 13M269 55L365 42M269 55L364 78" opacity=".45"/>
            <path d="M329 20Q369 45 352 80" strokeDasharray="3 5" opacity=".4"/>
            <circle cx="340" cy="13" r="2" fill="currentColor"/><circle cx="365" cy="42" r="2" fill="currentColor"/>
          </g>
          <g stroke="#182d42" strokeWidth="2">
            <rect x="208" y="106" width="25" height="27" rx="9" fill="#192b3e"/>
            <rect x="304" y="101" width="25" height="29" rx="9" fill="#192b3e"/>
            <circle cx="220" cy="119" r="6" fill="#69839e"/><circle cx="316" cy="115" r="6" fill="#69839e"/>
            <path d="M201 84L244 65 323 73 343 96 298 117 221 110Z" fill="url(#robot-shell)" strokeLinejoin="round"/>
            <path d="M221 110L298 117 343 96V109L299 130 221 122 201 104V84Z" fill="url(#robot-front)" strokeLinejoin="round"/>
            <path d="M214 87L247 74 317 81 329 94 295 109 230 102Z" fill="#b9cddd" strokeWidth="1"/>
            <path d="M245 76V59L272 48 298 56V81L271 92 245 84Z" fill="url(#robot-shell)" strokeLinejoin="round"/>
            <path d="M271 67L298 56V81L271 92Z" fill="#526f8b"/>
            <path d="M249 65L267 69V79L249 75Z" fill="#122638"/>
            <g className="robot-lidar"><ellipse cx="271" cy="51" rx="16" ry="6" fill="#48647e"/><path d="M255 51v-7q16-10 32 0v7" fill="#172b40"/><ellipse cx="271" cy="44" rx="16" ry="6" fill="#8ea9c2"/><path d="M260 44h22" stroke="#78dff2" strokeWidth="2.5"/></g>
          </g>
          <path d="M236 115L253 117M309 116L325 108" stroke="#78dff2" strokeWidth="3" strokeLinecap="round" className="robot-light"/>
          <circle cx="258" cy="73" r="2.5" fill="#78dff2" className="robot-light"/>
        </g>
      </svg>
      <figcaption><span>Autonomous systems · Illustrative animation</span><button type="button" onClick={()=>setPaused(v=>!v)} aria-pressed={paused}>{paused?"Play":"Pause"}</button></figcaption>
    </figure>
  );
}
