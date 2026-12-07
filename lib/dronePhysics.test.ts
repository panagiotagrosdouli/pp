import { describe,it,expect } from "vitest";
import { Vector3 } from "three";
import { limitVelocityStep } from "./dronePhysics";
describe("illustrative drone acceleration",()=>{
 it("bounds vector acceleration in any direction",()=>{const v=new Vector3();limitVelocityStep(v,new Vector3(3,4,0),.1,10);expect(v.length()).toBeCloseTo(1);expect(v.x).toBeCloseTo(.6);});
 it("does not overshoot a target or advance at zero dt",()=>{const v=new Vector3(1,0,0),t=new Vector3(2,0,0);limitVelocityStep(v,t,0,10);expect(v.x).toBe(1);limitVelocityStep(v,t,1,10);expect(v.equals(t)).toBe(true);});
});
