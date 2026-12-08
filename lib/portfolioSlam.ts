import {detectRevisit,correctChain,relativeError,type Keyframe} from "./slamGraph";
// Educational 2-D lidar SLAM: noisy odometry, scan-to-map matching and log-odds occupancy mapping.
export type Pose={x:number;y:number;a:number};
export type Segment=readonly [number,number,number,number];
export type GroundPolygon=readonly (readonly [number,number])[];
export type GroundWorld={segments:readonly Segment[];polygons:readonly GroundPolygon[]};
export type Beam={a:number;r:number;hit:boolean};
export const W=900,H=500,CELL=10,NX=90,NY=50,RANGE=230;
// Photo-inspired courtyard: north facade, east walkway edge, and a tapered lawn island.
// The outer boundary is a simulated safety perimeter, not a surveyed campus boundary.
export const lawn: readonly (readonly [number,number])[] = [[350,145],[690,145],[620,330],[250,330]];
// The uploaded oblique aerial reference shows a large central lawn and a
// second narrow grass strip beside the opposite wing. These are schematic
// local simulation coordinates, not surveyed or photo-rectified measurements.
export const sideLawn: readonly (readonly [number,number])[] = [[818,150],[839,150],[839,345],[818,345]];
export const lawns=[lawn,sideLawn] as const;
export const walls:Segment[]=[[40,40,860,40],[860,40,860,460],[860,460,40,460],[40,460,40,40],...lawns.flatMap(poly=>poly.map(([x,y],k):Segment=>[x,y,...poly[(k+1)%poly.length]]))];

