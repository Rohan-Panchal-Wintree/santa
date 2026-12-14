const mongoose = require('mongoose');
const schema = new mongoose.Schema({
 name:{type:String,required:true,trim:true,maxlength:120},
 email:{type:String,required:true,unique:true,lowercase:true,trim:true},
 username:{type:String,required:true,unique:true,lowercase:true,trim:true},
 passwordHash:{type:String,required:true,select:false},
 role:{type:String,enum:['employee','organizer'],default:'employee',required:true},
 isActive:{type:Boolean,default:true,required:true}
},{timestamps:true});
module.exports=mongoose.model('Employee',schema);
