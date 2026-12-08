'use strict';
const base=require('./policy.cjs');
const fol=(g,s)=>g.cardsIn(s,'field',c=>c.type==='follower');
const ex=(g,s)=>g.cardsIn(s,'exile',c=>c.type==='follower').length;
const types=(g,s)=>new Set(g.cardsIn(s,'field').flatMap(c=>c.symbols));
const spells=(g,s)=>g.cardsIn(s,null,c=>c.type==='spell'&&['hand','plot'].includes(c.zone));
const attached=g=>g.cardsIn(null,'field',c=>c.attachedTo!==null).length;
const worth=c=>c.symbols.length*2+(c.volume??0)+(c.guard??0)*.5+(c.sin?0:2);
const rank=(g,ids,fn)=>[...ids].sort((a,b)=>fn(g.card(b))-fn(g.card(a))||a.localeCompare(b));
function ratMargin(g,s,c){
 const voice=g.voice(c.id),own=fol(g,s),enemy=fol(g,1-s);
 const mine=own.filter(x=>g.voice(x.id)===voice).length;
 const theirs=enemy.filter(x=>g.voice(x.id)===voice).length;
 return ex(g,s)+mine-(own.length+enemy.length-mine-theirs);
}
function pick(input){
 const {game:g,seat:s,label,options,min,max}=input;
 if(!options.length)return [];
 if(label==='virus-search-zone')return options.includes('discard')&&g.cardsIn(s,'discard',c=>c.type==='spell').length?['discard']:options.slice(0,1);
 if(label==='virus-exile-up-to-two'){
  const wood=g.cardsIn(s,'discard',c=>c.type==='location'&&c.locationType==='荒野').length;
  const n=Math.min(max,Math.floor(wood/2));
  return rank(g,options,c=>-worth(c)).slice(0,n);
 }
 if(label==='virus-exile-own')return rank(g,options,c=>-worth(c)).slice(0,min);
 if(label==='virus-rat-first')return rank(g,options,c=>10*ratMargin(g,s,c)-worth(c)).slice(0,1);
 if(label==='virus-destroy-wood')return rank(g,options,c=>-worth(c)).slice(0,min||Number(g.cardsIn(s,'deck').length>1&&g.calamity(s+':vir18')>=6));
 if(label==='virus-sin')return rank(g,options,c=>worth(c)+(c.owner===s?-20:10)).slice(0,min);
 if(label==='virus-seize'||label==='virus-recover'||label==='virus-place-woodlands')return rank(g,options,worth).slice(0,min);
 if(label==='virus-cast'||label==='virus-search-spell'){
  const ranked=rank(g,options,c=>{
   if(c.printedId==='vir24')return g.stardust(s)>=5&&fol(g,s).some(x=>ratMargin(g,s,x)>0)?100:-15;
   if(c.printedId==='vir21')return fol(g,1-s).some(x=>x.sin&&g.voice(x.id)<=2)?17:-5;
   if(c.printedId==='vir18')return g.cardsIn(s,'discard',x=>x.type==='spell').some(x=>x.id!==c.id)?14:4;
   return g.isAttachmentSpell(c.id)&&fol(g,null).length?8:3;
  });
  return ranked.slice(0,max);
 }
 if(label.startsWith('virus-attach-')){
  const protect=label.endsWith('vir20'),parasite=label.endsWith('vir21');
  return rank(g,options,c=>{
   if(label.endsWith('vir23')){
    const after=g.voice(c.id)-2;
    return fol(g,1-s).filter(x=>x.id!==c.id&&g.voice(x.id)<after).length*9+g.voice(c.id);
   }
   return worth(c)+(c.owner===s&&protect?10:c.owner!==s&&!protect?10:0)
     +(parasite&&c.owner!==s&&g.stardust(s)>=2?8:0);
  }).slice(0,1);
 }
 if(label==='accuse'&&options.some(id=>id.endsWith(':vir06'))){
  const source=g.counterSource&&g.card(g.counterSource);
  if(source?.type==='follower'&&source.zone==='field'&&!source.guardTarget&&!source.deconstructTarget&&
    g.voice(source.id)<g.cardsIn(s,'field',c=>c.type==='location'&&c.locationType==='聖地').length)
   return options.filter(id=>id.endsWith(':vir06')).slice(0,1);
 }
 return base.pick(input);
}
function selectAction(g,s,legal,played){
 const own=g.cardsIn(s,null,c=>c.printedId==='vir01'&&['plot','field'].includes(c.zone)).length>0;
 const by=(kind,p)=>legal.find(a=>a.kind===kind&&a.id?.endsWith(':'+p));
 if(!own)return base.selectAction(g,s,legal,played);
 const end=legal.find(a=>a.kind==='end'&&a.ritual);
 if(end&&(g.actions===0||g.cardsIn(s,'score').length===1))return end;
 const rat=by('play','vir24');
 if(rat&&g.stardust(s)>=5&&fol(g,s).some(c=>ratMargin(g,s,c)>0))return rat;
 const quick=by('quick','vir01');if(quick)return quick;
 const library=by('location','vir13');
 if(library&&fol(g,1-s).some(c=>!c.guardTarget&&!c.deconstructTarget&&g.voice(c.id)<Math.floor(g.symbols(s,'知識')/2)))return library;
 const symbols=types(g,s);
 const active=g.cardsIn(s,'field',c=>c.type==='ritual');
 if(!active.length){
  const rank={vir02:4-ex(g,s)+(spells(g,s).length?1:2),vir03:g.ritualDeficit(s+':vir03')+Math.max(0,3-attached(g)),vir04:6-symbols.size};
  const ritual=legal.filter(a=>a.kind==='play'&&g.card(a.id).type==='ritual').sort((a,b)=>rank[g.card(a.id).printedId]-rank[g.card(b.id).printedId])[0];
  if(ritual)return ritual;
 }
 const lab=by('location','vir14');
 if(lab&&g.symbols(s,'醫藥')>=2&&fol(g,1-s).some(c=>c.sin&&g.voice(c.id)<=2)&&
    g.cardsIn(s,'discard',c=>c.printedId==='vir21').length&&g.stardust(s)>=2)return lab;
 const infected=by('play','vir07');
 if(infected&&g.cardsIn(s,'discard',c=>c.type==='location'&&c.locationType==='荒野').length>=2&&fol(g,s).length&&active.some(c=>c.printedId==='vir02'))return infected;
 const parasite=by('play','vir21');
 if(parasite&&g.stardust(s)>=2&&fol(g,1-s).some(c=>c.sin&&g.voice(c.id)<=2))return parasite;
 const spread=active.some(c=>c.printedId==='vir03'), vaccine=active.some(c=>c.printedId==='vir04');
 if(spread&&attached(g)<3&&fol(g,null).length){
  const card=legal.find(a=>a.kind==='play'&&g.card(a.id).type==='spell'&&g.isAttachmentSpell(a.id)&&!a.id.endsWith(':vir21'));
  if(card)return card;
 }
 if(vaccine){
  const gain=legal.filter(a=>a.kind==='play'&&g.card(a.id).type!=='ritual').map(a=>[a,g.card(a.id).symbols.filter(x=>!symbols.has(x)).length])
   .sort((a,b)=>b[1]-a[1])[0];
  if(gain&&gain[1]>=1)return gain[0];
 }
 return base.selectAction(g,s,legal,played);
}
module.exports={...base,pick,selectAction,policyId:'public-virus-ritual-v1'};
