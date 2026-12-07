import {describe,it,expect} from "vitest";
import {ECE_ELEVATION,facadeOutwardNormal,matchConnectorAnchors,ECE_CONNECTOR_ANCHORS} from "../lib/campusArchitecture";
describe("ECE elevation reconstruction",()=>{
 it("represents ground and two upper levels without asserting a measured height",()=>{
  expect(ECE_ELEVATION.windowCenters).toHaveLength(3);
  for(const center of ECE_ELEVATION.windowCenters){expect(center-.9).toBeGreaterThan(0);expect(center+.9).toBeLessThan(ECE_ELEVATION.height);}
 });
 it("places south-facing facade details outside a CCW map ring's eastward southern edge",()=>{
  expect(facadeOutwardNormal(1,0,false).z).toBe(1);
 });
 it("keeps the same exterior when the polygon winding is reversed",()=>{
  expect(facadeOutwardNormal(-1,0,true).z).toBe(1);
 });
});

describe("reviewed ECE connector anchors",()=>{
 const points=ECE_CONNECTOR_ANCHORS.map(([x,y])=>({x,y}));
 it("matches the same physical corners after ring rotation and reversal",()=>{
  expect(matchConnectorAnchors(points)).toEqual([0,1,2,3]);
  expect(matchConnectorAnchors([...points].reverse())).toEqual([3,2,1,0]);
  expect(matchConnectorAnchors([...points.slice(2),...points.slice(0,2)])).toEqual([2,3,0,1]);
 });
 it("rejects missing or substantially shifted corners",()=>{
  expect(matchConnectorAnchors(points.slice(1))).toBeNull();
  expect(matchConnectorAnchors(points.map((p,i)=>i===0?{x:p.x+1,y:p.y}:p))).toBeNull();
 });
});
