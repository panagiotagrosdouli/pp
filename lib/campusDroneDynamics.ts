import {Matrix4,Quaternion,Vector3,Box3} from "three";

// Three.js right-handed frame: x east, y up, z south. SI units in mapped scene.
// Generic quadrotor parameters, not a calibrated model of a named aircraft.
export const CAMPUS_DRONE={mass:1.2,gravity:9.81,arm:.18,reaction:.015,drag:.16,step:.005,maxTilt:20*Math.PI/180,maxJerk:4,maxYawRate:.65,motorTau:.045} as const;
const {mass:m,gravity:g,arm:l,reaction:k,drag:c}=CAMPUS_DRONE;
const weight=m*g, J=new Vector3(.025,.045,.025), up=new Vector3(0,1,0);
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));
export type FlightDynamics={attitude:Quaternion;omega:Vector3;commandAcceleration:Vector3;commandYaw:number;thrust:number;rotorThrusts:[number,number,number,number]};
export function createFlightDynamics():FlightDynamics{return {attitude:new Quaternion(),omega:new Vector3(),commandAcceleration:new Vector3(),commandYaw:0,thrust:0,rotorThrusts:[weight/4,weight/4,weight/4,weight/4]};}
export function stopFlightDynamics(state:FlightDynamics,velocity:Vector3){
 velocity.set(0,0,0);state.omega.set(0,0,0);state.commandAcceleration.set(0,0,0);
}
// Cascaded velocity/attitude PD control, bounded rotor thrust, rigid-body Euler equations.
// Body angular rates are integrated in body coordinates; quaternion is normalized each step.
// The caller owns contact/collision handling; this integrator models airborne free motion.
export function advanceFlightDynamics(state:FlightDynamics,velocity:Vector3,target:Vector3,dt:number,yaw:number,maxAccel=4):Vector3{
 const displacement=new Vector3();
 if(!(dt>0)||!Number.isFinite(dt))return displacement;
 const n=Math.max(1,Math.ceil(dt/CAMPUS_DRONE.step)),h=dt/n;
 const force=new Vector3(),dragForce=new Vector3(),bodyUp=new Vector3(),desiredUp=new Vector3(),back=new Vector3(),right=new Vector3(),a=new Vector3(),torque=new Vector3(),gyro=new Vector3();
 const basis=new Matrix4(),desiredQ=new Quaternion(),error=new Quaternion(),increment=new Quaternion();
 for(let i=0;i<n;i++){
  dragForce.set(-c*velocity.x*Math.abs(velocity.x),-c*velocity.y*Math.abs(velocity.y),-c*velocity.z*Math.abs(velocity.z));
  a.copy(target).sub(velocity).multiplyScalar(1.7).clampLength(0,maxAccel).sub(state.commandAcceleration).clampLength(0,CAMPUS_DRONE.maxJerk*h);
  state.commandAcceleration.add(a);
  force.copy(state.commandAcceleration).multiplyScalar(m).sub(dragForce);
  force.y=clamp(force.y+weight,.3*weight,2.2*weight);
  const horizontal=Math.hypot(force.x,force.z),limit=force.y*Math.tan(CAMPUS_DRONE.maxTilt);
  if(horizontal>limit){force.x*=limit/horizontal;force.z*=limit/horizontal;}
  desiredUp.copy(force).normalize();
  const yawError=Math.atan2(Math.sin(yaw-state.commandYaw),Math.cos(yaw-state.commandYaw));
  state.commandYaw+=clamp(yawError,-CAMPUS_DRONE.maxYawRate*h,CAMPUS_DRONE.maxYawRate*h);
  back.set(Math.sin(state.commandYaw),0,Math.cos(state.commandYaw));
  right.crossVectors(desiredUp,back).normalize();
  back.crossVectors(right,desiredUp).normalize();
  desiredQ.setFromRotationMatrix(basis.makeBasis(right,desiredUp,back));
  error.copy(state.attitude).invert().multiply(desiredQ);
  const sign=error.w<0?-1:1;
  torque.set(1.2*sign*error.x-.22*state.omega.x,.7*sign*error.y-.23*state.omega.y,1.2*sign*error.z-.22*state.omega.z);
  bodyUp.copy(up).applyQuaternion(state.attitude);
  const T=clamp(force.y/Math.max(.5,bodyUp.y),0,2.4*weight);
  // Rotor layout: front, right, rear, left. Alternate reaction torques about body y.
  let f0=clamp(T/4+torque.x/(2*l)+torque.y/(4*k),0,.65*weight);
  let f1=clamp(T/4+torque.z/(2*l)-torque.y/(4*k),0,.65*weight);
  let f2=clamp(T/4-torque.x/(2*l)+torque.y/(4*k),0,.65*weight);
  let f3=clamp(T/4-torque.z/(2*l)-torque.y/(4*k),0,.65*weight);
  const response=1-Math.exp(-h/CAMPUS_DRONE.motorTau);
  f0=state.rotorThrusts[0]+response*(f0-state.rotorThrusts[0]);f1=state.rotorThrusts[1]+response*(f1-state.rotorThrusts[1]);f2=state.rotorThrusts[2]+response*(f2-state.rotorThrusts[2]);f3=state.rotorThrusts[3]+response*(f3-state.rotorThrusts[3]);
  state.rotorThrusts=[f0,f1,f2,f3];state.thrust=f0+f1+f2+f3;
  torque.set(l*(f0-f2),k*(f0-f1+f2-f3),l*(f1-f3));
  gyro.crossVectors(state.omega,a.copy(state.omega).multiply(J));
  state.omega.addScaledVector(torque.sub(gyro).divide(J),h);
  const speed=state.omega.length();
  if(speed>1e-10)state.attitude.multiply(increment.setFromAxisAngle(a.copy(state.omega).multiplyScalar(1/speed),speed*h)).normalize();
  bodyUp.copy(up).applyQuaternion(state.attitude);
  a.copy(bodyUp).multiplyScalar(state.thrust/m).addScaledVector(dragForce,1/m);a.y-=g;
  velocity.addScaledVector(a,h);displacement.addScaledVector(velocity,h);
 }
 return displacement;
}
// Union endpoint bounds and add a rotational sweep margin based on actual attitude change.
// This is a conservative swept AABB, not a detailed contact-force solver.
export function sweptFlightBounds(local:Box3,from:Vector3,to:Vector3,q0:Quaternion,q1:Quaternion):Box3{
 const scale=new Vector3(1,1,1),matrix=new Matrix4();
 const result=local.clone().applyMatrix4(matrix.compose(from,q0,scale));
 result.union(local.clone().applyMatrix4(matrix.compose(to,q1,scale)));
 const radius=Math.max(local.min.length(),local.max.length());
 return result.expandByScalar(.04+radius*2*Math.sin(Math.min(Math.PI,q0.angleTo(q1))/4));
}
