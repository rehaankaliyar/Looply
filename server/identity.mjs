import { z } from 'zod';
import { randomBytes } from 'node:crypto';
import * as OTPAuth from 'otpauth';
import { rateLimit } from 'express-rate-limit';
import { one,rows } from './db.mjs';
import { checkPassword,passwordHash } from './auth.mjs';
import { must,passwordSchema,problem } from './validation.mjs';
import { seal,unseal,tokenHash,uuid,audit } from './operations-common.mjs';
import { queueAccountMail } from './mail.mjs';

const otpFor=(secret,label)=>new OTPAuth.TOTP({issuer:'Looply',label,algorithm:'SHA1',digits:6,period:30,secret});
export async function consumeMfa(tx,config,user,code){
 if(!user.mfa_secret)return;
 if(typeof code!=='string'||!code.trim())throw Object.assign(problem(401,'Masukkan kode autentikator atau pemulihan.'),{fields:{otp:'Masukkan kode autentikator atau kode pemulihan.'}});
 const normalized=code.replace(/[\s-]/g,'');
 if(/^\d{6}$/.test(normalized)){
  const otp=otpFor(unseal(config,'mfa:'+user.id,user.mfa_secret),user.email),delta=otp.validate({token:normalized,window:1}),counter=otp.counter()+(delta??0);
  if(delta!==null&&counter>Number(user.mfa_last_counter)){
   const updated=await one(tx,'UPDATE users SET mfa_last_counter=$2 WHERE id=$1 AND mfa_last_counter<$2 RETURNING id',[user.id,counter]);if(updated)return;
  }
 }else{
  const hash=tokenHash(config,'recovery:'+normalized.toLowerCase());
  if(user.recovery_codes.includes(hash)){await tx.query('UPDATE users SET recovery_codes=$2::jsonb WHERE id=$1',[user.id,JSON.stringify(user.recovery_codes.filter(v=>v!==hash))]);return;}
 }
 throw Object.assign(problem(401,'Kode tidak valid atau sudah digunakan.'),{fields:{otp:'Gunakan kode terbaru atau kode pemulihan yang belum dipakai.'}});
}
export async function reauthenticate(db,config,userId,password,otp,withinTransaction=false){const value=z.string().min(1).max(72).parse(password);const verify=async tx=>{const user=await one(tx,'SELECT * FROM users WHERE id=$1 AND deleted_at IS NULL FOR UPDATE',[userId]);must(user&&await checkPassword(value,user.password),400,'Password saat ini salah.');await consumeMfa(tx,config,user,otp);return user;};return withinTransaction?verify(db):db.transaction(verify);}

