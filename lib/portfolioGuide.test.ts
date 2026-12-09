import {describe,it,expect} from "vitest";
import {localizedPortfolioTopic} from "./portfolioGuide";
describe("Bilingual portfolio guide",()=>{
 it("returns grounded Greek and English thesis responses",()=>{
  expect(localizedPortfolioTopic("διπλωματική","el")?.title).toBe("Διπλωματική εργασία");
  expect(localizedPortfolioTopic("thesis","en")?.href).toBe("/projects/diploma-thesis");
 });
 it("links to the new lab and does not invent an unmatched answer",()=>{
  expect(localizedPortfolioTopic("πειράματα","el")?.href).toBe("/research/lab");
  expect(localizedPortfolioTopic("zzzzzzz","en")).toBeNull();
 });
});
