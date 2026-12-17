const fs=require('node:fs/promises');
const path=require('node:path');
const {createHash}=require('node:crypto');
// All migrations target the database selected by DB_NAME, not a hard-coded USE.
async function withMigrationLock(db,work){
  const conn=await db.getConnection();
  const name='explore-ara:'+createHash('sha256').update(process.env.DB_NAME||'explore_ara').digest('hex').slice(0,40);
  let locked=false;
  try{
    const [[r]]=await conn.query('SELECT GET_LOCK(?, 30) AS acquired',[name]);
    if(Number(r.acquired)!==1)throw Error('Database migration lock unavailable.');
    locked=true;return await work(conn);
  }finally{try{if(locked)await conn.query('SELECT RELEASE_LOCK(?)',[name]);}finally{conn.release();}}
}
async function migrate(db){
 return withMigrationLock(db,async conn=>{
  await conn.query('CREATE TABLE IF NOT EXISTS explore_migrations (version VARCHAR(100) PRIMARY KEY, applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB');
  const [rows]=await conn.query('SELECT version FROM explore_migrations');
  const done=new Set(rows.map(r=>r.version));
  const migrations=[['001-base-approval-live',async()=>{
   // Bundled, trusted SQL only; the existing statements are idempotent and contain no embedded semicolons.
   const sql=await fs.readFile(path.join(__dirname,'schema.sql'),'utf8');
   for(const statement of sql.replace(/^\s*--.*$/gm,'').split(';').map(s=>s.trim()).filter(Boolean)){
    if(/^(CREATE DATABASE|USE\s)/i.test(statement))continue;
    await conn.query(statement);
   }
  }],['002-super-admin',async()=>{
   const [role]=await conn.query("SHOW COLUMNS FROM explore_users LIKE 'role'");
   if(!role[0])throw Error('explore_users.role missing');
   if(role[0].Type!=="enum('user','admin','super_admin')"){
    if(role[0].Type!=="enum('user','admin')")throw Error('Unexpected role column type; back up and inspect schema.');
    await conn.query("ALTER TABLE explore_users MODIFY role ENUM('user','admin','super_admin') NOT NULL DEFAULT 'user'");
   }
   const [blocked]=await conn.query("SHOW COLUMNS FROM explore_users LIKE 'blocked'");
   if(!blocked.length)await conn.query('ALTER TABLE explore_users ADD COLUMN blocked TINYINT(1) NOT NULL DEFAULT 0');
  }]];
  for(const [version,run] of migrations){if(done.has(version))continue;await run();await conn.execute('INSERT INTO explore_migrations(version) VALUES (?)',[version]);console.log('Database migration applied: '+version);}
 });
}
module.exports={migrate,withMigrationLock};
