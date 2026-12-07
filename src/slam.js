// Linear-Gaussian landmark SLAM, known data association and fixed heading.
// State [robot x,y, landmark 0 x,y, ...]; all positions in metres.
export function createSLAM(count,priorVariance=100){
 const n=2+2*count;return {x:Array(n).fill(0),P:Array.from({length:n},(_,i)=>Array.from({length:n},(_,j)=>i===j?(i<2?.001:priorVariance):0)),seen:new Set()};
}
export function predict(s,dx,dy,q=.025){s.x[0]+=dx;s.x[1]+=dy;s.P[0][0]+=q;s.P[1][1]+=q;}
export function observe(s,id,zx,zy,r=.04){
 const k=2+id*2,n=s.x.length;if(k<2||k+1>=n)throw Error('Invalid landmark');
 // Sequential scalar Kalman corrections for independent x and y observations.
 for(const [a,b,z] of [[0,k,zx],[1,k+1,zy]]){
 const ph=s.P.map(row=>row[b]-row[a]);const variance=ph[b]-ph[a]+r;
 const innovation=z-(s.x[b]-s.x[a]);for(let i=0;i<n;i++)s.x[i]+=ph[i]*innovation/variance;
 for(let i=0;i<n;i++)for(let j=0;j<n;j++)s.P[i][j]-=ph[i]*ph[j]/variance;
 }s.seen.add(id);
}
export function seeded(seed=42){let state=seed>>>0;return ()=>{state=(1664525*state+1013904223)>>>0;return state/4294967296}}
export function gaussian(rng){return Math.sqrt(-2*Math.log(Math.max(1e-12,rng())))*Math.cos(2*Math.PI*rng())}
