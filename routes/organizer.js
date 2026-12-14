const express=require('express'),bcrypt=require('bcrypt'),Assignment=require('../models/Assignment'),Employee=require('../models/Employee'),Event=require('../models/Event');
const {randomBytes}=require('node:crypto');const {csrf,requireRole}=require('../middleware/authMiddleware');const {eventId,generateRound}=require('../services/eventService');const {limiter}=require('./auth');
const router=express.Router();
router.post('/login',limiter,csrf,async(req,res,next)=>{try{
 const identifier=String(req.body.identifier||'').trim().toLowerCase(),password=req.body.password;
 if(identifier.length>254||typeof password!=='string'||password.length>200)return res.status(400).json({error:'Invalid organizer credentials.'});
 const user=await Employee.findOne({role:'organizer',email:identifier,isActive:true}).select('+passwordHash');
 if(!user||!await bcrypt.compare(password,user.passwordHash))return res.status(401).json({error:'Invalid organizer credentials.'});
 req.session.regenerate(err=>{if(err)return next(err);req.session.userId=String(user._id);req.session.role='organizer';req.session.csrfToken=randomBytes(32).toString('hex');req.session.save(err=>err?next(err):res.json({ok:true,csrfToken:req.session.csrfToken}));});
}catch(e){next(e)}});
router.post('/logout',csrf,(req,res,next)=>{if(req.session.role!=='organizer')return res.status(401).json({error:'Organizer sign-in required.'});req.session.destroy(err=>err?next(err):(res.clearCookie('santa.sid'),res.json({ok:true})));});
router.get('/status',requireRole('organizer'),async(req,res,next)=>{try{
 const event=await Event.findOne({eventId:eventId()});const participants=await Employee.countDocuments({role:'employee',isActive:true});const round=event?.currentRound||0;
 const [total,revealed]=event?.assignmentsGenerated?await Promise.all([Assignment.countDocuments({eventId:eventId(),round}),Assignment.countDocuments({eventId:eventId(),round,isRevealed:true})]):[0,0];
 res.json({participants,round,generated:!!event?.assignmentsGenerated,total,revealed,unrevealed:total-revealed,csrfToken:req.session.csrfToken});
}catch(e){next(e)}});
router.post('/reset-and-reshuffle',requireRole('organizer'),csrf,async(req,res,next)=>{try{
 if(req.body.confirmation!=='RESHUFFLE ALL')return res.status(400).json({error:'Type RESHUFFLE ALL to confirm this event-wide change.'});
 const result=await generateRound(req.user._id);res.json({ok:true,...result,message:'HO HO HO! All Secret Santa names have been reshuffled successfully!'});
}catch(e){next(e)}});
module.exports=router;
