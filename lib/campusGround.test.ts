import {describe,it,expect} from "vitest";
import {createGroundWorld,canMove,ray,createCourtyardSimulation,type GroundPolygon} from "./portfolioSlam";
const block:GroundPolygon=[[170,90],[190,90],[190,130],[170,130]];
describe("Shared campus geometry",()=>{
 it("uses mapped ground polygons in ray casting and collision tests",()=>{const world=createGroundWorld([block]);const p={x:100,y:110,a:0};expect(ray(p,0,world.segments).r).toBeCloseTo(70);expect(canMove({x:180,y:110,a:0},world)).toBe(false);expect(canMove(p,world)).toBe(true);});
 it("preserves the original simulated world when no mapped ground is provided",()=>{const a=createCourtyardSimulation(42),b=createCourtyardSimulation(42,1.2,[]);expect(a.beams).toEqual(b.beams);expect(a.world.polygons).toHaveLength(0);});
 it("selects a collision-free initial pose if mapped geometry covers the nominal start",()=>{const sim=createCourtyardSimulation(42,1.2,[[[70,350],[130,350],[130,410],[70,410]]]);expect(sim.available).toBe(true);expect(canMove(sim.truth,sim.world)).toBe(true);});
});
