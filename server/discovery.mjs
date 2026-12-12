import { z } from 'zod';
import { one,rows } from './db.mjs';
import { must,categories } from './validation.mjs';

// Examples live in separate tables and can never acquire a real listing ID.
export const demoSelect=`SELECT 'demo-'||i.slug AS id,'demo-'||s.slug AS user_id,i.*,
 s.name AS seller_name,s.username AS seller_username,s.avatar AS seller_avatar,
 FALSE AS seller_verified,TRUE AS is_demo,'Tersedia' AS status,
 (SELECT COUNT(*)::int FROM discovery_likes l WHERE l.item_slug=i.slug) AS likes_count,
 EXISTS(SELECT 1 FROM discovery_likes l WHERE l.item_slug=i.slug AND l.user_id=$1) AS liked,
 EXISTS(SELECT 1 FROM discovery_saves l WHERE l.item_slug=i.slug AND l.user_id=$1) AS saved
 FROM discovery_items i JOIN discovery_sellers s ON s.slug=i.seller_slug`;

const fields=['id','user_id','title','description','price','category','condition_status','listing_type','image','images','brand','size','subcategory','audience','style','created_at','seller_name','seller_username','seller_avatar','seller_verified','is_demo','status','likes_count','liked','saved','featured_rank','collection'];
const real=`SELECT i.id::text AS id,i.user_id::text AS user_id,i.title,i.description,i.price,i.category,i.condition_status,i.listing_type,i.image,i.images,i.brand,i.size,i.subcategory,i.audience,i.style,i.created_at,u.name AS seller_name,u.username AS seller_username,u.avatar AS seller_avatar,u.is_verified AS seller_verified,FALSE AS is_demo,i.status,
 (SELECT COUNT(*)::int FROM likes l WHERE l.item_id=i.id) AS likes_count,
 EXISTS(SELECT 1 FROM likes l WHERE l.item_id=i.id AND l.user_id=$1) AS liked,
 EXISTS(SELECT 1 FROM saves l WHERE l.item_id=i.id AND l.user_id=$1) AS saved,
 0 AS featured_rank,''::varchar AS collection FROM items i JOIN users u ON u.id=i.user_id WHERE i.status='Tersedia' AND i.hidden_at IS NULL AND u.deleted_at IS NULL AND u.suspended_at IS NULL`;
const combined=`WITH demo AS (${demoSelect}),browse AS (${real} UNION ALL SELECT ${fields.join(',')} FROM demo) `;

