import test from 'node:test';import assert from 'node:assert/strict';import {search,forecast,raycast,segment} from './labAlgorithms.js';
test('A* and uniform cost agree on shortest path',()=>{const b=new Set([1,5]);const a=search([0,0],[3,3],b,4,4),c=search([0,0],[3,3],b,4,4,false);assert.equal(a.path.length,7);assert.equal(a.path.length,c.path.length);assert.ok(a.path.every(([x,y])=>!b.has(y*4+x)))});
test('unreachable',()=>assert.deepEqual(search([0,0],[1,1],new Set([1,2]),2,2).path,[]));
test('forecast baseline',()=>{assert.equal(forecast(2,false).ade,0);assert.equal(forecast(2,true).fde,9)});
test('ray hits obstacle',()=>assert.equal(raycast(.5,.5,0,new Set([2]),5,5).x,2));
test('pixel labels',()=>assert.deepEqual(segment([[10,100,10],[100,10,10],[10,10,100]],2),[1,2,0]));

test('exact axial ray and free cells',()=>{const r=raycast(.5,.5,0,new Set([2]),5,5);assert.equal(r.d,1.5);assert.equal(r.hit,true);assert.deepEqual(r.cells,[0,1])});
test('boundary is not obstacle',()=>assert.equal(raycast(.5,.5,Math.PI,new Set(),5,5).hit,false));
test('blocked start or goal rejected',()=>assert.deepEqual(search([0,0],[1,1],new Set([0]),2,2).path,[]));
test('braking trajectory nondecreasing and bounded',()=>{const f=forecast(2.5,true);assert.ok(f.brake<=2);assert.ok(Math.abs(f.truth.at(-1)-3)<1e-9);assert.ok(f.truth.every((x,i)=>i===0||x>=f.truth[i-1]-1e-9))});