const cross=(ax:number,ay:number,bx:number,by:number)=>ax*by-ay*bx;
export function ray(p:Pose,a:number,segments:readonly Segment[]=walls):Beam{const dx=Math.cos(p.a+a),dy=Math.sin(p.a+a);let r=RANGE;for(const [x,y,X,Y] of segments){const sx=X-x,sy=Y-y,d=cross(dx,dy,sx,sy);if(Math.abs(d)<1e-8)continue;const t=cross(x-p.x,y-p.y,sx,sy)/d,u=cross(x-p.x,y-p.y,dx,dy)/d;if(t>=0&&u>=0&&u<=1&&t<r)r=t;}return {a,r,hit:r<RANGE};}
export function scan(p:Pose,segments:readonly Segment[]=walls){return Array.from({length:90},(_,i)=>ray(p,i*Math.PI*2/90,segments));}
export function index(x:number,y:number){const i=Math.floor(x/CELL),j=Math.floor(y/CELL);return i>=0&&i<NX&&j>=0&&j<NY?j*NX+i:-1;}
export function integrate(map:Float32Array,p:Pose,beams:Beam[]){for(const b of beams){const dx=Math.cos(p.a+b.a),dy=Math.sin(p.a+b.a);let prev=-1;for(let r=0;r<b.r-8;r+=5){const k=index(p.x+r*dx,p.y+r*dy);if(k>=0&&k!==prev){map[k]=Math.max(-4,map[k]-.35);prev=k;}}if(b.hit){const k=index(p.x+b.r*dx,p.y+b.r*dy);if(k>=0)map[k]=Math.min(4,map[k]+.85);}}}
// Interpolate occupied evidence at grid-cell centres rather than rewarding
// arbitrary adjacent cells. A conservative odometry prior suppresses drift
// along long, weakly observable facades.
function occupiedEvidence(map:Float32Array,x:number,y:number) {
  const fx=x/CELL-.5,fy=y/CELL-.5,ix=Math.floor(fx),iy=Math.floor(fy);
  let score=0;
  for(let j=0;j<2;j++)for(let i=0;i<2;i++){
    const X=ix+i,Y=iy+j;
    if(X>=0&&Y>=0&&X<NX&&Y<NY)
      score+=Math.max(0,map[Y*NX+X])*(i?fx-ix:1-fx+ix)*(j?fy-iy:1-fy+iy);
  }
  return score;
}
// Coarse-to-fine correlative scan matching. Only the prior, observed ranges
// and previously accumulated occupancy evidence are available to the estimator.
export function match(map:Float32Array,odom:Pose,beams:Beam[]):Pose {
  const hits=beams.filter(b=>b.hit);
  if(hits.length<6)return {...odom};
  const score=(p:Pose)=>{
    let evidence=0;
    for(const b of hits){
      const dx=Math.cos(p.a+b.a),dy=Math.sin(p.a+b.a);
      evidence+=occupiedEvidence(map,p.x+b.r*dx,p.y+b.r*dy);
      // A predicted free ray must not pass through previously occupied cells.
      for(const f of [.35,.65,.85])evidence-=.18*occupiedEvidence(map,p.x+b.r*f*dx,p.y+b.r*f*dy);
    }
    const dx=p.x-odom.x,dy=p.y-odom.y,da=angleResidual(p.a,odom.a);
    return evidence/hits.length-.012*(dx*dx+dy*dy)-65*da*da;
  };
  let best={...odom},bestScore=score(best);
  for(const [translation,rotation] of [[4,.04],[2,.02],[1,.01]]){
    const center={...best};
    for(const da of [-rotation,0,rotation])for(const dx of [-translation,0,translation])for(const dy of [-translation,0,translation]){
      const p={x:center.x+dx,y:center.y+dy,a:center.a+da};
      const value=score(p);
      if(value>bestScore+1e-8){best=p;bestScore=value;}
    }
  }
  return best;
}
// Reject positions inside the solid lawn as well as outside the safety perimeter.
export function insidePolygon(x:number,y:number,polygon:readonly (readonly [number,number])[]){
  let inside=false;
  for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
    const [xi,yi]=polygon[i], [xj,yj]=polygon[j];
    if((yi>y)!==(yj>y) && x<(xj-xi)*(y-yi)/(yj-yi)+xi)inside=!inside;
  }
  return inside;
}
// The same ground-level polygons used to render mapped building masses are
// included as sensor/collision surfaces; the estimator only receives range data.
export function createGroundWorld(polygons:readonly GroundPolygon[]=[]):GroundWorld{
 const usable=polygons.filter(p=>p.length>=3&&p.every(q=>q.every(Number.isFinite)));
 const edges=usable.flatMap(poly=>poly.map(([x,y],i):Segment=>[x,y,...poly[(i+1)%poly.length]]).filter(([x,y,X,Y])=>Math.hypot(X-x,Y-y)>1e-8));
 return {segments:[...walls,...edges],polygons:usable};
}
const defaultWorld=createGroundWorld();
export function canMove(p:Pose,world:GroundWorld=defaultWorld){return p.x>40&&p.x<860&&p.y>40&&p.y<460&&!lawns.some(poly=>insidePolygon(p.x,p.y,poly))&&!world.polygons.some(poly=>insidePolygon(p.x,p.y,poly))&&world.segments.every(([x,y,X,Y])=>{const dx=X-x,dy=Y-y,t=Math.max(0,Math.min(1,((p.x-x)*dx+(p.y-y)*dy)/(dx*dx+dy*dy)));return Math.hypot(p.x-x-t*dx,p.y-y-t*dy)>19;});}
export const route=[{x:100,y:380},{x:155,y:220},{x:210,y:95},{x:450,y:95},{x:750,y:95},{x:758,y:260},{x:750,y:400},{x:450,y:400},{x:100,y:380}];

// Route planning uses the mapped architectural prior; the SLAM estimator still
// receives only range scans and odometry. Collision clearance includes a margin.
export function planCourtyardRoute(world:GroundWorld,start:{x:number;y:number}){
 const clear=(a:{x:number;y:number},b:{x:number;y:number})=>{
  const n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/5));
  for(let i=0;i<=n;i++)if(!canMove({x:a.x+(b.x-a.x)*i/n,y:a.y+(b.y-a.y)*i/n,a:0},world))return false;
  return true;
 };
 const nodes=[start,...Array.from({length:19},(_,j)=>Array.from({length:39},(_,i)=>({x:70+i*20,y:70+j*20}))).flat().filter(p=>canMove({...p,a:0},world))];
 const find=(a:{x:number;y:number},b:{x:number;y:number})=>{
  if(clear(a,b))return [b];
  const all=[a,b,...nodes],g=new Map<number,number>([[0,0]]),parent=new Map<number,number>(),open=[0],closed=new Set<number>();
  const h=(i:number)=>Math.hypot(all[i].x-b.x,all[i].y-b.y);
  while(open.length){
   open.sort((i,j)=>g.get(i)!+h(i)-g.get(j)!-h(j));const i=open.shift()!;
   if(closed.has(i))continue;if(i===1){const path=[];let k=1;while(k!==0){path.unshift(all[k]);k=parent.get(k)!;}return path;}
   closed.add(i);
   for(let j=1;j<all.length;j++){if(closed.has(j))continue;const d=Math.hypot(all[i].x-all[j].x,all[i].y-all[j].y);if(j!==1&&d>29)continue;const next=g.get(i)!+d;if(next<(g.get(j)??Infinity)&&clear(all[i],all[j])){g.set(j,next);parent.set(j,i);open.push(j);}}
  }
  return [];
 };
 const result=[start];
 for(const target of [...route.slice(1),start]){
  if(!canMove({...target,a:0},world))continue;
  const leg=find(result[result.length-1],target);
  if(!leg.length)continue;
  // Remove redundant grid turns wherever the full segment is traversable.
  let i=0;while(i<leg.length){let j=leg.length-1;while(j>i&&!clear(result[result.length-1],leg[j]))j--;result.push(leg[j]);i=j+1;}
 }
 // Never report an open route as a completed survey loop.
 const last=result[result.length-1];return result.length>2&&Math.hypot(last.x-start.x,last.y-start.y)<1e-6?result:[start];
}

