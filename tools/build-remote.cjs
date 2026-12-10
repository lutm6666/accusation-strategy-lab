'use strict';
// Build a single Worker ES module with no dependencies. No room data is embedded.
const fs=require('node:fs'),path=require('node:path');
const {compile}=require('./build-battle.cjs'),{assets,policies}=require('../remote/assets.cjs');
const out=process.argv[2];if(!out)throw Error('Usage: node tools/build-remote.cjs <path>/index.js');
const files=Object.fromEntries(Object.entries(assets).map(([url,[file,type]])=>[url,[fs.readFileSync(path.join(__dirname,'..',file),'utf8'),type]]));
const body=`const files=${JSON.stringify(files)};
const headers=${JSON.stringify(policies)};
const {request}=(()=>{${compile('remote/api.cjs')}})();
const {d1}=(()=>{${compile('remote/store.cjs')}})();
export default {async fetch(req,env){
 const u=new URL(req.url);
 if(u.pathname.startsWith('/api/duel/')){
  if(!env.DB)return new Response('Remote duel storage unavailable',{status:503});
  return request(d1(env.DB),{allowedOrigins:[u.origin,'https://lutm6666.github.io']})(req);
 }
 const a=files[u.pathname==='/'?'/remote.html':u.pathname];
 if(!a||!['GET','HEAD'].includes(req.method))return new Response('Not found',{status:404});
 return new Response(req.method==='HEAD'?null:a[0],{headers:{...headers,'Content-Type':a[1],'Cache-Control':'no-cache'}});
}};
`;
fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,body);
