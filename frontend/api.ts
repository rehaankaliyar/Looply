let csrf:string|null=null;
export class ApiError extends Error {
  constructor(message:string,public status:number,public fields:Record<string,string>={}){super(message);}
}
export function setCsrf(value:string|null){csrf=value;}
export async function api<T>(path:string,options:RequestInit={}):Promise<T>{
  const headers=new Headers(options.headers);
  headers.set('X-Requested-With','Looply');
  if(csrf)headers.set('X-CSRF-Token',csrf);
  if(options.body && !(options.body instanceof FormData))headers.set('Content-Type','application/json');
  let response:Response;
  try{response=await fetch('/api'+path,{...options,headers,credentials:'same-origin'});}
  catch{throw new ApiError('Tidak dapat terhubung ke server. Periksa koneksimu dan coba lagi.',0);}
  const data=await response.json().catch(()=>({message:response.status>=500?'Layanan Looply sedang tidak tersedia. Coba lagi sebentar.':'Permintaan tidak dapat diproses. Muat ulang halaman dan coba lagi.'}));
  if(!response.ok)throw new ApiError(data.message||'Permintaan gagal.',response.status,data.fields);
  return data;
}
export const json=(value:unknown)=>JSON.stringify(value);
