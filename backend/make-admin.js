require('dotenv').config();
const db=require('./db');
async function main(){
  try{
    const email=process.argv[2]?.trim().toLowerCase();
    if(!email)throw new Error('Usage: npm run make-admin -- your-email@example.com');
    const [result]=await db.execute("UPDATE explore_users SET role='admin' WHERE email=? AND role='user' AND blocked=0",[email]);
    if(!result.affectedRows)throw new Error('Account not found, already privileged, or blocked.');
    console.log('Admin access enabled. Refresh the website.');
  }catch(error){console.error(error.message);process.exitCode=1;}
  finally{await db.end();}
}
main();
