import {describe,it,expect} from "vitest";
import {Group,Vector3} from "three";
import {companionPose,stepCompanion} from "./companionMotion";
describe("iCub companion controller",()=>{
 it("returns to neutral after a gesture",()=>{expect(companionPose("wave",5,0,false).r_elbow).toBeCloseTo(.32);expect(companionPose("wave",1.5,0,false).r_elbow).toBeGreaterThan(.8);});
 it("respects URDF joint limits and velocity bounds",()=>{const node=new Group(),angles=new Map<string,number>();const rig={root:new Group(),joints:new Map([["r_elbow",{name:"r_elbow",node,axis:new Vector3(0,1,0),lower:.1,upper:.8}]])};stepCompanion(rig,angles,{r_elbow:2},.1);expect(angles.get("r_elbow")).toBeCloseTo(.27);for(let i=0;i<20;i++)stepCompanion(rig,angles,{r_elbow:2},.1);expect(angles.get("r_elbow")).toBeCloseTo(.8);});
});
