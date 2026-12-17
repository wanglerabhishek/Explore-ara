const test=require('node:test');
const assert=require('node:assert/strict');
const {hashPassword,verifyPassword,createAuth}=require('../auth');
const {createHash}=require('node:crypto');
const digest=t=>createHash('sha256').update(t).digest('hex');
const cookie=t=>({headers:{cookie:'explore_ara_session='+t}});
function mockDb(){
  const sessions=new Map();
  const users=new Map([[1,{id:1,name:'Example User',email:'user@example.com',role:'user'}],[2,{id:2,name:'Example Admin',email:'admin@example.com',role:'admin'}]]);
  return {sessions,users,async execute(sql,args){
    if(sql.startsWith('INSERT INTO explore_sessions')){sessions.set(args[0],{userId:args[1],expires:Date.now()+604800000});return [{affectedRows:1}];}
    if(sql.startsWith('DELETE FROM explore_sessions')){sessions.delete(args[0]);return [{affectedRows:1}];}
    if(sql.startsWith('SELECT u.id')){const s=sessions.get(args[0]);return [s&&s.expires>Date.now()?(users.get(s.userId).blocked?[]:[users.get(s.userId)]):[]];}
    throw new Error('Unexpected query: '+sql);
  }};
}
function response(){return {statusCode:200,cookie(name,value,options){this.token=value;this.options=options;},clearCookie(){this.cleared=true;},status(code){this.statusCode=code;return this;},json(data){this.data=data;return this;}};}
test('passwords are salted, hashed and checked',async()=>{
  const hash=await hashPassword('sample-password');
  assert.notEqual(hash,'sample-password');
  assert.notEqual(hash,await hashPassword('sample-password'));
  assert.equal(await verifyPassword('sample-password',hash),true);
  assert.equal(await verifyPassword('incorrect',hash),false);
  assert.equal(await verifyPassword('anything','invalid'),false);
});
test('session cookie is HttpOnly, stored as hash and revoked on logout',async()=>{
  const db=mockDb(),auth=createAuth(db),res=response();
  await auth.createSession({headers:{}},res,1);
  assert.equal(res.options.httpOnly,true);
  assert.equal(res.options.sameSite,'strict');
  assert.equal(db.sessions.has(res.token),false);
  assert.equal(db.sessions.has(digest(res.token)),true);
  assert.equal((await auth.getUser(cookie(res.token))).id,1);
  await auth.destroySession(cookie(res.token),res);
  assert.equal(res.cleared,true);
  assert.equal(await auth.getUser(cookie(res.token)),null);
});
test('new login rotates old session and expired sessions are rejected',async()=>{
  const db=mockDb(),auth=createAuth(db),a=response(),b=response();
  await auth.createSession({headers:{}},a,1);
  await auth.createSession(cookie(a.token),b,1);
  assert.notEqual(a.token,b.token);
  assert.equal(await auth.getUser(cookie(a.token)),null);
  db.sessions.get(digest(b.token)).expires=Date.now()-1;
  assert.equal(await auth.getUser(cookie(b.token)),null);
});
test('admin guard denies anonymous and ordinary users; accepts admins',async()=>{
  const auth=createAuth(mockDb());
  const anon=response();await auth.requireAdmin({headers:{}},anon,()=>assert.fail());assert.equal(anon.statusCode,401);
  const ordinary=response();await auth.createSession({headers:{}},ordinary,1);
  const denied=response();await auth.requireAdmin(cookie(ordinary.token),denied,()=>assert.fail());assert.equal(denied.statusCode,403);
  const admin=response();await auth.createSession({headers:{}},admin,2);
  let called=false;const req=cookie(admin.token);await auth.requireAdmin(req,response(),()=>called=true);
  assert.equal(called,true);assert.equal(req.user.role,'admin');
});
test('Super Admin inherits admin access, ordinary Admin cannot manage roles, blocked users lose access',async()=>{
 const db=mockDb();db.users.set(3,{id:3,name:'Owner',email:'owner@example.com',role:'super_admin'});
 const auth=createAuth(db),owner=response(),admin=response();await auth.createSession({headers:{}},owner,3);await auth.createSession({headers:{}},admin,2);
 let count=0;await auth.requireAdmin(cookie(owner.token),response(),()=>count++);await auth.requireSuperAdmin(cookie(owner.token),response(),()=>count++);assert.equal(count,2);
 const denied=response();await auth.requireSuperAdmin(cookie(admin.token),denied,()=>assert.fail());assert.equal(denied.statusCode,403);
 db.users.get(2).blocked=1;assert.equal(await auth.getUser(cookie(admin.token)),null);
});
