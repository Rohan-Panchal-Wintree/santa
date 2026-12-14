const {randomInt}=require('node:crypto');

// Prove that each possible draw can be completed without duplicate recipients
// or self-assignments, even after many people have already drawn.
function canComplete(ids, assignments){
 const people=ids.map(String), given=new Map(assignments.map(([g,r])=>[String(g),String(r)]));
 const used=new Set(given.values());
 if(people.length<2||used.size!==given.size)return false;
 for(const [g,r] of given)if(g===r||!people.includes(g)||!people.includes(r))return false;
 const left=people.filter(g=>!given.has(g));
 const right=people.filter(r=>!used.has(r));
 if(left.length!==right.length)return false;
 const owner=new Map();
 function visit(g,seen){for(const r of right){if(r===g||seen.has(r))continue;seen.add(r);
  if(!owner.has(r)||visit(owner.get(r),seen)){owner.set(r,g);return true;}
 }return false;}
 for(const g of left)if(!visit(g,new Set()))return false;
 return true;
}
function chooseRecipient(ids,assignments,giver){
 const members=ids.map(String), person=String(giver);
 if(!members.includes(person))throw new Error('Employee not in participant list.');
 if(assignments.some(([g])=>String(g)===person))throw new Error('Employee has already drawn.');
 const assigned=new Set(assignments.map(([,r])=>String(r)));
 const options=members.filter(r=>r!==person&&!assigned.has(r)&&canComplete(members,[...assignments,[person,r]]));
 if(!options.length)throw new Error('No valid recipient remains for this employee.');
 return options[randomInt(options.length)];
}
module.exports={canComplete,chooseRecipient};
