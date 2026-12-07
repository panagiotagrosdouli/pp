import {describe,it,expect} from "vitest";
import {createCourtyardSimulation,advanceCourtyardSimulation} from "../lib/portfolioSlam";
describe("bounded SLAM keyframe history",()=>{
 it("continues collecting during registration cooldown",()=>{
  const sim=createCourtyardSimulation();
  sim.lastLoopScan=0;
  for(let i=0;i<240;i++)advanceCourtyardSimulation(sim);
  expect(sim.keyframes.length).toBeGreaterThan(2);
  expect(sim.keyframes[0].scan).toBe(0);
 });
 it("keeps a rolling history after capacity is reached",()=>{
  const sim=createCourtyardSimulation();
  const first=sim.keyframes[0];
  sim.keyframes=Array.from({length:64},(_,i)=>({...first,pose:{...first.pose},scan:i}));
  sim.lastLoopScan=0;
  for(let i=0;i<104;i++)advanceCourtyardSimulation(sim);
  expect(sim.keyframes.length).toBe(64);
  expect(sim.keyframes[0].scan).toBe(0);
  expect(sim.keyframes.at(-1)?.scan===13).toBe(true);
 });
});
