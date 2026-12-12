import { randomBytes, createHmac, timingSafeEqual } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { one } from './db.mjs';
import { must } from './validation.mjs';

export const publicUser = (u) => ({ id:u.id,name:u.name,username:u.username,bio:u.bio,avatar:u.avatar,is_verified:u.is_verified,created_at:u.created_at,preferences:u.preferences,role:u.role,email_verified:Boolean(u.email_verified_at),mfa_enabled:Boolean(u.mfa_secret),suspended:Boolean(u.suspended_at),location:u.location });
export function authTools(db, config) {
  const hash = (token) => createHmac('sha256', config.authSecret).update(token).digest('hex');
  const csrf = (token) => hash(`csrf:${token}`);
  const cookie = { httpOnly: true, secure: config.cookieSecure, sameSite: 'lax', path: '/', maxAge: 7 * 86400000 };
  const equal = (a, b) => typeof a === 'string' && /^[a-f0-9]{64}$/.test(a) && timingSafeEqual(Buffer.from(a), Buffer.from(b));
  return {
    identify: async (req, _res, next) => {
      const token = req.cookies.looply_session;
      if (typeof token === 'string' && /^[a-f0-9]{64}$/.test(token)) {
        req.user = await one(db, 'SELECT u.*,s.id AS session_id FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>NOW() AND u.deleted_at IS NULL', [hash(token)]);
        if (req.user) {req.csrf = csrf(token);await db.query("UPDATE sessions SET last_seen_at=NOW() WHERE id=$1 AND last_seen_at<NOW()-INTERVAL '10 minutes'",[req.user.session_id]);}
      }
      next();
    },
    guard: (req, _res, next) => {
      if (req.path === '/payments/webhook') return next();
      const origin = req.get('origin');
      must(!origin || origin === config.origin, 403, 'Origin tidak diizinkan.');
      if (!['GET','HEAD','OPTIONS'].includes(req.method)) {
        must(origin === config.origin && req.get('X-Requested-With') === 'Looply', 403, 'Permintaan tidak valid. Muat ulang halaman.');
        if (req.user) must(equal(req.get('X-CSRF-Token'), req.csrf), 403, 'Sesi berubah. Muat ulang halaman.');
      }
      next();
    },
    require: (req, _res, next) => { must(req.user, 401, 'Silakan login untuk melanjutkan.'); next(); },
    create: async (req, res, user, tx=db) => {
      await tx.query('DELETE FROM sessions WHERE expires_at<=NOW()');
      if (req.cookies.looply_session) await tx.query('DELETE FROM sessions WHERE token_hash=$1', [hash(String(req.cookies.looply_session))]);
      const token = randomBytes(32).toString('hex');
      await tx.query("INSERT INTO sessions(token_hash,user_id,expires_at,agent) VALUES($1,$2,NOW()+INTERVAL '7 days',$3)", [hash(token),user.id,String(req.get('user-agent')||'').slice(0,200)]);
      res.cookie('looply_session', token, cookie);
      return { user: { ...publicUser(user), email: user.email }, csrf: csrf(token) };
    },
    logout: async (req, res) => {
      if (req.cookies.looply_session) await db.query('DELETE FROM sessions WHERE token_hash=$1', [hash(String(req.cookies.looply_session))]);
      res.clearCookie('looply_session', { ...cookie, maxAge: undefined });
    },
  };
}
export async function passwordHash(password) { return bcrypt.hash(password, 12); }
export async function checkPassword(password, hash) { return bcrypt.compare(password, hash.replace(/^\$2y\$/, '$2b$')); }
