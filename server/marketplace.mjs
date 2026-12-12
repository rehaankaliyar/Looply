import { randomUUID, createHash } from 'node:crypto';
import { rows, one } from './db.mjs';
import { must } from './validation.mjs';
import { paymentState } from './payments.mjs';
import { blocked } from './operations-common.mjs';

export const itemSelect = `SELECT i.*, u.name AS seller_name, u.username AS seller_username, u.avatar AS seller_avatar, u.is_verified AS seller_verified,
  (SELECT COUNT(*)::int FROM likes l WHERE l.item_id=i.id) AS likes_count,
  EXISTS(SELECT 1 FROM likes l WHERE l.item_id=i.id AND l.user_id=$1) AS liked,
  EXISTS(SELECT 1 FROM saves s WHERE s.item_id=i.id AND s.user_id=$1) AS saved
  FROM items i JOIN users u ON u.id=i.user_id`;
export async function lockItems(tx, ids) {
  const unique = [...new Set(ids)].sort((a,b) => a-b);
  const items = await rows(tx, 'SELECT * FROM items WHERE id=ANY($1::int[]) ORDER BY id FOR UPDATE', [unique]);
  must(items.length === unique.length, 404, 'Barang tidak ditemukan.');
  return items;
}
export async function activeUsers(tx,ids,{trading=true}={}){
  const unique=[...new Set(ids)].sort((a,b)=>a-b);
  const users=await rows(tx,'SELECT id,deleted_at,suspended_at FROM users WHERE id=ANY($1::int[]) ORDER BY id FOR SHARE',[unique]);
  must(users.length===unique.length&&users.every(u=>!u.deleted_at&&(!trading||!u.suspended_at)),409,'Salah satu akun tidak aktif untuk transaksi baru.');
}

async function reserve(tx, order) {
  const ids = [order.item_id, order.offered_item_id].filter(Boolean);
  for (const itemId of ids) {
    await tx.query('INSERT INTO reservations(item_id,order_id) VALUES($1,$2)', [itemId,order.id]);
    await tx.query("UPDATE items SET status='Dipesan',updated_at=NOW() WHERE id=$1", [itemId]);
  }
  // Competing pending offers cannot be accepted for a reserved listing.
  await tx.query("UPDATE offers SET status='rejected',updated_at=NOW() WHERE status='pending' AND (requested_item_id=ANY($1::int[]) OR offered_item_id=ANY($1::int[])) AND id<>$2::uuid", [ids, order.offer_id || '00000000-0000-0000-0000-000000000000']);
}

async function release(tx, order) {
  await lockItems(tx, [order.item_id,order.offered_item_id].filter(Boolean));
  await tx.query("UPDATE items SET status='Tersedia',updated_at=NOW() WHERE status='Dipesan' AND id IN (SELECT item_id FROM reservations WHERE order_id=$1)", [order.id]);
  await tx.query('DELETE FROM reservations WHERE order_id=$1', [order.id]);
}

export async function checkout(db, buyerId, itemId, configured,options={}) {
  return db.transaction(async (tx) => {
    const [item] = await lockItems(tx, [itemId]);
    await activeUsers(tx,[buyerId,item.user_id]);
    const existing = await one(tx, "SELECT * FROM orders WHERE buyer_id=$1 AND item_id=$2 AND transaction_type='buy' AND status IN ('awaiting_payment','processing')", [buyerId,itemId]);
    if (existing) return existing;
    must(!await blocked(tx,buyerId,item.user_id),403,'Transaksi baru dibatasi antara akun ini.');
    must(item.user_id !== buyerId, 400, 'Kamu tidak bisa membeli barang sendiri.');
    must(item.status === 'Tersedia'&&!item.hidden_at && item.listing_type !== 'Tukar' && Number(item.price)>0, 409, 'Barang ini tidak tersedia untuk dibeli.');
    if(options.quoteId){const quote=await one(tx,"SELECT * FROM shipping_quotes WHERE id=$1 AND user_id=$2 AND item_id=$3 AND order_id IS NULL AND expires_at>NOW() FOR UPDATE",[options.quoteId,buyerId,item.id]);must(quote&&Number(quote.item_price)===Number(item.price),409,'Harga berubah atau pilihan pengambilan kedaluwarsa. Muat ulang checkout.');}
    const order = await one(tx, `INSERT INTO orders(id,buyer_id,seller_id,item_id,transaction_type,amount,status,payment_status)
      VALUES($1,$2,$3,$4,'buy',$5,'awaiting_payment',$6) RETURNING *`, [randomUUID(),buyerId,item.user_id,itemId,item.price,configured?'pending':'unconfigured']);
    if(options.quoteId)await tx.query('UPDATE shipping_quotes SET order_id=$2 WHERE id=$1',[options.quoteId,order.id]);
    await reserve(tx, order); return order;
  });
}

