const {randomInt}=require('node:crypto');
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=randomInt(i+1);[a[i],a[j]]=[a[j],a[i]];}return a;}
/* Randomized augmenting-path perfect matching; forbidden edges include self and
   (on reshuﬄe) the last recipient. Guarantees a valid bijection or fails closed. */
function derange(ids, previous = new Map()){
 const n=ids.length;if(n<2)throw new Error('At least two participants are required.');
 if(new Set(ids.map(String)).size!==n)throw new Error('Duplicate participant identifiers.');
 const recipients=ids.map(String), match=new Map(), choices=new Map();
 for(const id of recipients) choices.set(id,shuffle(recipients.filter(r=>r!==id&&r!==String(previous.get(id)??''))));
 function augment(giver,seen){for(const candidate of choices.get(giver)){
  if(seen.has(candidate))continue;seen.add(candidate);
  const owner=match.get(candidate);
  if(owner===undefined||augment(owner,seen)){match.set(candidate,giver);return true;}
 }return false;}
 for(const giver of shuffle([...recipients]))if(!augment(giver,new Set()))throw new Error('A fresh assignment is mathematically impossible with these participants.');
 const pairs=new Map();for(const [recipient,giver] of match)pairs.set(giver,recipient);
 if(pairs.size!==n)throw new Error('Incomplete assignment');
 return pairs;
}
module.exports={derange};
