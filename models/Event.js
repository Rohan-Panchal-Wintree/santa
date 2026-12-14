const mongoose=require('mongoose');
const schema=new mongoose.Schema({eventId:{type:String,unique:true,required:true},name:{type:String,default:'Office Secret Santa 2026'},celebrationDate:{type:Date,default:()=>new Date('2026-12-24T00:00:00Z')},currentRound:{type:Number,default:0},assignmentsGenerated:{type:Boolean,default:false},participantCount:{type:Number,default:0},operationVersion:{type:Number,default:0}},{timestamps:true});
module.exports=mongoose.model('Event',schema);