export function identityRoutes(api,db,config,auth,mailer){
 const limit=rateLimit({windowMs:15*60000,limit:15,standardHeaders:'draft-8',legacyHeaders:false,message:{message:'Terlalu banyak permintaan keamanan. Coba lagi nanti.'}});
 const emailLimit=rateLimit({windowMs:60*60000,limit:3,keyGenerator:req=>tokenHash(config,String(req.body?.email||req.user?.email||'').toLowerCase()),standardHeaders:'draft-8',legacyHeaders:false,message:{message:'Terlalu banyak permintaan untuk alamat ini. Coba lagi nanti.'}});
 api.post('/auth/recovery',limit,emailLimit,async(req,res)=>{
  const {email}=z.object({email:z.email().max(150).toLowerCase()}).parse(req.body);
  const user=await one(db,'SELECT * FROM users WHERE email=$1 AND deleted_at IS NULL',[email]);
  if(user&&mailer.configured)await db.transaction(tx=>queueAccountMail(tx,config,user,'reset'));
  res.status(202).json({message:'Jika alamat terdaftar dan layanan email tersedia, tautan pemulihan akan dikirim. Periksa juga folder spam.'});
 });
 api.post('/auth/reset-password',limit,async(req,res)=>{
  const input=z.object({token:z.string().regex(/^[a-f0-9]{64}$/),password:passwordSchema,confirm_password:z.string()}).refine(v=>v.password===v.confirm_password,{path:['confirm_password'],message:'Konfirmasi password belum cocok.'}).parse(req.body),hash=await passwordHash(input.password);
  await db.transaction(async tx=>{
   const token=await one(tx,"SELECT * FROM account_tokens WHERE token_hash=$1 AND purpose='reset' AND expires_at>NOW() AND consumed_at IS NULL FOR UPDATE",[tokenHash(config,input.token)]);must(token,400,'Tautan kedaluwarsa atau sudah digunakan.');
   const payload=unseal(config,'account:'+token.id,token.payload),user=await one(tx,'SELECT * FROM users WHERE id=$1 AND deleted_at IS NULL FOR UPDATE',[token.user_id]);must(user&&user.email===payload.previous_email,400,'Tautan tidak berlaku lagi.');
   await tx.query('UPDATE users SET password=$2 WHERE id=$1',[user.id,hash]);await tx.query('DELETE FROM sessions WHERE user_id=$1',[user.id]);await tx.query("UPDATE account_tokens SET consumed_at=NOW() WHERE user_id=$1 AND purpose='reset'",[user.id]);await audit(tx,user.id,'password_reset','user',user.id);
  });res.json({message:'Password diperbarui. Masuk kembali; autentikator tetap diperlukan jika sudah diaktifkan.'});
 });
 api.post('/me/email-verification',auth.require,limit,emailLimit,async(req,res)=>{must(mailer.configured,503,'Layanan email belum dikonfigurasi. Verifikasi belum dikirim.');await db.transaction(tx=>queueAccountMail(tx,config,req.user,'verify'));res.status(202).json({message:'Permintaan verifikasi masuk antrean email. Belum berarti email telah diterima.'});});
 api.post('/me/email/change-request',auth.require,limit,emailLimit,async(req,res)=>{
  const input=z.object({email:z.email().max(150).toLowerCase(),password:z.string(),otp:z.string().max(30).optional()}).parse(req.body);must(mailer.configured,503,'Layanan email belum dikonfigurasi.');
  const user=await reauthenticate(db,config,req.user.id,input.password,input.otp);must(!await one(db,'SELECT id FROM users WHERE email=$1',[input.email]),409,'Email sudah digunakan.');await db.transaction(tx=>queueAccountMail(tx,config,user,'email',input.email));res.status(202).json({message:'Konfirmasi dikirim melalui antrean ke email baru. Email akun belum berubah.'});
 });
 api.post('/auth/verify-email',limit,async(req,res)=>{
  const {token:raw}=z.object({token:z.string().regex(/^[a-f0-9]{64}$/)}).parse(req.body);
  await db.transaction(async tx=>{
   const token=await one(tx,"SELECT * FROM account_tokens WHERE token_hash=$1 AND purpose IN ('verify','email') AND consumed_at IS NULL AND expires_at>NOW() FOR UPDATE",[tokenHash(config,raw)]);must(token,400,'Tautan kedaluwarsa atau sudah digunakan.');
   const payload=unseal(config,'account:'+token.id,token.payload),user=await one(tx,'SELECT * FROM users WHERE id=$1 AND deleted_at IS NULL FOR UPDATE',[token.user_id]);must(user&&user.email===payload.previous_email,400,'Tautan tidak berlaku lagi.');
   await tx.query('UPDATE users SET email=$2,email_verified_at=NOW() WHERE id=$1',[user.id,payload.email]);await tx.query('UPDATE account_tokens SET consumed_at=NOW() WHERE user_id=$1 AND purpose=$2',[user.id,token.purpose]);
   if(token.purpose==='email')await tx.query('DELETE FROM sessions WHERE user_id=$1',[user.id]);await audit(tx,user.id,'email_verified','user',user.id);
  });res.json({message:'Email terkonfirmasi. Masuk kembali bila alamat akunmu berubah.'});
 });
 api.get('/me/sessions',auth.require,async(req,res)=>res.json(await rows(db,'SELECT id,created_at,last_seen_at,expires_at,agent,(id=$2::uuid) AS current FROM sessions WHERE user_id=$1 AND expires_at>NOW() ORDER BY created_at DESC',[req.user.id,req.user.session_id])));
 api.delete('/me/sessions/:id',auth.require,limit,async(req,res)=>{const row=await one(db,'DELETE FROM sessions WHERE id=$1 AND user_id=$2 RETURNING id',[uuid.parse(req.params.id),req.user.id]);must(row,404,'Sesi tidak ditemukan.');if(row.id===req.user.session_id)await auth.logout(req,res);res.json({revoked:true,current:row.id===req.user.session_id});});
 api.post('/me/sessions/revoke-others',auth.require,limit,async(req,res)=>{await reauthenticate(db,config,req.user.id,req.body.password,req.body.otp);await db.query('DELETE FROM sessions WHERE user_id=$1 AND id<>$2',[req.user.id,req.user.session_id]);res.json({revoked:true});});
 api.get('/me/security',auth.require,async(req,res)=>res.json({mfa_enabled:Boolean(req.user.mfa_secret),recovery_codes_remaining:req.user.recovery_codes.length,email_verified:Boolean(req.user.email_verified_at),mail_configured:mailer.configured}));
 api.post('/me/mfa/setup',auth.require,limit,async(req,res)=>{
  const user=await reauthenticate(db,config,req.user.id,req.body.password,req.body.otp);must(!user.mfa_secret,409,'Autentikator sudah aktif.');const secret=new OTPAuth.Secret({size:20}).base32;
  must(await one(db,"UPDATE users SET mfa_pending=$2,mfa_pending_expires=NOW()+INTERVAL '10 minutes' WHERE id=$1 AND mfa_secret IS NULL RETURNING id",[user.id,seal(config,'mfa:'+user.id,secret)]),409,'Autentikator sudah aktif.');res.json({secret,uri:otpFor(secret,user.email).toString()});
 });
 api.post('/me/mfa/enable',auth.require,limit,async(req,res)=>{
  const input=z.object({password:z.string(),otp:z.string().regex(/^\d{6}$/)}).parse(req.body),codes=Array.from({length:10},()=>randomBytes(8).toString('hex'));
  await db.transaction(async tx=>{
   const user=await one(tx,'SELECT * FROM users WHERE id=$1 AND deleted_at IS NULL FOR UPDATE',[req.user.id]);must(user&&await checkPassword(input.password,user.password),400,'Password saat ini salah.');must(!user.mfa_secret&&user.mfa_pending&&new Date(user.mfa_pending_expires)>new Date(),400,'Mulai ulang pengaturan autentikator.');const otp=otpFor(unseal(config,'mfa:'+user.id,user.mfa_pending),user.email),delta=otp.validate({token:input.otp,window:1});must(delta!==null,400,'Kode autentikator tidak cocok.');
   await tx.query('UPDATE users SET mfa_secret=mfa_pending,mfa_pending=NULL,mfa_pending_expires=NULL,mfa_last_counter=$2,recovery_codes=$3::jsonb WHERE id=$1',[user.id,otp.counter()+delta,JSON.stringify(codes.map(code=>tokenHash(config,'recovery:'+code)))]);await tx.query('DELETE FROM sessions WHERE user_id=$1 AND id<>$2',[user.id,req.user.session_id]);await audit(tx,user.id,'mfa_enabled','user',user.id);
  });res.json({enabled:true,recovery_codes:codes});
 });
 api.post('/me/mfa/disable',auth.require,limit,async(req,res)=>{await db.transaction(async tx=>{await reauthenticate(tx,config,req.user.id,req.body.password,req.body.otp,true);await tx.query("UPDATE users SET mfa_secret=NULL,mfa_pending=NULL,mfa_last_counter=-1,recovery_codes='[]' WHERE id=$1",[req.user.id]);await tx.query('DELETE FROM sessions WHERE user_id=$1 AND id<>$2',[req.user.id,req.user.session_id]);await audit(tx,req.user.id,'mfa_disabled','user',req.user.id);});res.json({enabled:false});});
}
