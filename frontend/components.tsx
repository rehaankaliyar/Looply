import { useEffect,useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart,Bookmark,ArrowRight,ArrowsLeftRight,Infinity as InfinityIcon } from '@phosphor-icons/react';
import { api,ApiError } from './api';
import { useAuth } from './auth-context';
import { money,type Item } from './types';
export function Brand(){return <Link to="/" className="brand" aria-label="Looply Home"><InfinityIcon size={34} weight="bold" aria-hidden="true"/><span>Looply</span></Link>;}
export function Loading(){return <p className="empty" role="status">Memuat...</p>;}
export function ErrorNotice({message}:{message:string}){return message?<p className="error" role="alert">{message}</p>:null;}
export function useData<T>(path:string){
  const [data,setData]=useState<T|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(true),[version,setVersion]=useState(0);
  const {user}=useAuth();
  useEffect(()=>{
    const controller=new AbortController();setLoading(true);setError('');
    api<T>(path,{signal:controller.signal}).then(value=>{if(!controller.signal.aborted)setData(value);}).catch(error=>{if(!controller.signal.aborted)setError(error.message);}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
    return ()=>controller.abort();
  },[path,version,user?.id]);
  return {data,error,loading,reload:()=>setVersion(v=>v+1)};
}
export function ItemActions({item,showCount=false}:{item:Item;showCount?:boolean}){
  const {user}=useAuth();const [liked,setLiked]=useState(item.liked),[saved,setSaved]=useState(item.saved),[count,setCount]=useState(item.likes_count),[busy,setBusy]=useState(false),[error,setError]=useState('');
  useEffect(()=>{setLiked(item.liked);setSaved(item.saved);setCount(item.likes_count);},[item.id,item.liked,item.saved,item.likes_count]);
  async function toggle(kind:'likes'|'saves'){
    if(!user){setError('Login untuk menyukai atau menyimpan barang.');return;}
    const active=kind==='likes'?liked:saved;setBusy(true);setError('');
    try{await api(`/listings/${item.id}/${kind}`,{method:active?'DELETE':'PUT'});const current=await api<Item>(`/listings/${item.id}`);setLiked(current.liked);setSaved(current.saved);setCount(current.likes_count);}
    catch(error){setError((error as Error).message);}finally{setBusy(false);}
  }
  return <div className="item-actions"><button className="icon-button" type="button" aria-label={liked?'Batal suka':'Sukai barang'} aria-pressed={liked} disabled={busy} onClick={()=>void toggle('likes')}><Heart size={20} weight={liked?'fill':'regular'} aria-hidden="true"/></button>{showCount&&<small aria-live="polite">{count} suka</small>}<button className="icon-button" type="button" aria-label={saved?'Hapus dari simpanan':'Simpan barang'} aria-pressed={saved} disabled={busy} onClick={()=>void toggle('saves')}><Bookmark size={20} weight={saved?'fill':'regular'} aria-hidden="true"/></button>{error&&<span className="action-error" role="alert">{error} {!user&&<Link to="/login">Login</Link>}</span>}</div>;
}
export function ItemCard({item}:{item:Item}){return <article className="item-card"><Link to={`/items/${item.id}`} className="item-photo">{item.image?<img src={item.image} alt={item.title} loading="lazy" width="400" height="450"/>:<span>Foto belum tersedia</span>}</Link><div className="card-content"><div className="card-meta"><span>{item.condition_status} · {item.category}</span><span>{item.listing_type}</span></div><Link to={`/items/${item.id}`}><h3>{item.title}</h3></Link><div className="card-bottom"><strong>{money(item.price)}</strong><ItemActions item={item}/></div><Link className="seller" to={`/users/${item.user_id}`}>@{item.seller_username||item.seller_name}{item.seller_verified?' · Terverifikasi':''}</Link>{item.status!=='Tersedia'&&<p className="status">{item.status}</p>}</div></article>;}
export function ItemGrid({items,empty='Belum ada barang yang tersedia.'}:{items:Item[];empty?:string}){return items.length?<div className="item-grid">{items.map(item=><ItemCard key={item.id} item={item}/>)}</div>:<p className="empty">{empty}</p>;}
export function Avatar({user,size='large'}:{user:{name:string;avatar:string|null};size?:string}){return user.avatar?<img className={`avatar ${size}`} src={user.avatar} alt={`Foto profil ${user.name}`}/>:<span className={`avatar ${size}`} aria-hidden="true">{user.name.slice(0,1).toUpperCase()}</span>;}
export function Arrow(){return <ArrowRight size={18} aria-hidden="true"/>;}
export function SwapIcon(){return <ArrowsLeftRight size={22} aria-hidden="true"/>;}
export function fieldError(error:unknown){return error instanceof ApiError?error.fields:{};}
