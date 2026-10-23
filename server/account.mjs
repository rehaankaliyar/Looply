import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { one,rows } from './db.mjs';
import { checkPassword,passwordHash,publicUser } from './auth.mjs';
import { must,passwordSchema } from './validation.mjs';
import { rateLimit } from 'express-rate-limit';
import { reauthenticate } from './identity.mjs';

export function accountRoutes(api,db,auth,config){
 const sensitiveLimit=rateLimit({windowMs:15*60000,limit:15,keyGenerator:req=>String(req.user.id),standardHeaders:'draft-8',legacyHeaders:false,message:{message:'Terlalu banyak perubahan akun. Coba lagi nanti.'}});
 api.patch('/me/preferences',auth.require,async(req,res)=>{
  const value=z.object({default_listing_type:z.enum(['Jual','Tukar','Jual & Tukar'])}).parse(req.body);
  const updated=await one(db,'UPDATE users SET preferences=preferences||$2::jsonb WHERE id=$1 AND deleted_at IS NULL RETURNING id',[req.user.id,JSON.stringify(value)]);must(updated,409,'Akun sudah tidak aktif.');res.json(value);
 });
 api.patch('/me/email',auth.require,sensitiveLimit,async(req,res)=>{
  const value=z.object({email:z.email('Masukkan email yang valid.').max(150).toLowerCase(),password:z.string().min(1)}).parse(req.body);
  const user=await db.transaction(async tx=>{await reauthenticate(tx,config,req.user.id,value.password,req.body.otp,true);return one(tx,'UPDATE users SET email=$2,email_verified_at=NULL WHERE id=$1 AND deleted_at IS NULL RETURNING *',[req.user.id,value.email]);});
  must(user,409,'Akun sudah tidak aktif.');
  res.json({...publicUser(user),email:user.email});
 });
 api.post('/me/password',auth.require,sensitiveLimit,async(req,res)=>{
  const input=z.object({current_password:z.string().min(1),password:passwordSchema,confirm_password:z.string()}).refine(v=>v.password===v.confirm_password,{path:['confirm_password'],message:'Konfirmasi password belum cocok.'}).parse(req.body);

  const hashed=await passwordHash(input.password);
  const session=await db.transaction(async(tx)=>{
   await reauthenticate(tx,config,req.user.id,input.current_password,req.body.otp,true);
   const user=await one(tx,'UPDATE users SET password=$2 WHERE id=$1 AND deleted_at IS NULL RETURNING *',[req.user.id,hashed]);
   must(user,409,'Akun sudah tidak aktif.');
   await tx.query('DELETE FROM sessions WHERE user_id=$1',[req.user.id]);
   return auth.create(req,res,user,tx);
  });res.json(session);
 });
 api.delete('/me/account',auth.require,sensitiveLimit,async(req,res)=>{
  const input=z.object({password:z.string().min(1),confirmation:z.literal('HAPUS')}).parse(req.body);

  await db.transaction(async(tx)=>{
   // Listing locks use the same ascending order as checkout and offer acceptance.
   await rows(tx,'SELECT id FROM items WHERE user_id=$1 ORDER BY id FOR UPDATE',[req.user.id]);
   await reauthenticate(tx,config,req.user.id,input.password,req.body.otp,true);
   must(!await one(tx,"SELECT id FROM orders WHERE (buyer_id=$1 OR seller_id=$1) AND status IN ('processing','awaiting_payment') LIMIT 1",[req.user.id]),409,'Selesaikan atau batalkan transaksi aktif sebelum menghapus akun.');
   must(!await one(tx,"SELECT d.id FROM disputes d JOIN orders o ON o.id=d.order_id WHERE (o.buyer_id=$1 OR o.seller_id=$1) AND d.status IN ('open','investigating') LIMIT 1",[req.user.id]),409,'Selesaikan kasus transaksi aktif sebelum menghapus akun.');
   await tx.query("UPDATE items SET status='Diarsipkan',updated_at=NOW() WHERE user_id=$1 AND status IN ('Draft','Tersedia')",[req.user.id]);
   await tx.query("UPDATE offers SET status='cancelled',updated_at=NOW() WHERE status='pending' AND (offerer_id=$1 OR recipient_id=$1)",[req.user.id]);
   for(const table of ['sessions','likes','saves','discovery_likes','discovery_saves','notifications','account_tokens','user_blocks','wishlist_folders'])await tx.query(`DELETE FROM ${table} WHERE user_id=$1`,[req.user.id]);
   const token=randomUUID().replaceAll('-','');
   await tx.query("UPDATE users SET name='Akun dihapus',username=$2,email=$3,password=$4,bio='',avatar=NULL,is_verified=FALSE,preferences='{}',swap_preferences='{}',location='',email_verified_at=NULL,mfa_secret=NULL,mfa_pending=NULL,recovery_codes='[]',role='user',deleted_at=NOW() WHERE id=$1",[req.user.id,'deleted_'+token,token+'@deleted.invalid',token]);
  });
  await auth.logout(req,res);res.json({user:null,csrf:null,deleted:true});
 });
}
