import {ekfSlam} from './ekfSlam';
import {quadrotor,planGrid,navigationObstacles} from './advancedDynamics';
// SI units. Synthetic experiments, not calibrated hardware or trained AI.
export type Sample = {t:number;x:number;y:number;value:number};
export type Mode = 'flight'|'trajectory'|'optical'|'arm'|'lidar'|'localization'|'inverse'|'ber'|'quadrotor'|'navigation'|'slam';
export function experiment(mode:Mode,p:number):Sample[]{
 const out:Sample[]=[];
 if(mode==='slam')return ekfSlam(p).map(s=>({t:s.t,x:s.t,y:s.error,value:s.positionSigma}));
 if(mode==='quadrotor')return quadrotor(p).map(s=>({t:s.t,x:s.t,y:s.position[2],value:s.position[0]}));
 if(mode==='navigation')return planGrid(11,11,[0,0],[10,10],navigationObstacles(p)).map(([x,y],i)=>({t:i,x,y,value:i}));
 if(mode==='localization')return localization(p);
 if(mode==='inverse'){for(let i=0;i<=100;i++){const t=i*.05,x=p*Math.cos(t),y=p*Math.sin(t),q=inverseArm(x,y);if(q)out.push({t,x:Math.cos(q.a)+.7*Math.cos(q.a+q.b),y:Math.sin(q.a)+.7*Math.sin(q.a+q.b),value:q.b});}return out;}
 if(mode==='ber'){for(let i=0;i<=100;i++){const d=i*.5,ebn0=1000*Math.exp(-p*d);out.push({t:d,x:d,y:bpskBer(ebn0),value:ebn0});}return out;}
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
  const noise=gaussian(42);
  for(let i=0;i<=180;i++){const a=i*Math.PI/180*2,dx=Math.cos(a),dy=Math.sin(a);let r=8;for(const [xmin,xmax,ymin,ymax] of [[2,4,-1,1],[-3,-2,1,3],[-1,1,-4,-3]]){let lo=0,hi=r;for(const [d,mn,mx] of [[dx,xmin,xmax],[dy,ymin,ymax]]){if(Math.abs(d)<1e-10){if(mn>0||mx<0){lo=Infinity;break;}}else{lo=Math.max(lo,Math.min(mn/d,mx/d));hi=Math.min(hi,Math.max(mn/d,mx/d));}}if(lo<=hi)r=Math.min(r,lo);}const measured=Math.max(0,Math.min(8,r+p*noise()));out.push({t:i*2,x:measured*dx,y:measured*dy,value:r});}
 }
 return out;
}
export function trajectoryErrors(samples:Sample[]){const errors=samples.map(s=>Math.abs(s.y-s.value));return {ade:errors.reduce((a,b)=>a+b,0)/errors.length,fde:errors[errors.length-1]};}

// Seeded Gaussian noise using Box–Muller and a 32-bit LCG.
export function gaussian(seed:number){
 let state=seed>>>0;
 const uniform=()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return (state+1)/4294967297;};
 return ()=>Math.sqrt(-2*Math.log(uniform()))*Math.cos(2*Math.PI*uniform());
}
// Analytic inverse kinematics, elbow-up branch; unreachable targets rejected.
export function inverseArm(x:number,y:number){
 const c=(x*x+y*y-1-.49)/1.4;
 if(!Number.isFinite(c)||c < -1-1e-10||c > 1+1e-10)return null;
 const b=Math.acos(Math.max(-1,Math.min(1,c)));
 return {a:Math.atan2(y,x)-Math.atan2(.7*Math.sin(b),1+.7*Math.cos(b)),b};
}
// Scalar recursive Kalman position estimator with known velocity input.
// This is localization, not simultaneous landmark mapping.
export function localization(sigma:number):Sample[]{
 const random=gaussian(42),out:Sample[]=[];let x=0,P=1;
 const dt=.1,Q=.0025,R=Math.max(1e-9,sigma*sigma);
 for(let i=0;i<=100;i++){
  const t=i*dt,truth=t;
  if(i>0){x+=dt;P+=Q;}
  const z=truth+sigma*random(),K=P/(P+R);
  x+=K*(z-x);P=(1-K)*P;
  out.push({t,x:t,y:truth,value:x});
 }
 return out;
}
// Ideal coherent BPSK in AWGN, conditional on Eb/N0 (linear).
export function bpskBer(ebn0:number){
 if(ebn0<0||!Number.isFinite(ebn0))throw new Error('Invalid Eb/N0');
 if(ebn0===0)return .5;
 const x=Math.sqrt(ebn0),t=1/(1+.3275911*x);
 return .5*Math.max(0,(((((1.061405429*t-1.453152027)*t+1.421413741)*t-.284496736)*t+.254829592)*t)*Math.exp(-x*x));
}
