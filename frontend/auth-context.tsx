import { createContext,useContext,useEffect,useState,type ReactNode } from 'react';
import { api,setCsrf,json } from './api';
import type { User } from './types';
type Session={user:User|null;csrf:string|null};
type Auth={user:User|null;loading:boolean;error:string;refresh:()=>Promise<void>;login:(body:unknown,register?:boolean)=>Promise<void>;logout:()=>Promise<void>};
const Context=createContext<Auth|null>(null);
export function AuthProvider({children}:{children:ReactNode}){
  const [user,setUser]=useState<User|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState('');
  const update=(session:Session)=>{setUser(session.user);setCsrf(session.csrf);setError('');};
  const refresh=async()=>{try{update(await api<Session>('/auth/session'));}catch(error){setError((error as Error).message);throw error;}finally{setLoading(false);}};
  useEffect(()=>{void refresh().catch(()=>{});},[]);
  const login=async(body:unknown,register=false)=>update(await api<Session>(`/auth/${register?'register':'login'}`,{method:'POST',body:json(body)}));
  const logout=async()=>update(await api<Session>('/auth/logout',{method:'POST'}));
  return <Context.Provider value={{user,loading,error,refresh,login,logout}}>{children}</Context.Provider>;
}
export function useAuth(){const value=useContext(Context);if(!value)throw new Error('AuthProvider missing');return value;}
