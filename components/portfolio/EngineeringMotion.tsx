export function EngineeringMotion() {
  return <figure className="engineering-motion" aria-label="Animated conceptual illustration of sensing, estimation and decision making">
    <svg viewBox="0 0 760 240" role="img" aria-labelledby="motion-title motion-desc">
      <title id="motion-title">From signals to systems</title><desc id="motion-desc">A conceptual engineering illustration showing a moving signal, sensing nodes, and a wireframe network. It is not experimental data.</desc>
      <defs><pattern id="eng-grid" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M32 0H0V32" fill="none" stroke="currentColor" strokeOpacity=".10"/></pattern><linearGradient id="eng-line"><stop stopColor="#52c8ce" stopOpacity=".15"/><stop offset="1" stopColor="#52c8ce"/></linearGradient></defs>
      <rect width="760" height="240" fill="url(#eng-grid)"/>
      <g fill="none" stroke="#74cbd1" strokeOpacity=".5"><path d="M25 121H151L190 72H270L310 121H390L430 166H518L555 121H735"/><path d="M151 121V185H270M390 121V55H518M555 121V190H686" strokeDasharray="4 7"/><path d="M190 72L270 185 430 166 518 55 686 190" strokeOpacity=".24"/></g>
      <path className="eng-signal" d="M25 121H151L190 72H270L310 121H390L430 166H518L555 121H735" stroke="url(#eng-line)" strokeWidth="3" strokeDasharray="40 280" strokeLinecap="round" fill="none"/>
      {[{x:151,y:121},{x:390,y:121},{x:555,y:121}].map((n,i)=><g key={n.x}><circle className="eng-pulse" style={{animationDelay:i*0.55+"s"}} cx={n.x} cy={n.y} r="23" stroke="#6bdee2" fill="none"/><circle cx={n.x} cy={n.y} r="7" fill="#9be6e6"/><circle cx={n.x} cy={n.y} r="13" stroke="#74cbd1" fill="none"/></g>)}
      <g fill="#c6e8ed" fontSize="11" fontFamily="monospace" letterSpacing="2"><text x="35" y="33">01 / SENSE</text><text x="299" y="33">02 / UNDERSTAND</text><text x="568" y="33">03 / ACT</text></g>
      <g stroke="#74cbd1" fill="none" strokeOpacity=".7"><rect x="248" y="168" width="44" height="35" rx="4"/><path d="M257 178h26m-26 7h15m-15 7h21"/><path d="M500 55l18-15 18 15-18 15zM500 55v20l18 15 18-15V55M518 70v20"/><circle cx="686" cy="190" r="13"/><path d="M678 190h16m-8-8v16"/></g>
      <g className="eng-orbit" fill="none" stroke="#74cbd1" strokeOpacity=".34"><ellipse cx="390" cy="121" rx="61" ry="25" transform="rotate(-29 390 121)"/><ellipse cx="390" cy="121" rx="61" ry="25" transform="rotate(29 390 121)"/></g>
    </svg>
    <figcaption><span>ENGINEERING / SYSTEMS THINKING</span><span>Conceptual motion graphic</span></figcaption>
  </figure>;
}
