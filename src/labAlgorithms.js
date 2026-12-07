export function search(start,goal,blocked,w,h,astar=true){
 const key=(x,y)=>y*w+x,s=key(...start),g=key(...goal),dist=new Map([[s,0]]),parent=new Map(),open=[s],closed=new Set();let expanded=0;
 const heuristic=n=>astar?Math.abs(n%w-goal[0])+Math.abs(Math.floor(n/w)-goal[1]):0;
 while(open.length){open.sort((a,b)=>dist.get(a)+heuristic(a)-dist.get(b)-heuristic(b));const n=open.shift();if(closed.has(n))continue;closed.add(n);expanded++;
 if(n===g){const path=[];for(let p=n;p!==undefined;p=parent.get(p))path.unshift([p%w,Math.floor(p/w)]);return {path,expanded}}
 for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const x=n%w+dx,y=Math.floor(n/w)+dy,k=key(x,y);if(x<0||y<0||x>=w||y>=h||blocked.has(k)||closed.has(k))continue;const d=dist.get(n)+1;if(d<(dist.get(k)??Infinity)){dist.set(k,d);parent.set(k,n);open.push(k)}}}return {path:[],expanded}}
export function forecast(speed,red){const dt=.5;let x=0,v=speed;const truth=[],prediction=[];for(let i=1;i<=12;i++){if(red&&x+v*dt>=3){v=Math.max(0,(3-x)/dt)}x+=v*dt;truth.push(x);prediction.push(speed*i*dt)}const errors=truth.map((x,i)=>Math.abs(x-prediction[i]));return {truth,prediction,ade:errors.reduce((a,b)=>a+b,0)/errors.length,fde:errors.at(-1)}}
export function raycast(x,y,a,blocked,w,h){for(let d=.05;d<8;d+=.05){const u=Math.floor(x+Math.cos(a)*d),v=Math.floor(y+Math.sin(a)*d);if(u<0||v<0||u>=w||v>=h||blocked.has(v*w+u))return {d,x:u,y:v}}return {d:8,x:Math.floor(x+Math.cos(a)*8),y:Math.floor(y+Math.sin(a)*8)}}
export function segment(pixels,threshold){return pixels.map(([r,g,b])=>g>r*threshold&&g>b*threshold?1:r>g*threshold&&r>b*threshold?2:0)}