export function discoveryRoutes(api,db,requireUser){
 api.get('/discovery/catalog',async(req,res)=>{
  const p=z.object({search:z.string().max(150).default(''),category:z.enum(categories).optional(),subcategory:z.string().max(40).optional(),audience:z.enum(['Women','Men','Kids','Unisex']).optional(),style:z.string().max(40).optional(),collection:z.string().max(40).optional(),condition:z.enum(['Baru','Bekas']).optional(),type:z.enum(['Jual','Tukar','Jual & Tukar']).optional(),swap:z.enum(['1']).optional(),min:z.coerce.number().min(0).optional(),max:z.coerce.number().min(0).optional(),sort:z.enum(['newest','price_low','price_high','curated']).default('newest'),page:z.coerce.number().int().min(1).max(100000).default(1),limit:z.coerce.number().int().min(1).max(24).default(16)}).parse(req.query);
  const args=[req.user?.id||0];let where=' WHERE TRUE';
  const add=(sql,value)=>{args.push(value);where+=' AND '+sql.replaceAll('?',`$${args.length}`);};
  let searchRank='';
  if(p.search){
   args.push('%'+p.search.replace(/[\\%_]/g,'\\$&')+'%');const literal='$'+args.length;
   const words=p.search.match(/[\p{L}\p{N}]+/gu)||[];
   if(words.length){args.push(words.map(w=>w+':*').join(' & '));const query='$'+args.length;searchRank=`ts_rank_cd(to_tsvector('simple',title||' '||description||' '||brand),to_tsquery('simple',${query}))`;where+=` AND (to_tsvector('simple',title||' '||description||' '||brand) @@ to_tsquery('simple',${query}) OR title ILIKE ${literal} ESCAPE '\\' OR description ILIKE ${literal} ESCAPE '\\' OR brand ILIKE ${literal} ESCAPE '\\' OR seller_username ILIKE ${literal} ESCAPE '\\')`;}
   else where+=` AND (title ILIKE ${literal} ESCAPE '\\' OR description ILIKE ${literal} ESCAPE '\\')`;
  }
  for(const [key,column] of Object.entries({category:'category',subcategory:'subcategory',audience:'audience',style:'style',condition:'condition_status',type:'listing_type'}))if(p[key])add(column+'=?',p[key]);
  if(p.collection)add('(collection=? OR EXISTS(SELECT 1 FROM collection_items ci JOIN collections c ON c.id=ci.collection_id WHERE ci.item_id::text=browse.id AND (c.name=? OR c.slug=?)))',p.collection);
  if(p.swap)where+=" AND listing_type<>'Jual'";
  if(p.min!==undefined)add('price>=?',p.min);if(p.max!==undefined)add('price<=?',p.max);
  const total=await one(db,combined+'SELECT COUNT(*)::int AS total FROM browse'+where,args);
  const sort=p.search&&searchRank&&p.sort==='newest'?`is_demo ASC,${searchRank} DESC,created_at DESC,id DESC`:{newest:'is_demo ASC,created_at DESC,id DESC',curated:'is_demo ASC,featured_rank ASC,id ASC',price_low:'price ASC,id ASC',price_high:'price DESC,id ASC'}[p.sort];
  const items=await rows(db,combined+'SELECT * FROM browse'+where+` ORDER BY ${sort} LIMIT $${args.length+1} OFFSET $${args.length+2}`,[...args,p.limit,(p.page-1)*p.limit]);
  res.json({items,total:total.total,page:p.page,pages:Math.ceil(total.total/p.limit)});
 });
 api.get('/discovery/items/:slug',async(req,res)=>{const item=await one(db,demoSelect+' WHERE i.slug=$2',[req.user?.id||0,req.params.slug]);must(item,404,'Barang tidak ditemukan.');res.json(item);});
 api.get('/discovery/sellers',async(req,res)=>{
  const sellers=await rows(db,"SELECT u.id,u.name,u.username,u.bio,u.avatar,u.location,FALSE AS is_demo,COUNT(i.id)::int AS available_count FROM users u JOIN items i ON i.user_id=u.id WHERE u.deleted_at IS NULL AND u.suspended_at IS NULL AND i.hidden_at IS NULL AND i.status='Tersedia' GROUP BY u.id ORDER BY MAX(i.created_at) DESC,u.id DESC LIMIT 6");
  for(const seller of sellers)seller.items=await rows(db,`SELECT i.id,i.user_id,i.title,i.image FROM items i WHERE user_id=$1 AND status='Tersedia' AND hidden_at IS NULL ORDER BY created_at DESC,id DESC LIMIT 3`,[seller.id]);
  const examples=await rows(db,'SELECT *,TRUE AS is_demo FROM discovery_sellers ORDER BY slug LIMIT $1',[6-sellers.length]);
  for(const seller of examples){seller.id='demo-'+seller.slug;seller.items=await rows(db,demoSelect+' WHERE i.seller_slug=$2 ORDER BY i.featured_rank LIMIT 3',[req.user?.id||0,seller.slug]);sellers.push(seller);}
  res.json(sellers);
 });
 api.get('/discovery/sellers/:slug',async(req,res)=>{const seller=await one(db,'SELECT *,TRUE AS is_demo FROM discovery_sellers WHERE slug=$1',[req.params.slug]);must(seller,404,'Profil tidak ditemukan.');res.json({...seller,id:'demo-'+seller.slug,items:await rows(db,demoSelect+' WHERE i.seller_slug=$2 ORDER BY i.featured_rank',[req.user?.id||0,seller.slug])});});
 for(const kind of ['likes','saves']){
  api.put(`/discovery/items/:slug/${kind}`,requireUser,async(req,res)=>{must(await one(db,'SELECT slug FROM discovery_items WHERE slug=$1',[req.params.slug]),404,'Barang tidak ditemukan.');await db.query(`INSERT INTO discovery_${kind}(user_id,item_slug) VALUES($1,$2) ON CONFLICT DO NOTHING`,[req.user.id,req.params.slug]);res.json({active:true});});
  api.delete(`/discovery/items/:slug/${kind}`,requireUser,async(req,res)=>{await db.query(`DELETE FROM discovery_${kind} WHERE user_id=$1 AND item_slug=$2`,[req.user.id,req.params.slug]);res.json({active:false});});
 }
}
