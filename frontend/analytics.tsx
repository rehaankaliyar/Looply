import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from './auth-context';
import { api,json } from './api';
import type { PublicConfig } from './types';
export function OptionalAnalytics(){const {user}=useAuth(),location=useLocation();useEffect(()=>{
 if(user?.preferences?.analytics_allowed!==true)return;
 const item=/^\/items\/([1-9]\d*)$/.exec(location.pathname),checkout=/^\/checkout\/([1-9]\d*)$/.exec(location.pathname),search=location.pathname==='/catalog'&&new URLSearchParams(location.search).has('search');
 if(!item&&!checkout&&!search)return;let cancelled=false;
 void api<PublicConfig>('/public/config').then(config=>{if(cancelled||!config.analytics_enabled)return;return api('/analytics/events',{method:'POST',body:json({kind:item?'item_view':checkout?'checkout_start':'catalog_search',...(item||checkout?{item_id:Number((item||checkout)![1])}:{})})});}).catch(()=>{});
 return()=>{cancelled=true;};
 },[user?.id,user?.preferences?.analytics_allowed,location.pathname,location.search]);return null;}