export async function createOffer(db, userId, input) {
  return db.transaction(async (tx) => {
    const items = await lockItems(tx, [input.offered_item_id,input.requested_item_id]);
    const offered = items.find((i) => i.id===input.offered_item_id), requested = items.find((i) => i.id===input.requested_item_id);
    await activeUsers(tx,[userId,requested.user_id]);
    must(!await blocked(tx,userId,requested.user_id),403,'Penawaran dibatasi antara akun ini.');
    must(offered.id !== requested.id && requested.user_id !== userId, 400, 'Tukar harus melibatkan dua barang dan dua pengguna berbeda.');
    must(offered.user_id === userId, 403, 'Kamu hanya bisa menawarkan barang milikmu.');
    must(items.every((i)=>i.status==='Tersedia'&&!i.hidden_at) && requested.listing_type !== 'Jual', 409, 'Barang tidak tersedia untuk ditukar.');
    return one(tx, `INSERT INTO offers(id,offerer_id,recipient_id,offered_item_id,requested_item_id,cash_amount,message)
      VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *`, [randomUUID(),userId,requested.user_id,offered.id,requested.id,input.cash_amount,input.message]);
  });
}

export async function actOnOffer(db, userId, offerId, action, configured) {
  return db.transaction(async (tx) => {
    // Read first, acquire the shared item locks, then re-read/lock the offer.
    // All order/offer mutations use item-before-order/offer lock ordering.
    const initial = await one(tx, 'SELECT * FROM offers WHERE id=$1', [offerId]);
    must(initial,404,'Penawaran tidak ditemukan.');
    must(action==='cancel' ? initial.offerer_id===userId : initial.recipient_id===userId,403,'Kamu tidak berhak mengubah penawaran ini.');
    const items = await lockItems(tx,[initial.offered_item_id,initial.requested_item_id]);
    await activeUsers(tx,[initial.offerer_id,initial.recipient_id],{trading:action==='accept'});
    const offer = await one(tx,'SELECT * FROM offers WHERE id=$1 FOR UPDATE',[offerId]);
    must(offer.status==='pending',409,'Penawaran sudah diproses.');
    if (action !== 'accept') {
      return one(tx,'UPDATE offers SET status=$2,updated_at=NOW() WHERE id=$1 RETURNING *',[offerId,action==='reject'?'rejected':'cancelled']);
    }
    must(new Date(offer.expires_at)>new Date()&&!await blocked(tx,initial.offerer_id,initial.recipient_id),409,'Penawaran kedaluwarsa atau dibatasi.');
    must(items.every((i)=>i.status==='Tersedia'&&!i.hidden_at),409,'Salah satu barang sudah tidak tersedia.');
    must(items.find(i=>i.id===offer.requested_item_id).user_id===userId && items.find(i=>i.id===offer.offered_item_id).user_id===offer.offerer_id,409,'Pemilik barang berubah.');
    const cash = Number(offer.cash_amount)>0;
    const order = await one(tx, `INSERT INTO orders(id,buyer_id,seller_id,item_id,offered_item_id,offer_id,transaction_type,amount,status,payment_status)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`, [randomUUID(),offer.offerer_id,userId,offer.requested_item_id,offer.offered_item_id,offerId,
        cash?'swap_cash':'swap',offer.cash_amount,cash?'awaiting_payment':'processing',cash?(configured?'pending':'unconfigured'):'not_required']);
    await tx.query("UPDATE offers SET status='accepted',updated_at=NOW() WHERE id=$1",[offerId]);
    await reserve(tx,order); return order;
  });
}

