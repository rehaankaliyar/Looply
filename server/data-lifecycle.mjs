import { unlink } from 'node:fs/promises';
import { resolve,basename,sep } from 'node:path';
import { one,rows } from './db.mjs';
import { reauthenticate } from './identity.mjs';
import { audit } from './operations-common.mjs';
import { rateLimit } from 'express-rate-limit';

export function dataLifecycleRoutes(api,db,config,auth){
 const limit=rateLimit({windowMs:60*60000,limit:2,keyGenerator:req=>String(req.user.id),standardHeaders:'draft-8',legacyHeaders:false,message:{message:'Ekspor dibatasi dua kali per jam.'}});
 api.post('/me/export',auth.require,limit,async(req,res)=>{
  const user=await reauthenticate(db,config,req.user.id,req.body.password,req.body.otp);
  await audit(db,user.id,'personal_data_export','user',user.id);
  res.type('application/x-ndjson');res.attachment('looply-data.ndjson');
  const write=async value=>{if(res.destroyed)throw new Error('DISCONNECTED');if(!res.write(JSON.stringify(value)+'\n'))await new Promise((resolve,reject)=>{const cleanup=()=>{res.off('drain',drained);res.off('close',closed);};const drained=()=>{cleanup();resolve();},closed=()=>{cleanup();reject(new Error('DISCONNECTED'));};res.once('drain',drained);res.once('close',closed);});};
  try{
   await write({type:'manifest',format:'Looply personal data export v1',generated_at:new Date().toISOString(),complete:false,attachments:'Private photo metadata is included; photos remain downloadable by authorized participants while the account is active.'});
   await write({type:'account',data:{id:user.id,name:user.name,username:user.username,email:user.email,bio:user.bio,avatar:user.avatar,location:user.location,created_at:user.created_at,preferences:user.preferences,swap_preferences:user.swap_preferences}});
   const sections=[
    ['listings','SELECT id,title,description,category,condition_status,listing_type,price,status,images,brand,size,subcategory,style,created_at FROM items WHERE user_id=$1 ORDER BY id'],
    ['offers','SELECT id,offerer_id,recipient_id,offered_item_id,requested_item_id,cash_amount,message,status,created_at FROM offers WHERE offerer_id=$1 OR recipient_id=$1 ORDER BY id'],
    ['orders','SELECT id,buyer_id,seller_id,item_id,offered_item_id,transaction_type,amount,status,payment_status,refunded_amount,created_at FROM orders WHERE buyer_id=$1 OR seller_id=$1 ORDER BY id'],
    ['messages','SELECT m.id,m.conversation_id,m.sender_id,m.body,m.created_at FROM messages m JOIN conversations c ON c.id=m.conversation_id WHERE c.low_user_id=$1 OR c.high_user_id=$1 ORDER BY m.id'],
    ['saved','SELECT item_id,created_at FROM saves WHERE user_id=$1 ORDER BY item_id'],
    ['example_saved','SELECT item_slug,created_at FROM discovery_saves WHERE user_id=$1 ORDER BY item_slug'],
    ['notifications','SELECT id,kind,title,href,read_at,created_at FROM notifications WHERE user_id=$1 ORDER BY id'],
    ['reviews','SELECT id,order_id,reviewer_id,target_id,rating,body,reply,created_at FROM reviews WHERE reviewer_id=$1 OR target_id=$1 ORDER BY id'],
    ['support','SELECT id,subject,body,status,created_at FROM support_tickets WHERE user_id=$1 ORDER BY id'],
    ['support_replies','SELECT r.id,r.ticket_id,r.user_id,r.body,r.created_at FROM support_replies r JOIN support_tickets t ON t.id=r.ticket_id WHERE t.user_id=$1 ORDER BY r.id'],
    ['disputes','SELECT d.id,d.order_id,d.reason,d.body,d.status,d.resolution,d.created_at FROM disputes d JOIN orders o ON o.id=d.order_id WHERE o.buyer_id=$1 OR o.seller_id=$1 ORDER BY d.id'],
    ['dispute_notes','SELECT n.id,n.dispute_id,n.user_id,n.body,n.created_at FROM dispute_notes n JOIN disputes d ON d.id=n.dispute_id JOIN orders o ON o.id=d.order_id WHERE NOT n.internal AND (o.buyer_id=$1 OR o.seller_id=$1) ORDER BY n.id'],
    ['likes','SELECT item_id,created_at FROM likes WHERE user_id=$1 ORDER BY item_id'],
    ['example_likes','SELECT item_slug FROM discovery_likes WHERE user_id=$1 ORDER BY item_slug'],
    ['folders','SELECT id,name,created_at FROM wishlist_folders WHERE user_id=$1 ORDER BY id'],
    ['folder_members','SELECT id,folder_id,item_id,demo_slug FROM wishlist_members WHERE user_id=$1 ORDER BY id'],
    ['delivery_records','SELECT d.id,d.order_id,d.sender_id,d.recipient_id,d.method,d.sender_agreed_at,d.recipient_agreed_at,d.received_at FROM order_deliveries d WHERE d.sender_id=$1 OR d.recipient_id=$1 ORDER BY d.id'],
    ['reports','SELECT id,target_type,target_id,reason,detail,status,resolution,created_at FROM reports WHERE reporter_id=$1 ORDER BY id'],
    ['sessions','SELECT id,created_at,last_seen_at,agent,expires_at FROM sessions WHERE user_id=$1 ORDER BY id'],
    ['private_photos','SELECT f.id,f.conversation_id,f.dispute_id,f.ticket_id,f.message_id,f.created_at FROM private_files f WHERE f.user_id=$1 ORDER BY f.id']
   ];
   for(const [type,query] of sections){let offset=0;while(!res.destroyed){const data=await rows(db,query+' LIMIT 500 OFFSET $2',[user.id,offset]);for(const record of data)await write({type,data:record});if(data.length<500)break;offset+=500;}}
   await write({type:'end',complete:true});res.end();
  }catch{if(!res.destroyed){res.end(JSON.stringify({type:'error',complete:false,request_id:req.requestId})+'\n');}}
 });
}
// Only unreferenced public uploads are eligible. Historical listing evidence stays referenced.
export async function cleanOrphanUploads(db,config){
 if(!config.retentionApproved)return {skipped:'policy_not_approved'};
 const root=resolve(config.dataDir,'uploads'),removed=[];
 await db.transaction(async tx=>{
  const unused=await rows(tx,`SELECT u.path FROM uploads u WHERE u.created_at<NOW()-INTERVAL '1 day'
   AND NOT EXISTS(SELECT 1 FROM users x WHERE x.avatar=u.path)
   AND NOT EXISTS(SELECT 1 FROM items i WHERE i.image=u.path OR i.images @> jsonb_build_array(u.path)) LIMIT 100 FOR UPDATE OF u SKIP LOCKED`);
  // Writers acquire FOR SHARE on the upload before adding a reference. Recheck after locking.
  for(const row of unused){if(await one(tx,'SELECT 1 FROM users WHERE avatar=$1 UNION ALL SELECT 1 FROM items WHERE image=$1 OR images @> jsonb_build_array($1::text) LIMIT 1',[row.path]))continue;
   const name=basename(row.path);if(!/^[a-f0-9-]{36}\.webp$/.test(name))continue;const path=resolve(root,name);if(!path.startsWith(root+sep))throw new Error('Upload path escaped its root.');try{await unlink(path);}catch(error){if(error.code!=='ENOENT')throw error;}await tx.query('DELETE FROM uploads WHERE path=$1',[row.path]);removed.push(name);
  }
 });
 return {removed:removed.length};
}
