import type {Pose,Beam} from "./portfolioSlam";
export type Keyframe={pose:Pose;beams:Beam[];scan:number};
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
export function relativePose(a:Pose,b:Pose):Pose{
 const x=b.x-a.x,y=b.y-a.y,c=Math.cos(a.a),s=Math.sin(a.a);
 return {x:c*x+s*y,y:-s*x+c*y,a:wrap(b.a-a.a)};
}
export function relativeError(a:Pose,b:Pose,truthA:Pose,truthB:Pose){
 const p=relativePose(a,b),q=relativePose(truthA,truthB);
 return {translation:Math.hypot(p.x-q.x,p.y-q.y),rotation:Math.abs(wrap(p.a-q.a))};
}
// Conservative local scan-to-scan registration. No simulator truth or route index is used.
export function detectRevisit(frames:Keyframe[],pose:Pose,beams:Beam[],scan:number){
 let best:{index:number;pose:Pose;rmse:number;overlap:number}|undefined;
 const hits=beams.filter(b=>b.hit);
 if(hits.length<20)return;
 for(let k=0;k<frames.length;k++){
  const f=frames[k];if(scan-f.scan<60||Math.hypot(pose.x-f.pose.x,pose.y-f.pose.y)>30)continue;
  const points=f.beams.filter(b=>b.hit).map(b=>({x:f.pose.x+b.r*Math.cos(f.pose.a+b.a),y:f.pose.y+b.r*Math.sin(f.pose.a+b.a)}));
  if(points.length<20)continue;
  for(const da of [-.08,0,.08])for(const dx of [-12,-6,0,6,12])for(const dy of [-12,-6,0,6,12]){
   const p={x:pose.x+dx,y:pose.y+dy,a:pose.a+da};let sum=0,n=0;
   for(const b of hits){
    const x=p.x+b.r*Math.cos(p.a+b.a),y=p.y+b.r*Math.sin(p.a+b.a);
    let d=Infinity;for(const q of points)d=Math.min(d,(x-q.x)**2+(y-q.y)**2);
    if(d<100){sum+=d;n++;}
   }
   const overlap=n/hits.length,rmse=Math.sqrt(sum/Math.max(1,n));
   if(overlap<.8||rmse>5)continue;
   if(!best||rmse+10*(1-overlap)<best.rmse+10*(1-best.overlap))best={index:k,pose:p,rmse,overlap};
  }
 }
 return best;
}
// Anchored chain correction for a single loop constraint. This is a linearized
// endpoint correction, not a general nonlinear SE(2) graph optimizer.
export function correctChain(poses:Pose[],anchor:number,target:Pose):Pose[]{
 if(anchor<0||anchor>=poses.length-1)return poses.map(p=>({...p}));
 const end=poses[poses.length-1],dx=target.x-end.x,dy=target.y-end.y,da=wrap(target.a-end.a);
 return poses.map((p,i)=>{const t=Math.max(0,(i-anchor)/(poses.length-1-anchor));return {x:p.x+t*dx,y:p.y+t*dy,a:p.a+t*da};});
}
