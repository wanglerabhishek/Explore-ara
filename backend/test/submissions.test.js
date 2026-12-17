const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const {createRequire}=require('node:module');
const {resolve}=require('node:path');
const filename=resolve(__dirname,'../routes/submissionRoutes.js');
const realRequire=createRequire(filename);
const {createAuth}=require('../auth');
const payload={name:'Sample Shop',location:'Ara',description:'Example',category_id:1,image_url:'',revision:1};
function setup(handler,user={id:7,role:'user'}){
 const calls=[],routes=new Map();const router={use(){}};for(const method of ['get','post','put','delete'])router[method]=(url,...fns)=>routes.set(method+' '+url,fns);
 const conn={async execute(sql,args){calls.push([sql,args]);return handler(sql,args);},async beginTransaction(){},async commit(){},async rollback(){},release(){}};
 const db={execute:conn.execute,getConnection:async()=>conn};
 const auth={requireUser(req,res,next){if(!user)return res.status(401).json({});req.user=user;next();},requireAdmin(req,res,next){if(!user)return res.status(401).json({});if(user.role!=='admin')return res.status(403).json({});req.user=user;next();}};
 const mod={exports:{}};runInNewContext(readFileSync(filename,'utf8'),{module:mod,require:n=>n==='express'?{Router:()=>router}:realRequire(n)});mod.exports(db,auth);
 async function run(route,body=payload){const fns=routes.get(route),req={params:{id:'3'},body},res={statusCode:200,status(n){this.statusCode=n;return this;},json(data){this.data=data;return this;}};for(const fn of fns){let next=false;await fn(req,res,()=>next=true);if(!next)break;}return res;}
 return {calls,run};
}
const category=(sql)=>sql.startsWith('SELECT id FROM categories');
test('real logged-in guard denies anonymous request',async()=>{const auth=createAuth({});const res={status(n){this.code=n;return this;},json(){}};await auth.requireUser({headers:{}},res,()=>assert.fail());assert.equal(res.code,401);});
test('user creates pending submission only; owner comes from session',async()=>{const s=setup(sql=>category(sql)?[[{id:1}]]:[{insertId:3}]);const r=await s.run('post /mine',{...payload,owner_id:99,status:'approved'});assert.equal(r.statusCode,201);assert.match(s.calls[1][0],/INSERT INTO place_submissions/);assert.equal(s.calls[1][1][0],7);assert.equal(s.calls.some(([sql])=>sql.includes('INSERT INTO places ')),false);});
test('non-admin cannot approve or list private submissions',async()=>{const s=setup(()=>assert.fail());assert.equal((await s.run('post /review/:id/approve')).statusCode,403);assert.equal((await s.run('get /review')).statusCode,403);assert.equal(s.calls.length,0);});
test('ownership is enforced before edit',async()=>{const s=setup(sql=>category(sql)?[[{id:1}]]:[[]]);assert.equal((await s.run('put /mine/:id')).statusCode,404);assert.match(s.calls[1][0],/owner_id=\?/);assert.equal(s.calls[1][1][1],7);});
test('approved owner edit becomes pending without changing public places',async()=>{const s=setup(sql=>category(sql)?[[{id:1}]]:sql.startsWith('SELECT id,revision')?[[{id:3,revision:1}]]:[{affectedRows:1}]);assert.equal((await s.run('put /mine/:id')).statusCode,200);assert.match(s.calls[2][0],/status='pending'/);assert.equal(s.calls.some(([sql])=>sql.startsWith('UPDATE places ')),false);});
test('admin approval publishes new listing and records approved link',async()=>{const s=setup(sql=>category(sql)?[[{id:1}]]:sql.startsWith('SELECT *')?[[{id:3,status:'pending',revision:1,published_place_id:null}]]:sql.startsWith('INSERT INTO places')?[{insertId:20}]:[{affectedRows:1}],{id:8,role:'admin'});assert.equal((await s.run('post /review/:id/approve')).statusCode,200);assert.match(s.calls[2][0],/INSERT INTO places/);assert.match(s.calls[3][0],/status='approved'/);assert.equal(s.calls[3][1][5],20);});
test('approving edit updates existing place rather than inserting duplicate',async()=>{const s=setup(sql=>category(sql)?[[{id:1}]]:sql.startsWith('SELECT *')?[[{id:3,status:'pending',revision:1,published_place_id:20}]]:[{affectedRows:1}],{id:8,role:'admin'});assert.equal((await s.run('post /review/:id/approve')).statusCode,200);assert.match(s.calls[2][0],/UPDATE places/);assert.equal(s.calls[2][1][5],20);});
test('stale review cannot publish edited submission',async()=>{const s=setup(sql=>category(sql)?[[{id:1}]]:[[{id:3,status:'pending',revision:2}]],{id:8,role:'admin'});assert.equal((await s.run('post /review/:id/approve')).statusCode,409);assert.equal(s.calls.length,2);});
test('rejection only changes submission, not public listing',async()=>{const s=setup(()=>[{affectedRows:1}],{id:8,role:'admin'});assert.equal((await s.run('post /review/:id/reject',{revision:1,note:'Update address'})).statusCode,200);assert.equal(s.calls.length,1);assert.match(s.calls[0][0],/status='rejected'/);});
