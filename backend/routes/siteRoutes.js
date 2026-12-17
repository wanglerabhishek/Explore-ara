const express=require('express');
const {createHash}=require('node:crypto');
const {createWeather}=require('../weather');
function indiaDay(date=new Date()){
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date).map(p=>[p.type,p.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}
function visitKey(id,day){return createHash('sha256').update(day+':'+id).digest('hex');}
module.exports=function(db, weather=createWeather()){
  const router=express.Router();
  async function totals(res){const [[row]]=await db.execute('SELECT COUNT(*) AS total FROM explore_daily_visits');res.set('Cache-Control','no-store');res.json({total:Number(row.total)});}
  router.get('/visits',async(req,res)=>totals(res));
  router.post('/visit',async(req,res)=>{
    const id=req.body?.visitorId;
    if(typeof id!=='string'||!/^[a-f0-9]{32}$/.test(id))return res.status(400).json({message:'Invalid anonymous visit ID.'});
    const day=indiaDay();
    await db.execute('INSERT INTO explore_daily_visits (visit_day,visitor_hash) VALUES (?,?) ON DUPLICATE KEY UPDATE visitor_hash=visitor_hash',[day,visitKey(id,day)]);
    return totals(res);
  });
  router.get('/weather',async(req,res)=>{res.set('Cache-Control','no-store');try{res.json(await weather());}catch{res.status(503).json({message:'Weather temporarily unavailable.'});}});
  return router;
};
module.exports.indiaDay=indiaDay;module.exports.visitKey=visitKey;
