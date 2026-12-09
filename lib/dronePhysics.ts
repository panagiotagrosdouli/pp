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
