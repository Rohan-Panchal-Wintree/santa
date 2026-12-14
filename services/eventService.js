const mongoose=require('mongoose');
const Event=require('../models/Event');
const Assignment=require('../models/Assignment');
const Employee=require('../models/Employee');
const AuditLog=require('../models/AuditLog');
const {derange}=require('./derangement');
const eventId=()=>process.env.EVENT_ID||'office-secret-santa-2026';
async function ensureEvent(){return Event.findOneAndUpdate({eventId:eventId()},{$setOnInsert:{eventId:eventId(),name:'Office Secret Santa 2026'}},{upsert:true,new:true,setDefaultsOnInsert:true});}
// Use read+write of the Event document in each transactional reveal and reshuffle
// to create a write conflict on races. MongoDB MUST be replica-set or sharded.
// Each employee draws only when they click. Transactionally reserve a unique
// recipient and verify the remaining participants can still be matched.
async function revealFor(userId){const {chooseRecipient}=require('./onDemandDraw');
 const session=await mongoose.startSession();try{let result;
 await session.withTransaction(async()=>{
  const event=await Event.findOne({eventId:eventId()}).session(session);
  if(!event)throw Object.assign(new Error('Event is not initialized.'),{status:409});
  const participants=await Employee.find({role:'employee',isActive:true}).select('_id name').sort({_id:1}).session(session);
  if(participants.length<2)throw Object.assign(new Error('At least two employees are needed to draw names.'),{status:409});
  const ids=participants.map(p=>String(p._id)),person=String(userId);
  if(!ids.includes(person))throw Object.assign(new Error('Your account is not an active participant.'),{status:403});
  const round=event.currentRound||1;
  const existing=await Assignment.find({eventId:eventId(),round}).select('giverId recipientId isRevealed').session(session);
  let mine=existing.find(a=>String(a.giverId)===person);
  if(!mine){
   // A fully allocated prior round must stay stable; new employees cannot join mid-round.
   if(existing.length&&event.participantCount!==ids.length)throw Object.assign(new Error('The participant list changed after drawing began. Contact the organizer.'),{status:409});
   const pairs=existing.map(a=>[String(a.giverId),String(a.recipientId)]);
   let recipient;try{recipient=chooseRecipient(ids,pairs,person)}catch(e){throw Object.assign(e,{status:409})}
   mine=new Assignment({eventId:eventId(),round,giverId:userId,recipientId:recipient,isRevealed:true,revealedAt:new Date()});
   await mine.save({session});
  }else if(!mine.isRevealed){mine.isRevealed=true;mine.revealedAt=new Date();await mine.save({session});}
  // The event document is our concurrency fence; two simultaneous draws cannot
  // both commit based on the same snapshot of remaining recipients.
  await Event.updateOne({_id:event._id,operationVersion:event.operationVersion},
   {$set:{currentRound:round,assignmentsGenerated:true,participantCount:ids.length},$inc:{operationVersion:1}},{session});
  const recipient=participants.find(p=>String(p._id)===String(mine.recipientId));
  if(!recipient)throw Object.assign(new Error('Your recipient is not available.'),{status:409});
  result={name:recipient.name,round,alreadyRevealed:existing.some(a=>String(a.giverId)===person&&a.isRevealed)};
 },{readConcern:{level:'snapshot'},writeConcern:{w:'majority'}});
 return result;
 }finally{await session.endSession()}}
async function generateRound(organizerId){const session=await mongoose.startSession();try{
 let answer;await session.withTransaction(async()=>{
  const event=await Event.findOne({eventId:eventId()}).session(session);
  if(!event)throw Object.assign(new Error('Event is not initialized.'),{status:409});
  const participants=await Employee.find({role:'employee',isActive:true}).select('_id').sort({_id:1}).session(session);
  if(participants.length<2)throw Object.assign(new Error('At least two active employees are required.'),{status:409});
  const ids=participants.map(p=>String(p._id));const previous=new Map();
  if(event.assignmentsGenerated){
   const old=await Assignment.find({eventId:eventId(),round:event.currentRound}).select('giverId recipientId').session(session);
   if(old.length!==ids.length||old.some(a=>!ids.includes(String(a.giverId))||!ids.includes(String(a.recipientId))))throw Object.assign(new Error('Participant roster has changed. Restore the previous roster before reshuffling.'),{status:409});
   old.forEach(a=>previous.set(String(a.giverId),String(a.recipientId)));
  }
  let pairs;try{pairs=derange(ids,previous)}catch(e){throw Object.assign(e,{status:409})}
  const newRound=event.currentRound+1;
  await Event.updateOne({_id:event._id,currentRound:event.currentRound},{$set:{currentRound:newRound,assignmentsGenerated:true,participantCount:ids.length},$inc:{operationVersion:1}},{session});
  await Assignment.insertMany([...pairs].map(([giverId,recipientId])=>({eventId:eventId(),round:newRound,giverId,recipientId})),{session});
  await AuditLog.create([{eventId:eventId(),organizerId,action:event.assignmentsGenerated?'RESHUFFLE':'GENERATE',previousRound:event.currentRound,newRound,timestamp:new Date()}],{session});
  answer={round:newRound,participants:ids.length};
 },{readConcern:{level:'snapshot'},writeConcern:{w:'majority'}});return answer;
 }finally{await session.endSession();}}
module.exports={eventId,ensureEvent,revealFor,generateRound};
