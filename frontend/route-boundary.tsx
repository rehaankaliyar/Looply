import { Component,type ReactNode } from 'react';
export class RouteBoundary extends Component<{children:ReactNode},{failed:boolean}>{
 state={failed:false};
 static getDerivedStateFromError(){return {failed:true};}
 render(){return this.state.failed?<div className="page narrow" role="alert"><h1>Halaman belum dapat dimuat</h1><p>Koneksi mungkin terputus atau versi halaman telah diperbarui. Muat ulang untuk mencoba lagi.</p><button className="button" onClick={()=>window.location.reload()}>Muat ulang halaman</button></div>:this.props.children;}
}
