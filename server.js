require('dotenv').config({path:require('node:path').join(__dirname,'.env')});
const mongoUri=process.env.MONGODB_URI?.trim();
const sessionSecret=process.env.SESSION_SECRET;
if(!mongoUri||!/^mongodb(\+srv)?:\/\//.test(mongoUri)){
 console.error('Configuration error: MONGODB_URI is missing or invalid. Create a .env file beside server.js and set MONGODB_URI to a valid mongodb:// or mongodb+srv:// connection string.');
 process.exit(1);
}
if(!sessionSecret||sessionSecret.length<32||sessionSecret.includes('REPLACE_WITH')){
 console.error('Configuration error: Set SESSION_SECRET in .env to a unique random string of at least 32 characters.');
 process.exit(1);
}
const express=require('express'),mongoose=require('mongoose'),session=require('express-session'),MongoStore=require('connect-mongo'),helmet=require('helmet'),rateLimit=require('express-rate-limit'),{randomBytes}=require('node:crypto'),path=require('node:path');
const {ensureEvent}=require('./services/eventService');
const app=express();
if(process.env.TRUST_PROXY==='1')app.set('trust proxy',1);
app.disable('x-powered-by');
app.use(helmet({contentSecurityPolicy:{directives:{defaultSrc:["'self'"],scriptSrc:["'self'","'unsafe-inline'"],styleSrc:["'self'","'unsafe-inline'"],imgSrc:["'self'","data:"],fontSrc:["'self'","data:"],connectSrc:["'self'"],objectSrc:["'none'"],frameAncestors:["'none'"],upgradeInsecureRequests:process.env.NODE_ENV==='production'?[]:null}}}));
app.use(express.json({limit:'32kb'}));
app.use('/api',rateLimit({windowMs:15*60*1000,limit:300,standardHeaders:'draft-7',legacyHeaders:false}));
app.use(session({name:'santa.sid',secret:process.env.SESSION_SECRET,resave:false,saveUninitialized:false,rolling:true,store:MongoStore.create({mongoUrl:mongoUri,collectionName:'sessions',ttl:60*60*8}),cookie:{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'strict',maxAge:1000*60*60*8}}));
app.use((req,res,next)=>{if(!req.session.csrfToken)req.session.csrfToken=randomBytes(32).toString('hex');next()});
app.use('/api/auth',require('./routes/auth').router);
app.use('/api/santa',require('./routes/santa'));
app.use('/api/wishlist',require('./routes/wishlist'));
app.use('/api/organizer',require('./routes/organizer'));
app.get(['/','/organizer-control'],(req,res)=>res.sendFile(path.join(__dirname,'public','index.html')));
app.use(express.static(path.join(__dirname,'public'),{index:false}));
app.use('/api',(req,res)=>res.status(404).json({error:'That winter path does not exist.'}));
app.use((err,req,res,next)=>{console.error('Request failed:',err.name,err.code||'',err.message?.slice(0,150));
 let status=err.status||500;
 if(err.code===11000)status=409;
 if(err.hasErrorLabel?.('TransientTransactionError')||err.code===112)status=409;
 if(err.name==='ValidationError'||err.name==='CastError'||err.name==='SyntaxError')status=400;
 if(status===500&&/Transaction numbers are only allowed|replica set/i.test(err.message||''))status=503;
 const message=status===500?'Santa encountered a problem. Please try again.':status===409&&err.code===112?'A shuffle or reveal happened at the same time. Please retry.':status===409&&err.code===11000?'A concurrent update was detected. Please retry.':status===503?'MongoDB transactions require a replica set or sharded cluster.':err.message;
 res.status(status).json({error:message});});
async function start(){const uri=mongoUri,secret=sessionSecret;
 if(!uri||!secret||secret.length<32||secret.includes('REPLACE_WITH'))throw Error('Configure MONGODB_URI and a strong SESSION_SECRET (32+ characters) in .env');
 await mongoose.connect(uri,{serverSelectionTimeoutMS:10000});
 const models=['Employee','Assignment','Wishlist','Event','AuditLog'];await Promise.all(models.map(m=>require('./models/'+m).init()));await ensureEvent();
 const port=Number(process.env.PORT||3000);return app.listen(port,()=>console.log('Secret Santa ready on http://localhost:'+port));}
if(require.main===module)start().catch(e=>{console.error('Startup failed:',e.message);process.exitCode=1;mongoose.disconnect().catch(()=>{});});
module.exports={app,start};
