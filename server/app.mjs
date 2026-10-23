import express from 'express';
import compression from 'compression';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import multer from 'multer';
import sharp from 'sharp';
import { z, ZodError } from 'zod';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile, unlink, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { one, rows } from './db.mjs';
import { authTools, publicUser, passwordHash, checkPassword } from './auth.mjs';
import { id, categories, registerSchema, loginSchema, listingSchema, offerSchema, passwordSchema, must, problem } from './validation.mjs';
import { discoveryRoutes,demoSelect } from './discovery.mjs';
import { accountRoutes } from './account.mjs';
import { itemSelect, checkout, createOffer, actOnOffer, actOnOrder, applyPayment, lockItems,activeUsers } from './marketplace.mjs';
import { paymentService } from './payments.mjs';
import { mailService,queueAccountMail } from './mail.mjs';
import { identityRoutes,consumeMfa } from './identity.mjs';
import { communityRoutes } from './community.mjs';
import { fulfillmentRoutes } from './fulfillment.mjs';
import { accountToolRoutes } from './account-tools.mjs';
import { dataLifecycleRoutes } from './data-lifecycle.mjs';
import { publicRoutes } from './seo.mjs';
import { activeTrader } from './operations-common.mjs';

export async function createApp(db, config, services = {}) {
  const app = express();
  const payments = services.payments || paymentService(config);
  const mailer=services.mailer||mailService(config);
  app.locals.services={payments,mailer,config};
  const auth = authTools(db,config);
  const uploadDir = resolve(config.dataDir,'uploads');
  await mkdir(uploadDir,{recursive:true});
  app.disable('x-powered-by');
  app.use((req,res,next)=>{const started=Date.now();req.requestId=randomUUID();res.setHeader('X-Request-Id',req.requestId);res.on('finish',()=>{if(config.loggingEnabled)(services.log||console.log)(JSON.stringify({request_id:req.requestId,method:req.method,path:req.originalUrl.split('?')[0].slice(0,240),status:res.statusCode,duration_ms:Date.now()-started}));});next();});
  if(config.trustProxy) app.set('trust proxy',config.trustProxy);
  app.use(helmet({ strictTransportSecurity:config.production?{maxAge:31536000,includeSubDomains:false}:false, contentSecurityPolicy:{ directives:{
    defaultSrc:["'self'"], scriptSrc:["'self'"], styleSrc:["'self'"], imgSrc:["'self'",'https:','data:'],
    connectSrc:["'self'"], fontSrc:["'self'"], objectSrc:["'none'"], frameAncestors:["'none'"],
    upgradeInsecureRequests:config.production?[]:null,
  } } }));
  app.use(express.json({limit:'64kb'}));
  app.use(cookieParser());
  app.use('/uploads',express.static(uploadDir,{dotfiles:'deny',index:false,maxAge:'1d',setHeaders:(res)=>{
    res.setHeader('Content-Type','image/webp'); res.setHeader('Content-Security-Policy',"default-src 'none'");
  }}));
  app.use('/legacy-assets',express.static(resolve('public/legacy-assets'),{dotfiles:'deny',index:false}));
  app.use('/api',(_req,res,next)=>{res.setHeader('Cache-Control','no-store');next();});
  app.use('/api',rateLimit({windowMs:60000,limit:200,standardHeaders:'draft-8',legacyHeaders:false,message:{message:'Terlalu banyak permintaan. Coba lagi sebentar.'}}));
  app.use('/api',auth.identify,auth.guard);
  const api=express.Router();
  const requireUser=auth.require;
  const uuid=(value)=>z.uuid().parse(value);
  const authLimit=rateLimit({windowMs:15*60000,limit:20,standardHeaders:'draft-8',legacyHeaders:false,message:{message:'Terlalu banyak percobaan login. Coba lagi nanti.'}});
  api.get('/health',async(_req,res)=>{ await db.query('SELECT 1'); res.json({status:'ok',database:'postgresql',paymentsConfigured:payments.configured}); });
  api.get('/health/live',(_req,res)=>res.json({status:'ok'}));
  api.get('/public/config',(_req,res)=>res.json({operator:config.operatorName||'Looply',support_email:config.supportEmail||'',country:'ID',delivery_model:'pickup',courier_enabled:false,mail_configured:mailer.configured,payments_configured:payments.configured,refunds_enabled:Boolean(config.refundsEnabled&&payments.configured),payouts_enabled:false,legal_approved:Boolean(config.legalApproved),analytics_enabled:Boolean(config.analyticsEnabled&&config.legalApproved)}));
  api.get('/auth/session',(req,res)=>{res.setHeader('Cache-Control','no-store');res.json({user:req.user?{...publicUser(req.user),email:req.user.email}:null,csrf:req.csrf||null});});
  api.post('/auth/register',authLimit,async(req,res)=>{
    const input=registerSchema.parse(req.body);
    const hashed=await passwordHash(input.password);
    const session=await db.transaction(async(tx)=>{
      const user=await one(tx,'INSERT INTO users(name,username,email,password) VALUES($1,$2,$3,$4) RETURNING *',[input.name,input.username,input.email,hashed]);
      if(mailer.configured)await queueAccountMail(tx,config,user,'verify');
      return auth.create(req,res,user,tx);
    });
    res.status(201).json(session);
  });
  api.post('/auth/login',authLimit,async(req,res)=>{
    const input=loginSchema.parse(req.body);
    const user=await one(db,'SELECT * FROM users WHERE LOWER(email)=$1 AND deleted_at IS NULL',[input.email]);
    // Always perform bcrypt work to avoid a cheap account-existence timing signal.
    const hash=user?.password || '$2b$12$9X/Z/qRV8ddOdylPPOIk3uNlcaNErpoZ17PX2TwPUusPBFLUUW/vm';
    const valid=await checkPassword(input.password,hash);
    must(user&&valid,401,'Email atau password salah.');
    const session=await db.transaction(async tx=>{const fresh=await one(tx,'SELECT * FROM users WHERE id=$1 AND deleted_at IS NULL FOR UPDATE',[user.id]);must(fresh&&fresh.password===user.password,401,'Sesi berubah. Masuk kembali.');await consumeMfa(tx,config,fresh,input.otp);return auth.create(req,res,fresh,tx);});res.json(session);
  });
  api.post('/auth/logout',async(req,res)=>{await auth.logout(req,res);res.json({user:null,csrf:null});});
  discoveryRoutes(api,db,requireUser);
  identityRoutes(api,db,config,auth,mailer);
  communityRoutes(api,db,config,auth,mailer);
  fulfillmentRoutes(api,db,config,auth,payments);
  accountToolRoutes(api,db,config,auth);
  dataLifecycleRoutes(api,db,config,auth);
  accountRoutes(api,db,auth,config);
  api.get('/categories',(_req,res)=>res.json(categories));
  api.get('/listings',async(req,res)=>{
    const input=z.object({search:z.string().max(150).default(''),category:z.enum(categories).optional(),condition:z.enum(['Baru','Bekas']).optional(),type:z.enum(['Jual','Tukar','Jual & Tukar']).optional(),
      min:z.coerce.number().min(0).optional(),max:z.coerce.number().min(0).optional(),sort:z.enum(['newest','price_low','price_high']).default('newest'),page:z.coerce.number().int().min(1).max(100000).default(1),limit:z.coerce.number().int().min(1).max(24).default(12)}).parse(req.query);
    const args=[req.user?.id||0];let where=" WHERE i.status='Tersedia' AND i.hidden_at IS NULL AND EXISTS(SELECT 1 FROM users owner WHERE owner.id=i.user_id AND owner.deleted_at IS NULL AND owner.suspended_at IS NULL)";
    const add=(sql,value)=>{args.push(value);where+=' AND '+sql.replace('?',`$${args.length}`);};
    if(input.search)add("(i.title ILIKE ? ESCAPE '\\' OR i.description ILIKE ? ESCAPE '\\')",`%${input.search.replace(/[\\%_]/g,'\\$&')}%`);
    // A search term is reused in both columns; no raw query fragments come from users.
    if(input.search)where=where.replace(/i.description ILIKE \?/,`i.description ILIKE $${args.length}`);
    if(input.category)add('i.category=?',input.category);
    if(input.condition)add('i.condition_status=?',input.condition);
    if(input.type)add('i.listing_type=?',input.type);
    if(input.min!==undefined)add('i.price>=?',input.min);
    if(input.max!==undefined)add('i.price<=?',input.max);
    const sort={newest:'i.created_at DESC,i.id DESC',price_low:'i.price ASC,i.id DESC',price_high:'i.price DESC,i.id DESC'}[input.sort];
    const total=await one(db,`SELECT COUNT(*)::int AS total FROM items i ${where.replace(/\$(\d+)/g,(_,n)=>`$${Number(n)-1}`)}`,args.slice(1));
    const listings=await rows(db,itemSelect+where+` ORDER BY ${sort} LIMIT $${args.length+1} OFFSET $${args.length+2}`,[...args,input.limit,(input.page-1)*input.limit]);
    res.json({items:listings,total:total.total,page:input.page,pages:Math.ceil(total.total/input.limit)});
  });
  api.get('/listings/:id',async(req,res)=>{
    const item=await one(db,itemSelect+' WHERE i.id=$2 AND (i.user_id=$1 OR (i.status NOT IN (\'Draft\',\'Diarsipkan\') AND i.hidden_at IS NULL AND u.deleted_at IS NULL AND u.suspended_at IS NULL) OR EXISTS(SELECT 1 FROM orders x WHERE (x.item_id=i.id OR x.offered_item_id=i.id) AND (x.buyer_id=$1 OR x.seller_id=$1)))',[req.user?.id||0,id.parse(req.params.id)]);
    must(item,404,'Barang tidak ditemukan.');res.json(item);
  });
  const verifyImages=async(tx,userId,images,existing=[])=>{
    for(const path of images){
      must(existing.includes(path)||await one(tx,'SELECT path FROM uploads WHERE path=$1 AND user_id=$2 FOR SHARE',[path,userId]),403,'Gunakan foto yang kamu unggah sendiri.');
    }
  };
  api.post('/listings',requireUser,async(req,res)=>{activeTrader(req);
    const input=listingSchema.parse(req.body);
    const item=await db.transaction(async(tx)=>{
      await verifyImages(tx,req.user.id,input.images);
      await activeUsers(tx,[req.user.id]);
      return one(tx,`INSERT INTO items(user_id,title,description,price,category,condition_status,listing_type,status,image,images,brand,size,subcategory,audience,style)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11,$12,$13,$14,$15) RETURNING *`,[req.user.id,input.title,input.description,input.price,input.category,input.condition_status,input.listing_type,input.status,input.images[0],JSON.stringify(input.images),input.brand,input.size,input.subcategory,input.audience,input.style]);
    });res.status(201).json(item);
  });
  api.patch('/listings/:id',requireUser,async(req,res)=>{activeTrader(req);
    const input=listingSchema.parse(req.body);
    const item=await db.transaction(async(tx)=>{
      const [existing]=await lockItems(tx,[id.parse(req.params.id)]);
      must(existing.user_id===req.user.id,403,'Barang ini bukan milikmu.');
      must(['Tersedia','Draft'].includes(existing.status),409,'Barang yang sedang diproses tidak bisa diedit.');
      await verifyImages(tx,req.user.id,input.images,existing.images);
      return one(tx,`UPDATE items SET title=$2,description=$3,price=$4,category=$5,condition_status=$6,listing_type=$7,status=$8,image=$9,images=$10::jsonb,brand=$11,size=$12,subcategory=$13,audience=$14,style=$15,updated_at=NOW() WHERE id=$1 RETURNING *`,
        [existing.id,input.title,input.description,input.price,input.category,input.condition_status,input.listing_type,input.status,input.images[0],JSON.stringify(input.images),input.brand,input.size,input.subcategory,input.audience,input.style]);
    });res.json(item);
  });
  api.delete('/listings/:id',requireUser,async(req,res)=>{
    await db.transaction(async(tx)=>{
      const [item]=await lockItems(tx,[id.parse(req.params.id)]);
      must(item.user_id===req.user.id,403,'Barang ini bukan milikmu.');
      must(['Tersedia','Draft'].includes(item.status),409,'Barang yang sedang diproses tidak bisa diarsipkan.');
      await tx.query("UPDATE items SET status='Diarsipkan',updated_at=NOW() WHERE id=$1",[item.id]);
      await tx.query("UPDATE offers SET status='cancelled',updated_at=NOW() WHERE status='pending' AND (requested_item_id=$1 OR offered_item_id=$1)",[item.id]);
    });res.json({archived:true});
  });
  for(const kind of ['likes','saves']){
    api.put(`/listings/:id/${kind}`,requireUser,async(req,res)=>{
      const item=await one(db,"SELECT i.id FROM items i JOIN users u ON u.id=i.user_id WHERE i.id=$1 AND i.status NOT IN ('Draft','Diarsipkan') AND i.hidden_at IS NULL AND u.deleted_at IS NULL AND u.suspended_at IS NULL",[id.parse(req.params.id)]);
      must(item,404,'Barang tidak ditemukan.');
      await db.query(`INSERT INTO ${kind}(user_id,item_id) VALUES($1,$2) ON CONFLICT DO NOTHING`,[req.user.id,item.id]);res.json({active:true});
    });
    api.delete(`/listings/:id/${kind}`,requireUser,async(req,res)=>{
      await db.query(`DELETE FROM ${kind} WHERE user_id=$1 AND item_id=$2`,[req.user.id,id.parse(req.params.id)]);res.json({active:false});
    });
  }
  api.get('/me/listings',requireUser,async(req,res)=>res.json(await rows(db,itemSelect+' WHERE i.user_id=$1 ORDER BY i.created_at DESC,i.id DESC LIMIT 100',[req.user.id])));
  api.get('/me/saved',requireUser,async(req,res)=>res.json([...(await rows(db,itemSelect+" WHERE i.status NOT IN ('Draft','Diarsipkan') AND i.hidden_at IS NULL AND u.deleted_at IS NULL AND u.suspended_at IS NULL AND EXISTS(SELECT 1 FROM saves s WHERE s.user_id=$1 AND s.item_id=i.id) ORDER BY i.created_at DESC LIMIT 100",[req.user.id])),...(await rows(db,demoSelect+' WHERE EXISTS(SELECT 1 FROM discovery_saves x WHERE x.user_id=$1 AND x.item_slug=i.slug) ORDER BY i.featured_rank LIMIT 100',[req.user.id]))]));
  api.get('/users/:id',async(req,res)=>{
    const user=await one(db,'SELECT id,name,username,bio,avatar,location,is_verified,created_at FROM users WHERE id=$1 AND deleted_at IS NULL AND suspended_at IS NULL',[id.parse(req.params.id)]);
    must(user,404,'Profil tidak ditemukan.');
    const items=await rows(db,itemSelect+" WHERE i.user_id=$2 AND i.status='Tersedia' AND i.hidden_at IS NULL ORDER BY i.created_at DESC LIMIT 100",[req.user?.id||0,user.id]);
    const history=await one(db,"SELECT COUNT(*)::int AS completed FROM orders WHERE status='completed' AND (seller_id=$1 OR buyer_id=$1)",[user.id]);
    res.json({...user,items,completed_transactions:history.completed});
  });
  api.patch('/me/profile',requireUser,async(req,res)=>{
    const input=z.object({name:z.string().trim().min(2).max(100),username:z.string().toLowerCase().regex(/^[a-z0-9_]{3,40}$/),bio:z.string().trim().max(500),location:z.string().trim().max(100).optional(),avatar:z.string().regex(/^\/uploads\/[a-f0-9-]{36}\.webp$/).nullable().optional()}).parse(req.body);
    const user=await db.transaction(async tx=>{if(input.avatar)await verifyImages(tx,req.user.id,[input.avatar]);return one(tx,'UPDATE users SET name=$2,username=$3,bio=$4,avatar=$5,location=$6 WHERE id=$1 RETURNING *',[req.user.id,input.name,input.username,input.bio,input.avatar===undefined?req.user.avatar:input.avatar,input.location??req.user.location]);});
    res.json({...publicUser(user),email:user.email});
  });
  const uploader=multer({storage:multer.memoryStorage(),limits:{fileSize:5*1024*1024,files:4,fields:0},fileFilter:(_req,file,cb)=>cb(null,['image/jpeg','image/png','image/webp'].includes(file.mimetype))});
  const uploadLimit=rateLimit({windowMs:10*60000,limit:20,keyGenerator:req=>String(req.user.id),standardHeaders:'draft-8',legacyHeaders:false,message:{message:'Batas unggahan tercapai. Coba lagi dalam 10 menit.'}});
  api.post('/uploads',requireUser,uploadLimit,uploader.array('images',4),async(req,res)=>{
    must(req.files?.length,400,'Pilih foto JPG, PNG, atau WebP (maksimal 5 MB).');
    const paths=[];
    try{
      for(const file of req.files){
        const image=sharp(file.buffer,{limitInputPixels:20000000,failOn:'error'});
        const metadata=await image.metadata();
        must(['jpeg','png','webp'].includes(metadata.format)&&!metadata.pages,400,'Foto tidak valid atau animasi tidak didukung.');
        const path=`/uploads/${randomUUID()}.webp`;
        const output=await image.rotate().resize(1600,1600,{fit:'inside',withoutEnlargement:true}).webp({quality:85}).toBuffer();
        await writeFile(resolve(uploadDir,path.split('/').at(-1)),output,{flag:'wx'});paths.push(path);
      }
      await db.transaction(async(tx)=>{for(const path of paths)await tx.query('INSERT INTO uploads(path,user_id) VALUES($1,$2)',[path,req.user.id]);});
      res.status(201).json({paths});
    }catch(error){await Promise.all(paths.map(path=>unlink(resolve(uploadDir,path.split('/').at(-1))).catch(()=>{})));throw error.status?error:problem(400,'Foto gagal dibaca. Gunakan JPG, PNG, atau WebP yang valid.');}
  });
  const offerSelect=`SELECT o.*,a.title AS offered_title,a.image AS offered_image,b.title AS requested_title,b.image AS requested_image,
    u.name AS offerer_name,v.name AS recipient_name,(SELECT id FROM orders x WHERE x.offer_id=o.id) AS order_id
    FROM offers o JOIN items a ON a.id=o.offered_item_id JOIN items b ON b.id=o.requested_item_id JOIN users u ON u.id=o.offerer_id JOIN users v ON v.id=o.recipient_id`;
  api.get('/offers',requireUser,async(req,res)=>res.json(await rows(db,offerSelect+' WHERE o.offerer_id=$1 OR o.recipient_id=$1 ORDER BY o.created_at DESC LIMIT 100',[req.user.id])));
  api.post('/offers',requireUser,async(req,res)=>res.status(201).json(await createOffer(db,req.user.id,offerSchema.parse(req.body))));
  api.post('/offers/:id/:action',requireUser,async(req,res)=>{
    const action=z.enum(['accept','reject','cancel']).parse(req.params.action);
    res.json(await actOnOffer(db,req.user.id,uuid(req.params.id),action,payments.configured));
  });
  const orderSelect=`SELECT o.*,a.title AS item_title,a.image AS item_image,b.title AS offered_title,b.image AS offered_image,u.name AS buyer_name,v.name AS seller_name
    FROM orders o JOIN items a ON a.id=o.item_id LEFT JOIN items b ON b.id=o.offered_item_id JOIN users u ON u.id=o.buyer_id JOIN users v ON v.id=o.seller_id`;
  const safeOrder=(order,userId)=>order.buyer_id===userId?order:{...order,payment_token:undefined,payment_url:undefined};
  api.get('/orders',requireUser,async(req,res)=>res.json((await rows(db,orderSelect+' WHERE o.buyer_id=$1 OR o.seller_id=$1 ORDER BY o.created_at DESC LIMIT 100',[req.user.id])).map(o=>safeOrder(o,req.user.id))));
  api.get('/orders/:id',requireUser,async(req,res)=>{
    const order=await one(db,orderSelect+' WHERE o.id=$1 AND (o.buyer_id=$2 OR o.seller_id=$2)',[uuid(req.params.id),req.user.id]);
    must(order,404,'Transaksi tidak ditemukan.');order.active_dispute_id=(await one(db,"SELECT id FROM disputes WHERE order_id=$1 AND status IN ('open','investigating')",[order.id]))?.id||null;res.setHeader('Cache-Control','no-store');res.json(safeOrder(order,req.user.id));
  });
  api.post('/checkout',requireUser,async(req,res)=>res.status(201).json(await checkout(db,req.user.id,id.parse(req.body.item_id),payments.configured,{quoteId:req.body.quote_id?uuid(req.body.quote_id):undefined})));
  api.post('/orders/:id/confirm',requireUser,async(req,res)=>res.json(safeOrder(await actOnOrder(db,req.user.id,uuid(req.params.id),'confirm'),req.user.id)));
  api.post('/orders/:id/cancel',requireUser,async(req,res)=>res.json(safeOrder(await actOnOrder(db,req.user.id,uuid(req.params.id),'cancel'),req.user.id)));
  api.post('/orders/:id/payment',requireUser,async(req,res)=>{
    const orderId=uuid(req.params.id);
    must(payments.configured,503,'Pembayaran belum dikonfigurasi. Tidak ada pembayaran yang diproses.');
    const order=await db.transaction(async(tx)=>{
      const current=await one(tx,'SELECT * FROM orders WHERE id=$1 FOR UPDATE',[orderId]);
      must(current,404,'Transaksi tidak ditemukan.');must(current.buyer_id===req.user.id,403,'Hanya pembeli dapat membuka pembayaran.');
      must(current.status==='awaiting_payment',409,'Transaksi tidak menunggu pembayaran.');
      if(current.payment_url)return current;
      must(!current.payment_creating&&!current.payment_started_at,409,'Permintaan sudah dikirim ke provider. Periksa status pembayaran; jangan membuat pembayaran ganda.');
      return one(tx,"UPDATE orders SET payment_creating=TRUE,payment_started_at=NOW(),payment_status='pending',updated_at=NOW() WHERE id=$1 RETURNING *",[orderId]);
    });
    if(order.payment_url)return res.json({url:order.payment_url});
    try{
      const payment=await payments.create(order,req.user);
      await db.query('UPDATE orders SET payment_url=$2,payment_token=$3,payment_creating=FALSE,updated_at=NOW() WHERE id=$1',[orderId,payment.url,payment.token]);
      res.json({url:payment.url});
    }catch(error){await db.query('UPDATE orders SET payment_creating=FALSE,payment_started_at=CASE WHEN $2 THEN NULL ELSE payment_started_at END,updated_at=NOW() WHERE id=$1',[orderId,error.paymentRejected===true]);throw error;}
  });
  api.post('/orders/:id/payment-status',requireUser,async(req,res)=>{
    const order=await one(db,'SELECT * FROM orders WHERE id=$1',[uuid(req.params.id)]);
    must(order&&[order.buyer_id,order.seller_id].includes(req.user.id),404,'Transaksi tidak ditemukan.');
    must(order.payment_started_at,409,'Pembayaran belum dikirim ke provider.');
    const status=await payments.status(order.id);
    must(status.order_id===order.id,400,'Order provider tidak cocok.');
    res.json(safeOrder(await applyPayment(db,status),req.user.id));
  });
  api.post('/payments/webhook',async(req,res)=>{
    payments.verify(req.body);uuid(req.body.order_id);
    // Retrieve current status from the provider; never trust a browser's claimed status.
    const status=await payments.status(req.body.order_id);
    must(status.order_id===req.body.order_id,400,'Order provider tidak cocok.');
    await applyPayment(db,status);res.json({received:true});
  });
  app.use('/api',api);
  app.use('/api',(_req,res)=>res.status(404).json({message:'Endpoint tidak ditemukan.'}));
  const dist=resolve('dist');
  try{
    await stat(resolve(dist,'index.html'));
    // Compress public build files only; private APIs retain their existing policy.
    app.use(compression());
    publicRoutes(app,db,config);
    app.use(express.static(dist,{index:false,dotfiles:'deny',maxAge:'1d',setHeaders:(res,path)=>{
      if(/[/\\]assets[/\\]/.test(path))res.setHeader('Cache-Control','public,max-age=31536000,immutable');
      else if(path.endsWith('.html'))res.setHeader('Cache-Control','no-cache');
    }}));
    app.get('/{*path}',(_req,res)=>{res.setHeader('Cache-Control','no-cache');res.sendFile(resolve(dist,'index.html'));});
  }catch{app.get('/',(_req,res)=>res.json({message:'API Looply aktif. Jalankan npm run dev untuk frontend.'}));}
  app.use((error,_req,res,_next)=>{
    if(error instanceof ZodError)return res.status(400).json({message:'Periksa kembali isianmu.',fields:Object.fromEntries(error.issues.map(i=>[i.path.join('.'),i.message]))});
    if(error.code==='23505'){
      const field=String(error.constraint).includes('username')?'username':String(error.constraint).includes('email')?'email':null;
      return res.status(409).json({message:field?'Periksa kembali isianmu.':'Data ini sudah ada.',fields:field?{[field]:field==='email'?'Email ini sudah terdaftar. Login atau gunakan email lain.':'Username ini sudah dipakai. Pilih username lain.'}:{}});
    }
    if(error instanceof multer.MulterError)return res.status(400).json({message:'Maksimal 4 foto, masing-masing 5 MB.'});
    const status=error.status||500;
    if(status>=500&&!error.status)console.error('API error:',error.code||error.name);
    res.status(status).json({message:error.status?error.message:'Terjadi kesalahan server. Coba lagi nanti.',fields:error.fields,request_id:_req.requestId});
  });
  return app;
}
