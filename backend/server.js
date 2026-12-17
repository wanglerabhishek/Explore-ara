require('dotenv').config();
const express=require('express');
const path=require('node:path');
const db=require('./db');
const {createAuth,isAdmin}=require('./auth');
const {migrate}=require('./migrate');
const app=express();
const auth=createAuth(db);
app.disable('x-powered-by');
app.use(express.json({limit:'100kb'}));
app.use((req,res,next)=>{
  res.set('X-Content-Type-Options','nosniff');
  res.set('Referrer-Policy','same-origin');
  res.set('X-Frame-Options','DENY');
  if (['POST','PUT','PATCH','DELETE'].includes(req.method)) {
    const origin=req.get('origin');
    const expected=process.env.APP_ORIGIN||`${req.protocol}://${req.get('host')}`;
    if((origin && origin!==expected)||req.get('sec-fetch-site')==='cross-site')return res.status(403).json({message:'Cross-origin request blocked.'});
    if(req.method!=='DELETE'&&!req.is('application/json'))return res.status(415).json({message:'Use application/json.'});
  }
  next();
});
app.use('/api/auth',require('./routes/authRoutes')(db,auth));
app.use('/api/categories',require('./routes/categoryRoutes')(db));
app.use('/api/places',require('./routes/placeRoutes')(db,auth));
app.use('/api/submissions',require('./routes/submissionRoutes')(db,auth));
app.use('/api/admin',require('./routes/adminUserRoutes')(db,auth));
app.use('/api/site',require('./routes/siteRoutes')(db));
for(const [url,adminOnly] of [['/my-places.html',false],['/approvals.html',true],['/users.html',true]]){
  app.get(url,async(req,res)=>{
    res.set('Cache-Control','no-store');
    const user=await auth.getUser(req);
    if(!user)return res.redirect('/login.html?next='+encodeURIComponent(url));
    if(adminOnly && !isAdmin(user.role))return res.status(403).send('Admin access required.');
    res.sendFile(path.join(__dirname,'views',url.slice(1)));
  });
}
app.get('/api/health',(req,res)=>res.json({message:'Explore Ara backend is running.'}));
app.get('/admin.html',async(req,res)=>{
  res.set('Cache-Control','no-store');
  const user=await auth.getUser(req);
  if(!user)return res.redirect('/login.html?next=%2Fadmin.html');
  if(!isAdmin(user.role))return res.status(403).send('<!doctype html><html lang="en"><meta charset="utf-8"><title>Access denied | Explore Ara</title><body style="font-family:Arial;padding:40px;color:#176b52"><h1>Admin access required</h1><p>Your account does not have permission to manage places.</p><a href="/index.html">Back to Explore Ara</a></body></html>');
  res.sendFile(path.join(__dirname,'views','admin.html'));
});
app.get('/Index.html',(req,res,next)=>{if(req.path==='/Index.html')return res.redirect('/index.html');next();});
app.use(express.static(path.join(__dirname,'..','frontend','public')));
app.use('/api',(req,res)=>res.status(404).json({message:'API route not found.'}));
app.use((error,req,res,next)=>{
  if(res.headersSent)return next(error);
  if(error.type==='entity.parse.failed')return res.status(400).json({message:'Invalid JSON request.'});
  if(error.type==='entity.too.large')return res.status(413).json({message:'Request too large.'});
  console.error(error.code||error.message);
  res.status(500).json({message:'Server error. Check MySQL connection and database setup.'});
});
const PORT=Number(process.env.PORT||5001);
async function start(){
  try{
    await db.query('SELECT 1');
    await migrate(db);
    // Fail early if the authentication schema was not imported.
    await db.query('SELECT id FROM explore_users LIMIT 1');
    await db.query('SELECT token_hash FROM explore_sessions LIMIT 1');
    await db.query('SELECT id,owner_id,published_place_id,status,revision FROM place_submissions LIMIT 1');
    await db.query('SELECT id,name FROM categories LIMIT 1');
    await db.query('SELECT visit_day,visitor_hash FROM explore_daily_visits LIMIT 1');
    await db.query('SELECT id,name,description,location,category_id,image_url FROM places LIMIT 1');
    app.listen(PORT,process.env.HOST||'127.0.0.1',()=>console.log(`Explore Ara: http://localhost:${PORT}`));
  }catch(error){console.error('Database setup failed:',error.code||'',error.message);await db.end();process.exitCode=1;}
}
if(require.main===module)start();
module.exports=app;
