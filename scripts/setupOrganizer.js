require('dotenv').config();const mongoose=require('mongoose'),bcrypt=require('bcrypt'),readline=require('node:readline/promises');const {stdin,stdout}=require('node:process');const Employee=require('../models/Employee');
async function main(){if(!process.env.MONGODB_URI)throw Error('Set MONGODB_URI in .env');const rl=readline.createInterface({input:stdin,output:stdout});
 try{const email=(await rl.question('Organizer email: ')).trim().toLowerCase(),name=(await rl.question('Organizer display name: ')).trim();
 const password=(await rl.question('Organizer password (16+ characters): '));if(!/^\S+@\S+\.\S+$/.test(email)||!name||password.length<16)throw Error('Valid email, name and a password of at least 16 characters required.');
 await mongoose.connect(process.env.MONGODB_URI);if(await Employee.exists({role:'organizer'}))throw Error('An organizer already exists. Refusing to overwrite credentials.');
 const username='organizer-'+require('node:crypto').randomBytes(5).toString('hex');await Employee.create({name,email,username,passwordHash:await bcrypt.hash(password,12),role:'organizer'});console.log('Organizer created. Use email to sign in at /organizer-control');
 }finally{rl.close();await mongoose.disconnect()}}
main().catch(e=>{console.error(e.message);process.exitCode=1});
