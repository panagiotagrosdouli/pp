import {describe,it,expect} from 'vitest';
import {experiment,trajectoryErrors} from './scientificLab';
describe('Synthetic scientific lab',()=>{
 it('tracks the altitude setpoint',()=>expect(experiment('flight',3).at(-1)!.y).toBeCloseTo(5,1));
 it('predicts constant velocity exactly',()=>expect(trajectoryErrors(experiment('trajectory',0)).fde).toBe(0));
 it('matches analytic acceleration error',()=>expect(trajectoryErrors(experiment('trajectory',.3)).fde).toBeCloseTo(3.75,8));
 it('intersects the first obstacle at 2 m',()=>expect(experiment('lidar',0)[0].value).toBe(2));
 it('matches straight arm reach',()=>expect(experiment('arm',0)[0].x).toBeCloseTo(1.7,8));
 it('matches exponential optical attenuation',()=>expect(experiment('optical',.15).at(-1)!.value).toBeCloseTo(1000*Math.exp(-7.5),8));
});
