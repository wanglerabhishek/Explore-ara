const {randomBytes, createHash, scrypt, timingSafeEqual} = require('node:crypto');
const {promisify} = require('node:util');
const derive = promisify(scrypt);
const SESSION_AGE = 7 * 24 * 60 * 60 * 1000;
const COOKIE = 'explore_ara_session';
const cookieOptions = () => ({httpOnly:true, sameSite:'strict', secure:process.env.COOKIE_SECURE === 'true', path:'/'});
const digest = token => createHash('sha256').update(token).digest('hex');
async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = await derive(password, salt, 64);
  return salt + ':' + hash.toString('hex');
}
async function verifyPassword(password, stored) {
  if (typeof stored !== 'string' || !/^[0-9a-f]{32}:[0-9a-f]{128}$/.test(stored)) return false;
  const [salt, hash] = stored.split(':');
  const candidate = await derive(password, salt, 64);
  return timingSafeEqual(candidate, Buffer.from(hash,'hex'));
}
function getToken(req) {
  for (const entry of (req.headers.cookie || '').split(';')) {
    const [key, value] = entry.trim().split('=');
    if (key === COOKIE && /^[0-9a-f]{64}$/.test(value || '')) return value;
  }
  return null;
}
function publicUser(row) { return {id:row.id,name:row.name,email:row.email,role:row.role}; }
const isAdmin=role=>role==='admin'||role==='super_admin';
function createAuth(db) {
  async function getUser(req) {
    const token = getToken(req);
    if (!token) return null;
    const [rows] = await db.execute(`SELECT u.id,u.name,u.email,u.role FROM explore_sessions s JOIN explore_users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at > NOW() AND u.blocked=0`, [digest(token)]);
    return rows[0] ? publicUser(rows[0]) : null;
  }
  async function createSession(req,res,userId) {
    const previous = getToken(req);
    if (previous) await db.execute('DELETE FROM explore_sessions WHERE token_hash=?',[digest(previous)]);
    const token = randomBytes(32).toString('hex');
    await db.execute('INSERT INTO explore_sessions (token_hash,user_id,expires_at) VALUES (?,?,DATE_ADD(NOW(), INTERVAL 7 DAY))',[digest(token),userId]);
    res.cookie(COOKIE,token,{...cookieOptions(),maxAge:SESSION_AGE});
  }
  async function destroySession(req,res) {
    const token = getToken(req);
    if (token) await db.execute('DELETE FROM explore_sessions WHERE token_hash=?',[digest(token)]);
    res.clearCookie(COOKIE,cookieOptions());
  }
  async function requireUser(req,res,next) {
    const user = await getUser(req);
    if (!user) return res.status(401).json({message:"Please login first."});
    req.user=user; next();
  }
  async function requireAdmin(req,res,next) {
    const user = await getUser(req);
    if (!user) return res.status(401).json({message:'Please login first.'});
    if (!isAdmin(user.role)) return res.status(403).json({message:'Only an admin can manage places.'});
    req.user=user;
    next();
  }
  async function requireSuperAdmin(req,res,next){
    const user=await getUser(req);
    if(!user)return res.status(401).json({message:'Please login first.'});
    if(user.role!=='super_admin')return res.status(403).json({message:'Super Admin access required.'});
    req.user=user;next();
  }
  return {getUser,createSession,destroySession,requireAdmin,requireUser,requireSuperAdmin};
}
module.exports = {hashPassword,verifyPassword,publicUser,createAuth,isAdmin};
