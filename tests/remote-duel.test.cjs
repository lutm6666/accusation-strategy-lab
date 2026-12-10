'use strict';
const {test}=require('node:test'), a=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {request}=require('../remote/api.cjs'),{memory}=require('../remote/store.cjs');
const {sqlite,server}=require('../remote/serve.cjs');
const origin='https://lutm6666.github.io';
const A='a'.repeat(64),B='b'.repeat(64),C='c'.repeat(64);
const local=(s,now=Date.now)=>request(s,{allowedOrigins:[origin],now});
const send=(fn,route='',{auth,body,source=origin}={})=>fn(new Request('https://duel.example/api/duel/rooms'+route,{
 method:body!==undefined?'POST':'GET',headers:{Origin:source,...auth?{Authorization:'Bearer '+auth}:{},...body!==undefined?{'Content-Type':'application/json'}:{}},
 body:body===undefined?undefined:JSON.stringify(body)}));
const parse=async (res,status)=>{a.equal(res.status,status);return res.json();};
async function setup(fn) {
 const h=await parse(await send(fn,'',{body:{token:A,deck:'fox'}}),201);
 const {room,invite}=h;a.equal(h.view.status,'waiting');
 const j=await parse(await send(fn,'/'+room+'/join',{body:{token:B,deck:'cro',invite}}),200);
 return {room,invite,view:j.view};
}
const actor=i=>i?B:A, endpoint=(id,op='')=>'/'+id+op;
const read=(fn,id,i)=>send(fn,endpoint(id),{auth:actor(i)}).then(r=>parse(r,200)).then(x=>x.view);
const act=(fn,id,i,revision,answer)=>send(fn,endpoint(id,'/act'),{auth:actor(i),body:{revision,answer}});
test('remote room: two separate seats, private hands, single-use invite and CORS',async()=>{
 const fn=local(memory());
 const {room,invite}=await setup(fn);
 a.equal((await send(fn,endpoint(room),{auth:C})).status,403);
 a.equal((await send(fn,endpoint(room),{source:'https://unknown.example',auth:A})).status,403);
 a.equal((await send(fn,endpoint(room,'/join'),{body:{token:B,deck:'kit',invite}})).status,200);
 a.equal((await send(fn,endpoint(room,'/join'),{body:{token:C,deck:'kit',invite}})).status,409);
 const preflight=await fn(new Request('https://duel.example/api/duel/rooms/'+room,{method:'OPTIONS',headers:{Origin:origin}}));
 a.equal(preflight.status,204);
 a.equal(preflight.headers.get('access-control-allow-origin'),origin);
 for(const i of [0,1]){
  const v=await read(fn,room,i), text=JSON.stringify(v);
  a.equal(v.sides[i].hand.cards.length,6);
  a.equal(v.sides[1-i].hand.count,6);
  a.deepEqual(v.sides[1-i].hand.cards,[]);
  a.deepEqual(v.sides[i].deck.cards,[]);
  a.deepEqual(v.sides[1-i].deck.cards,[]);
  a.equal(v.sides[1-i].plot.cards.length,1); // Printed rule: public.
  a.doesNotMatch(text,/randomKey|trace|registered|commands|invite|expires_ms|"seed"/);
  a.equal(!!v.decision,v.pending===i);
  const enemy=await read(fn,room,1-i);for(const c of enemy.sides[1-i].hand.cards)a.ok(!text.includes(c.id));
 }
});
test('remote actions: reject wrong-seat, invalid, duplicate, stale and concurrent commands atomically',async()=>{
 const store=sqlite(),fn=local(store.storage);try{
  const {room,view}=await setup(fn);
  const first=view.pending,v=await read(fn,room,first);
  a.equal((await act(fn,room,1-first,v.revision,[])).status,403);
  a.equal((await act(fn,room,first,v.revision,[99])).status,422);
  a.equal((await act(fn,room,first,v.revision,[0,0])).status,422);
  const rx=await Promise.all([act(fn,room,first,v.revision,[]),act(fn,room,first,v.revision,[])]);
  a.deepEqual(rx.map(x=>x.status).sort(),[200,409]);
  const other=await read(fn,room,1-first);
  a.equal(other.pending,1-first);
  a.equal((await act(fn,room,1-first,v.revision,[])).status,409);
  await parse(await act(fn,room,1-first,other.revision,[]),200);
  const main=await read(fn,room,first);
  a.equal(main.turn,1);a.equal(main.decision.kind,'action');
  const end=main.decision.options.findIndex(x=>x.text==='結束回合');
  const ended=await parse(await act(fn,room,first,main.revision,end),200);
  a.equal(ended.view.turn,2);a.equal(ended.view.pending,1-first);
  a.equal((await read(fn,room,1-first)).decision.kind,'action');
 }finally{store.close();}
});
test('two HTTP clients reconnect to exactly the last decision after local server restart',async(t)=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'acc-duel-')),file=path.join(dir,'test.sqlite');
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 async function boot(){
  const {storage,close}=sqlite(file), http=server({port:0,store:storage});
  await new Promise(r=>http.listen(0,'127.0.0.1',r));
  const base='http://127.0.0.1:'+http.address().port;
  return {fn:async req=>{const headers=new Headers(req.headers);headers.delete('Origin');return fetch(base+new URL(req.url).pathname,{method:req.method,headers,...req.method==='POST'?{body:await req.text()}: {}});},stop:async()=>{await new Promise(r=>http.close(r));close();}};
 }
 let instance=await boot();
 try {
  const {room,view}=await setup(instance.fn);
  const first=view.pending;
  await parse(await act(instance.fn,room,first,view.revision,[0]),200);
  const before=await read(instance.fn,room,1-first);
  await instance.stop();instance=await boot();
  a.deepEqual(await read(instance.fn,room,1-first),before);
  a.ok(before.history.some(e=>e.text.includes('公開調度')));
  await parse(await act(instance.fn,room,1-first,before.revision,[]),200);
 }finally{await instance.stop();}
});
test('expired rooms are inaccessible to both players and do not count as a result',async()=>{
 let now=0;const fn=local(memory(),()=>now);
 const {room}=await setup(fn);
 now=24*60*60*1000;
 a.equal((await send(fn,endpoint(room),{auth:A})).status,404);
 a.equal((await send(fn,endpoint(room),{auth:B})).status,404);
});
test('built Worker exposes only intended assets and API, without a browser-accessible engine module',async()=>{
 const {execFileSync}=require('node:child_process'),{pathToFileURL}=require('node:url');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'acc-worker-')),out=path.join(dir,'index.mjs');
 try{
  execFileSync(process.execPath,['tools/build-remote.cjs',out]);
  const {default:worker}=await import(pathToFileURL(out));
  const get=url=>worker.fetch(new Request('https://duel.example'+url),{});
  const page=await get('/');
  a.equal(page.status,200);const html=await page.text();
  a.match(html,/邀朋友打一局/);
  a.match(html,/data\/effects\.js/);
  a.doesNotMatch(html,/play\/card-effects/);
  const ui=await (await get('/remote/room.js')).text();
  a.match(ui,/ACC_PRINTED_CARD/);
  a.equal((await get('/play/printed-card.js')).status,200);
  a.match(page.headers.get('Content-Security-Policy'),/connect-src 'self' https:\/\/accusation-card-tool\.pages\.dev/);
  a.match(page.headers.get('Content-Security-Policy'),/img-src 'self' https:\/\/accusation-card-tool\.pages\.dev/);
  a.match(html,/id="play-preview"/);
  a.match(html,/play\/paper-board.js/);
  a.equal((await get('/play/paper-board.css')).status,200);
  a.match(ui,/ACC_PAPER_BOARD.make/);
  a.match(ui,/art:'reveal'/);
  a.match(ui,/ACC_PRINTED_CARD\.thumbnail\(b,c\)/);
  a.match(ui,/查看完整卡文與裁定/);
  a.doesNotMatch(ui,/ACC_CARD_EFFECTS/);
  a.equal((await get('/data/card-rules/fox.json')).status,404);
  const vm=require('node:vm'),context=vm.createContext({});
  vm.runInContext(await (await get('/data/effects.js')).text(),context);
  vm.runInContext(fs.readFileSync('data/catalog.js','utf8'),context);
  for(const card of context.ACC_CARDS){
   a.ok(context.ACC_EFFECTS[card.id]?.trim(),card.id);
  }
  a.equal(context.ACC_EFFECTS.fox13,'雙方場上每有 1 座橋，狐渡的控訴聲量就 +2。');
  const fox=require('../data/card-rules/fox.json').find(x=>x.id==='fox13');
  const rule=fox.effects[0].operations[0];
  a.equal(rule.delta,2);a.equal(rule.perGroup.groupSize,1);a.equal(rule.perGroup.target.owner,'all_players');
  a.equal((await get('/remote/api.cjs')).status,404);
  a.equal((await get('/duel/state.cjs')).status,404);
  a.equal((await get('/api/duel/health')).status,503);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('shared remote rules can settle a legal terminal result, visible to both seats',async()=>{
 const fn=local(memory()),{room}=await setup(fn);
 for(let n=0;n<100;n++){
  const v0=await read(fn,room,0);
  if(v0.status==='finished'){
   const v1=await read(fn,room,1);
   a.deepEqual(v0.result,v1.result);
   a.equal(v0.result.reason,'empty-deck-ritual-not-executed');a.equal(v1.status,'finished');return;
  }
  a.equal(v0.status,'active');
  const i=v0.pending,v=i===0?v0:await read(fn,room,i),p=v.decision;
  const answer=p.kind==='action'?p.options.findIndex(x=>x.text==='結束回合'):
   Array.from({length:p.min},(_,k)=>k);
  await parse(await act(fn,room,i,v.revision,answer),200);
 }
 a.fail('Both participants should receive a shared legal result.');
});

test('remote art previews contain only publicly played or accusing cards',()=>{
 const {viewFor,ENGINE}=require('../remote/game.cjs');
 const unit=(id,name,owner,zone)=>({id:owner+':'+id,printedId:id,name,owner,zone,type:'follower',symbols:[]});
 const a1=unit('fox13','狐渡',0,'field'), b1=unit('cro07','公開控訴牌',1,'hand'), secret=unit('cro08','未公開的牌',1,'deck');
 const room={engine:ENGINE,decks:['fox','cro'],revision:8};
 const game={registry:new Map([a1,b1,secret].map(c=>[c.id,c])),voice:()=>3,cardsIn:(i,z)=>[a1,b1,secret].filter(c=>c.owner===i&&c.zone===z),
  trace:[{name:'draw',id:secret.id,seat:1},{name:'play',id:a1.id,seat:0,turn:2},{name:'counter-reveal',id:b1.id,seat:1,turn:2}]};
 const v=viewFor(room,0,{game});
 a.deepEqual(v.history.map(e=>e.preview),[
  {serial:0,kind:'play',printedId:'fox13',name:'狐渡'},
  {serial:1,kind:'counter-reveal',printedId:'cro07',name:'公開控訴牌'}
 ]);
 a.ok(!JSON.stringify(v).includes(secret.printedId));a.deepEqual(v.sides[1].hand.cards,[]);
});
