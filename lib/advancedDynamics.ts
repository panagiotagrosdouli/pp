// SI units. Idealized rigid-body quadrotor: 3 translation + 3 rotation DOF.
// No aerodynamic calibration, rotor lag or ground contact.
type V=[number,number,number];
const cross=(a:V,b:V):V=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const clamp=(x:number,l:number,h:number)=>Math.max(l,Math.min(h,x));
export type FlightState={t:number;position:V;velocity:V;quaternion:[number,number,number,number];omega:V;thrust:number};
export function quadrotor(wind:number,duration=15):FlightState[]{
 const m=1.2,g=9.81,dt=.005,J:V=[.025,.025,.045],arm=.18,k=.015;
 const p:V=[0,0,1],v:V=[0,0,0],w:V=[0,0,0];let q:[number,number,number,number]=[1,0,0,0];
 const out:FlightState[]=[];
 for(let i=0;i<=Math.round(duration/dt);i++){
  const [a,b,c,d]=q;
  const roll=Math.atan2(2*(a*b+c*d),1-2*(b*b+c*c));
  const pitch=Math.asin(clamp(2*(a*c-d*b),-1,1));
  const yaw=Math.atan2(2*(a*d+b*c),1-2*(c*c+d*d));
  const ax=clamp(-1.3*p[0]-2*v[0],-3,3),ay=clamp(-1.3*p[1]-2*v[1],-3,3);
  const desiredPitch=Math.atan2(ax,g),desiredRoll=-Math.atan2(ay,g);
  const T=clamp(m*(g+2*(5-p[2])-2.8*v[2])/Math.max(.5,Math.cos(roll)*Math.cos(pitch)),0,2.4*m*g);
  const tx=.35*(desiredRoll-roll)-.11*w[0],ty=.35*(desiredPitch-pitch)-.11*w[1],tz=-.2*yaw-.09*w[2];
  // Plus configuration: each rotor thrust is independently saturated.
  const f=[T/4-ty/(2*arm)+tz/(4*k),T/4+tx/(2*arm)-tz/(4*k),T/4+ty/(2*arm)+tz/(4*k),T/4-tx/(2*arm)-tz/(4*k)].map(x=>clamp(x,0,.65*m*g));
  const thrust=f.reduce((s,x)=>s+x,0),torque:V=[arm*(f[1]-f[3]),arm*(f[2]-f[0]),k*(f[0]-f[1]+f[2]-f[3])];
  if(i%20===0)out.push({t:i*dt,position:[...p],velocity:[...v],quaternion:[...q],omega:[...w],thrust});
  const axis:V=[2*(b*d+a*c),2*(c*d-a*b),1-2*(b*b+c*c)];
  const relative:V=[v[0]-wind,v[1],v[2]];
  const gyro=cross(w,[J[0]*w[0],J[1]*w[1],J[2]*w[2]]);
  for(let n=0;n<3;n++){v[n]+=dt*(thrust*axis[n]/m-.16*relative[n]*Math.abs(relative[n])/m-(n===2?g:0));p[n]+=dt*v[n];w[n]+=dt*(torque[n]-gyro[n])/J[n];}
  const [u,h,j]=w;
  const nq:[number,number,number,number]=[a-dt*.5*(b*u+c*h+d*j),b+dt*.5*(a*u+c*j-d*h),c+dt*.5*(a*h+d*u-b*j),d+dt*.5*(a*j+b*h-c*u)];
  const norm=Math.hypot(...nq);q=[nq[0]/norm,nq[1]/norm,nq[2]/norm,nq[3]/norm];
 }
 return out;
}
export type Cell=[number,number];
// Four-connected A* with Manhattan heuristic and unit edge costs.
export function planGrid(width:number,height:number,start:Cell,goal:Cell,blocked:Set<string>):Cell[]{
 const key=(c:Cell)=>c.join(','),valid=(c:Cell)=>c[0]>=0&&c[0]<width&&c[1]>=0&&c[1]<height&&!blocked.has(key(c));
 if(!valid(start)||!valid(goal))return [];
 const open:Cell[]=[start],cost=new Map([[key(start),0]]),parent=new Map<string,Cell>(),closed=new Set<string>();
 const h=(c:Cell)=>Math.abs(c[0]-goal[0])+Math.abs(c[1]-goal[1]);
 while(open.length){open.sort((a,b)=>cost.get(key(a))!+h(a)-cost.get(key(b))!-h(b));const c=open.shift()!,ck=key(c);if(closed.has(ck))continue;
 if(ck===key(goal)){const path=[c];let next=c;while(key(next)!==key(start)){next=parent.get(key(next))!;path.push(next);}return path.reverse();}
 closed.add(ck);
 for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const n:Cell=[c[0]+dx,c[1]+dy],nk=key(n),g=cost.get(ck)!+1;if(valid(n)&&!closed.has(nk)&&g<(cost.get(nk)??Infinity)){cost.set(nk,g);parent.set(nk,c);open.push(n);}}
 }
 return [];
}
export function navigationObstacles(gap:number){return new Set(Array.from({length:11},(_,y)=>[5,y] as Cell).filter(c=>c[1]!==Math.round(gap)).map(c=>c.join(',')));}
