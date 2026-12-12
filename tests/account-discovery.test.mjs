import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtemp,mkdir,rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import sharp from 'sharp';
import { openDatabase,one } from '../server/db.mjs';
import { createApp } from '../server/app.mjs';
import { seedDiscovery } from '../server/seed-discovery.mjs';
import { checkout } from '../server/marketplace.mjs';

test('discovery isolation, registration errors and real account lifecycle',async t=>{
 const root=resolve('tmp');await mkdir(root,{recursive:true});const dataDir=await mkdtemp(resolve(root,'account-test-'));
 const config={dataDir,databaseUrl:'',authSecret:randomBytes(40).toString('hex'),origin:'http://looply.test',cookieSecure:false,production:false,trustProxy:0,midtransKey:'',midtransClientKey:'',midtransProduction:false};
 const db=await openDatabase(config),app=await createApp(db,config),server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const base=`http://127.0.0.1:${server.address().port}/api`;let session={cookie:'',csrf:''};
 const request=async(path,body,method='GET',status=200,account=session)=>{const res=await fetch(base+path,{method,headers:{Origin:config.origin,'X-Requested-With':'Looply',Cookie:account.cookie,'X-CSRF-Token':account.csrf,...(body&&!(body instanceof FormData)?{'Content-Type':'application/json'}:{})},body:body instanceof FormData?body:body?JSON.stringify(body):undefined});const data=await res.json();assert.equal(res.status,status,JSON.stringify(data));return {data,cookie:res.headers.get('set-cookie')?.split(';')[0]};};
 const signup={name:'Test Owner',username:'test_owner',email:'test-owner@example.test',password:'correct-horse-looply',confirm_password:'correct-horse-looply'};let userId,itemId,otherId;
 try{
  await t.test('field-specific required, strength, confirmation and duplicate validation',async()=>{
   const invalid=await request('/auth/register',{name:'',username:'?',email:'bad',password:'short',confirm_password:'different'},'POST',400);for(const f of ['name','username','email','password','confirm_password'])assert.ok(invalid.data.fields[f]);
   const weak=await request('/auth/register',{...signup,password:'abcdefghijk',confirm_password:'abcdefghijk'},'POST',400);assert.ok(weak.data.fields.password);
   const account=await request('/auth/register',signup,'POST',201);session={cookie:account.cookie,csrf:account.data.csrf};userId=account.data.user.id;
   const duplicateName=await request('/auth/register',{...signup,email:'new@example.test'},'POST',409);assert.ok(duplicateName.data.fields.username);
   const duplicateEmail=await request('/auth/register',{...signup,username:'other_name'},'POST',409);assert.ok(duplicateEmail.data.fields.email);
  });
  await t.test('reproducible examples create no users, sessions, listings or transactions',async()=>{
   await seedDiscovery(db);await seedDiscovery(db);assert.equal((await one(db,'SELECT COUNT(*)::int n FROM discovery_items')).n,24);assert.equal((await one(db,'SELECT COUNT(*)::int n FROM users')).n,1);assert.equal((await one(db,'SELECT COUNT(*)::int n FROM items')).n,0);assert.equal((await one(db,'SELECT COUNT(*)::int n FROM orders')).n,0);
   const catalog=(await request('/discovery/catalog?subcategory=Bags&max=500000&sort=price_low')).data;assert.ok(catalog.items.length>0);assert.ok(catalog.items.every(i=>i.is_demo&&i.subcategory==='Bags'&&Number(i.price)<=500000));
   assert.equal((await request('/discovery/catalog?search=%25')).data.total,0);
   const id=catalog.items[0].id.slice(5);await request('/discovery/items/'+id+'/saves',{},'PUT');await request('/discovery/items/'+id+'/likes',{},'PUT');
   const item=(await request('/discovery/items/'+id)).data;assert.equal(item.saved,true);assert.equal(item.liked,true);assert.equal(item.likes_count,1);
   assert.equal((await request('/me/saved')).data[0].id,'demo-'+id);
   const anonymous={cookie:'',csrf:''};assert.equal((await request('/discovery/items/'+id,undefined,'GET',200,anonymous)).data.saved,false);
   await request('/checkout',{item_id:'demo-'+id},'POST',400);await request('/offers',{requested_item_id:'demo-'+id,offered_item_id:1},'POST',400);assert.equal((await one(db,'SELECT COUNT(*)::int n FROM orders')).n,0);
  });
  await t.test('preferences, private email change, password rotation revoke previous session',async()=>{
   await request('/me/preferences',{default_listing_type:'Tukar'},'PATCH');assert.equal((await request('/auth/session')).data.user.preferences.default_listing_type,'Tukar');
   await request('/me/email',{email:'updated-owner@example.test',password:'incorrect'},'PATCH',400);
   await request('/me/email',{email:'updated-owner@example.test',password:signup.password},'PATCH');assert.equal((await request('/auth/session')).data.user.email,'updated-owner@example.test');
   const old=session,changed=await request('/me/password',{current_password:signup.password,password:'new-correct-password!',confirm_password:'new-correct-password!'},'POST');session={cookie:changed.cookie,csrf:changed.data.csrf};assert.equal((await request('/auth/session',undefined,'GET',200,old)).data.user,null);
   await request('/auth/login',{email:'updated-owner@example.test',password:signup.password},'POST',401);
  });
  await t.test('deletion enforces owner, password, active-order gate and retains anonymized history',async()=>{
   const bytes=await sharp({create:{width:20,height:20,channels:3,background:'#1F4D3F'}}).png().toBuffer(),form=new FormData();form.append('images',new Blob([bytes],{type:'image/png'}),'photo.png');
   const image=(await request('/uploads',form,'POST',201)).data.paths[0];
   const item=(await request('/listings',{title:'Actual owned jacket',description:'Real listing, owned by the test account.',price:180000,category:'Fashion',condition_status:'Bekas',listing_type:'Jual & Tukar',status:'Tersedia',images:[image],brand:'Independent',subcategory:'Clothing'},'POST',201)).data;itemId=item.id;
   const other=await request('/auth/register',{...signup,username:'buyer_other',email:'buyer-other@example.test'},'POST',201,{cookie:'',csrf:''});otherId=other.data.user.id;
   const order=await checkout(db,otherId,itemId,false);
   await request('/me/account',{password:'new-correct-password!',confirmation:'HAPUS'},'DELETE',409);
   await request('/orders/'+order.id+'/cancel',{},'POST');
   await request('/me/account',{password:'incorrect',confirmation:'HAPUS'},'DELETE',400);
   await request('/me/account',{password:'new-correct-password!',confirmation:'NO'},'DELETE',400);
   await request('/me/account',{password:'new-correct-password!',confirmation:'HAPUS'},'DELETE');
   assert.equal((await request('/auth/session')).data.user,null);await request('/me/listings',undefined,'GET',401);
   await request('/users/'+userId,undefined,'GET',404);assert.ok((await one(db,'SELECT deleted_at FROM users WHERE id=$1',[userId])).deleted_at);
   assert.equal((await one(db,'SELECT status FROM items WHERE id=$1',[itemId])).status,'Diarsipkan');assert.equal((await one(db,'SELECT COUNT(*)::int n FROM discovery_saves WHERE user_id=$1',[userId])).n,0);
   assert.equal((await one(db,'SELECT seller_id FROM orders WHERE id=$1',[order.id])).seller_id,userId);assert.equal((await one(db,'SELECT name FROM users WHERE id=$1',[userId])).name,'Akun dihapus');
   assert.equal((await one(db,'SELECT deleted_at FROM users WHERE id=$1',[otherId])).deleted_at,null);
   await assert.rejects(()=>checkout(db,userId,itemId,false),/tidak aktif/);
  });
 }finally{await new Promise(r=>server.close(r));await db.close();if(dataDir.startsWith(root+'\\')||dataDir.startsWith(root+'/'))await rm(dataDir,{recursive:true,force:true});}
});
