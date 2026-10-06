import { defineConfig } from 'vite';

export default defineConfig({
  server: { port: 5173, strictPort: true, proxy: {
    '/api': {target:'http://127.0.0.1:3001',configure(proxy){proxy.on('error',(_error,_req,res)=>{if('writeHead' in res&&!res.headersSent){res.writeHead(503,{'Content-Type':'application/json'});res.end(JSON.stringify({message:'Layanan Looply belum terhubung. Coba lagi sebentar.'}));}});}},
    '/uploads': 'http://127.0.0.1:3001',
  } },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2022',
    rollupOptions: {
      input: 'index.html',
      output: {
        entryFileNames: 'assets/[name]-[hash].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
      },
    },
  },
});
