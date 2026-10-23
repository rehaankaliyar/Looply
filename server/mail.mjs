import nodemailer from 'nodemailer';
import { randomBytes,randomUUID } from 'node:crypto';
import { one } from './db.mjs';
import { seal,unseal,tokenHash,issue } from './operations-common.mjs';
import { must } from './validation.mjs';

export function mailService(config,transport){
 const configured=Boolean(transport||(config.smtpHost&&config.smtpFrom));
 const smtp=transport||(configured?nodemailer.createTransport({host:config.smtpHost,port:config.smtpPort||587,secure:config.smtpSecure===true,
  requireTLS:config.production||config.smtpRequireTls!==false,auth:config.smtpUser?{user:config.smtpUser,pass:config.smtpPass}:undefined,
  connectionTimeout:10000,greetingTimeout:10000,socketTimeout:15000,disableFileAccess:true,disableUrlAccess:true}):null);
 return {configured,async send(to,subject,text,id){must(configured,503,'Layanan email belum dikonfigurasi.');const result=await smtp.sendMail({from:config.smtpFrom,to,subject,text,messageId:`<${id}@${new URL(config.origin).hostname}>`,disableFileAccess:true,disableUrlAccess:true});must(result.accepted?.some(address=>String(address).toLowerCase()===to.toLowerCase()),502,'Server email belum menerima pesan.');}};
}
export async function queueAccountMail(db,config,user,purpose,target=user.email){
 const token=randomBytes(32).toString('hex'),id=randomUUID();
 await db.query('UPDATE account_tokens SET consumed_at=NOW() WHERE user_id=$1 AND purpose=$2 AND consumed_at IS NULL',[user.id,purpose]);
 await db.query("INSERT INTO account_tokens(id,user_id,token_hash,purpose,payload,expires_at) VALUES($1,$2,$3,$4,$5,NOW()+INTERVAL '30 minutes')",[id,user.id,tokenHash(config,token),purpose,seal(config,'account:'+id,{token,email:target,previous_email:user.email})]);
 await db.query("INSERT INTO mail_outbox(user_id,kind,payload,dedupe_key) VALUES($1,'account',$2::jsonb,$3)",[user.id,JSON.stringify({token_id:id}),'account:'+id]);
}
export async function deliverMail(db,config,mailer){
 if(!mailer.configured)return {skipped:'unconfigured'};
 const job=await db.transaction(async tx=>{
  const next=await one(tx,"SELECT * FROM mail_outbox WHERE (status='queued' AND available_at<=NOW() OR status='working' AND lease_until<NOW()) AND attempts<5 ORDER BY available_at,id LIMIT 1 FOR UPDATE SKIP LOCKED");
  if(!next)return null;
  return one(tx,"UPDATE mail_outbox SET status='working',attempts=attempts+1,lease_until=NOW()+INTERVAL '2 minutes' WHERE id=$1 RETURNING *",[next.id]);
 });
 if(!job)return {empty:true};
 try{
  const user=await one(db,'SELECT * FROM users WHERE id=$1 AND deleted_at IS NULL',[job.user_id]);
  if(!user){await db.query("UPDATE mail_outbox SET status='failed',error_code='ACCOUNT_INACTIVE',lease_until=NULL WHERE id=$1",[job.id]);return {discarded:true};}
  let to=user.email,subject,text;
  if(job.kind==='account'){
   const token=await one(db,'SELECT * FROM account_tokens WHERE id=$1 AND consumed_at IS NULL AND expires_at>NOW()',[job.payload.token_id]);
   if(!token){await db.query("UPDATE mail_outbox SET status='failed',error_code='TOKEN_EXPIRED',lease_until=NULL WHERE id=$1",[job.id]);return {discarded:true};}
   const payload=unseal(config,'account:'+token.id,token.payload);to=payload.email;
   const path=token.purpose==='reset'?'/reset-password':'/verify-email';
   subject=token.purpose==='reset'?'Atur ulang password Looply':'Konfirmasi alamat email Looply';
   text=`${subject}\n\nBuka ${config.origin}${path}#token=${payload.token}\n\nTautan berlaku selama 30 menit dan hanya sekali pakai. Abaikan pesan ini jika bukan permintaanmu.`;
  }else{
   if(!user.email_verified_at||user.preferences?.email_notifications!==true){await db.query("UPDATE mail_outbox SET status='failed',error_code='CONSENT_DISABLED',lease_until=NULL WHERE id=$1",[job.id]);return {discarded:true};}
   const notice=await one(db,'SELECT * FROM notifications WHERE id=$1 AND user_id=$2',[job.payload.notification_id,user.id]);
   if(!notice)throw new Error('NOTICE_MISSING');subject=notice.title;text=`${notice.title}\n\nLihat di ${config.origin}${notice.href}\n\nKelola preferensi email di ${config.origin}/me/notifications.`;
  }
  await mailer.send(to,subject,text,job.id);
  await db.query("UPDATE mail_outbox SET status='sent',sent_at=NOW(),lease_until=NULL,error_code=NULL WHERE id=$1",[job.id]);return {sent:true};
 }catch{
  await db.query("UPDATE mail_outbox SET status=$2,error_code='DELIVERY_FAILED',lease_until=NULL,available_at=NOW()+($3*INTERVAL '1 minute') WHERE id=$1",[job.id,job.attempts>=5?'failed':'queued',Math.min(60,2**job.attempts)]);
  if(job.attempts>=5)await issue(db,'mail:'+job.id,'mail',job.id,'DELIVERY_FAILED');return {failed:true};
 }
}
