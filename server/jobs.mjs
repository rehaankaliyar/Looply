import { one,rows } from './db.mjs';
import { actOnOrder,actOnOffer,applyPayment } from './marketplace.mjs';
import { issue } from './operations-common.mjs';
import { deliverMail } from './mail.mjs';
import { cleanOrphanUploads } from './data-lifecycle.mjs';

export async function reconcilePayments(db,payments){
 if(!payments.configured)return {skipped:'unconfigured'};
 const order=await db.transaction(async tx=>{const next=await one(tx,"SELECT * FROM orders WHERE payment_started_at IS NOT NULL AND payment_status IN ('pending','paid','partially_refunded') AND status IN ('awaiting_payment','processing','completed') AND reconcile_after<=NOW() AND (reconcile_lease_until IS NULL OR reconcile_lease_until<NOW()) ORDER BY reconcile_after,id LIMIT 1 FOR UPDATE SKIP LOCKED");if(!next)return null;return one(tx,"UPDATE orders SET reconcile_lease_until=NOW()+INTERVAL '2 minutes',reconcile_attempts=reconcile_attempts+1 WHERE id=$1 RETURNING *",[next.id]);});
 if(!order)return {empty:true};
 try{
  let status=await payments.status(order.id);
  if(order.status==='awaiting_payment'&&new Date(order.reservation_expires_at)<new Date()&&status.transaction_status==='pending'){
   await payments.expire(order.id);status=await payments.status(order.id);
  }
  if(status.order_id!==order.id)throw new Error('ORDER_MISMATCH');await applyPayment(db,status);
  await db.query("UPDATE orders SET reconcile_lease_until=NULL,reconcile_after=NOW()+INTERVAL '5 minutes',reconcile_attempts=0 WHERE id=$1",[order.id]);
  await db.query("UPDATE operational_issues SET status='resolved',updated_at=NOW() WHERE key=$1",['payment:'+order.id]);return {reconciled:true};
 }catch(error){const minutes=Math.min(60,2**Math.min(order.reconcile_attempts,6));await db.query("UPDATE orders SET reconcile_lease_until=NULL,reconcile_after=NOW()+($2*INTERVAL '1 minute') WHERE id=$1",[order.id,minutes]);await issue(db,'payment:'+order.id,'payment',order.id,error.status===409?'PROVIDER_REVIEW_REQUIRED':'PROVIDER_UNAVAILABLE');return {review_required:true};}
}
export async function expireUnsubmitted(db){
 let count=0;for(const order of await rows(db,"SELECT id,buyer_id FROM orders WHERE status='awaiting_payment' AND payment_started_at IS NULL AND NOT payment_creating AND payment_url IS NULL AND reservation_expires_at<NOW() ORDER BY id LIMIT 25")){
  try{await actOnOrder(db,order.buyer_id,order.id,'cancel');count++;}catch(error){if(error.status!==409)throw error;}
 }
 for(const offer of await rows(db,"SELECT id,offerer_id FROM offers WHERE status='pending' AND expires_at<NOW() ORDER BY id LIMIT 25")){try{await actOnOffer(db,offer.offerer_id,offer.id,'cancel',false);}catch(error){if(![404,409].includes(error.status))throw error;}}
 return {expired:count};
}
export async function processRefunds(db,config,payments){
 if(!config.refundsEnabled||!payments.configured)return {skipped:'disabled'};
 const job=await db.transaction(async tx=>{const next=await one(tx,"SELECT * FROM refund_requests WHERE status='queued' OR status='working' AND lease_until<NOW() ORDER BY created_at,id LIMIT 1 FOR UPDATE SKIP LOCKED");if(!next)return null;return one(tx,"UPDATE refund_requests SET status='working',lease_until=NOW()+INTERVAL '2 minutes',attempts=attempts+1 WHERE id=$1 RETURNING *",[next.id]);});if(!job)return {empty:true};
 try{
  const current=await payments.status(job.order_id);if(current.order_id!==job.order_id||Number(current.gross_amount)!==Number(job.amount))throw new Error('AMOUNT_MISMATCH');
  if(!['refund','partial_refund'].includes(current.transaction_status)){
   if(current.transaction_status!=='settlement')throw new Error('NOT_SETTLED');
   await payments.refund(job.order_id,{refund_key:job.id,amount:Number(job.amount),reason:job.reason});
  }
  const confirmed=await payments.status(job.order_id);if(confirmed.order_id!==job.order_id)throw new Error('ORDER_MISMATCH');await applyPayment(db,confirmed);
  const complete=confirmed.transaction_status==='refund'&&Number(confirmed.refund_amount??confirmed.gross_amount)>=Number(job.amount);
  await db.query('UPDATE refund_requests SET status=$2,lease_until=NULL,error_code=NULL,updated_at=NOW() WHERE id=$1',[job.id,complete?'confirmed':'submitted']);return {submitted:true,confirmed:complete};
 }catch{await db.query("UPDATE refund_requests SET status='uncertain',lease_until=NULL,error_code='PROVIDER_REVIEW_REQUIRED',updated_at=NOW() WHERE id=$1",[job.id]);await issue(db,'refund:'+job.id,'refund',job.order_id,'PROVIDER_REVIEW_REQUIRED');return {uncertain:true};}
}
export async function runJobs(db,config,payments,mailer){
 await db.query("INSERT INTO worker_runs(name,last_started) VALUES('operations',NOW()) ON CONFLICT(name) DO UPDATE SET last_started=NOW(),error_code=NULL");
 try{const expiry=await expireUnsubmitted(db),payment=await reconcilePayments(db,payments),refund=await processRefunds(db,config,payments);for(let i=0;i<10;i++){const next=await deliverMail(db,config,mailer);if(next.empty||next.skipped)break;}
  await db.query('DELETE FROM sessions WHERE expires_at<NOW()');await db.query("DELETE FROM account_tokens WHERE expires_at<NOW()-INTERVAL '7 days'");await db.query("UPDATE users SET mfa_pending=NULL,mfa_pending_expires=NULL WHERE mfa_pending_expires<NOW()");await cleanOrphanUploads(db,config);await db.query("UPDATE worker_runs SET last_finished=NOW(),error_code=NULL WHERE name='operations'");return {expiry,payment,refund};
 }catch{await db.query("UPDATE worker_runs SET last_finished=NOW(),error_code='WORKER_FAILED' WHERE name='operations'");throw new Error('Operations worker failed; consult operational issues without logging credentials.');}
}
export function startJobs(db,config,payments,mailer){let stopped=false,running;const tick=()=>{if(stopped||running)return;running=runJobs(db,config,payments,mailer).catch(()=>{}).finally(()=>{running=undefined;});};const timer=setInterval(tick,60000);timer.unref();tick();return async()=>{stopped=true;clearInterval(timer);await running;};}
