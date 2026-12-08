import {describe,it,expect} from 'vitest';
import {quadrotor,planGrid,navigationObstacles} from './advancedDynamics';
describe('Rigid-body flight and grid planning',()=>{
 it('maintains unit quaternion',()=>expect(quadrotor(3).every(s=>Math.abs(Math.hypot(...s.quaternion)-1)<1e-10)).toBe(true));
 it('converges near altitude reference in calm air',()=>expect(quadrotor(0).at(-1)!.position[2]).toBeCloseTo(5,1));
 it('has finite flight state under wind',()=>expect(quadrotor(5).every(s=>[...s.position,...s.velocity,...s.omega].every(Number.isFinite))).toBe(true));
 it('finds shortest route through wall opening',()=>{const b=navigationObstacles(7),p=planGrid(11,11,[0,0],[10,10],b);expect(p.length).toBe(21);expect(p.every(c=>!b.has(c.join(',')))).toBe(true);expect(p).toContainEqual([5,7]);});
 it('returns no path across closed wall',()=>expect(planGrid(3,3,[0,0],[2,2],new Set(['1,0','1,1','1,2']))).toEqual([]));
 it('rejects blocked goal',()=>expect(planGrid(3,3,[0,0],[2,2],new Set(['2,2']))).toEqual([]));
});
