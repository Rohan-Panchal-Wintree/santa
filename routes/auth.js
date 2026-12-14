const express=require('express'),bcrypt=require('bcrypt'),rateLimit=require('express-rate-limit');
const Employee=require('../models/Employee');const {csrf,requireRole}=require('../middleware/authMiddleware');
const {randomBytes}=require('node:crypto');const router=express.Router();
const limiter=rateLimit({windowMs:15*60*1000,limit:8,standardHeaders:'draft-7',legacyHeaders:false,message:{error:'Too many sign-in attempts. Please try again later.'}});
const sendMe=(req,res)=>res.json({csrfToken:req.session.csrfToken,user:req.user?{name:req.user.name,role:req.user.role}:null});
router.get('/me',async(req,res,next)=>{try{
 if(req.session.userId&&req.session.role==='employee'){
  const user=await Employee.findById(req.session.userId).select('name role isActive');if(user?.isActive&&user.role==='employee')req.user=user;
 }sendMe(req,res);
}catch(e){next(e)}});
router.post('/login',limiter,csrf,async(req,res,next)=>{try{
 const identifier=String(req.body.identifier||'').trim().toLowerCase();const password=req.body.password;
 if(identifier.length>254||!identifier||typeof password!=='string'||password.length>200)return res.status(400).json({error:'Enter a valid username/email and password.'});
 const user=await Employee.findOne({role:'employee',isActive:true,$or:[{email:identifier},{username:identifier}]}).select('+passwordHash');
 const valid=user&&await bcrypt.compare(password,user.passwordHash);if(!valid)return res.status(401).json({error:'Those credentials did not match an active employee.'});
 req.session.regenerate(err=>{if(err)return next(err);req.session.userId=String(user._id);req.session.role='employee';req.session.csrfToken=randomBytes(32).toString('hex');req.session.save(err=>err?next(err):res.json({name:user.name,csrfToken:req.session.csrfToken}));});
}catch(e){next(e)}});
router.post('/logout',csrf,(req,res,next)=>{req.session.destroy(err=>{if(err)return next(err);res.clearCookie('santa.sid');res.json({ok:true});});});
module.exports={router,limiter};
