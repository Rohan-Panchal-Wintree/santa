const mongoose=require('mongoose');
const schema=new mongoose.Schema({eventId:{type:String,required:true},organizerId:{type:mongoose.Schema.Types.ObjectId,required:true},action:{type:String,enum:['GENERATE','RESHUFFLE'],required:true},previousRound:{type:Number,required:true},newRound:{type:Number,required:true},timestamp:{type:Date,default:Date.now}});
module.exports=mongoose.model('AuditLog',schema);
