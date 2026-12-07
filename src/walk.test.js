import test from 'node:test';import assert from 'node:assert/strict';import {canOccupy,moveWithCollision} from './walk.js';
test('visitor cannot cross cabinet or room wall',()=>{const boxes=[{minX:0,maxX:1,minZ:0,maxZ:1}];assert.equal(canOccupy(.5,.5,boxes),false);assert.equal(canOccupy(9,0,boxes),false);const p=moveWithCollision([-1,.5],3,0,boxes);assert.ok(p[0]<=-.28);assert.ok(canOccupy(...p,boxes))});
test('visitor can slide along obstacle',()=>{const boxes=[{minX:0,maxX:1,minZ:0,maxZ:1}];const p=moveWithCollision([-.5,.5],1,2,boxes);assert.ok(p[1]>2);assert.ok(canOccupy(...p,boxes))});
