'use strict';
(() => {
 const key='accusation.local-match.v1', maxSteps=5000;
 function valid(data){
  if(!data||data.version!==1||!Array.isArray(data.commands)||data.commands.length>maxSteps||
   !Number.isFinite(data.savedAt)||!data.config||!Number.isInteger(data.config.seed)||data.config.seed<0||data.config.seed>0xffffffff||
   typeof data.config.player!=='string'||typeof data.config.opponent!=='string'||
   ![0,1].includes(data.config.first)||!['basic','resource','tabletop','tabletop2','tabletop3','tabletop4'].includes(data.config.level))return false;
  if(data.draft!=null&&(!Array.isArray(data.draft.ids)||typeof data.draft.key!=='string'||data.draft.ids.length>48))return false;
  return data.commands.every(c=>c&&typeof c.key==='string'&&c.key.length<500&&
   (typeof c.answer==='number'||Array.isArray(c.answer)&&c.answer.length<=48||
    c.answer?.kind==='attack'&&Array.isArray(c.answer.ids)&&c.answer.ids.length<=24));
 }
 function read(storage){
  try{
   const raw=storage.getItem(key);if(raw==null)return {data:null,status:'empty'};
   if(raw.length>2000000)return {data:null,status:'invalid'};
   const d=JSON.parse(raw);return valid(d)?{data:d,status:'ok'}:{data:null,status:'invalid'};
  }catch{return {data:null,status:'unavailable'};}
 }
 function write(storage,config,commands,result, draft=null){
  try{
   const data={version:1,config,commands,result,draft,savedAt:Date.now()};
   if(!valid(data))return false;
   storage.setItem(key,JSON.stringify(data));return true;
  }catch{return false;}
 }
 const api={key,read,write};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 else globalThis.ACC_MATCH_SAVE=api;
})();
