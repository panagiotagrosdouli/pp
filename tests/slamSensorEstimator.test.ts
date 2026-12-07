import {describe,it,expect} from "vitest";
import {match,integrate,scan,NX,NY,createCourtyardSimulation,advanceCourtyardSimulation} from "../lib/portfolioSlam";
describe("sensor-driven occupancy estimator",()=>{
 it("does not invent a correction without occupied evidence",()=>{
  const pose={x:100,y:380,a:-1.2};
  expect(match(new Float32Array(NX*NY),pose,scan(pose))).toEqual(pose);
 });
 it("updates map evidence from fresh scans, rather than a prefilled map",()=>{
  const sim=createCourtyardSimulation();
  const before=Array.from(sim.map);
  for(let i=0;i<96;i++)advanceCourtyardSimulation(sim);
  expect(sim.scans).toBe(12);
  expect(Array.from(sim.map).some((v,i)=>v!==before[i])).toBe(true);
 });
 it("keeps the estimate finite with biased odometry and real scan input",()=>{
  const pose={x:100,y:380,a:-1.2};
  const map=new Float32Array(NX*NY);
  for(let i=0;i<4;i++)integrate(map,pose,scan(pose));
  const result=match(map,{x:104,y:382,a:-1.18},scan(pose));
  expect(Object.values(result).every(Number.isFinite)).toBe(true);
  expect(Math.hypot(result.x-104,result.y-382)).toBeLessThanOrEqual(10);
 });
});
