// Educational EKF-SLAM, planar robot and point landmarks, SI units.
 // Known data association; landmarks initialized from noisy first observations.
 // Synthetic range/bearing sensor, no real sensor calibration.
type Point=[number,number];
const landmarks:Point[]=[[4,2],[8,1],[9,7],[3,8],[-1,4]];
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
const matrix=(n:number,m:number)=>Array.from({length:n},()=>Array<number>(m).fill(0));
export type SlamFrame={t:number;truth:Point;estimate:Point;odom:Point;heading:number;map:Point[];positionSigma:number;error:number};
export function ekfSlam(sigma:number,seed=42):SlamFrame[]{
 let state=seed>>>0;
 const uniform=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return (state+1)/4294967297;};
 const noise=()=>Math.sqrt(-2*Math.log(uniform()))*Math.cos(2*Math.PI*uniform());
 const sr=Math.max(.001,sigma),sb=Math.max(.001,sigma*.15),dt=.1,v=1,w=.18;
 const truth=[0,0,0],odom=[0,0,0],mu=[0,0,0];
 let P=matrix(3,3);P[0][0]=P[1][1]=.0001;P[2][2]=.00001;
 const indices=new Map<number,number>(),frames:SlamFrame[]=[];
 for(let step=0;step<=350;step++){
  if(step>0){
   const dv=v*dt,da=w*dt,ds=dv+.025*noise(),turn=da+.008*noise();
   truth[0]+=dv*Math.cos(truth[2]);truth[1]+=dv*Math.sin(truth[2]);truth[2]=wrap(truth[2]+da);
   odom[0]+=ds*Math.cos(odom[2]);odom[1]+=ds*Math.sin(odom[2]);odom[2]=wrap(odom[2]+turn);
   const h=mu[2],n=mu.length,G=matrix(n,n);
   for(let i=0;i<n;i++)G[i][i]=1;
   G[0][2]=-ds*Math.sin(h);G[1][2]=ds*Math.cos(h);
   mu[0]+=ds*Math.cos(h);mu[1]+=ds*Math.sin(h);mu[2]=wrap(h+turn);
   const GP=matrix(n,n),next=matrix(n,n);
   for(let i=0;i<n;i++)for(let j=0;j<n;j++)for(let k=0;k<n;k++)GP[i][j]+=G[i][k]*P[k][j];
   for(let i=0;i<n;i++)for(let j=0;j<n;j++)for(let k=0;k<n;k++)next[i][j]+=GP[i][k]*G[j][k];
   const q=[Math.cos(h),Math.sin(h),0];
   for(let i=0;i<3;i++)for(let j=0;j<3;j++)next[i][j]+=.025**2*q[i]*q[j];
   next[2][2]+=.008**2;P=next;
  }
  // 5 Hz observations within 7 m, with perfect landmark identity.
  if(step%2===0)landmarks.forEach(([lx,ly],id)=>{
   const dx=lx-truth[0],dy=ly-truth[1],range=Math.hypot(dx,dy);
   if(range>7||range<.2)return;
   const z=Math.max(.05,range+sr*noise()),b=wrap(Math.atan2(dy,dx)-truth[2]+sb*noise());
   const idx=indices.get(id);
   if(idx===undefined){
    const n=mu.length,a=mu[2]+b,c=Math.cos(a),s=Math.sin(a);
    const J=[[1,0,-z*s],[0,1,z*c]],L=[[c,-z*s],[s,z*c]];
    const next=matrix(n+2,n+2);
    for(let i=0;i<n;i++)for(let j=0;j<n;j++)next[i][j]=P[i][j];
    for(let i=0;i<2;i++)for(let j=0;j<n;j++){let val=0;for(let k=0;k<3;k++)val+=J[i][k]*P[k][j];next[n+i][j]=next[j][n+i]=val;}
    for(let i=0;i<2;i++)for(let j=0;j<2;j++){let val=0;for(let k=0;k<3;k++)for(let l=0;l<3;l++)val+=J[i][k]*P[k][l]*J[j][l];next[n+i][n+j]=val+L[i][0]*L[j][0]*sr*sr+L[i][1]*L[j][1]*sb*sb;}
    indices.set(id,n);mu.push(mu[0]+z*c,mu[1]+z*s);P=next;return;
   }
   const x=mu[idx]-mu[0],y=mu[idx+1]-mu[1],q=x*x+y*y,rr=Math.sqrt(q),n=mu.length;
   if(rr<1e-6)return;
   const H=matrix(2,n);
   H[0][0]=-x/rr;H[0][1]=-y/rr;H[0][idx]=x/rr;H[0][idx+1]=y/rr;
   H[1][0]=y/q;H[1][1]=-x/q;H[1][2]=-1;H[1][idx]=-y/q;H[1][idx+1]=x/q;
   const PH=matrix(n,2),S=matrix(2,2);
   for(let i=0;i<n;i++)for(let j=0;j<2;j++)for(let k=0;k<n;k++)PH[i][j]+=P[i][k]*H[j][k];
   for(let i=0;i<2;i++)for(let j=0;j<2;j++)for(let k=0;k<n;k++)S[i][j]+=H[i][k]*PH[k][j];
   S[0][0]+=sr*sr;S[1][1]+=sb*sb;
   const det=S[0][0]*S[1][1]-S[0][1]*S[1][0];if(det<=1e-15)return;
   const K=PH.map(([a,c])=>[(a*S[1][1]-c*S[1][0])/det,(-a*S[0][1]+c*S[0][0])/det]);
   const residual=[z-rr,wrap(b-wrap(Math.atan2(y,x)-mu[2]))];
   for(let i=0;i<n;i++)mu[i]+=K[i][0]*residual[0]+K[i][1]*residual[1];mu[2]=wrap(mu[2]);
   // Joseph-form covariance update to preserve numerical positive semidefiniteness.
   const A=matrix(n,n),AP=matrix(n,n),next=matrix(n,n);
   for(let i=0;i<n;i++)for(let j=0;j<n;j++)A[i][j]=(i===j?1:0)-K[i][0]*H[0][j]-K[i][1]*H[1][j];
   for(let i=0;i<n;i++)for(let j=0;j<n;j++)for(let k=0;k<n;k++)AP[i][j]+=A[i][k]*P[k][j];
   for(let i=0;i<n;i++)for(let j=0;j<n;j++){for(let k=0;k<n;k++)next[i][j]+=AP[i][k]*A[j][k];next[i][j]+=K[i][0]*sr*sr*K[j][0]+K[i][1]*sb*sb*K[j][1];}
   P=next;
  });
  frames.push({t:step*dt,truth:[truth[0],truth[1]],estimate:[mu[0],mu[1]],odom:[odom[0],odom[1]],heading:mu[2],map:Array.from(indices.values(),i=>[mu[i],mu[i+1]] as Point),positionSigma:Math.sqrt(Math.max(0,P[0][0]+P[1][1])),error:Math.hypot(mu[0]-truth[0],mu[1]-truth[1])});
 }
 return frames;
}
