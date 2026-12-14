const mongoose=require('mongoose');
const schema=new mongoose.Schema({
 eventId:{type:String,required:true},round:{type:Number,required:true,min:1},
 giverId:{type:mongoose.Schema.Types.ObjectId,ref:'Employee',required:true},
 recipientId:{type:mongoose.Schema.Types.ObjectId,ref:'Employee',required:true},
 isRevealed:{type:Boolean,default:false},revealedAt:{type:Date,default:null}
},{timestamps:{createdAt:true,updatedAt:false}});
schema.index({eventId:1,round:1,giverId:1},{unique:true});
schema.index({eventId:1,round:1,recipientId:1},{unique:true});
schema.pre('validate',function(next){if(this.giverId&&this.recipientId&&String(this.giverId)===String(this.recipientId))return next(new Error('Self-assignment forbidden'));next();});
module.exports=mongoose.model('Assignment',schema);
