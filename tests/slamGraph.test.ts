import {describe,it,expect} from "vitest";
import {correctChain,relativeError,detectRevisit} from "../lib/slamGraph";
import {scan,createCourtyardSimulation,advanceCourtyardSimulation,simulationDiagnostics} from "../lib/portfolioSlam";
describe("bounded keyframe loop correction",()=>{
 it("anchors historical poses and closes the endpoint without mutating input",()=>{
 const p=[{x:0,y:0,a:0},{x:5,y:2,a:0},{x:10,y:2,a:.1}];
 const q=correctChain(p,0,{x:8,y:0,a:0});
 expect(q[0]).toEqual(p[0]);expect(q[2].x).toBe(8);expect(q[2].y).toBe(0);expect(p[2].x).toBe(10);
 });
 it("rejects temporally adjacent observations and recognizes a repeated scan",()=>{
 const p={x:100,y:380,a:-1.2},beams=scan(p),frames=[{pose:p,beams,scan:0}];
 expect(detectRevisit(frames,p,beams,1)).toBeUndefined();
 expect(detectRevisit(frames,p,beams,100)?.rmse).toBeCloseTo(0);
 });
 it("computes relative error in the local frame",()=>{
 expect(relativeError({x:1,y:2,a:0},{x:4,y:2,a:0},{x:0,y:0,a:0},{x:3,y:0,a:0}).translation).toBe(0);
 });
 it("keeps noisy simulation diagnostics finite across independent seeds",()=>{
 for(const seed of [1,2026,42]){const s=createCourtyardSimulation(seed,2.4);for(let i=0;i<240;i++)advanceCourtyardSimulation(s);const d=simulationDiagnostics(s);expect(Number.isFinite(d.rpeMeters)).toBe(true);expect(d.loopClosures).toBeGreaterThanOrEqual(0);}
 });
});
