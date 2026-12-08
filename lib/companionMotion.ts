import type {RobotRig} from "./icubModel";
export type CompanionAction="wave"|"nod"|"present"|"scan";
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
const smooth=(x:number)=>{const u=clamp(x,0,1);return u*u*(3-2*u);};
export function companionPose(action:CompanionAction,age:number,gaze:number,speaking:boolean){
 const active=age>=0&&age<3.6?smooth(age/.6)*smooth((3.6-age)/.7):0;
 const wave=action==="wave"?active:0,nod=action==="nod"?active:0,present=action==="present"?active:0,scan=action==="scan"?active:0;
 return {neck_yaw:clamp(gaze*.5+scan*.45*Math.sin(age*2),-.65,.65),neck_pitch:nod*.18*Math.sin(age*5)+(speaking?.035*Math.sin(age*5):0),
 r_shoulder_pitch:-.18-.8*wave-.55*present,r_shoulder_roll:.18+.85*wave+.55*present,r_elbow:.32+wave*(.85+.22*Math.sin(age*7))+.35*present,r_wrist_pitch:.15*wave*Math.sin(age*7),r_wrist_prosup:.35*wave,
 l_shoulder_pitch:-.18-.28*present,l_shoulder_roll:.18+.38*present,l_elbow:.32+.42*present,torso_yaw:.10*present,torso_pitch:.035*nod};
}
export function stepCompanion(rig:RobotRig,angles:Map<string,number>,pose:Record<string,number>,dt:number){
 for(const [name,joint] of rig.joints){
  const desired=clamp(pose[name]??0,joint.lower,joint.upper);
  const old=angles.get(name)??clamp(0,joint.lower,joint.upper);
  const next=clamp(old+clamp(desired-old,-1.7*dt,1.7*dt),joint.lower,joint.upper);
  angles.set(name,next);joint.node.quaternion.setFromAxisAngle(joint.axis,next);
 }
}
