const express=require('express'),Assignment=require('../models/Assignment'),Event=require('../models/Event');
const {csrf,requireRole}=require('../middleware/authMiddleware');const {eventId,revealFor}=require('../services/eventService');
const router=express.Router();router.use(requireRole('employee'));
router.get('/status',async(req,res,next)=>{try{
 const event=await Event.findOne({eventId:eventId()});
 const round=event?.currentRound||1;
 const assignment=await Assignment.findOne({eventId:eventId(),round,giverId:req.user._id})
  .select('isRevealed recipientId').populate('recipientId','name');
 res.json({ready:true,revealed:!!assignment?.isRevealed,
  name:assignment?.isRevealed?assignment.recipientId?.name:null,round});
}catch(e){next(e)}});
router.post('/reveal',csrf,async(req,res,next)=>{try{res.json(await revealFor(req.user._id))}catch(e){next(e)}});
module.exports=router;
