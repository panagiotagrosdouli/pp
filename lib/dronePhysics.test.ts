import { describe,it,expect } from "vitest";
import { Vector3 } from "three";
import { limitVelocityStep, surveyCornerRadius, slewHeading, roundedSurveyPath, followSurveyPath, sampleSurveyPath } from "./dronePhysics";
import {advanceFlightDynamics,createFlightDynamics} from "./campusDroneDynamics";
import {campusOverviewWeight} from "./campusFraming";
describe("illustrative drone acceleration",()=>{
 it("bounds vector acceleration in any direction",()=>{const v=new Vector3();limitVelocityStep(v,new Vector3(3,4,0),.1,10);expect(v.length()).toBeCloseTo(1);expect(v.x).toBeCloseTo(.6);});
 it("does not overshoot a target or advance at zero dt",()=>{const v=new Vector3(1,0,0),t=new Vector3(2,0,0);limitVelocityStep(v,t,0,10);expect(v.x).toBe(1);limitVelocityStep(v,t,1,10);expect(v.equals(t)).toBe(true);});
});

describe("flight-path continuity",()=>{
 it("rounds a level 90-degree turn without requiring a stop",()=>{
  expect(surveyCornerRadius(new Vector3(0,0,22),new Vector3(12,0,0))).toBeCloseTo(2.64);
 });
 it("requires settled vertical gates and rejects a U-turn shortcut",()=>{
  expect(surveyCornerRadius(new Vector3(0,12,0),new Vector3(10,0,0))).toBe(0);
  expect(surveyCornerRadius(new Vector3(0,0,22),new Vector3(0,0,-22))).toBe(0);
 });
 it("crosses the yaw wrap via the short arc and bounds angular speed",()=>{
  const start=Math.PI-.05;
  expect(slewHeading(start,-Math.PI+.05,.02)).toBeCloseTo(start+.02);
  expect(slewHeading(start,-Math.PI+.05,.2)).toBeCloseTo(start+.1);
 });
});

describe("Rounded campus survey",()=>{
 const route=()=>[new Vector3(0,22,4),new Vector3(0,22,26),new Vector3(12,22,26),new Vector3(12,22,4),new Vector3(0,22,4)];
 it("preserves endpoints and altitude and does not jump to the end of a closed route",()=>{
  const points=route(),path=roundedSurveyPath(points);
  expect(path.length).toBeGreaterThan(55);expect(path.length).toBeLessThan(68);
  expect(sampleSurveyPath(path,0).equals(points[0])).toBe(true);
  expect(sampleSurveyPath(path,path.length).equals(points.at(-1)!)).toBe(true);
  expect(path.points.every(p=>Math.abs(p.y-22)<1e-8)).toBe(true);
  const initial=followSurveyPath(path,points[0],0);
  expect(initial.progress).toBeLessThan(.01);expect(initial.target.z).toBeGreaterThan(0);
 });
 it("tracks the entire rounded cruise using the actual six-DOF integrator and settles at return",()=>{
  const points=route(),path=roundedSurveyPath(points),p=points[0].clone(),v=new Vector3(),state=createFlightDynamics();
  let s=0,finished=false,maxSpeed=0,maxAltitudeError=0;
  for(let i=0;i<6000;i++){
   const ref=followSurveyPath(path,p,s);
   expect(ref.progress).toBeGreaterThanOrEqual(s);s=ref.progress;
   p.add(advanceFlightDynamics(state,v,ref.target,.02,ref.yaw,2));
   maxSpeed=Math.max(maxSpeed,v.length());maxAltitudeError=Math.max(maxAltitudeError,Math.abs(p.y-22));
   if(ref.nearEnd&&v.length()<.35&&state.commandAcceleration.length()<.55){finished=true;break;}
  }
  expect(finished).toBe(true);expect(p.distanceTo(points.at(-1)!)).toBeLessThan(.35);
  expect(maxSpeed).toBeLessThan(4.5);expect(maxAltitudeError).toBeLessThan(1.0);
 });
 it("returns to the follow camera before the perception phase",()=>{
  expect(campusOverviewWeight(.33)).toBeCloseTo(1);
  expect(campusOverviewWeight(.55)).toBe(0);
 });
});