// Synthetic camera: project a textured planar scene into a forward pinhole view.
// Pixel-domain Sobel gradient magnitude; independent of the occupancy estimator.
export function cameraFrame(p:Pose,width=160,height=80,segments:readonly Segment[]=walls){
  const rgb=new Uint8ClampedArray(width*height*4), gray=new Float32Array(width*height);
  for(let x=0;x<width;x++){
    const angle=Math.atan((2*x/width-1)*Math.tan(Math.PI/4)), b=ray(p,angle,segments);
    const depth=b.r*Math.cos(angle), half=Math.min(height*2,2200/Math.max(8,depth));
    const hx=p.x+b.r*Math.cos(p.a+angle),hy=p.y+b.r*Math.sin(p.a+angle);
    for(let y=0;y<height;y++){
      const wall=b.hit&&Math.abs(y-height/2)<half;
      const stripe=(Math.floor(hx/18)+Math.floor(hy/18)+Math.floor((y-height/2)/10))%2===0;
      const value=wall?Math.max(35,180-depth*.42)+(stripe?20:0):y<height/2?19:35+Math.floor(y/8)*3;
      const k=y*width+x;gray[k]=value;rgb[k*4]=value*.65;rgb[k*4+1]=value*.95;rgb[k*4+2]=value;rgb[k*4+3]=255;
    }
  }
  const edges=new Uint8ClampedArray(width*height*4);let features=0;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const k=y*width+x;let m=0;
    if(x>0&&x<width-1&&y>0&&y<height-1){const gx=-gray[k-width-1]+gray[k-width+1]-2*gray[k-1]+2*gray[k+1]-gray[k+width-1]+gray[k+width+1];const gy=-gray[k-width-1]-2*gray[k-width]-gray[k-width+1]+gray[k+width-1]+2*gray[k+width]+gray[k+width+1];m=Math.min(255,Math.hypot(gx,gy));}
    if(m>100)features++;edges[k*4]=m*.35;edges[k*4+1]=m;edges[k*4+2]=m;edges[k*4+3]=255;
  }
  return {rgb,edges,features,width,height};
}

// Exact constant-twist integration in simulator units (not calibrated hardware).
export function advancePose(p: Pose, distance: number, turn: number): Pose {
  const half = turn / 2;
  const scale = Math.abs(half) < 1e-8 ? 1 : Math.sin(half) / half;
  return {x:p.x + distance * scale * Math.cos(p.a + half), y:p.y + distance * scale * Math.sin(p.a + half), a:p.a + turn};
}
export function wheelTravel(distance: number, turn: number, radius: number, separation: number) {
  return {left:(distance + separation * turn / 2) / radius, right:(distance - separation * turn / 2) / radius};
}
// Seeded Gaussian range noise, independent of the estimator. No-return beams stay no-return.
export function noisyScan(p: Pose, random: () => number, sigma = 1.2,segments:readonly Segment[]=walls): Beam[] {
  return scan(p,segments).map(b => {
    if (!b.hit) return b;
    const z = Math.sqrt(-2 * Math.log(Math.max(1e-12, random()))) * Math.cos(2 * Math.PI * random());
    const r = Math.max(0, Math.min(RANGE, b.r + sigma * z));
    return {...b, r, hit:r < RANGE};
  });
}

