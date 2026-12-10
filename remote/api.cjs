'use strict';
const {replay,viewFor,ENGINE,InvalidCommand,factions}=require('./game.cjs');
class Reply extends Error{constructor(status,message){super(message);this.status=status;}}
const bad=(status,msg)=>{throw new Reply(status,msg);};
const roomPattern=/^[0-9a-f]{32}$/;
const keyPattern=/^[0-9a-f]{64}$/;
const hex=bytes=>Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');
const secret=(n=32)=>hex(crypto.getRandomValues(new Uint8Array(n)));
const digest=async s=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))));
const isDeck=d=>typeof d==='string'&&Object.hasOwn(factions,d);
const TTL=24*60*60*1000;
function request(store,{allowedOrigins=[],now=Date.now}={}){
 return async function handle(req){
  const origin=req.headers.get('origin');
  const cors=origin&&allowedOrigins.includes(origin);
  const headers={'Cache-Control':'no-store','Content-Type':'application/json; charset=utf-8','Vary':'Origin',
   'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
  if(cors)Object.assign(headers,{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'Authorization, Content-Type',
   'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Max-Age':'600'});
  const send=(status,value)=>new Response(status===204?null:JSON.stringify(value),{status,headers});
  async function json(){
   if(!req.headers.get('content-type')?.toLowerCase().startsWith('application/json'))bad(415,'請送出 JSON。');
   const reader=req.body?.getReader();if(!reader)bad(400,'缺少資料。');
   const chunks=[];let n=0;
   for(;;){const {value,done}=await reader.read();if(done)break;n+=value.length;
    if(n>4096){await reader.cancel();bad(413,'這次送出的資料太大。');}chunks.push(value);}
   const bytes=new Uint8Array(n);let p=0;for(const block of chunks){bytes.set(block,p);p+=block.length;}
   try{const x=JSON.parse(new TextDecoder().decode(bytes));if(x&&typeof x==='object'&&!Array.isArray(x))return x;}catch{}
   bad(400,'資料格式不正確。');
  }
  const access=async (room)=>{
   const token=req.headers.get('authorization')?.match(/^Bearer ([0-9a-f]{64})$/)?.[1];
   if(!token)bad(403,'需要此局的玩家席位憑證。');
   const s=room.auth.indexOf(await digest(token));
   if(s<0)bad(403,'這不是此局的玩家席位憑證。');
   return s;
  };
  try{
   if(origin&&!cors)bad(403,'這個來源未開放遠端對戰。');
   if(req.method==='OPTIONS')return send(204);
   const path=new URL(req.url).pathname;
   if(req.method==='GET'&&path==='/api/duel/health')return send(200,{ok:true,engine:ENGINE});
   if(req.method==='POST'&&path==='/api/duel/rooms'){
    const body=await json();
    if(!isDeck(body.deck)||!keyPattern.test(body.token??''))bad(400,'請選一副原裝牌組。');
    const id=secret(16),invite=secret(),ts=now();
    const row={engine:ENGINE,revision:0,expiresAt:ts+TTL,first:crypto.getRandomValues(new Uint8Array(1))[0]&1,randomKey:secret(),
     decks:[body.deck],auth:[await digest(body.token)],invite:await digest(invite),commands:[]};
    if(!await store.create(id,row,ts))bad(503,'目前房間已滿，請稍後重試。');
    return send(201,{room:id,invite,view:viewFor(row,0)});
   }
   const m=path.match(/^\/api\/duel\/rooms\/([0-9a-f]{32})(?:\/(join|act))?$/);
   if(!m||!roomPattern.test(m[1]))bad(404,'找不到此網址。');
   const [,id,op]=m,ts=now(),row=await store.get(id);
   if(!row||row.expiresAt<=ts)bad(404,'此房間已過期或不存在。');
   if(req.method==='POST'&&op==='join'){
    const body=await json();
    if(!isDeck(body.deck)||!keyPattern.test(body.invite??'')||!keyPattern.test(body.token??''))bad(400,'邀請或牌組不正確。');
    const auth=await digest(body.token);
    // A reconnect using the same independently generated guest token is idempotent.
    if(row.auth[1]===auth&&row.views)return send(200,{room:id,view:row.views[1]});
    if(row.invite===null)bad(409,'房間已有兩名玩家。');
    if(row.auth[0]===auth||await digest(body.invite)!==row.invite)bad(403,'邀請憑證無效。');
    const next={...row,auth:[...row.auth,auth],invite:null,decks:[...row.decks,body.deck],revision:row.revision+1};
    const match=await replay(next);
    next.views=[0,1].map(i=>viewFor(next,i,match));
    if(!await store.replace(id,row.revision,next,ts))bad(409,'有人剛加入了此房間，請重新整理。');
    return send(200,{room:id,view:next.views[1]});
   }
   if(req.method==='GET'&&!op){
    const seat=await access(row);
    return send(200,{room:id,view:row.engine===ENGINE&&row.views?row.views[seat]:viewFor(row,seat)});
   }
   if(req.method==='POST'&&op==='act'){
    const seat=await access(row),body=await json();
    if(row.engine!==ENGINE||!row.views||row.views[seat].status!=='active')bad(409,'對局尚未開始或已結束。');
    if(body.revision!==row.revision)bad(409,'牌桌已更新，請以目前畫面為準。');
    if(row.views[seat].pending!==seat)bad(403,'現在由另一位玩家操作。');
    if(row.commands.length>=2048)bad(409,'已達對戰紀錄上限。');
    const command={seat,answer:body.answer};
    const match=await replay(row,command);
    const next={...row,commands:[...row.commands,command],revision:row.revision+1};
    next.views=[0,1].map(i=>viewFor(next,i,match));
    if(!await store.replace(id,row.revision,next,ts))bad(409,'牌桌已更新，請以目前畫面為準。');
    return send(200,{room:id,view:next.views[seat]});
   }
   bad(405,'此網址不支援該操作。');
  }catch(e){
   if(e instanceof Reply)return send(e.status,{error:e.message});
   if(e instanceof InvalidCommand)return send(422,{error:e.message});
   return send(500,{error:'伺服器未能完成這次操作。請重新整理後再試。'});
  }
 };
}
module.exports={request};
