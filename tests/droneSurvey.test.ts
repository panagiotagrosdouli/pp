import {describe,it,expect} from "vitest";
import {surveyTargetSpeed} from "../lib/dronePhysics";
describe("survey speed envelope",()=>{
 it("settles at vertical gates and final approach",()=>{expect(surveyTargetSpeed(0,false,1)).toBe(0);expect(surveyTargetSpeed(.1,false,0)).toBeCloseTo(.2);});
 it("maintains cruise momentum at rounded corners",()=>{expect(surveyTargetSpeed(1.6,true,0)).toBeGreaterThan(3);});
 it("limits climb speed relative to horizontal cruise",()=>{expect(surveyTargetSpeed(100,false,1)).toBe(3);expect(surveyTargetSpeed(100,true,0)).toBe(7.5);});
});
