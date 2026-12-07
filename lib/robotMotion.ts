export type RobotMotionSample = readonly [
  timeMs: number,
  joint1: number,
  joint2: number,
  joint3: number,
  joint4: number,
  joint5: number,
  joint6: number,
];

/** Interpolate six joint angles from the sampled reference trajectory. */
export function sampleRobotCycle(samples: readonly RobotMotionSample[], timeMs: number): number[] {
  if (samples.length === 0) return [0, 0, 0, 0, 0, 0];
  if (samples.length === 1) return samples[0].slice(1);

  const boundedTime = Math.max(samples[0][0], Math.min(timeMs, samples[samples.length - 1][0]));
  let low = 0;
  let high = samples.length - 1;
  while (low < high - 1) {
    const middle = Math.floor((low + high) / 2);
    if (samples[middle][0] <= boundedTime) low = middle;
    else high = middle;
  }

  const before = samples[low];
  const after = samples[high];
  const fraction = after[0] === before[0] ? 0 : (boundedTime - before[0]) / (after[0] - before[0]);
  return before.slice(1).map((angle, index) => angle + (after[index + 1] - angle) * fraction);
}