// Shared planar coordinate frame for the sensor world and the 3D laboratory.
// The local map is expressed in simulation units; the renderer converts to meters.
export const SCENE_SCALE = 0.012;
export function mapToScene(x:number,y:number) {
  return {x:(x-W/2)*SCENE_SCALE,z:(y-H/2)*SCENE_SCALE};
}
export function sceneToMap(x:number,z:number){return {x:x/SCENE_SCALE+W/2,y:z/SCENE_SCALE+H/2};}
// Check the planned loop against an additional ground-level architectural polygon.
// This diagnostic does not use ground truth to steer the SLAM controller.
export function routeIntersectsFootprint(polygon:readonly (readonly [number,number])[]){
  for(let i=1;i<route.length;i++){
    const a=route[i-1],b=route[i];
    const steps=Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/5);
    for(let k=0;k<=steps;k++){
      const t=k/steps;
      if(insidePolygon(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t,polygon))return true;
    }
  }
  return false;
}

// Local collision prediction using measured ranges and a circular footprint.
// Distances use simulator units; braking envelope includes sensor latency.
export function safeVelocity(beams: Beam[], requested: number, braking = 440, latency = 0.125, radius = 19) {
  if (requested === 0) return 0;
  let clearance = RANGE;
  const direction = requested > 0 ? 1 : -1;
  for (const b of beams) {
    if (!b.hit) continue;
    const longitudinal = direction * b.r * Math.cos(b.a);
    const lateral = Math.abs(b.r * Math.sin(b.a));
    if (longitudinal > 0 && lateral < radius + 5) {
      clearance = Math.min(clearance, longitudinal - Math.sqrt((radius+5)**2-lateral**2));
    }
  }
  const available = Math.max(0,clearance-5);
  const limit = Math.max(0,Math.sqrt((braking*latency)**2+2*braking*available)-braking*latency);
  const magnitude = Math.min(Math.abs(requested),limit);
  return magnitude === 0 ? 0 : direction*magnitude;
}
// Diagnostic scan residual, not a calibrated covariance or confidence interval.
// Compare measured hit endpoints with occupied evidence in the prior map.
export function scanSupport(map:Float32Array,p:Pose,beams:Beam[]){
  let sum=0,hits=0;
  for(const b of beams){
    if(!b.hit)continue;
    sum+=Math.min(1,occupiedEvidence(map,p.x+b.r*Math.cos(p.a+b.a),p.y+b.r*Math.sin(p.a+b.a))/4);
    hits++;
  }
  return {hits,support:hits?sum/hits:0};
}
// Local scan observability proxy: the eigenvalues of the 2-D endpoint
// gradient information matrix. Not a calibrated pose covariance.
export function scanObservability(map:Float32Array,p:Pose,beams:Beam[]){
  let xx=0,xy=0,yy=0;
  for(const b of beams){
    if(!b.hit)continue;
    const x=p.x+b.r*Math.cos(p.a+b.a),y=p.y+b.r*Math.sin(p.a+b.a);
    const gx=(occupiedEvidence(map,x+CELL/2,y)-occupiedEvidence(map,x-CELL/2,y))/CELL;
    const gy=(occupiedEvidence(map,x,y+CELL/2)-occupiedEvidence(map,x,y-CELL/2))/CELL;
    xx+=gx*gx;xy+=gx*gy;yy+=gy*gy;
  }
  const total=xx+yy, delta=Math.hypot(xx-yy,2*xy);
  return total>1e-9?Math.max(0,Math.min(1,(total-delta)/total)):0;
}
export function occupancyProbability(logOdds:number) { return 1/(1+Math.exp(-logOdds)); }
export function angleResidual(a:number,b:number) { return Math.atan2(Math.sin(a-b),Math.cos(a-b)); }