export async function actOnOrder(db, userId, orderId, action) {
  return db.transaction(async (tx) => {
    const initial = await one(tx,'SELECT * FROM orders WHERE id=$1',[orderId]);
    must(initial,404,'Transaksi tidak ditemukan.');
    must([initial.buyer_id,initial.seller_id].includes(userId),403,'Transaksi ini bukan milikmu.');
    await lockItems(tx,[initial.item_id,initial.offered_item_id].filter(Boolean));
    const order = await one(tx,'SELECT * FROM orders WHERE id=$1 FOR UPDATE',[orderId]);
    if (action==='cancel') {
      must(order.status==='awaiting_payment' && !order.payment_started_at && !order.payment_creating && !order.payment_url,409,'Transaksi yang sudah dikirim ke provider tidak bisa dibatalkan di sini.');
      await release(tx,order);
      if (order.offer_id) await tx.query("UPDATE offers SET status='cancelled',updated_at=NOW() WHERE id=$1",[order.offer_id]);
      return one(tx,"UPDATE orders SET status='cancelled',updated_at=NOW() WHERE id=$1 RETURNING *",[orderId]);
    }
    must(order.status==='processing' && ['paid','not_required','partially_refunded'].includes(order.payment_status),409,'Konfirmasi hanya tersedia setelah pembayaran atau persetujuan swap.');
    must(!await one(tx,"SELECT id FROM disputes WHERE order_id=$1 AND status IN ('open','investigating')",[order.id]),409,'Konfirmasi ditahan selama kasus transaksi aktif.');
    await tx.query('UPDATE order_deliveries SET received_at=COALESCE(received_at,NOW()) WHERE order_id=$1 AND recipient_id=$2',[order.id,userId]);
    const field = order.buyer_id===userId ? 'buyer_confirmed' : 'seller_confirmed';
    const updated = await one(tx,`UPDATE orders SET ${field}=TRUE,updated_at=NOW() WHERE id=$1 RETURNING *`,[orderId]);
    if (updated.buyer_confirmed && updated.seller_confirmed) {
      await tx.query("UPDATE orders SET status='completed',updated_at=NOW() WHERE id=$1",[orderId]);
      await tx.query('UPDATE items SET status=$2,updated_at=NOW() WHERE id=ANY($1::int[])',[ [order.item_id,order.offered_item_id].filter(Boolean),order.transaction_type==='buy'?'Terjual':'Ditukar']);
      await tx.query('DELETE FROM reservations WHERE order_id=$1',[orderId]);
      if (order.offer_id) await tx.query("UPDATE offers SET status='completed',updated_at=NOW() WHERE id=$1",[order.offer_id]);
    }
    return one(tx,'SELECT * FROM orders WHERE id=$1',[orderId]);
  });
}

export async function applyPayment(db, data) {
  return db.transaction(async (tx) => {
    const initial = await one(tx,'SELECT * FROM orders WHERE id=$1',[data.order_id]);
    must(initial,404,'Transaksi tidak ditemukan.');
    await lockItems(tx,[initial.item_id,initial.offered_item_id].filter(Boolean));
    const order = await one(tx,'SELECT * FROM orders WHERE id=$1 FOR UPDATE',[initial.id]);
    must(order.transaction_type!=='swap' && Number(order.amount)===Number(data.gross_amount) && (!data.currency || data.currency==='IDR'),400,'Jumlah pembayaran tidak cocok.');
    const state = paymentState(data);
    const eventId = createHash('sha256').update(`${data.order_id}:${data.transaction_id}:${data.transaction_status}:${data.fraud_status || ''}:${data.gross_amount}:${data.refund_amount||''}`).digest('hex');
    const inserted = await rows(tx,'INSERT INTO payment_events(id,order_id,provider_status) VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING id',[eventId,order.id,data.transaction_status]);
    if (!inserted.length) return order;
    // Pending/out-of-order notifications never downgrade a confirmed payment.
    const refund=['refunded','partially_refunded'].includes(state);
    if (order.payment_status==='refunded' || (['paid','partially_refunded'].includes(order.payment_status)&&!refund) || (order.payment_status==='failed' && state==='pending') || (order.status==='cancelled' && state==='pending')) return order;
    const refunded=refund?Number(data.refund_amount??(state==='refunded'?order.amount:NaN)):Number(order.refunded_amount);
    must(!refund||(Number.isSafeInteger(refunded)&&refunded>0&&refunded<=Number(order.amount)),400,'Jumlah refund tidak valid.');
    if(refund&&refunded<Number(order.refunded_amount))return order;
    if (['cancelled','failed','refunded'].includes(order.status) && state==='paid') {
      // A late payment must not sell a listing whose reservation was released.
      throw Object.assign(new Error('Late payment after release requires provider reconciliation.'),{status:409});
    }
    if (state==='paid') {
      must((await rows(tx,'SELECT item_id FROM reservations WHERE order_id=$1',[order.id])).length === (order.offered_item_id?2:1),409,'Reservasi pembayaran tidak tersedia.');
      await tx.query('UPDATE items SET status=$2,updated_at=NOW() WHERE id=ANY($1::int[])',[[order.item_id,order.offered_item_id].filter(Boolean),order.transaction_type==='buy'?'Terjual':'Ditukar']);
    } else if (state==='failed') {
      await release(tx,order);
      if(order.offer_id) await tx.query("UPDATE offers SET status='cancelled',updated_at=NOW() WHERE id=$1",[order.offer_id]);
    }
    // Refunds retain sold/swapped listing state; do not automatically resell items.
    const status = state==='paid'?'processing':state==='failed'?'failed':state==='refunded'?'refunded':order.status;
    const updated=await one(tx,'UPDATE orders SET payment_status=$2,status=$3,provider_transaction_id=$4,refunded_amount=$5,updated_at=NOW() WHERE id=$1 RETURNING *',[order.id,state,status,data.transaction_id||null,refunded]);
    if(state==='refunded')await tx.query("UPDATE refund_requests SET status='confirmed',lease_until=NULL,error_code=NULL,updated_at=NOW() WHERE order_id=$1 AND amount<=$2",[order.id,refunded]);
    return updated;
  });
}
