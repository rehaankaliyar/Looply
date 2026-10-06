import { fileURLToPath } from 'node:url';
import { getConfig } from './config.mjs';
import { openDatabase } from './db.mjs';

export async function seedDiscovery(db){
 const sellers=[['ruang-ulang','Ruang Ulang','ruangulang','Pilihan vintage dengan detail yang masih layak dicintai.','Bandung','jacket'],['lemari-sore','Lemari Sore','lemarisore','Bahan nyaman, warna tenang, untuk rotasi sehari-hari.','Jakarta','knit'],['after-hours','After Hours','afterhours','Denim, sneakers, dan streetwear untuk dipakai lagi.','Surabaya','sneaker'],['second-story','Second Story','secondstory','Tas dan aksesori kecil dengan cerita panjang.','Yogyakarta','bag'],['slow-sunday','Slow Sunday','slowsunday','Potongan santai untuk akhir pekan yang pelan.','Bali','shirt'],['arsip-studio','Arsip Studio','arsipstudio','Potongan klasik dan koleksi yang menarik untuk ditukar.','Semarang','dress']];
 const products=[['jacket','Cotton chore jacket','Clothing','Unisex','Vintage','Vintage Finds',325000,'M'],['denim','Straight-leg washed denim','Clothing','Unisex','Streetwear','Weekend Rotation',280000,'28'],['bag','Vintage leather shoulder bag','Bags','Women','Vintage','Bags & Accessories',425000,'One size'],['shirt','Oversized cotton shirt','Clothing','Unisex','Everyday','Everyday Pieces',165000,'L'],['sneaker','Retro court sneakers','Shoes','Unisex','Streetwear','Streetwear',385000,'39'],['dress','Floral slip dress','Clothing','Women','Vintage','Vintage Finds',245000,'S'],['knit','Cable-knit sage cardigan','Clothing','Unisex','Everyday','Weekend Rotation',295000,'M'],['cap','Washed cotton cap','Accessories','Unisex','Streetwear','Streetwear',95000,'Adjustable']];
 await db.transaction(async tx=>{
  for(const [slug,name,username,bio,location,photo] of sellers)await tx.query(`INSERT INTO discovery_sellers(slug,name,username,bio,avatar,location) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(slug) DO UPDATE SET name=EXCLUDED.name,username=EXCLUDED.username,bio=EXCLUDED.bio,avatar=EXCLUDED.avatar,location=EXCLUDED.location`,[slug,name,username,bio,`/catalog/${photo}.webp`,location]);
  for(let n=0;n<24;n++){
   const [photo,title,subcategory,audience,style,collection,price,size]=products[n%8];
   const variation=Math.floor(n/8),slug=photo+'-'+(variation+1),type=['Jual & Tukar','Jual','Tukar'][n%3];
   const actualSize=variation===0?size:subcategory==='Clothing'?['S','M','L'][variation]:size;
   const name=title+(variation===1?' relaxed fit':variation===2?' archive edition':'');
   const values=[slug,sellers[n%6][0],name,`Contoh pilihan ${title.toLowerCase()} untuk eksplorasi Looply. Bahan dan potongan yang mudah dipadukan; ukuran ${actualSize}. Foto ilustrasi dan profil contoh, bukan barang milik penjual aktif. Item ini tidak dapat dibeli atau ditukar.`,price+variation*35000,'Fashion',n%7===0?'Baru':'Bekas',type,`/catalog/${photo}.webp`,JSON.stringify([`/catalog/${photo}.webp`]),variation===0?'Unbranded':variation===1?'Vintage label':'Independent label',actualSize,subcategory,n===10?'Kids':audience,style,collection,n+1,new Date(Date.UTC(2026,9,1,12,n)).toISOString()];
   await tx.query(`INSERT INTO discovery_items(slug,seller_slug,title,description,price,category,condition_status,listing_type,image,images,brand,size,subcategory,audience,style,collection,featured_rank,created_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11,$12,$13,$14,$15,$16,$17,$18) ON CONFLICT(slug) DO UPDATE SET title=EXCLUDED.title,description=EXCLUDED.description,price=EXCLUDED.price,images=EXCLUDED.images,image=EXCLUDED.image,brand=EXCLUDED.brand,size=EXCLUDED.size,subcategory=EXCLUDED.subcategory,audience=EXCLUDED.audience,style=EXCLUDED.style,collection=EXCLUDED.collection,featured_rank=EXCLUDED.featured_rank`,values);
  }
 });
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const db=await openDatabase(getConfig());try{await seedDiscovery(db);console.log('Seeded 24 example items and 6 discovery profiles. No users, sessions or transactions were created.');}finally{await db.close();}
}
