import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Bell } from '@phosphor-icons/react';
import { useData } from './components';
export function ActivityBadge(){const feed=useData<{unread:number}>('/me/notifications?limit=1');useEffect(()=>{const timer=setInterval(()=>{if(!document.hidden)feed.reload();},20000);return()=>clearInterval(timer);},[feed.reload]);return <Link className="icon-button activity-badge" to="/me/notifications" aria-label={'Notifikasi'+(feed.data?.unread?', '+feed.data.unread+' belum dibaca':'')}><Bell size={22} aria-hidden="true"/>{Boolean(feed.data?.unread)&&<span>{feed.data!.unread>99?'99+':feed.data!.unread}</span>}</Link>;}
