require('dotenv').config();
const db=require('./db');
const {migrate,withMigrationLock}=require('./migrate');
async function main(){
 try{
  const email=process.argv[2]?.trim().toLowerCase();
  if(!email)throw Error('Usage: npm run make-super-admin -- your-registered-email@example.com');
  await migrate(db);
  await withMigrationLock(db,async conn=>{
   await conn.beginTransaction();
   try{
    const [owners]=await conn.query("SELECT id,email FROM explore_users WHERE role='super_admin' FOR UPDATE");
    if(owners.length){if(owners.length===1&&owners[0].email.toLowerCase()===email){await conn.commit();console.log('Owner already configured. Refresh the website.');return;}throw Error('A Super Admin already exists. Owner cannot be replaced by this command.');}
    const [result]=await conn.execute("UPDATE explore_users SET role='super_admin',blocked=0 WHERE email=? AND role='admin'",[email]);
    if(result.affectedRows!==1)throw Error('Use the email of your existing Admin account.');
    await conn.commit();console.log('Super Admin enabled. Refresh the website.');
   }catch(e){await conn.rollback();throw e;}
  });
 }catch(e){console.error(e.message);process.exitCode=1;}finally{await db.end();}
}
main();
