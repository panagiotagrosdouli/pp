import {describe,it,expect} from "vitest";
import {Vector3,Quaternion,Box3} from "three";
import {advanceFlightDynamics,createFlightDynamics,sweptFlightBounds,CAMPUS_DRONE} from "./campusDroneDynamics";
describe("Immersive campus flight dynamics",()=>{
 it("holds hover at zero commanded velocity",()=>{const state=createFlightDynamics(),v=new Vector3();const d=advanceFlightDynamics(state,v,new Vector3(),1,0);expect(d.length()).toBeLessThan(1e-8);expect(state.thrust).toBeCloseTo(CAMPUS_DRONE.mass*CAMPUS_DRONE.gravity,8);});
 it("accelerates along a horizontal command using tilted thrust",()=>{const state=createFlightDynamics(),v=new Vector3(),target=new Vector3(2,0,0);let dx=0;for(let i=0;i<200;i++)dx+=advanceFlightDynamics(state,v,target,.02,0).x;expect(dx).toBeGreaterThan(3);expect(v.x).toBeCloseTo(2,1);expect(state.attitude.length()).toBeCloseTo(1,10);});
 it("tracks a bounded climb command",()=>{const state=createFlightDynamics(),v=new Vector3(),target=new Vector3(0,2,0);let y=0;for(let i=0;i<100;i++)y+=advanceFlightDynamics(state,v,target,.02,0).y;expect(y).toBeGreaterThan(2);expect(state.rotorThrusts.every(f=>f>=0&&f<=.65*CAMPUS_DRONE.mass*CAMPUS_DRONE.gravity)).toBe(true);});
 it("checks the entire swept translation rather than only the endpoint",()=>{const bounds=new Box3(new Vector3(-.2,-.2,-.2),new Vector3(.2,.2,.2));const swept=sweptFlightBounds(bounds,new Vector3(),new Vector3(4,0,0),new Quaternion(),new Quaternion());expect(swept.containsPoint(new Vector3(2,0,0))).toBe(true);});
});
