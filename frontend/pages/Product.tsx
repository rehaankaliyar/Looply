import { useState } from 'react';
import { Link,useParams,useNavigate } from 'react-router-dom';
import { useAuth } from '../auth-context';
import { api,json } from '../api';
import { useData,Loading,ErrorNotice,ItemActions,ItemGrid,SwapIcon } from '../components';
import { money,type Item,type Catalog,type Offer } from '../types';

function OfferForm({item}:{item:Item}){
  const {data,loading,error}=useData<Item[]>('/me/listings');const [busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[failure,setFailure]=useState('');
  const available=data?.filter(i=>i.status==='Tersedia'&&i.id!==item.id)||[];
  return <section className="offer-form"><h2><SwapIcon/> Tawarkan barangmu</h2><p>Pilih barang milikmu. Tambahkan cash untuk penawaran Swap + Cash.</p><ErrorNotice message={error||failure}/>{notice?<p className="success" role="status">{notice} <Link to="/offers">Lihat penawaran</Link></p>:loading?<Loading/>:available.length?<form onSubmit={async(event)=>{
    event.preventDefault();const values=new FormData(event.currentTarget);setBusy(true);setFailure('');
    try{await api<Offer>('/offers',{method:'POST',body:json({requested_item_id:item.id,offered_item_id:Number(values.get('offered_item_id')),cash_amount:Number(values.get('cash_amount')),message:values.get('message')})});setNotice('Penawaran terkirim. Tunggu tanggapan pemilik barang.');}
    catch(error){setFailure((error as Error).message);}finally{setBusy(false);}
  }}><label>Barang yang kamu tawarkan<select name="offered_item_id" required><option value="">Pilih barang...</option>{available.map(i=><option key={i.id} value={i.id}>{i.title} · {money(i.price)}</option>)}</select></label><label>Tambahan cash (Rp)<input type="number" name="cash_amount" min="0" max="9999999999" step="1" defaultValue="0" required/><small>Isi 0 untuk pure swap. Cash dibayar setelah penawaran diterima.</small></label><label>Pesan<textarea name="message" rows={3} maxLength={1000} placeholder="Ceritakan penawaranmu..."/></label><button className="button" disabled={busy}>{busy?'Mengirim...':'Kirim penawaran'}</button></form>:<p>Kamu belum punya barang tersedia untuk ditawarkan. <Link to="/sell">Post Item terlebih dahulu.</Link></p>}</section>;
}
export default function Product(){
  const {id}=useParams(),{user}=useAuth();const {data:item,error,loading}=useData<Item>(`/listings/${id}`);const [photo,setPhoto]=useState(0),[offer,setOffer]=useState(false);const navigate=useNavigate();
  const related=useData<Catalog>(`/listings?limit=4${item?'&category='+encodeURIComponent(item.category):''}`);
  if(loading)return <Loading/>;if(error||!item)return <div className="page"><ErrorNotice message={error||'Barang tidak ditemukan.'}/><Link to="/catalog">Kembali ke Catalog</Link></div>;
  const images=item.images.length?item.images:item.image?[item.image]:[];const mine=item.user_id===user?.id,available=item.status==='Tersedia';
  return <div className="page"><Link className="back-link" to="/catalog">← Kembali ke Catalog</Link><div className="product-layout"><div className="product-gallery"><div className="product-main-photo">{images.length?<img src={images[Math.min(photo,images.length-1)]} alt={item.title} width="700" height="800"/>:<p>Foto belum tersedia</p>}</div>{images.length>1&&<div className="thumbnails">{images.map((src,i)=><button key={src} aria-label={`Lihat foto ${i+1}`} aria-pressed={photo===i} onClick={()=>setPhoto(i)}><img src={src} alt=""/></button>)}</div>}</div><div className="product-info"><p className="eyebrow">{item.category} · {item.condition_status}</p><h1>{item.title}</h1><p className="product-price">{money(item.price)}</p><p className="muted">{item.listing_type} · {item.status}</p><div className="product-social"><Link to={`/users/${item.user_id}`}>Dari <strong>@{item.seller_username}</strong>{item.seller_verified?' · Terverifikasi':''}</Link><ItemActions item={item} showCount/></div><p className="product-description">{item.description}</p>
    {mine?<Link className="button secondary" to={`/sell/${item.id}`}>Kelola barangmu</Link>:available?<div className="product-cta">{item.listing_type!=='Tukar'&&<button className="button" onClick={()=>navigate(`/checkout/${item.id}`)}>Buy · {money(item.price)}</button>}{item.listing_type!=='Jual'&&<button className="button secondary" onClick={()=>user?setOffer(v=>!v):navigate('/login',{state:{returnTo:`/items/${item.id}`}})}>Swap / Swap + Cash</button>}</div>:<p className="empty compact">Barang ini sudah tidak tersedia untuk transaksi baru.</p>}
    {offer&&user&&available&&<OfferForm item={item}/>}</div></div><section className="related"><h2>Masih satu selera</h2>{related.data&&<ItemGrid items={related.data.items.filter(i=>i.id!==item.id)} empty="Belum ada barang terkait."/>}</section></div>;
}
