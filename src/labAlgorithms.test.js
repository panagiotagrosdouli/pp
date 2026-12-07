import test from 'node:test';import assert from 'node:assert/strict';import {search,forecast,raycast,segment} from './labAlgorithms.js';
test('A* and uniform cost agree on shortest path',()=>{const b=new Set([1,5]);const a=search([0,0],[3,3],b,4,4),c=search([0,0],[3,3],b,4,4,false);assert.equal(a.path.length,7);assert.equal(a.path.length,c.path.length);assert.ok(a.path.every(([x,y])=>!b.has(y*4+x)))});
test('unreachable',()=>assert.deepEqual(search([0,0],[1,1],new Set([1,2]),2,2).path,[]));
test('forecast baseline',()=>{assert.equal(forecast(2,false).ade,0);assert.equal(forecast(2,true).fde,9)});
test('ray hits obstacle',()=>assert.equal(raycast(.5,.5,0,new Set([2]),5,5).x,2));
test('pixel labels',()=>assert.deepEqual(segment([[10,100,10],[100,10,10],[10,10,100]],2),[1,2,0]));
