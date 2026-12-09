import {describe,it,expect} from 'vitest';
import {experiment,trajectoryErrors,inverseArm,bpskBer,localization,gaussian} from './scientificLab';
describe('Synthetic scientific lab',()=>{
 it('tracks the altitude setpoint',()=>expect(experiment('flight',3).at(-1)!.y).toBeCloseTo(5,1));
 it('predicts constant velocity exactly',()=>expect(trajectoryErrors(experiment('trajectory',0)).fde).toBe(0));
 it('matches analytic acceleration error',()=>expect(trajectoryErrors(experiment('trajectory',.3)).fde).toBeCloseTo(3.75,8));
 it('intersects the first obstacle at 2 m',()=>expect(experiment('lidar',0)[0].value).toBe(2));
 it('matches straight arm reach',()=>expect(experiment('arm',0)[0].x).toBeCloseTo(1.7,8));
 it('matches exponential optical attenuation',()=>expect(experiment('optical',.15).at(-1)!.value).toBeCloseTo(1000*Math.exp(-7.5),8));
});

describe('Extended scientific experiments',()=>{
 it('solves reachable inverse kinematics',()=>{const q=inverseArm(.9,.4)!;expect(Math.cos(q.a)+.7*Math.cos(q.a+q.b)).toBeCloseTo(.9,10);expect(Math.sin(q.a)+.7*Math.sin(q.a+q.b)).toBeCloseTo(.4,10);});
 it('rejects unreachable targets',()=>expect(inverseArm(2,0)).toBeNull());
 it('reproduces seeded noise',()=>{const a=gaussian(42),b=gaussian(42);expect(Array.from({length:20},a)).toEqual(Array.from({length:20},b));});
 it('localizes a noiseless moving target',()=>expect(localization(0).at(-1)!.value).toBeCloseTo(10,8));
 it('matches ideal BPSK at 0 dB',()=>expect(bpskBer(1)).toBeCloseTo(.0786496,6));
 it('has decreasing error with increasing Eb/N0',()=>expect(bpskBer(10)).toBeLessThan(bpskBer(1)));
 it('generates finite reachable inverse paths',()=>expect(experiment('inverse',1).every(s=>Math.abs(Math.hypot(s.x,s.y)-1)<1e-8)).toBe(true));
});

describe("Public lab experiment coverage",()=>{
 it("returns finite samples at the supported parameter boundaries",()=>{
  for(const [mode,lo,hi] of [
   ["flight",.5,8],["trajectory",-1,1],["optical",.01,.6],["arm",-3.14,3.14],["lidar",0,.5],
   ["localization",0,2],["inverse",.3,1.7],["ber",.01,.6],["quadrotor",0,5],["navigation",0,10],["slam",.02,.8]
  ] as const){
   for(const p of [lo,hi]){const rows=experiment(mode,p);expect(rows.length).toBeGreaterThan(0);expect(rows.every(row=>Object.values(row).every(Number.isFinite))).toBe(true);}
  }
 });
});
