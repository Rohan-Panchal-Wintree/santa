const {test}=require('node:test');const assert=require('node:assert/strict');
const {canComplete,chooseRecipient}=require('../services/onDemandDraw');
for(const count of [2,5,6,10,20,50])test(`${count} participants can each draw once`,()=>{
 const people=Array.from({length:count},(_,i)=>String(i)),pairs=[];
 for(const giver of people){const recipient=chooseRecipient(people,pairs,giver);assert.notEqual(giver,recipient);assert(!pairs.some(([,r])=>r===recipient));pairs.push([giver,recipient]);assert(canComplete(people,pairs));}
 assert.equal(pairs.length,count);
});
test('person cannot draw twice',()=>assert.throws(()=>chooseRecipient(['a','b'],[['a','b']],'a'),/already drawn/));
test('cannot draw with one participant',()=>assert.throws(()=>chooseRecipient(['a'],[],'a'),/No valid recipient/));
test('dead-end choices excluded',()=>{const ids=['a','b','c'];assert.equal(chooseRecipient(ids,[['a','b']],'b'),'c')});
