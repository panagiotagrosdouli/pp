import test from 'node:test';import assert from 'node:assert/strict';import {createSLAM,predict,observe,seeded} from './slam.js';
test('first landmark observation converges to relative position',()=>{const s=createSLAM(1);observe(s,0,3,4);assert.ok(Math.abs(s.x[2]-3)<.01);assert.ok(Math.abs(s.x[3]-4)<.01);assert.ok(s.P[2][2]<.1)});
test('reobservation corrects pose drift and maintains covariance symmetry',()=>{const s=createSLAM(1);observe(s,0,3,0);predict(s,1.5,0,.2);observe(s,0,2,0);assert.ok(Math.abs(s.x[0]-1)<.5);for(let i=0;i<4;i++){assert.ok(s.P[i][i]>=0);for(let j=0;j<4;j++)assert.ok(Math.abs(s.P[i][j]-s.P[j][i])<1e-9)}});
test('seed reproducibility',()=>{const a=seeded(10),b=seeded(10);assert.equal(a(),b())});
