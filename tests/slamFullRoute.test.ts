import {describe,it,expect} from "vitest";
import {createCourtyardSimulation,advanceCourtyardSimulation,courtyardRouteComplete,route} from "../lib/portfolioSlam";
describe("full autonomous route independent of cinematic preview",()=>{
 it("completes the full unshortened route without contact stops",()=>{
  const sim=createCourtyardSimulation();
  for(let i=0;i<1500&&!courtyardRouteComplete(sim);i++)advanceCourtyardSimulation(sim);
  expect(courtyardRouteComplete(sim)).toBe(true);
  expect(sim.waypoint).toBe(route.length);
  expect(sim.blockedSteps).toBe(0);
 },30000);
});
