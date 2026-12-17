const express=require('express');
const {validId,clean}=require('../place-validation');
const {transaction}=require('../transaction');
const fields='name=?,description=?,location=?,category_id=?,image_url=?';
const select='SELECT s.*,c.name AS category_name FROM place_submissions s LEFT JOIN categories c ON c.id=s.category_id';
const response=(res,result)=>res.status(result.code||200).json({message:result.message,...(result.id?{id:result.id}:{})});
const missing={code:404,message:'Submission not found.'};
const stale={code:409,message:'This submission changed. Refresh the list and try again.'};
const invalid={code:400,message:'Invalid submission ID or revision.'};
const saved={message:'Submitted for admin approval.'};
module.exports=(db,auth)=>{
  const router=express.Router();
  router.use((req,res,next)=>{res.set('Cache-Control','no-store');next();});
  async function validate(req,res,next){
    const data=clean(req.body);
    if(!data)return res.status(400).json({message:'Enter valid place details.'});
    const [rows]=await db.execute('SELECT id FROM categories WHERE id=?',[data[3]]);
    if(!rows.length)return res.status(400).json({message:'Invalid category.'});
    req.placeData=data;next();
  }
  router.get('/mine',auth.requireUser,async(req,res)=>{
    const [rows]=await db.execute(select+' WHERE s.owner_id=? ORDER BY s.updated_at DESC,s.id DESC',[req.user.id]);res.json(rows);
  });
  router.post('/mine',auth.requireUser,validate,async(req,res)=>{
    const [r]=await db.execute('INSERT INTO place_submissions (owner_id,name,description,location,category_id,image_url) VALUES (?,?,?,?,?,?)',[req.user.id,...req.placeData]);
    response(res,{...saved,code:201,id:r.insertId});
  });
  router.put('/mine/:id',auth.requireUser,validate,async(req,res)=>{
    if(!validId(req.params.id)||!validId(req.body.revision))return response(res,invalid);
    const result=await transaction(db,async conn=>{
      const [rows]=await conn.execute('SELECT id,revision FROM place_submissions WHERE id=? AND owner_id=? FOR UPDATE',[req.params.id,req.user.id]);
      if(!rows.length)return missing;
      if(Number(rows[0].revision)!==Number(req.body.revision))return stale;
      await conn.execute(`UPDATE place_submissions SET ${fields},status='pending',review_note=NULL,revision=revision+1 WHERE id=?`,[...req.placeData,req.params.id]);
      return saved;
    });response(res,result);
  });
  router.get('/review',auth.requireAdmin,async(req,res)=>{
    const [rows]=await db.execute('SELECT s.*,c.name AS category_name,u.name AS owner_name,u.email AS owner_email FROM place_submissions s LEFT JOIN categories c ON c.id=s.category_id JOIN explore_users u ON u.id=s.owner_id ORDER BY (s.status=\'pending\') DESC,s.updated_at DESC,s.id DESC');res.json(rows);
  });
  router.post('/review/:id/approve',auth.requireAdmin,validate,async(req,res)=>{
    if(!validId(req.params.id)||!validId(req.body.revision))return response(res,invalid);
    const result=await transaction(db,async conn=>{
      const [rows]=await conn.execute('SELECT * FROM place_submissions WHERE id=? FOR UPDATE',[req.params.id]);
      if(!rows.length)return missing;
      const row=rows[0];
      if(row.status!=='pending'||Number(row.revision)!==Number(req.body.revision))return stale;
      let placeId=row.published_place_id;
      if(placeId){
        const [r]=await conn.execute(`UPDATE places SET ${fields} WHERE id=?`,[...req.placeData,placeId]);
        if(!r.affectedRows)return {code:409,message:'The original place no longer exists.'};
      }else{
        const [r]=await conn.execute('INSERT INTO places (name,description,location,category_id,image_url) VALUES (?,?,?,?,?)',req.placeData);placeId=r.insertId;
      }
      await conn.execute(`UPDATE place_submissions SET ${fields},published_place_id=?,status='approved',review_note=NULL,revision=revision+1 WHERE id=?`,[...req.placeData,placeId,row.id]);
      return {message:'Approved and published!',id:placeId};
    });response(res,result);
  });
  router.post('/review/:id/reject',auth.requireAdmin,async(req,res)=>{
    if(!validId(req.params.id)||!validId(req.body?.revision))return response(res,invalid);
    const note=req.body.note??'';
    if(typeof note!=='string'||note.length>500)return response(res,{code:400,message:'Reason must be 500 characters or fewer.'});
    const [r]=await db.execute("UPDATE place_submissions SET status='rejected',review_note=?,revision=revision+1 WHERE id=? AND revision=? AND status='pending'",[note.trim()||null,req.params.id,req.body.revision]);
    response(res,r.affectedRows?{message:'Submission rejected. Previously published details, if any, are unchanged.'}:stale);
  });
  router.delete('/review/:id',auth.requireAdmin,async(req,res)=>{
    if(!validId(req.params.id)||!validId(req.body?.revision))return response(res,invalid);
    const result=await transaction(db,async conn=>{
      const [rows]=await conn.execute('SELECT * FROM place_submissions WHERE id=? FOR UPDATE',[req.params.id]);
      if(!rows.length)return missing;
      if(Number(rows[0].revision)!==Number(req.body.revision))return stale;
      await conn.execute('DELETE FROM place_submissions WHERE id=?',[req.params.id]);
      if(rows[0].published_place_id)await conn.execute('DELETE FROM places WHERE id=?',[rows[0].published_place_id]);
      return {message:'Listing and any published version deleted.'};
    });response(res,result);
  });
  return router;
};
