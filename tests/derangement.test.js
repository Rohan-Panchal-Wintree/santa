const test=require('node:test'),assert=require('node:assert/strict');const {derange}=require('../services/derangement');
for(const n of [2,5,10,20,50])test('Derangement has exactly one unique nonself recipient for '+n+' employees',()=>{const ids=Array.from({length:n},(_,i)=>String(i));for(let run=0;run<30;run++){const assignments=derange(ids);assert.equal(assignments.size,n);assert.equal(new Set(assignments.values()).size,n);for(const [giver,recipient] of assignments)assert.notEqual(giver,recipient)}});
test('Cannot generate fewer than two participants',()=>{assert.throws(()=>derange([]));assert.throws(()=>derange(['1']))});
test('Reject duplicate identifiers',()=>assert.throws(()=>derange(['1','1'])));
for(const n of [3,5,10,20,50])test('Fresh reset excludes previous recipient for '+n,()=>{const ids=Array.from({length:n},(_,i)=>String(i));let old=derange(ids);for(let run=0;run<15;run++){const next=derange(ids,old);for(const id of ids){assert.notEqual(next.get(id),id);assert.notEqual(next.get(id),old.get(id))}old=next}});
test('Reshuffle is impossible for two participants with a changed recipient',()=>{const ids=['0','1'];assert.throws(()=>derange(ids,derange(ids)))});