// Fixed-step simulation: controller uses the encoder-propagated, scan-corrected pose, never
// ground truth. The sensor is sampled every eight 60 Hz physics ticks.
export const SLAM_DT=1/60;
export const SLAM_SCAN_TICKS=8;
export type DriveCommand={speed:number;turn:number};
export function createCourtyardSimulation(seed=2026,rangeSigma=1.2,polygons:readonly GroundPolygon[]=[]) {
  const world=createGroundWorld(polygons);
  const candidates=[...route,...Array.from({length:19},(_,j)=>Array.from({length:39},(_,i)=>({x:70+i*20,y:70+j*20}))).flat()];
  const initial=candidates.find(p=>canMove({...p,a:-1.2},world));
  const truth:Pose={...(initial??route[0]),a:-1.2};
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const map=new Float32Array(NX*NY),beams=initial?noisyScan(truth,random,rangeSigma,world.segments):[];
  integrate(map,truth,beams); // known initial pose, not subsequent ground truth
  const plannedRoute=polygons.length?planCourtyardRoute(world,truth):route;
  return {world,plannedRoute,available:Boolean(initial),truth,estimate:{...truth},odometry:{...truth},biasedOdometry:{...truth},rawOdometry:{...truth},truthTrail:[{...truth}] as Pose[],rawTrail:[{...truth}] as Pose[],rawSquaredError:0,
    scanPose:{...truth},map,beams,random,rangeSigma,keyframes:[{pose:{...truth},beams,scan:0}] as Keyframe[],loopClosures:0,lastLoopScan:-60,rpeSquared:0,rpeAngleSquared:0,rpeSamples:0,trail:[{...truth}] as Pose[],
    waypoint:1,scans:0,steps:0,time:0,squaredError:0,baselineSquaredError:0,headingSquaredError:0,linearVelocity:0,
    angularVelocity:0,leftWheel:0,rightWheel:0,blockedSteps:0,limited:false,
    scanSupport:0,scanHits:0,observability:0,stalledTicks:0,recoveryTicks:0,recoveryAttempts:0,recoveryTurn:1};
}
export type CourtyardSimulation=ReturnType<typeof createCourtyardSimulation>;
export function advanceCourtyardSimulation(sim:CourtyardSimulation,command?:DriveCommand) {
  if(!sim.available)return false;
  const dt=SLAM_DT;
  let speed=0,turn=0;
  if(command){speed=command.speed;turn=command.turn;}
  else if(sim.waypoint<sim.plannedRoute.length){
    const goal=sim.plannedRoute[sim.waypoint],p=sim.odometry;
    const distance=Math.hypot(goal.x-p.x,goal.y-p.y);
    if(distance<12)sim.waypoint++;
    else{
      const error=angleResidual(Math.atan2(goal.y-p.y,goal.x-p.x),p.a);
      turn=Math.max(-4,Math.min(4,error*7));
      speed=140*Math.max(0,Math.cos(error))*Math.min(1,distance/35)*Math.max(0,1-Math.abs(error)/.8);
    }
  }
  const requested=speed;
  speed=safeVelocity(sim.beams,speed);
  if(!command && sim.waypoint<sim.plannedRoute.length){
    sim.stalledTicks=requested>20&&Math.abs(speed)<5?sim.stalledTicks+1:0;
    if(sim.stalledTicks>=90&&sim.recoveryTicks===0){
      sim.recoveryTicks=60;sim.recoveryAttempts++;sim.stalledTicks=0;
      // Choose the more open side using measured ranges only.
      let left=0,right=0;
      for(const b of sim.beams){if(Math.sin(b.a)>0)left+=b.r;else right+=b.r;}
      sim.recoveryTurn=left>=right?1:-1;
    }
    if(sim.recoveryTicks>0){speed=0;turn=sim.recoveryTurn*1.5;sim.recoveryTicks--;}
  }else{sim.stalledTicks=0;sim.recoveryTicks=0;}
  sim.limited=Math.abs(speed-requested)>1;
  sim.linearVelocity+=Math.max(-440*dt,Math.min(440*dt,speed-sim.linearVelocity));
  sim.angularVelocity+=Math.max(-12*dt,Math.min(12*dt,turn-sim.angularVelocity));
  const yawDelta=sim.angularVelocity*dt,requestedDistance=sim.linearVelocity*dt;
  const next=advancePose(sim.truth,requestedDistance,yawDelta);
  const moved=canMove(next,sim.world)&&canMove(advancePose(sim.truth,requestedDistance/2,yawDelta/2),sim.world);
  sim.truth=moved?next:advancePose(sim.truth,0,yawDelta);
  if(!moved){sim.linearVelocity=0;sim.blockedSteps++;}
  const distance=moved?requestedDistance:0;
  sim.biasedOdometry=advancePose(sim.biasedOdometry,distance*1.045,yawDelta*1.06);
  sim.rawOdometry=advancePose(sim.rawOdometry,distance*1.012,yawDelta*1.018);
  sim.odometry=advancePose(sim.odometry,distance*1.012,yawDelta*1.018);
  const wheels=wheelTravel(distance*SCENE_SCALE,yawDelta,.17,.72);
  sim.leftWheel+=wheels.left;sim.rightWheel+=wheels.right;
  sim.steps++;sim.time=sim.steps*dt;
  if(sim.steps%SLAM_SCAN_TICKS!==0)return false;
  sim.scanPose={...sim.truth};
  sim.beams=noisyScan(sim.scanPose,sim.random,sim.rangeSigma,sim.world.segments);
  sim.estimate=match(sim.map,sim.odometry,sim.beams);
  sim.odometry={...sim.estimate};
  const diagnostic=scanSupport(sim.map,sim.estimate,sim.beams);
  sim.scanSupport=diagnostic.support;sim.scanHits=diagnostic.hits;
  sim.observability=scanObservability(sim.map,sim.estimate,sim.beams);
  // Evaluate adjacent scan relative error before any retrospective correction.
  const prev=sim.trail.at(-1),prevTruth=sim.truthTrail.at(-1);
  if(prev&&prevTruth){const e=relativeError(prev,sim.estimate,prevTruth,sim.truth);sim.rpeSquared+=e.translation**2;sim.rpeAngleSquared+=e.rotation**2;sim.rpeSamples++;}
  // Keyframe registration is deliberately infrequent and bounded for browser use.
  if(sim.scans%12===0){
    const closure=sim.scans-sim.lastLoopScan>=60?detectRevisit(sim.keyframes,sim.estimate,sim.beams,sim.scans+1):undefined;
    if(closure){
      const corrected=correctChain([...sim.keyframes.map(k=>k.pose),sim.estimate],closure.index,closure.pose);
      sim.keyframes.forEach((k,i)=>{k.pose=corrected[i];});
      sim.estimate=corrected[corrected.length-1];sim.odometry={...sim.estimate};
      // Keep occupancy evidence internally consistent with corrected keyframe poses.
      sim.map.fill(0);for(const k of sim.keyframes)integrate(sim.map,k.pose,k.beams);
      sim.loopClosures++;sim.lastLoopScan=sim.scans;
    }
    sim.keyframes.push({pose:{...sim.estimate},beams:sim.beams,scan:sim.scans+1});
    // Retain the initial anchor and a bounded rolling history; cooldown only gates registration.
    if(sim.keyframes.length>64)sim.keyframes.splice(1,1);
  }
  integrate(sim.map,sim.estimate,sim.beams);
  sim.trail.push({...sim.estimate});
  sim.truthTrail.push({...sim.truth});sim.rawTrail.push({...sim.rawOdometry});
  if(sim.truthTrail.length>180)sim.truthTrail.shift();if(sim.rawTrail.length>180)sim.rawTrail.shift();
  if(sim.trail.length>180)sim.trail.shift();
  sim.scans++;
  sim.squaredError+=(sim.estimate.x-sim.truth.x)**2+(sim.estimate.y-sim.truth.y)**2;
  sim.rawSquaredError+=(sim.rawOdometry.x-sim.truth.x)**2+(sim.rawOdometry.y-sim.truth.y)**2;
  sim.baselineSquaredError+=(sim.biasedOdometry.x-sim.truth.x)**2+(sim.biasedOdometry.y-sim.truth.y)**2;
  sim.headingSquaredError+=angleResidual(sim.estimate.a,sim.truth.a)**2;
  return true;
}
export function courtyardRouteComplete(sim:CourtyardSimulation){
  return sim.recoveryTicks===0&&sim.plannedRoute.length>1&&sim.waypoint>=sim.plannedRoute.length&&Math.abs(sim.linearVelocity)<2&&Math.abs(sim.angularVelocity)<.05&&sim.scans>=12;
}

// Online ground-truth diagnostics, in the shared initial coordinate frame (no alignment fit).
export function simulationDiagnostics(sim: CourtyardSimulation) {
  const n=Math.max(1,sim.scans);
  return { loopClosures:sim.loopClosures,rpeMeters:Math.sqrt(sim.rpeSquared/Math.max(1,sim.rpeSamples))*SCENE_SCALE,rpeDegrees:Math.sqrt(sim.rpeAngleSquared/Math.max(1,sim.rpeSamples))*180/Math.PI,samples:sim.scans, positionRmse:Math.sqrt(sim.squaredError/n)*SCENE_SCALE, rawOdometryRmse:Math.sqrt(sim.rawSquaredError/n)*SCENE_SCALE, baselineRmse:Math.sqrt(sim.baselineSquaredError/n)*SCENE_SCALE, headingRmseDeg:Math.sqrt(sim.headingSquaredError/n)*180/Math.PI };
}
