import { useSearchParams } from 'react-router-dom';
import { useData,ItemGrid,ErrorNotice,Loading } from '../components';
import type { Catalog as CatalogData } from '../types';
export default function Catalog(){
  const [params,setParams]=useSearchParams();const {data,error,loading}=useData<CatalogData>('/listings?'+params.toString());
  return <div className="page"><div className="section-heading"><div><p className="eyebrow">Temukan favorit berikutnya</p><h1>Catalog</h1><p>Barang pre-loved, dipilih olehmu.</p></div>{data&&<span className="muted">{data.total} barang</span>}</div><form key={params.toString()} className="catalog-filters" onSubmit={event=>{event.preventDefault();const values=new FormData(event.currentTarget);const query=new URLSearchParams();for(const [key,value]of values){if(value)query.set(key,String(value));}setParams(query);}}>
    <label className="search-field">Cari barang<input name="search" placeholder="Jaket, kamera, tas..." defaultValue={params.get('search')||''}/></label>
    <label>Kategori<select name="category" defaultValue={params.get('category')||''}><option value="">Semua kategori</option>{['Fashion','Elektronik','Olahraga','Furnitur','Lainnya'].map(v=><option key={v}>{v}</option>)}</select></label>
    <label>Kondisi<select name="condition" defaultValue={params.get('condition')||''}><option value="">Semua kondisi</option><option>Baru</option><option>Bekas</option></select></label>
    <label>Transaksi<select name="type" defaultValue={params.get('type')||''}><option value="">Semua jenis</option><option>Jual</option><option>Tukar</option><option>Jual &amp; Tukar</option></select></label>
    <label>Harga minimum<input name="min" type="number" min="0" defaultValue={params.get('min')||''} placeholder="Rp 0"/></label>
    <label>Harga maksimum<input name="max" type="number" min="0" defaultValue={params.get('max')||''} placeholder="Tanpa batas"/></label>
    <label>Urutkan<select name="sort" defaultValue={params.get('sort')||'newest'}><option value="newest">Terbaru</option><option value="price_low">Harga terendah</option><option value="price_high">Harga tertinggi</option></select></label><button className="button" type="submit">Terapkan</button><button className="button secondary" type="button" onClick={()=>setParams({})}>Reset</button></form>
    <ErrorNotice message={error}/>{loading?<Loading/>:data&&<><ItemGrid items={data.items} empty="Belum ada barang yang cocok. Coba pencarian atau filter lain."/>{data.pages>1&&<nav className="pagination" aria-label="Halaman katalog"><button disabled={data.page<=1} onClick={()=>{const p=new URLSearchParams(params);p.set('page',String(data.page-1));setParams(p);}}>Sebelumnya</button><span>{data.page} / {data.pages}</span><button disabled={data.page>=data.pages} onClick={()=>{const p=new URLSearchParams(params);p.set('page',String(data.page+1));setParams(p);}}>Berikutnya</button></nav>}</>}
  </div>;
}
