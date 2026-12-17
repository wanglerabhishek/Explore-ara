const express = require('express');
const {transaction}=require('../transaction');
module.exports = function(db, auth) {
  const router = express.Router();
  router.get('/users', auth.requireAdmin, async (req,res) => {
    res.set('Cache-Control','no-store');
    const search = typeof req.query.q === 'string' ? req.query.q.trim().slice(0,100) : '';
    const page = Math.min(1000000, Math.max(1, Math.floor(Number(req.query.page)||1)));
    const size = 30, term = '%'+search+'%';
    const where = search ? ' WHERE (u.name LIKE ? OR u.email LIKE ? OR CAST(u.id AS CHAR) = ?)' : '';
    const args = search ? [term,term,search] : [];
    const [[summary]] = await db.execute("SELECT COUNT(*) AS total, COALESCE(SUM(role='admin'),0) AS admins, COALESCE(SUM(role='user'),0) AS users, COALESCE(SUM(role='super_admin'),0) AS owners, COALESCE(SUM(blocked=1),0) AS blocked FROM explore_users");
    const [[active]] = await db.execute('SELECT COUNT(DISTINCT s.user_id) AS active FROM explore_sessions s JOIN explore_users u ON u.id=s.user_id WHERE s.expires_at > NOW() AND u.blocked=0');
    const [[match]] = await db.execute('SELECT COUNT(*) AS total FROM explore_users u'+where,args);
    const pages = Math.max(1,Math.ceil(Number(match.total)/size)), actual = Math.min(page,pages);
    const [users] = await db.execute(`SELECT u.id,u.name,u.email,u.role,u.blocked,u.created_at, (u.blocked=0 AND EXISTS(SELECT 1 FROM explore_sessions s WHERE s.user_id=u.id AND s.expires_at>NOW())) AS active_session FROM explore_users u${where} ORDER BY u.id DESC LIMIT ${size} OFFSET ${(actual-1)*size}`,args);
    res.json({summary:{total:Number(summary.total),admins:Number(summary.admins),users:Number(summary.users),owners:Number(summary.owners||0),blocked:Number(summary.blocked||0),active:Number(active.active)},viewerRole:req.user.role,users,page:actual,pages,matching:Number(match.total)});
  });
  router.post('/users/:id/manage',auth.requireSuperAdmin,async(req,res)=>{
    res.set('Cache-Control','no-store');
    const id=Number(req.params.id), action=req.body?.action;
    if(!Number.isSafeInteger(id)||id<=0||!['promote','demote','block','unblock','logout'].includes(action))return res.status(400).json({message:'Invalid account action.'});
    if(id===Number(req.user.id))return res.status(403).json({message:'Owner account is protected.'});
    const result=await transaction(db,async conn=>{
      const [[target]]=await conn.execute('SELECT id,role,blocked FROM explore_users WHERE id=? FOR UPDATE',[id]);
      if(!target)return {code:404,message:'Account not found.'};
      if(target.role==='super_admin')return {code:403,message:'Owner account is protected.'};
      if(action==='promote'){
        if(target.role!=='user'||Number(target.blocked))return {code:409,message:'Only unblocked normal users can be promoted.'};
        await conn.execute("UPDATE explore_users SET role='admin' WHERE id=?",[id]);
      }else if(action==='demote'){
        if(target.role!=='admin')return {code:409,message:'Account is not an Admin.'};
        await conn.execute("UPDATE explore_users SET role='user' WHERE id=?",[id]);
      }else if(action==='block'||action==='unblock'){
        await conn.execute('UPDATE explore_users SET blocked=? WHERE id=?',[action==='block'?1:0,id]);
      }
      if(['block','logout','demote'].includes(action))await conn.execute('DELETE FROM explore_sessions WHERE user_id=?',[id]);
      return {code:200,message:'Account updated.'};
    });
    res.status(result.code).json({message:result.message});
  });
  return router;
};
