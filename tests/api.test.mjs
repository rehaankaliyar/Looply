import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp,mkdir,rm,readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { randomBytes,createHash } from 'node:crypto';
import sharp from 'sharp';
import { openDatabase,one } from '../server/db.mjs';
import { createApp } from '../server/app.mjs';
import { paymentService,paymentState } from '../server/payments.mjs';
import { applyPayment } from '../server/marketplace.mjs';
import { readLegacyDump,importRecords } from '../server/import-legacy.mjs';

test('real PostgreSQL API: auth, privacy, listings, uploads, swaps, checkout and payment integrity',async(t)=>{
  const root=resolve('tmp');await mkdir(root,{recursive:true});const dataDir=await mkdtemp(resolve(root,'api-test-'));
  const config={dataDir,authSecret:randomBytes(32).toString('hex'),origin:'http://looply.test',production:false,cookieSecure:false,databaseUrl:'',pgSsl:false,trustProxy:0,midtransKey:'',midtransClientKey:'',midtransProduction:false};
  let db=await openDatabase(config);const app=await createApp(db,config);const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));let base=`http://127.0.0.1:${server.address().port}/api`;
  const clients={};
  async function request(path,{method='GET',body,client,headers={},status=200}={}){
    const account=clients[client];const res=await fetch(base+path,{method,headers:{Origin:config.origin,'X-Requested-With':'Looply',...(account?{Cookie:account.cookie,'X-CSRF-Token':account.csrf}:{}),...(body&&!(body instanceof FormData)?{'Content-Type':'application/json'}:{}),...headers},body:body instanceof FormData?body:body?JSON.stringify(body):undefined});
    const data=await res.json();assert.equal(res.status,status,`${method} ${path}: ${JSON.stringify(data)}`);return {data,cookie:res.headers.get('set-cookie')?.split(';')[0]};
  }
  const upload=async(client)=>{const form=new FormData();const bytes=await sharp({create:{width:20,height:20,channels:3,background:'#1F4D3F'}}).png().toBuffer();form.append('images',new Blob([bytes],{type:'image/png'}),'photo.png');return (await request('/uploads',{method:'POST',body:form,client,status:201})).data.paths[0];};
  const payload=(title,image,type='Jual & Tukar',price=150000)=>({title,description:'Kondisi terawat, siap digunakan kembali.',price,category:'Fashion',condition_status:'Bekas',listing_type:type,images:[image],status:'Tersedia'});
  let buyerItem,sellerItem,cashTarget,cashOffered,buyTarget,draft,swapOrder;
  try{
    await t.test('persistent auth, origin and CSRF enforcement',async()=>{
      assert.equal((await request('/auth/session')).data.user,null);
      await request('/listings',{method:'POST',body:{},status:401});
      await request('/auth/login',{method:'POST',body:{email:'person@example.test',password:'123'},headers:{Origin:'http://evil.test'},status:403});
      await request('/auth/register',{method:'POST',body:{name:'Unicode password',username:'unicode_test',email:'unicode@example.test',password:'é'.repeat(40)},status:400});
      for(const key of ['buyer','seller','outsider']){
        const {data,cookie}=await request('/auth/register',{method:'POST',status:201,body:{name:key+' Person',username:key+'_test',email:key+'@example.test',password:'correct-horse-looply',confirm_password:'correct-horse-looply'}});clients[key]={cookie,csrf:data.csrf,user:data.user};
      }
      const session=(await request('/auth/session',{client:'buyer'})).data;assert.equal(session.user.id,clients.buyer.user.id);assert.ok(session.csrf);
      await request('/me/profile',{method:'PATCH',client:'buyer',body:{},headers:{'X-CSRF-Token':'bad'},status:403});
      await request('/me/profile',{method:'PATCH',client:'buyer',body:{},headers:{'X-CSRF-Token':'é'.repeat(64)},status:403});
      await request('/auth/login',{method:'POST',body:{email:'buyer@example.test',password:'incorrect'},status:401});
    });
    await t.test('validated uploads, real listing CRUD, ownership and draft privacy',async()=>{
      const buyerPhoto=await upload('buyer'),sellerPhoto=await upload('seller');
      const invalid=new FormData();invalid.append('images',new Blob(['not an image'],{type:'image/png'}),'exploit.png');await request('/uploads',{method:'POST',client:'buyer',body:invalid,status:400});
      await request('/listings',{method:'POST',client:'outsider',body:payload('Stolen photo',buyerPhoto),status:403});
      buyerItem=(await request('/listings',{method:'POST',client:'buyer',body:payload('Jaket buyer',buyerPhoto),status:201})).data;
      sellerItem=(await request('/listings',{method:'POST',client:'seller',body:payload('Jaket seller',sellerPhoto),status:201})).data;
      cashTarget=(await request('/listings',{method:'POST',client:'seller',body:payload('Tas seller',sellerPhoto),status:201})).data;
      cashOffered=(await request('/listings',{method:'POST',client:'buyer',body:payload('Tas buyer',buyerPhoto),status:201})).data;
      buyTarget=(await request('/listings',{method:'POST',client:'seller',body:payload('Kaus untuk dibeli',sellerPhoto,'Jual'),status:201})).data;
      draft=(await request('/listings',{method:'POST',client:'buyer',body:{...payload('Draft pribadi',buyerPhoto),status:'Draft'},status:201})).data;
      await request(`/listings/${draft.id}`,{status:404});await request(`/listings/${draft.id}`,{client:'buyer'});
      await request(`/listings/${sellerItem.id}`,{method:'PATCH',client:'buyer',body:payload('Unauthorized title',buyerPhoto),status:403});
      await request(`/listings/${buyerItem.id}`,{method:'PATCH',client:'buyer',body:payload('Jaket buyer edited',buyerPhoto)});
      const catalog=(await request('/listings?search=Jaket&sort=price_low&condition=Bekas&type=Jual%20%26%20Tukar')).data;
      assert.equal(catalog.total,2);assert.equal(catalog.items.length,2);
      assert.equal((await request('/listings?search=%25')).data.total,0);
      const profile=(await request(`/users/${clients.buyer.user.id}`)).data;
      assert.ok(!('email'in profile)&&!('password'in profile));assert.ok(!profile.items.some(i=>i.id===draft.id));
    });
    await t.test('likes and saves are persisted, scoped and idempotent',async()=>{
      await request(`/listings/${sellerItem.id}/likes`,{method:'PUT',client:'buyer'});await request(`/listings/${sellerItem.id}/likes`,{method:'PUT',client:'buyer'});
      await request(`/listings/${sellerItem.id}/saves`,{method:'PUT',client:'buyer'});
      const item=(await request(`/listings/${sellerItem.id}`,{client:'buyer'})).data;assert.equal(item.likes_count,1);assert.equal(item.liked,true);assert.equal(item.saved,true);
      assert.equal((await request('/me/saved',{client:'buyer'})).data.length,1);assert.equal((await request('/me/saved',{client:'seller'})).data.length,0);
    });
    await t.test('pure swap reserves both real listings and requires both confirmations',async()=>{
      await request('/offers',{method:'POST',client:'outsider',body:{requested_item_id:sellerItem.id,offered_item_id:buyerItem.id},status:403});
      const offer=(await request('/offers',{method:'POST',client:'buyer',status:201,body:{requested_item_id:sellerItem.id,offered_item_id:buyerItem.id,cash_amount:0}})).data;
      await request(`/offers/${offer.id}/accept`,{method:'POST',client:'outsider',status:403});
      swapOrder=(await request(`/offers/${offer.id}/accept`,{method:'POST',client:'seller'})).data;assert.equal(swapOrder.transaction_type,'swap');assert.equal(swapOrder.payment_status,'not_required');
      assert.equal((await request(`/listings/${sellerItem.id}`)).data.status,'Dipesan');
      await request('/checkout',{method:'POST',client:'outsider',body:{item_id:sellerItem.id},status:409});
      await request(`/orders/${swapOrder.id}`,{client:'outsider',status:404});
      await request(`/orders/${swapOrder.id}/confirm`,{method:'POST',client:'buyer'});
      assert.equal((await request(`/orders/${swapOrder.id}`,{client:'seller'})).data.status,'processing');
      assert.equal((await request(`/orders/${swapOrder.id}/confirm`,{method:'POST',client:'seller'})).data.status,'completed');
      assert.equal((await request(`/listings/${buyerItem.id}`)).data.status,'Ditukar');
    });
    await t.test('swap + cash stays unpaid when provider credentials are absent and cancellation releases both items',async()=>{
      await request('/offers',{method:'POST',client:'buyer',body:{requested_item_id:cashTarget.id,offered_item_id:cashOffered.id,cash_amount:-1},status:400});
      const offer=(await request('/offers',{method:'POST',client:'buyer',status:201,body:{requested_item_id:cashTarget.id,offered_item_id:cashOffered.id,cash_amount:50000}})).data;
      const order=(await request(`/offers/${offer.id}/accept`,{method:'POST',client:'seller'})).data;assert.equal(order.amount,'50000.00');assert.equal(order.payment_status,'unconfigured');
      await request(`/orders/${order.id}/confirm`,{method:'POST',client:'buyer',status:409});
      await request(`/orders/${order.id}/payment`,{method:'POST',client:'buyer',status:503});
      await request(`/orders/${order.id}/cancel`,{method:'POST',client:'buyer'});
      assert.equal((await request(`/listings/${cashTarget.id}`)).data.status,'Tersedia');assert.equal((await request(`/listings/${cashOffered.id}`)).data.status,'Tersedia');
    });
    await t.test('checkout is race-safe and idempotent; trusted payment reconciliation is amount-checked and cannot be downgraded',async()=>{
      await request('/checkout',{method:'POST',client:'seller',body:{item_id:buyTarget.id},status:400});
      const [a,b]=await Promise.all([request('/checkout',{method:'POST',client:'buyer',body:{item_id:buyTarget.id},status:201}),request('/checkout',{method:'POST',client:'buyer',body:{item_id:buyTarget.id},status:201})]);assert.equal(a.data.id,b.data.id);
      const order=a.data;
      await request(`/orders/${order.id}/payment`,{method:'POST',client:'buyer',status:503});
      await request('/payments/webhook',{method:'POST',body:{order_id:order.id,transaction_status:'settlement'},status:503});
      await assert.rejects(()=>applyPayment(db,{order_id:order.id,gross_amount:'1.00',transaction_status:'settlement',transaction_id:'provider-test'}),/Jumlah/);
      const paid={order_id:order.id,gross_amount:order.amount,transaction_status:'settlement',transaction_id:'provider-test',currency:'IDR'};
      assert.equal((await applyPayment(db,paid)).payment_status,'paid');assert.equal((await applyPayment(db,paid)).payment_status,'paid');
      assert.equal((await applyPayment(db,{...paid,transaction_status:'pending'})).payment_status,'paid');
      await request(`/orders/${order.id}/cancel`,{method:'POST',client:'buyer',status:409});
      assert.equal((await request(`/listings/${buyTarget.id}`)).data.status,'Terjual');
      await request(`/orders/${order.id}/confirm`,{method:'POST',client:'buyer'});await request(`/orders/${order.id}/confirm`,{method:'POST',client:'seller'});
      const history=(await request('/orders',{client:'buyer'})).data;assert.equal(history.filter(o=>o.status==='completed').length,2);
    });
    await t.test('configured Midtrans flow uses server snapshots and rechecks signed notifications with the provider',async()=>{
      const providerConfig={...config,midtransKey:'sandbox-test-key',midtransClientKey:'sandbox-test-client'};
      let providerStatus, mismatch=false,rejectCreation=true;const calls=[];
      const service=paymentService(providerConfig,async(url,options)=>{
        calls.push({url,options});
        if(options.method==='POST'){
          if(rejectCreation){rejectCreation=false;return new Response('{}',{status:401});}
          const payload=JSON.parse(options.body);assert.equal(payload.transaction_details.gross_amount,150000);
          assert.ok(!('payment_status' in payload));assert.equal(payload.page_expiry.duration,30);
          providerStatus={order_id:payload.transaction_details.order_id,gross_amount:'150000.00',transaction_status:'settlement',transaction_id:'verified-transport-test',currency:'IDR'};
          return Response.json({token:'test-token',redirect_url:'https://app.sandbox.midtrans.com/snap/v3/redirection/test-token'});
        }
        return Response.json({...providerStatus,order_id:mismatch?swapOrder.id:providerStatus.order_id});
      });
      const configuredApp=await createApp(db,providerConfig,{payments:service});const configuredServer=configuredApp.listen(0,'127.0.0.1');await new Promise(r=>configuredServer.once('listening',r));
      const originalBase=base;base=`http://127.0.0.1:${configuredServer.address().port}/api`;
      try{
        const listing=(await request('/listings',{method:'POST',client:'seller',body:payload('Provider flow listing',buyTarget.image,'Jual'),status:201})).data;
        const order=(await request('/checkout',{method:'POST',client:'buyer',body:{item_id:listing.id},status:201})).data;
        await request(`/orders/${order.id}/payment`,{method:'POST',client:'seller',status:403});
        await request(`/orders/${order.id}/payment`,{method:'POST',client:'buyer',status:502});
        assert.equal((await request(`/orders/${order.id}`,{client:'buyer'})).data.payment_started_at,null);
        const payment=(await request(`/orders/${order.id}/payment`,{method:'POST',client:'buyer'})).data;
        assert.equal(payment.url,'https://app.sandbox.midtrans.com/snap/v3/redirection/test-token');
        await request(`/orders/${order.id}/payment`,{method:'POST',client:'buyer'});assert.equal(calls.length,2);
        assert.equal(calls[0].url,'https://app.sandbox.midtrans.com/snap/v1/transactions');
        assert.equal(calls[0].options.headers.Authorization,'Basic '+Buffer.from('sandbox-test-key:').toString('base64'));
        assert.equal((await request(`/orders/${order.id}`,{client:'buyer'})).data.payment_status,'pending');
        mismatch=true;await request(`/orders/${order.id}/payment-status`,{method:'POST',client:'buyer',status:400});mismatch=false;
        const notice={order_id:order.id,status_code:'200',gross_amount:'150000.00',transaction_status:'pending'};
        await request('/payments/webhook',{method:'POST',body:{...notice,signature_key:'0'.repeat(128)},status:403});
        notice.signature_key=createHash('sha512').update(notice.order_id+notice.status_code+notice.gross_amount+providerConfig.midtransKey).digest('hex');
        await request('/payments/webhook',{method:'POST',body:notice});await request('/payments/webhook',{method:'POST',body:notice});
        assert.equal((await request(`/orders/${order.id}`,{client:'buyer'})).data.payment_status,'paid');
        assert.ok(calls.some(c=>c.url===`https://api.sandbox.midtrans.com/v2/${order.id}/status`));
      }finally{base=originalBase;await new Promise(r=>configuredServer.close(r));}
    });
    await t.test('failed payments release reservations without stale pending events resurrecting them',async()=>{
      const order=(await request('/checkout',{method:'POST',client:'buyer',body:{item_id:cashTarget.id},status:201})).data;
      const status={order_id:order.id,gross_amount:order.amount,transaction_status:'expire',transaction_id:'expiry-test'};
      assert.equal((await applyPayment(db,status)).payment_status,'failed');
      assert.equal((await applyPayment(db,{...status,transaction_status:'pending'})).payment_status,'failed');
      assert.equal((await request(`/listings/${cashTarget.id}`)).data.status,'Tersedia');
      await assert.rejects(()=>applyPayment(db,{...status,transaction_status:'settlement'}),/Late payment/);
    });
    await t.test('listing archive and logout preserve history and revoke real sessions',async()=>{
      await request(`/listings/${draft.id}`,{method:'DELETE',client:'buyer'});await request(`/listings/${draft.id}`,{status:404});
      await request('/auth/logout',{method:'POST',client:'outsider'});await request('/me/listings',{client:'outsider',status:401});
    });
    await new Promise(r=>server.close(r));await db.close();db=await openDatabase(config);
    const persisted=await one(db,'SELECT COUNT(*)::int AS count FROM orders WHERE status=\'completed\'');assert.equal(persisted.count,2);
    assert.equal((await one(db,'SELECT name FROM users WHERE id=$1',[clients.buyer.user.id])).name,'buyer Person');
  }finally{if(server.listening)await new Promise(r=>server.close(r));await db.close();if(dataDir.startsWith(root+ '\\')||dataDir.startsWith(root+'/'))await rm(dataDir,{recursive:true,force:true});}
});

