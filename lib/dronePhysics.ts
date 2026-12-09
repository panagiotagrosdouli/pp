import type { Vector3 } from "three";

// Illustrative scene units, not a calibrated aircraft or certified sensor.
export const AERIAL_SENSOR_RANGE = 80;
export function limitVelocityStep(current: Vector3, target: Vector3, dt: number, acceleration: number) {
  const dx = target.x-current.x, dy=target.y-current.y, dz=target.z-current.z;
  const distance=Math.hypot(dx,dy,dz);
  if (distance===0) return current;
  const fraction=Math.min(1,Math.max(0,dt)*Math.max(0,acceleration)/distance);
  return current.set(current.x+dx*fraction,current.y+dy*fraction,current.z+dz*fraction);
}

// Braking envelope for illustrative kinematic survey; units are scene units.
export function surveyTargetSpeed(distance:number,blendCorner:boolean,verticalFraction:number){
  const cruise=7.5-4.5*Math.min(1,Math.abs(verticalFraction));
  const remaining=Math.max(0,distance);
  return Math.min(cruise,blendCorner?Math.sqrt(2*4*remaining+9):Math.min(remaining*2,Math.sqrt(2*4*remaining)));
}

// Deterministic independent noise stream for repeatable synthetic range experiments.
export function createRangeNoise(seed:number,sigma:number){
 let state=seed>>>0;
 const uniform=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return (state+.5)/4294967296;};
 return ()=>Math.sqrt(-2*Math.log(uniform()))*Math.cos(2*Math.PI*uniform())*Math.max(0,sigma);
}

/** A conservative corner-cutting radius for level cruise; vertical gates and
 * near reversals must settle. Distances are local scene metres when mapped. */
export function surveyCornerRadius(incoming:Vector3,outgoing:Vector3){
 const a=incoming.length(),b=outgoing.length();
 if(a<.01||b<.01||Math.abs(incoming.y)>1||Math.abs(outgoing.y)>1)return 0;
 const cosine=incoming.dot(outgoing)/(a*b);
 if(cosine<-.5)return 0;
 return Math.min(3,a*.22,b*.22);
}

/** Shortest angular error with a bounded slew; never interpolate wrapped angles linearly. */
export function slewHeading(current:number,desired:number,maxDelta:number){
 const error=Math.atan2(Math.sin(desired-current),Math.cos(desired-current));
 const step=Math.max(0,maxDelta);
 return current+Math.max(-step,Math.min(step,error));
}

/** A level survey reference with rounded quadratic corners and arc-length samples.
 * Only the desired path is smoothed: aircraft motion remains rigid-body dynamics. */
export type RoundedSurveyPath={points:Vector3[];lengths:number[];length:number};
export function roundedSurveyPath(waypoints:readonly Vector3[]):RoundedSurveyPath{
 if(waypoints.length<2)throw new Error("Survey requires two points");
 const points=[waypoints[0].clone()];
 const incoming=waypoints[0].clone(),outgoing=incoming.clone();
 for(let i=1;i<waypoints.length-1;i++){
  const p=waypoints[i];
  incoming.subVectors(p,waypoints[i-1]);outgoing.subVectors(waypoints[i+1],p);
  const radius=surveyCornerRadius(incoming,outgoing);
  if(radius===0){points.push(p.clone());continue;}
  const entry=p.clone().addScaledVector(incoming.normalize(),-radius);
  const exit=p.clone().addScaledVector(outgoing.normalize(),radius);
  points.push(entry);
  for(let k=1;k<=16;k++){
   const t=k/16,u=1-t;
   points.push(entry.clone().multiplyScalar(u*u).addScaledVector(p,2*u*t).addScaledVector(exit,t*t));
  }
 }
 points.push(waypoints[waypoints.length-1].clone());
 const lengths=[0];for(let i=1;i<points.length;i++)lengths.push(lengths[i-1]+points[i].distanceTo(points[i-1]));
 return {points,lengths,length:lengths[lengths.length-1]};
}
export function sampleSurveyPath(path:RoundedSurveyPath,s:number){
 const distance=Math.max(0,Math.min(path.length,s));
 let i=1;while(i<path.lengths.length-1&&path.lengths[i]<distance)i++;
 const fraction=(distance-path.lengths[i-1])/Math.max(1e-9,path.lengths[i]-path.lengths[i-1]);
 return path.points[i-1].clone().lerp(path.points[i],fraction);
}
/** Project onto a local forward window, avoiding a jump to the end of a closed loop.
 * Lookahead gives continuous turn anticipation. The final gate requires actual settling. */
export function followSurveyPath(path:RoundedSurveyPath,position:Vector3,progress:number){
 const lo=Math.max(0,progress-1),hi=Math.min(path.length,progress+8);
 let best=Infinity,projected=progress;
 for(let i=1;i<path.points.length;i++){
  const start=path.lengths[i-1],end=path.lengths[i],len=end-start;
  if(end<lo||start>hi||len<1e-9)continue;
  const a=path.points[i-1],delta=path.points[i].clone().sub(a);
  const fraction=Math.max((Math.max(start,lo)-start)/len,Math.min((Math.min(end,hi)-start)/len,position.clone().sub(a).dot(delta)/(len*len)));
  const error=a.clone().addScaledVector(delta,fraction).distanceToSquared(position);
  if(error<best){best=error;projected=start+fraction*len;}
 }
 const s=Math.max(progress,Math.min(path.length,projected));
 const remaining=path.length-s;
 const goal=sampleSurveyPath(path,Math.min(path.length,s+2.6));
 const target=goal.sub(position);
 const end=path.points[path.points.length-1];
 const endDistance=position.distanceTo(end);
 const speed=Math.min(3.2,Math.sqrt(2*1.25*remaining),target.length()*1.25);
 if(remaining<.7){target.subVectors(end,position).multiplyScalar(1.0).clampLength(0,1.0);}
 else if(target.lengthSq()>1e-12){target.normalize().multiplyScalar(speed);}
 const tangent=sampleSurveyPath(path,Math.min(path.length,s+1.6)).sub(sampleSurveyPath(path,Math.max(0,s-.7)));
 return {progress:s,target,yaw:Math.atan2(-tangent.x,-tangent.z),nearEnd:remaining<.7&&endDistance<.25};
}
