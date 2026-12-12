let csrf:string|null=null;
export class ApiError extends Error {
  constructor(message:string,public status:number,public fields:Record<string,string>={},public requestId?:string){super(message);}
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
  if(!response.ok)throw new ApiError(data.message||'Permintaan gagal.',response.status,data.fields,data.request_id);
  return data;
}
export const json=(value:unknown)=>JSON.stringify(value);
export async function exportPersonalData(body:unknown){const response=await fetch('/api/me/export',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-Requested-With':'Looply',...(csrf?{'X-CSRF-Token':csrf}:{})},body:json(body)});if(!response.ok){const error=await response.json();throw new ApiError(error.message||'Ekspor gagal.',response.status,error.fields);}const blob=await response.blob();let complete=false;try{const last=JSON.parse((await blob.slice(-2048).text()).trim().split('\n').at(-1)||'{}');complete=last.type==='end'&&last.complete===true;}catch{}if(!complete)throw new ApiError('Ekspor belum lengkap. Coba lagi atau hubungi dukungan.',502);const url=URL.createObjectURL(blob),anchor=document.createElement('a');anchor.href=url;anchor.download='looply-data.ndjson';anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return {downloaded:true};}
