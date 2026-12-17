const express = require('express');
const baseSelect='SELECT p.id,p.name,p.description,p.location,p.category_id,p.image_url,c.name AS category_name FROM places p LEFT JOIN categories c ON c.id=p.category_id';
const {validId,clean}=require('../place-validation');
const {transaction}=require('../transaction');
module.exports=(db,auth)=>{
  const router=express.Router();
  router.get('/',async(req,res)=>{const [rows]=await db.execute(baseSelect+' ORDER BY p.id DESC');res.json(rows);});
  router.get('/:id',async(req,res)=>{
    if(!validId(req.params.id))return res.status(400).json({message:'Invalid place ID.'});
    const [rows]=await db.execute(baseSelect+' WHERE p.id=?',[Number(req.params.id)]);
    if(!rows.length)return res.status(404).json({message:'Place not found.'});
    res.json(rows[0]);
  });
  async function validatePlace(req,res,next){
    const data=clean(req.body);
    if(!data)return res.status(400).json({message:'Please enter valid place details.'});
    const [categories]=await db.execute('SELECT id FROM categories WHERE id=?',[data[3]]);
    if(!categories.length)return res.status(400).json({message:'Invalid category.'});
    req.placeData=data;next();
  }
  router.post('/',auth.requireAdmin,validatePlace,async(req,res)=>{
    const [result]=await db.execute('INSERT INTO places (name,description,location,category_id,image_url) VALUES (?,?,?,?,?)',req.placeData);
    res.status(201).json({message:'Place added successfully!',id:result.insertId});
  });
  router.put('/:id',auth.requireAdmin,validatePlace,async(req,res)=>{
    if(!validId(req.params.id))return res.status(400).json({message:'Invalid place ID.'});
    const result=await transaction(db,async conn=>{
      const id=Number(req.params.id);
      const [rows]=await conn.execute('SELECT id,status FROM place_submissions WHERE published_place_id=? FOR UPDATE',[id]);
      const [result]=await conn.execute('UPDATE places SET name=?,description=?,location=?,category_id=?,image_url=? WHERE id=?',[...req.placeData,id]);
      if(result.affectedRows && rows.length){
        if(rows[0].status==='approved')await conn.execute('UPDATE place_submissions SET name=?,description=?,location=?,category_id=?,image_url=?,revision=revision+1 WHERE id=?',[...req.placeData,rows[0].id]);
        else await conn.execute('UPDATE place_submissions SET revision=revision+1 WHERE id=?',[rows[0].id]);
      }
      return result;
    });
    if(!result.affectedRows)return res.status(404).json({message:'Place not found.'});
    res.json({message:'Place updated successfully!'});
  });
  router.delete('/:id',auth.requireAdmin,async(req,res)=>{
    if(!validId(req.params.id))return res.status(400).json({message:'Invalid place ID.'});
    const result=await transaction(db,async conn=>{
      const id=Number(req.params.id);
      await conn.execute('DELETE FROM place_submissions WHERE published_place_id=?',[id]);
      const [result]=await conn.execute('DELETE FROM places WHERE id=?',[id]);
      return result;
    });
    if(!result.affectedRows)return res.status(404).json({message:'Place not found.'});
    res.json({message:'Place deleted successfully!'});
  });
  return router;
};
