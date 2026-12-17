const express = require('express');
const {hashPassword,verifyPassword,publicUser} = require('../auth');
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Basic per-IP protection for this single-process local project.
function limiter(limit, windowMs) {
  const attempts = new Map();
  return (req,res,next) => {
    const now=Date.now();
    for (const [key,value] of attempts) if (value.end <= now) attempts.delete(key);
    const key = req.ip;
    const entry = attempts.get(key) || {count:0,end:now+windowMs};
    if (entry.count >= limit) {
      res.set('Retry-After',String(Math.ceil((entry.end-now)/1000)));
      return res.status(429).json({message:'Too many attempts. Please try again later.'});
    }
    entry.count++;
    attempts.set(key,entry);
    next();
  };
}
module.exports = (db,auth) => {
  const router = express.Router();
  const throttle = limiter(20,15*60*1000);
  // A dummy hash makes unknown-account logins perform password hashing too.
  const dummyHash = hashPassword('not-a-real-account-password');
  router.use((req,res,next) => {res.set('Cache-Control','no-store');next();});
  router.post('/signup',throttle,async(req,res) => {
    const {name,email,password} = req.body || {};
    const cleanName = typeof name === 'string' ? name.trim() : '';
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (!cleanName || cleanName.length>100 || cleanEmail.length>254 || !emailPattern.test(cleanEmail)) return res.status(400).json({message:'Enter a valid name and email address.'});
    if (typeof password !== 'string' || password.length<8 || password.length>128) return res.status(400).json({message:'Password must contain 8–128 characters.'});
    const passwordHash=await hashPassword(password);
    let result;
    try {
      [result]=await db.execute('INSERT INTO explore_users (name,email,password_hash) VALUES (?,?,?)',[cleanName,cleanEmail,passwordHash]);
    } catch(error) {
      if(error.code==='ER_DUP_ENTRY') return res.status(409).json({message:'This email is already registered. Please login.'});
      throw error;
    }
    const user={id:result.insertId,name:cleanName,email:cleanEmail,role:'user'};
    await auth.createSession(req,res,user.id);
    return res.status(201).json({message:'Account created.',user});
  });
  router.post('/login',throttle,async(req,res) => {
    const {email,password}=req.body||{};
    const cleanEmail=typeof email==='string'?email.trim().toLowerCase():'';
    if(!emailPattern.test(cleanEmail)||cleanEmail.length>254||typeof password!=='string'||!password.length||password.length>128) return res.status(400).json({message:'Enter a valid email and password.'});
    const [rows]=await db.execute('SELECT id,name,email,role,password_hash,blocked FROM explore_users WHERE email=? LIMIT 1',[cleanEmail]);
    const row=rows[0];
    const valid=await verifyPassword(password,row?.password_hash || await dummyHash);
    if(!row||!valid||Number(row.blocked)) return res.status(401).json({message:'Incorrect email or password.'});
    await auth.createSession(req,res,row.id);
    res.json({message:'Login successful.',user:publicUser(row)});
  });
  router.get('/me',async(req,res)=>{res.json({user:await auth.getUser(req)});});
  router.post('/logout',async(req,res)=>{await auth.destroySession(req,res);res.json({message:'Logged out.'});});
  return router;
};