test('Midtrans signatures and status mapping reject browser claims and fraud challenges',()=>{
  const config={midtransKey:'sandbox-test-key',midtransClientKey:'sandbox-test-client',midtransProduction:false};const service=paymentService(config);
  const body={order_id:'test-order',status_code:'200',gross_amount:'150000.00'};
  assert.throws(()=>service.verify({...body,signature_key:'0'.repeat(128)}),/Tanda tangan/);
  service.verify({...body,signature_key:createHash('sha512').update(body.order_id+body.status_code+body.gross_amount+config.midtransKey).digest('hex')});
  assert.equal(paymentState({transaction_status:'capture',fraud_status:'challenge'}),'pending');
  assert.equal(paymentState({transaction_status:'capture',fraud_status:'accept'}),'paid');
});

test('legacy MySQL data import preserves IDs, hashes and relationships and refuses overwrite',async()=>{
  const root=resolve('tmp');await mkdir(root,{recursive:true});const dataDir=await mkdtemp(resolve(root,'import-test-'));const db=await openDatabase({dataDir,databaseUrl:''});
  try{
    const snapshot=readLegacyDump(await readFile('database/looply.sql','utf8'));assert.equal(snapshot.users.length,2);assert.equal(snapshot.items.length,4);
    const quoted=readLegacyDump("INSERT INTO users (id,name) VALUES (9,'  a; b\\nnext  ');");assert.equal(quoted.users[0].name,'  a; b\nnext  ');
    await importRecords(db,snapshot);const item=await one(db,'SELECT * FROM items WHERE id=3');assert.equal(item.user_id,2);assert.equal(item.title,'Jaket Denim Vintage');
    assert.equal((await one(db,'SELECT password FROM users WHERE id=1')).password,snapshot.users[0].password);
    await assert.rejects(()=>importRecords(db,snapshot),/Target must be empty/);
    assert.throws(()=>readLegacyDump('CREATE TABLE orders (id INT);'),/additional tables/);
  }finally{await db.close();if(dataDir.startsWith(root+'\\')||dataDir.startsWith(root+'/'))await rm(dataDir,{recursive:true,force:true});}
});
