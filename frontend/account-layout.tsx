import { useState,type ReactNode } from 'react';
import { Link,NavLink } from 'react-router-dom';
import { House,Tag,ArrowsLeftRight,Receipt,Bookmark,UserCircle,Gear,ShieldCheck,SignOut,Plus } from '@phosphor-icons/react';
import { useAuth } from './auth-context';
import { Avatar,ErrorNotice } from './components';
export function AccountLayout({children}:{children:ReactNode}){
 const {user,logout}=useAuth();const [error,setError]=useState('');if(!user)return null;
 const links=[['/me','Ringkasan',House],['/me/listings','Barang saya',Tag],['/offers','Penawaran swap',ArrowsLeftRight],['/orders','Pesanan & transaksi',Receipt],['/me/saved','Tersimpan',Bookmark],['/me/profile','Profil saya',UserCircle],['/me/settings','Pengaturan',Gear],['/me/security','Keamanan',ShieldCheck]] as const;
 return <div className="account-workspace page"><aside className="account-sidebar"><div className="account-identity"><Avatar user={user} size="small"/><div><strong>{user.name}</strong><span>@{user.username}</span></div></div><details className="account-sidebar-menu" open={window.innerWidth>=768}><summary>Menu akun</summary><nav aria-label="Menu akun">{links.map(([to,label,Icon])=><NavLink key={to} to={to} end={to==="/me"}><Icon size={20} aria-hidden="true"/>{label}</NavLink>)}<button onClick={()=>void logout().catch(e=>setError(e.message))}><SignOut size={20} aria-hidden="true"/>Keluar</button></nav></details><Link className="button" to="/sell"><Plus size={18} aria-hidden="true"/>Jual barang</Link><ErrorNotice message={error}/></aside><div className="account-content">{children}</div></div>;
}
