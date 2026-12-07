// SI units. Synthetic experiments, not calibrated hardware or trained AI.
export type Sample = {t:number;x:number;y:number;value:number};
export type Mode = 'flight'|'trajectory'|'optical'|'arm'|'lidar';
export function experiment(mode:Mode,p:number):Sample[]{
 const out:Sample[]=[];
 if(mode==='flight'){
  // Vertical rigid-body translation, PD thrust feedback, quadratic drag.
  let z=0,v=0; const dt=.005,m=1.2,g=9.81,target=5;
  for(let i=0;i<=2000;i++){
   if(i%20===0)out.push({t:i*dt,x:i*dt,y:z,value:v});
   const thrust=Math.max(0,Math.min(2.5*m*g,m*(g+p*(target-z)-3*v)));
   v+=dt*((thrust-.18*v*Math.abs(v))/m-g);z+=dt*v;if(z<0){z=0;v=Math.max(0,v);}
  }
 }else if(mode==='trajectory'){
  // Constant-velocity forecast versus a synthetic accelerating target.
  for(let i=0;i<=100;i++){const t=i*.05;const actual=1.4*t+.5*p*t*t;out.push({t,x:t,y:actual,value:1.4*t});}
 }else if(mode==='optical'){
  // Beer–Lambert optical power; ideal coherent BPSK with fixed noise power.
  for(let i=0;i<=100;i++){const d=i*.5,snr=1000*Math.exp(-p*d);out.push({t:d,x:d,y:10*Math.log10(snr),value:snr});}
 }else if(mode==='arm'){
  // Planar two-link forward kinematics (1 m and 0.7 m links).
  for(let i=0;i<=100;i++){const t=i*.05,a=t,b=p;out.push({t,x:Math.cos(a)+.7*Math.cos(a+b),y:Math.sin(a)+.7*Math.sin(a+b),value:Math.sqrt(1+.49+1.4*Math.cos(b))});}
 }else{
  // Exact ray/axis-aligned rectangle intersection, sensor at origin.
  for(let i=0;i<=180;i++){const a=i*Math.PI/180*2,dx=Math.cos(a),dy=Math.sin(a);let r=8;for(const [xmin,xmax,ymin,ymax] of [[2,4,-1,1],[-3,-2,1,3],[-1,1,-4,-3]]){let lo=0,hi=r;for(const [d,mn,mx] of [[dx,xmin,xmax],[dy,ymin,ymax]]){if(Math.abs(d)<1e-10){if(mn>0||mx<0){lo=Infinity;break;}}else{lo=Math.max(lo,Math.min(mn/d,mx/d));hi=Math.min(hi,Math.max(mn/d,mx/d));}}if(lo<=hi)r=Math.min(r,lo);}const measured=Math.max(0,Math.min(8,r+p*Math.sin(i*12.9898)));out.push({t:i*2,x:measured*dx,y:measured*dy,value:r});}
 }
 return out;
}
export function trajectoryErrors(samples:Sample[]){const errors=samples.map(s=>Math.abs(s.y-s.value));return {ade:errors.reduce((a,b)=>a+b,0)/errors.length,fde:errors[errors.length-1]};}
