import {describe,it,expect} from 'vitest';
import {ekfSlam} from './ekfSlam';
describe('Joint EKF-SLAM',()=>{
 it('initializes unknown landmark estimates',()=>expect(ekfSlam(.1).at(-1)!.map.length).toBe(5));
 it('keeps state and uncertainty finite',()=>expect(ekfSlam(.8).every(f=>[...f.estimate,...f.map.flat(),f.positionSigma,f.error].every(Number.isFinite)&&f.positionSigma>=0)).toBe(true));
 it('replays deterministically for the same seed',()=>expect(ekfSlam(.2,17)).toEqual(ekfSlam(.2,17)));
 it('maintains bounded position error in the low noise scenario',()=>expect(ekfSlam(.02).at(-1)!.error).toBeLessThan(1.5));
 it('contains distinct odometry and joint estimates',()=>{const f=ekfSlam(.2).at(-1)!;expect(f.estimate).not.toEqual(f.odom);});
});
