import { createCipheriv,createDecipheriv,createHash,createHmac,randomBytes } from 'node:crypto';
import { z } from 'zod';
import { one,rows } from './db.mjs';
import { must } from './validation.mjs';

export const uuid=z.uuid();
export const pageSchema=z.object({page:z.coerce.number().int().min(1).max(100000).default(1),limit:z.coerce.number().int().min(1).max(50).default(20)});
export const staff=req=>['admin','moderator'].includes(req.user?.role);
export function requireStaff(req,_res,next){must(staff(req),403,'Akses petugas diperlukan.');next();}
export function requireAdmin(req,_res,next){must(req.user?.role==='admin',403,'Akses administrator diperlukan.');next();}
export function activeTrader(req){must(!req.user.suspended_at,403,'Akun dibatasi untuk transaksi baru. Pesanan dan dukungan tetap dapat diakses.');}
export async function audit(tx,actor,action,type,id,detail={}){await tx.query('INSERT INTO audit_log(actor_id,action,resource_type,resource_id,detail) VALUES($1,$2,$3,$4,$5::jsonb)',[actor,action,type,String(id),JSON.stringify(detail)]);}
export async function issue(db,key,kind,resource,code){await db.query("INSERT INTO operational_issues(key,kind,resource_id,code) VALUES($1,$2,$3,$4) ON CONFLICT(key) DO UPDATE SET attempts=operational_issues.attempts+1,code=EXCLUDED.code,status='open',updated_at=NOW()",[key,kind,resource,code]);}
export async function notify(tx,userId,kind,title,href,key){await tx.query('SELECT looply_notify($1,$2,$3,$4,$5)',[userId,kind,title,href,key]);}
export async function blocked(db,a,b){return Boolean(await one(db,'SELECT 1 FROM user_blocks WHERE (user_id=$1 AND blocked_id=$2) OR (user_id=$2 AND blocked_id=$1)',[a,b]));}
export async function pageResult(db,select,count,args,query){const p=pageSchema.parse(query);const n=await one(db,count,args);const items=await rows(db,select+` LIMIT $${args.length+1} OFFSET $${args.length+2}`,[...args,p.limit,(p.page-1)*p.limit]);return {items,total:n.total,page:p.page,pages:Math.ceil(n.total/p.limit)};}
export function seal(config,purpose,value){const key=createHash('sha256').update(config.dataEncryptionKey||config.authSecret).digest();const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv);cipher.setAAD(Buffer.from(purpose));const data=Buffer.concat([cipher.update(JSON.stringify(value)),cipher.final()]);return [iv,cipher.getAuthTag(),data].map(x=>x.toString('base64url')).join('.');}
export function unseal(config,purpose,value){const [iv,tag,data]=value.split('.').map(x=>Buffer.from(x,'base64url'));const key=createHash('sha256').update(config.dataEncryptionKey||config.authSecret).digest(),cipher=createDecipheriv('aes-256-gcm',key,iv);cipher.setAAD(Buffer.from(purpose));cipher.setAuthTag(tag);return JSON.parse(Buffer.concat([cipher.update(data),cipher.final()]).toString());}
export const tokenHash=(config,value)=>createHmac('sha256',config.authSecret).update('account:'+value).digest('hex');
export function cursor(value){if(!value)return null;try{return z.object({at:z.iso.datetime({offset:true}),id:uuid}).parse(JSON.parse(Buffer.from(value,'base64url').toString()));}catch{must(false,400,'Cursor tidak valid.');}}
export const nextCursor=row=>row?Buffer.from(JSON.stringify({at:new Date(row.created_at).toISOString(),id:row.id})).toString('base64url'):null;
