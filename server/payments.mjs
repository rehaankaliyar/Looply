import { createHash, timingSafeEqual } from 'node:crypto';
import { must, problem } from './validation.mjs';

export function paymentService(config, transport = fetch) {
  const configured = Boolean(config.midtransKey && config.midtransClientKey);
  const api = config.midtransProduction ? 'https://api.midtrans.com' : 'https://api.sandbox.midtrans.com';
  const snap = config.midtransProduction ? 'https://app.midtrans.com' : 'https://app.sandbox.midtrans.com';
  async function request(url, body) {
    must(configured, 503, 'Pembayaran belum dikonfigurasi. Hubungi pengelola; pembayaran belum dilakukan.');
    let response;
    try { response = await transport(url, { method: body ? 'POST' : 'GET', headers: { Accept: 'application/json',
      'Content-Type': 'application/json', Authorization: `Basic ${Buffer.from(`${config.midtransKey}:`).toString('base64')}` },
      body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(15000) }); }
    catch { throw problem(502, 'Provider belum merespons. Status pembayaran belum dapat dipastikan; periksa kembali.'); }
    if (!body && response.status===404) throw problem(409, 'Provider belum memiliki status pembayaran. Buka halaman pembayaran dan pilih metode, lalu periksa kembali.');
    if (!response.ok) {
      const error=problem(502, 'Provider menolak permintaan. Periksa status sebelum mencoba kembali.');
      // Definite validation/auth rejection created no payment. Ambiguous failures
      // retain the guard against duplicate payment requests.
      error.paymentRejected=Boolean(body && [400,401,403,406,422].includes(response.status));
      throw error;
    }
    return response.json();
  }
  return {
    configured,
    create: async (order, user) => {
      const data = await request(`${snap}/snap/v1/transactions`, { transaction_details: { order_id: order.id, gross_amount: Number(order.amount) },
        customer_details: { first_name: user.name, email: user.email },
        expiry: { start_time: new Date(order.payment_started_at || Date.now()).toISOString().replace('T',' ').replace(/\.\d{3}Z$/,' +0000'), unit: 'minutes', duration: 30 },
        page_expiry: { unit: 'minutes', duration: 30 }, callbacks: { finish: `${config.origin}/orders/${order.id}` } });
      must(typeof data.token === 'string' && typeof data.redirect_url === 'string', 502, 'Respons provider tidak valid.');
      const url = new URL(data.redirect_url);
      must(url.origin === snap, 502, 'URL pembayaran provider tidak valid.');
      return { token: data.token, url: data.redirect_url };
    },
    status: (orderId) => request(`${api}/v2/${encodeURIComponent(orderId)}/status`),
    expire:(orderId)=>request(`${api}/v2/${encodeURIComponent(orderId)}/expire`,{}),
    refund:(orderId,body)=>request(`${api}/v2/${encodeURIComponent(orderId)}/refund`,body),
    verify: (body) => {
      must(configured, 503, 'Midtrans belum dikonfigurasi.');
      must(typeof body.order_id === 'string' && typeof body.status_code === 'string' && typeof body.gross_amount === 'string' && /^\d+(\.\d{2})?$/.test(body.gross_amount), 400, 'Notifikasi tidak valid.');
      const signature = createHash('sha512').update(body.order_id + body.status_code + body.gross_amount + config.midtransKey).digest('hex');
      must(typeof body.signature_key === 'string' && /^[a-f0-9]{128}$/.test(body.signature_key) && timingSafeEqual(Buffer.from(signature),Buffer.from(body.signature_key)), 403, 'Tanda tangan pembayaran tidak valid.');
    },
  };
}

export function paymentState(data) {
  if (data.transaction_status === 'settlement' || (data.transaction_status === 'capture' && data.fraud_status === 'accept')) return 'paid';
  if (['deny','cancel','expire','failure'].includes(data.transaction_status)) return 'failed';
  if(data.transaction_status==='partial_refund')return 'partially_refunded';
  if(data.transaction_status==='refund')return 'refunded';
  return 'pending';
}
