import { describe,it,expect } from "vitest";
import { Vector3 } from "three";
import { limitVelocityStep, surveyCornerRadius, slewHeading } from "./dronePhysics";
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
