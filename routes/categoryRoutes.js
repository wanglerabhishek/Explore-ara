const express = require('express');
module.exports = db => {
  const router=express.Router();
  router.get('/',async(req,res)=>{
    const [rows]=await db.execute('SELECT id,name FROM categories ORDER BY id');
    res.json(rows);
  });
  return router;
};
