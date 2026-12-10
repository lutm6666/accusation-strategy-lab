'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),{DatabaseSync}=require('node:sqlite');
const {request}=require('./api.cjs'),{d1,schema}=require('./store.cjs'),{assets,policies}=require('./assets.cjs');
function sqlite(file=':memory:'){
 const s=new DatabaseSync(file);s.exec(schema);
 // Port of the D1 adapter using actual SQLite for the local demo and integration tests.
 // The synchronous transaction is only for local D1 batch semantics.
 const db={prepare(sql){return {bind(...p){return {run:()=>({meta:{changes:s.prepare(sql).run(...p).changes}}),first:()=>s.prepare(sql).get(...p)};}};},
  batch(stmts){s.exec('BEGIN');try{const out=stmts.map(st=>st.run());s.exec('COMMIT');return out;}catch(e){s.exec('ROLLBACK');throw e;}}};
 return {storage:d1(db),close:()=>s.close()};
}
function server({port=8787,host='127.0.0.1',store}={}){
 const handle=request(store,{allowedOrigins:[`http://${host}:${port}`,`http://localhost:${port}`]});
 return http.createServer(async (incoming,res)=>{
  try{
   const url=new URL(incoming.url,`http://${host}:${port}`);
   if(url.pathname.startsWith('/api/duel/')){
    const signal=new AbortController();
    incoming.on('aborted',()=>signal.abort());
    const method=incoming.method,request=new Request(url,{method,headers:incoming.headers,signal:signal.signal,
      ...(['GET','HEAD'].includes(method)?{}:{body:incoming,duplex:'half'})});
    // Local ephemeral-port tests use this origin explicitly when needed.
    const response=await handle(request);res.writeHead(response.status,Object.fromEntries(response.headers));
    return res.end(Buffer.from(await response.arrayBuffer()));
   }
   const asset=assets[url.pathname==='/'?'/remote.html':url.pathname];
   if(!asset||!['GET','HEAD'].includes(incoming.method)){res.writeHead(404);return res.end('Not found');}
   const [name,type]=asset;
   res.writeHead(200,{...policies,'Content-Type':type,'Cache-Control':'no-cache'});
   return incoming.method==='HEAD'?res.end():fs.createReadStream(path.join(__dirname,'..',name)).pipe(res);
  }catch{if(!res.headersSent)res.writeHead(500);res.end('Server error');}
 });
}
if(require.main===module){
 const port=Number(process.env.PORT||8787),host=process.env.HOST||'127.0.0.1';
 const {storage}=sqlite(process.env.DUEL_DB||':memory:');
 server({port,host,store:storage}).listen(port,host,()=>console.log(`Remote duel: http://${host}:${port}/remote.html`));
}
module.exports={sqlite,server};
