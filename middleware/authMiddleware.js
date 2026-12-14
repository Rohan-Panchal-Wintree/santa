const Employee=require('../models/Employee');
const {timingSafeEqual}=require('node:crypto');
const safeEquals=(a,b)=>{const x=Buffer.from(String(a||'')),y=Buffer.from(String(b||''));return x.length===y.length&&timingSafeEqual(x,y)};
const csrf=(req,res,next)=>{
 if(!safeEquals(req.get('x-csrf-token'),req.session.csrfToken))return res.status(403).json({error:'Your security token expired. Please refresh and try again.'});next();
};
const requireRole=role=>async(req,res,next)=>{try{
 if(!req.session.userId||req.session.role!==role)return res.status(401).json({error:'Please sign in with the correct account.'});
 const user=await Employee.findById(req.session.userId).select('_id name role isActive');
 if(!user||!user.isActive||user.role!==role)return res.status(401).json({error:'Your session is no longer active.'});
 req.user=user;next();
 }catch(err){next(err)}};
module.exports={csrf,requireRole};
