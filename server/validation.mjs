import { z } from 'zod';
export const categories = ['Fashion','Elektronik','Olahraga','Furnitur','Lainnya'];
export const rupiah = z.coerce.number().int().min(0).max(9999999999);
export const id = z.coerce.number().int().positive().max(2147483647);
export const passwordSchema=z.string().min(10,'Gunakan minimal 10 karakter.').max(72,'Password terlalu panjang.').refine(value=>Buffer.byteLength(value,'utf8')<=72,{message:'Maksimal 72 byte untuk password.'}).refine(value=>/[a-zA-Z]/.test(value)&&/[^a-zA-Z]/.test(value),{message:'Gabungkan huruf dengan angka atau simbol.'});
export const registerSchema = z.object({ name: z.string().trim().min(2,'Nama lengkap minimal 2 karakter.').max(100,'Nama maksimal 100 karakter.'), username: z.string().trim().toLowerCase().regex(/^[a-z0-9_]{3,40}$/,'Gunakan 3 sampai 40 huruf kecil, angka, atau underscore.'),
  email: z.email('Masukkan alamat email yang valid.').max(150).toLowerCase(), password: passwordSchema,
  confirm_password:z.string().min(1,'Ulangi password kamu.') }).refine(value=>value.password===value.confirm_password,{path:['confirm_password'],message:'Konfirmasi password belum cocok.'});
export const loginSchema = z.object({ email:z.email().max(150).toLowerCase(),password:z.string().min(1).max(72),otp:z.string().trim().max(30).optional() });
export const listingSchema = z.object({ title: z.string().trim().min(3).max(150), description: z.string().trim().min(10).max(5000),
  price: rupiah, category: z.enum(categories), condition_status: z.enum(['Baru','Bekas']), listing_type: z.enum(['Jual','Tukar','Jual & Tukar']),
  status: z.enum(['Draft','Tersedia']).default('Tersedia'),
  brand:z.string().trim().max(80).default(''),size:z.string().trim().max(40).default(''),
  subcategory:z.enum(['','Clothing','Shoes','Bags','Accessories']).default(''),audience:z.enum(['','Women','Men','Kids','Unisex']).default(''),style:z.enum(['','Vintage','Streetwear','Everyday']).default(''),
  images: z.array(z.string().max(500).refine((value) => /^\/uploads\/[a-f0-9-]{36}\.webp$/.test(value) || /^\/legacy-assets\/[\w.-]+$/.test(value) || /^https:\/\//.test(value))).min(1).max(4) })
  .refine((value)=>value.listing_type==='Tukar' || value.price>0,{path:['price'],message:'Harga jual harus lebih dari nol.'});
export const offerSchema = z.object({ requested_item_id: id, offered_item_id: id, cash_amount: rupiah.default(0), message: z.string().trim().max(1000).default('') });
export function problem(status, message) { const error = new Error(message); error.status = status; return error; }
export function must(value, status, message) { if (!value) throw problem(status, message); }
