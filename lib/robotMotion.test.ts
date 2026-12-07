import { describe, expect, it } from "vitest";
import { sampleRobotCycle, type RobotMotionSample } from "./robotMotion";

const samples: RobotMotionSample[] = [
  [0, 0, 1, 2, 3, 4, 5],
  [10, 1, 3, 5, 7, 9, 11],
];

describe("sampleRobotCycle", () => {
  it("interpolates all six joints between trajectory samples", () => {
    expect(sampleRobotCycle(samples, 5)).toEqual([0.5, 2, 3.5, 5, 6.5, 8]);
  });

  it("returns the supplied joint pose at either endpoint", () => {
    expect(sampleRobotCycle(samples, 0)).toEqual(samples[0].slice(1));
    expect(sampleRobotCycle(samples, 10)).toEqual(samples[1].slice(1));
  });

  it("clamps times outside the reference trajectory", () => {
    expect(sampleRobotCycle(samples, -20)).toEqual(samples[0].slice(1));
    expect(sampleRobotCycle(samples, 50)).toEqual(samples[1].slice(1));
  });
});
