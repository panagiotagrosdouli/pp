import {describe,it,expect} from "vitest";
import {createGroundWorld,planCourtyardRoute,canMove,route} from "./portfolioSlam";
describe("Mapped courtyard survey",()=>{
 it("plans a closed route with collision-free segments around an additional obstacle",()=>{
 const world=createGroundWorld([[[420,65],[480,65],[480,125],[420,125]]]);
 const path=planCourtyardRoute(world,route[0]);expect(path.length).toBeGreaterThan(2);expect(path.at(-1)).toEqual(path[0]);
 for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i];for(let j=0;j<=100;j++)expect(canMove({x:a.x+(b.x-a.x)*j/100,y:a.y+(b.y-a.y)*j/100,a:0},world)).toBe(true);}
 });
});
