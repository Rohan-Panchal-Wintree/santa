require('dotenv').config();const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),mongoose=require('mongoose'),bcrypt=require('bcrypt');const Employee=require('../models/Employee');
function csvRows(text){const rows=[],row=[];let field='',quoted=false;for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){field+='"';i++}else quoted=!quoted;}else if(c===','&&!quoted){row.push(field);field='';}else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&text[i+1]==='\n')i++;row.push(field);if(row.some(x=>x.trim()))rows.push([...row]);row.length=0;field='';}else field+=c;}if(quoted)throw Error('Unterminated CSV quote');row.push(field);if(row.some(x=>x.trim()))rows.push(row);const header=rows.shift()?.map(s=>s.trim().toLowerCase());if(!header||!['name','email','username'].every(k=>header.includes(k)))throw Error('CSV needs name,email,username headers');return rows.map(r=>Object.fromEntries(header.map((h,i)=>[h,(r[i]||'').trim()])))}
async function main(){const filename=process.argv[2];if(!filename)throw Error('Usage: npm run import:employees -- ./employees.csv [--dry-run]');
 const raw=fs.readFileSync(path.resolve(filename),'utf8');const employees=filename.toLowerCase().endsWith('.json')?JSON.parse(raw):csvRows(raw);if(!Array.isArray(employees)||!employees.length)throw Error('Please provide a nonempty employee list');
 const normalized=employees.map(e=>({name:String(e.name||'').trim(),email:String(e.email||'').trim().toLowerCase(),username:String(e.username||'').trim().toLowerCase()}));
 for(const e of normalized)if(!e.name||e.name.length>120||!/^\S+@\S+\.\S+$/.test(e.email)||e.email.length>254||!/^[a-z0-9._-]{3,50}$/.test(e.username))throw Error('Invalid employee record: '+e.email);
 for(const k of ['email','username'])if(new Set(normalized.map(e=>e[k])).size!==normalized.length)throw Error('Duplicate '+k+' in import file');
 if(process.argv.includes('--dry-run')){console.log('Validated '+normalized.length+' employees.');return;}
 await mongoose.connect(process.env.MONGODB_URI);
 const existing=await Employee.find({$or:[{email:{$in:normalized.map(x=>x.email)}},{username:{$in:normalized.map(x=>x.username)}}]}).select('email username');if(existing.length)throw Error('One or more users already exist. Import aborted; no users added.');
 const output=[];for(const e of normalized){const password=crypto.randomBytes(21).toString('base64url');output.push({...e,password});}
 const docs=await Promise.all(output.map(async x=>({name:x.name,email:x.email,username:x.username,passwordHash:await bcrypt.hash(x.password,12),role:'employee',isActive:true})));
 await Employee.insertMany(docs,{ordered:true});
 console.log('Imported '+docs.length+' employees. Initial passwords are shown ONCE below; share privately and securely, then delete any saved output.');
 console.log('email,username,initial_password');for(const e of output)console.log([e.email,e.username,e.password].map(x=>'"'+x.replaceAll('"','""')+'"').join(','));
}
main().catch(e=>{console.error(e.message);process.exitCode=1}).finally(()=>mongoose.disconnect().catch(()=>{}));
