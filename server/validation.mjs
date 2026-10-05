import { z } from 'zod';
export const categories = ['Fashion','Elektronik','Olahraga','Furnitur','Lainnya'];
export const rupiah = z.coerce.number().int().min(0).max(9999999999);
export const id = z.coerce.number().int().positive().max(2147483647);
export const registerSchema = z.object({ name: z.string().trim().min(2).max(100), username: z.string().trim().toLowerCase().regex(/^[a-z0-9_]{3,40}$/),
  email: z.email().max(150).toLowerCase(), password: z.string().min(10).max(72).refine(value=>Buffer.byteLength(value,'utf8')<=72,{message:'Password terlalu panjang. Gunakan password yang lebih pendek.'}) });
export const loginSchema = z.object({ email: z.email().max(150).toLowerCase(), password: z.string().min(1).max(72) });
export const listingSchema = z.object({ title: z.string().trim().min(3).max(150), description: z.string().trim().min(10).max(5000),
  price: rupiah, category: z.enum(categories), condition_status: z.enum(['Baru','Bekas']), listing_type: z.enum(['Jual','Tukar','Jual & Tukar']),
  status: z.enum(['Draft','Tersedia']).default('Tersedia'),
  images: z.array(z.string().max(500).refine((value) => /^\/uploads\/[a-f0-9-]{36}\.webp$/.test(value) || /^\/legacy-assets\/[\w.-]+$/.test(value) || /^https:\/\//.test(value))).min(1).max(4) })
  .refine((value)=>value.listing_type==='Tukar' || value.price>0,{path:['price'],message:'Harga jual harus lebih dari nol.'});
export const offerSchema = z.object({ requested_item_id: id, offered_item_id: id, cash_amount: rupiah.default(0), message: z.string().trim().max(1000).default('') });
export function problem(status, message) { const error = new Error(message); error.status = status; return error; }
export function must(value, status, message) { if (!value) throw problem(status, message); }
