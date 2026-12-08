// Playable acceptance slices, not a complete Accusation card interpreter.
'use strict';
const core=(function buildCore(){
"use strict";
class IllegalMove extends Error {}
class UnsupportedRule extends Error {}
const need=(ok,msg)=>{if(!ok)throw new IllegalMove(msg)};
const unverified=(why)=>{throw new UnsupportedRule(why)};
const ordinary=c=>!['ritual','leader'].includes(c.type);
const unique=a=>new Set(a).size===a.length;
const zones=['deck','hand','field','discard','plot','exile','score','sacrifice','limbo'];
const uniqueId=c=>typeof c.id==='string'&&c.id;
function buildDeck(catalog,spec){
 const map=new Map(catalog.map(c=>[c.id,c]));
 need(map.size===catalog.length,'Duplicate catalog ids');
 const of=(f)=>catalog.filter(c=>c.faction===f);
 const group=of(spec.main);
 const fixed=group.filter(c=>!ordinary(c));
 need(fixed.filter(c=>c.type==='leader').length===1&&fixed.filter(c=>c.type==='ritual').length===3,'Expected one leader and three rituals');
 if(!spec.sub){
   need(group.length===24&&group.every(uniqueId),'Expected 24 original cards');
   return group;
 }
 need(spec.main!==spec.sub&&of(spec.sub).length===24,'Invalid subfaction');
 const {mainIds,subIds}=spec;
 need(mainIds?.length===12&&subIds?.length===8&&unique([...mainIds,...subIds]),'Expected 20 distinct ordinary cards');
 const choose=(ids,f)=>ids.map(id=>{
   const c=map.get(id);
   need(c&&ordinary(c)&&(c.faction===f||(spec.allowExiles===true&&c.faction==='放逐者')),'Invalid ordinary slot '+id);
   return c;
 });
 return [...fixed,...choose(mainIds,spec.main),...choose(subIds,spec.sub)];
}
class State{
 constructor({teams=[0,1],first=0,shuffle}) {
   need(teams.length===2||teams.length===4,'Supports 1v1 and 2v2');
   need(teams.every((t,i)=>t!==teams[(i+1)%teams.length])&&new Set(teams).size===2,'Alternating seats required');
   need(Number.isInteger(first)&&teams[first]!==undefined,'Invalid first seat');
   this.teams=[...teams];this.first=first;this.turn=first;this.turns=0;this.actions=1;this.quickUsed=new Set();
   this.result=null;this.cards=new Map();this.events=[];this.pending=null;this.phase='main';this.ending=false;
   this.shuffle=shuffle||null;this.mulliganSeat=first;this.mulligans=0;
 }
 event(name,data={}) { this.events.push({name,...data}); }
 ensure(){need(!this.result,'Match ended');}
 card(id){const c=this.cards.get(id);need(c,'Unknown card '+id);return c;}
 list(owner,zone){return [...this.cards.values()].filter(c=>c.owner===owner&&(zone===undefined||c.zone===zone));}
 field(seat){return this.list(seat,'field');}
 followers(seat,zone='field'){return this.list(seat,zone).filter(c=>c.type==='follower');}
 put(o){
   need(uniqueId(o)&&!this.cards.has(o.id)&&zones.includes(o.zone)&&this.teams[o.owner]!==undefined,'Invalid card fixture');
   const c={symbols:[],sin:false,volume:0,guard:0,keywords:[],...o};
   this.cards.set(c.id,c);return c;
 }
 applyShuffle(cards){
   if(!this.shuffle)unverified('Explicit deck permutation required');
   const arr=cards.map(c=>c.id), out=this.shuffle([...arr]);
   need(Array.isArray(out)&&out.length===arr.length&&unique(out)&&out.every(x=>arr.includes(x)),'Invalid shuffle permutation');
   for(const id of out){const card=this.card(id);this.cards.delete(id);this.cards.set(id,card);}
   return out;
 }
 setup(decks){
   need(!this.cards.size&&decks.length===this.teams.length,'Invalid setup');
   for(let seat=0;seat<decks.length;seat++){
     const deck=decks[seat];
     need(deck.length===24&&deck.every(uniqueId)&&unique(deck.map(c=>c.id))&&deck.filter(c=>c.type==='leader').length===1&&deck.filter(c=>c.type==='ritual').length===3,'Invalid setup deck');
     for(const c of deck) this.put({...c,id:seat+':'+c.id,printedId:c.id,owner:seat,zone:c.type==='leader'?'plot':c.type==='ritual'?'hand':'deck'});
     this.applyShuffle(this.list(seat,'deck'));
     this.draw(seat,3);
   }
   this.phase='mulligan';
 }
 mulligan(seat,ids){
   this.ensure();need(this.phase==='mulligan'&&seat===this.mulliganSeat&&unique(ids)&&ids.every(id=>this.card(id).owner===seat&&this.card(id).zone==='hand'),'Invalid mulligan');
   this.event('mulligan-reveal',{seat,ids:[...ids]});
   for(const id of ids)this.move(id,'limbo');
   this.draw(seat,ids.length);
   for(const id of ids)this.move(id,'deck');
   this.applyShuffle(this.list(seat,'deck'));
   this.event('mulligan-shuffle',{seat});
   this.mulliganSeat=(seat+1)%this.teams.length;this.mulligans++;
   if(this.mulligans===this.teams.length)this.phase='main';
 }
 spend(n){this.ensure();need(this.phase==='main'&&!this.pending&&this.actions>=n,'Action unavailable');this.actions-=n;this.event('spend',{seat:this.turn,n});}
 next(){
   this.ensure();this.turn=(this.turn+1)%this.teams.length;this.turns++;
   this.actions=2;this.quickUsed.clear();this.phase='main';this.ending=false;this.event('turn',{seat:this.turn,actions:this.actions});
 }
 friendly(a,b){return this.teams[a]===this.teams[b];}
 move(id,zone,owner){
   const c=this.card(id),from=c.zone;need(zones.includes(zone),'Unknown zone');
   if(c.zone==='exile')unverified('Cards cannot return from exile');
   if(from==='field'&&zone!=='field'){
     if(c.type==='leader')unverified('Leader cannot leave field');
     if([...this.cards.values()].some(x=>x.zone==='field'&&x.attachedTo===id))unverified('Host removal with attached spells needs card-specific resolution');
     for(const source of this.cards.values()){
       for(const k of ['guarding','deconstructing']){
         if(source[k]?.target===id){delete source[k];this.event('unlink',{id:source.id,kind:k});}
       }
     }
     for(const k of ['guarding','deconstructing'])delete c[k];
     for(const paid of [...this.cards.values()].filter(x=>x.zone==='sacrifice'&&x.under===id)){delete paid.under;this.move(paid.id,'discard');}
     if(c.attachedTo!==undefined){need(c.spellPlayer!==undefined,'Missing attachment player');delete c.attachedTo;zone='discard';owner=c.spellPlayer;}
   }
   c.owner=owner??c.owner;c.zone=zone;
   this.event('zone',{id,from,to:zone,owner:c.owner});
   return c;
 }
 draw(seat,n){
   const cards=this.list(seat,'deck');
   if(cards.length<n)return false;
   for(const c of cards.slice(0,n))this.move(c.id,'hand');
   this.event('draw',{seat,n,ids:cards.slice(0,n).map(c=>c.id)});
   return true;
 }
 drop(seat,ids){
   need(unique(ids)&&ids.every(id=>this.card(id).zone==='hand'&&this.card(id).owner===seat),'Invalid discard selection');
   for(const id of ids)this.move(id,'discard');
   this.event('discard',{seat,ids:[...ids]});return true;
 }
 search(seat,id,where,predicate=()=>true){
   const c=this.card(id);
   need(c.zone==='deck'&&c.owner===seat&&predicate(c)&&['hand','discard','plot'].includes(where),'Invalid search');
   if(!this.shuffle)unverified('Search requires explicit shuffle');
   this.event('search-reveal',{id,seat});this.move(id,where);this.applyShuffle(this.list(seat,'deck'));this.event('search-shuffle',{seat});
 }
 destroy(id){const c=this.card(id);need(c.zone==='field','Cannot destroy outside field');this.move(id,'discard');this.event('destroy',{id});}
 control(id,seat){const c=this.card(id);need(c.zone==='field'&&!this.friendly(c.owner,seat)&&c.type!=='leader','Invalid control');
   if(c.guarding||c.deconstructing)unverified('Control transfer of guarding/deconstructing follower');
   c.owner=seat;this.event('control',{id,seat});}
 has(c,kw){return c.zone==='field'&&!c.sin&&c.keywords.includes(kw);}
 sin(id,v=true){
   const c=this.card(id);need(c.zone==='field'&&c.type==='follower','Only a field follower can change sin');
   c.sin=v;this.event(v?'sin':'clear-sin',{id});
   if(v)for(const k of ['guarding','deconstructing'])if(c[k]){delete c[k];this.event('unlink',{id,kind:k});}
 }
 stardust(seat){return this.followers(seat).filter(c=>!c.sin).length;}
 symbolMap(seat){
   const m={};for(const c of this.field(seat))for(const s of c.symbols)m[s]=(m[s]||0)+1;return m;
 }
 activeEffects(id){const c=this.card(id);return c.zone==='field'&&!c.sin;}
 paid(id,facet){
   return this.field(this.card(id).owner).filter(c=>c[facet]?.target===id).reduce((v,c)=>v+c[facet].x,0);
 }
 guard(id){const c=this.card(id);need(c.type==='location'&&c.zone==='field','Missing location');return c.guard+this.paid(id,'guarding');}
 attachSupport(source,target,key,x,activated=false){
   const c=this.card(source), t=this.card(target);
   need(c.zone==='field'&&t.zone==='field'&&c.type==='follower'&&c.owner===t.owner&&!c.sin&&Number.isInteger(x)&&x>0&&(['guarding','deconstructing'].includes(key)),'Invalid support');
   need(t.type===(key==='guarding'?'location':'ritual')&&(activated||c.entry==='action'),'Support requires normal play or explicit activation');
   c[key]={target,x};this.event('link',{source,target,key,x});
 }
 sacrifice(seat,id,ritual){
   const c=this.card(id),r=this.card(ritual);
   need(r.owner===seat&&r.zone==='field'&&r.type==='ritual'&&c.id!==r.id&&c.owner===seat&&!['sacrifice','exile','limbo'].includes(c.zone),'Invalid sacrifice');
   this.move(id,'sacrifice');c.under=r.id;this.event('sacrifice',{id,ritual,hidden:true});
 }
 visible(id,seat){const c=this.card(id);return ['field','discard','plot','exile','score'].includes(c.zone)||(c.owner===seat&&['hand','sacrifice'].includes(c.zone));}
 ritualCosts(id){
   const c=this.card(id);need(c.zone==='field'&&c.type==='ritual','Missing ritual');
   const requirements=c.symbolNeeds||{}, required=Object.values(requirements).reduce((a,b)=>a+b,0);
   const reduction=this.paid(id,'deconstructing')+[...this.cards.values()].filter(x=>x.zone==='sacrifice'&&x.under===id).length;
   const held=this.symbolMap(c.owner);
   return {required,reduction:Math.min(required,reduction),effective:Math.max(0,required-reduction),shortage:Object.entries(requirements).reduce((sum,[s,n])=>sum+Math.max(0,n-(held[s]||0)),0)};
 }
 ritualReady(id){
   const c=this.card(id), cost=this.ritualCosts(id);
   if(c.extraRequirement!==undefined&&typeof c.extraRequirement!=='function')unverified('Ritual condition not executable: '+id);
   return cost.shortage<=cost.reduction&&(!c.extraRequirement||c.extraRequirement(this,c.owner));
 }
 leaderUnlocked(){return [...this.cards.values()].some(c=>c.zone==='score');}
 complete(id){
   this.ensure();const c=this.card(id);need(c.type==='ritual'&&c.zone==='field','No field ritual');this.move(id,'score');
   c.horizontal=true;this.event('ritual-completed',{id,seat:c.owner});
   const team=this.teams[c.owner],score=[...this.cards.values()].filter(x=>x.zone==='score'&&this.teams[x.owner]===team).length;
   if(score===(this.teams.length===2?2:4))this.win(team,'ritual-count');
 }
 win(team,reason){this.ensure();this.result={team,reason};this.event('win',this.result);}
 exile(id){const c=this.card(id);need(c.type!=='leader'&&c.zone==='field','Only an eligible field card can be exiled');this.move(id,'exile');c.horizontal=true;}
 canAttack(c){return c.type==='follower'&&c.zone==='field'&&c.owner===this.turn&&!c.sin&&c.volume>=1&&!this.has(c,'offering');}
 attack(ids,target){
   this.ensure();const t=this.card(target), attackers=ids.map(id=>this.card(id));
   need(attackers.length&&unique(ids)&&attackers.every(c=>this.canAttack(c))&&t.zone==='field'&&!this.friendly(t.owner,this.turn),'Invalid attackers or target');
   if(attackers.some(c=>c.soloAttack)&&attackers.length!==1)need(false,'Solo attack only');
   const isLocation=t.type==='location',sinful=t.type==='follower'&&t.sin,offering=t.type==='follower'&&this.has(t,'offering');
   need(isLocation||offering||(sinful&&attackers.every(c=>this.has(c,'holy'))),'Invalid attack target');
   need(attackers.reduce((sum,c)=>sum+c.volume,0)>=(isLocation?this.guard(t.id):t.volume),'Insufficient volume');
   this.spend(1);this.event('attack',{ids:[...ids],target});
   for(const x of ids)this.sin(x);
   this.destroy(target);
 }
}
return { State,IllegalMove,UnsupportedRule,need,unverified,ordinary,unique,buildDeck };
})();
module.exports=(function buildResolver(core){
"use strict";
const {State,IllegalMove,UnsupportedRule,need,unverified,unique,buildDeck}=core;
class Engine extends State{
 effectOK(c) {
   if(c.fixture!==true)unverified('No whole-card executor for '+c.id);
 }
 play(id,{payments=[],support}={}){
   const c=this.card(id),seat=this.turn;
   this.ensure();this.effectOK(c);
   need(['hand','plot'].includes(c.zone)&&c.owner===seat,'Not playable zone');
   if(c.type==='leader')need(this.leaderUnlocked(),'Leader locked');
   if(support){
     const target=this.card(support.target);
     need(c.type==='follower'&&target.zone==='field'&&target.owner===seat&&Number.isInteger(support.n)&&support.n>0&&
        ((support.kind==='guarding'&&target.type==='location')||(support.kind==='deconstructing'&&target.type==='ritual')),'Invalid support choice');
     if(c.sing)unverified('Fixture with simultaneous singing and support deployment');
   }
   if(c.ascend){
     const slots=Object.entries(c.ascend).flatMap(([s,n])=>Array(n).fill(s));
     need(payments.length===slots.length&&unique(payments.map(a=>a.id))&&
       slots.every(s=>slots.filter(x=>x===s).length===payments.filter(x=>x.symbol===s).length),'Invalid ascension slots');
     for(const p of payments){
       const material=this.card(p.id);
       need(material.zone==='field'&&material.owner===seat&&material.type!=='leader'&&material.symbols.includes(p.symbol),'Invalid ascension material');
       if(material.guarding||material.deconstructing||material.attachedTo||[...this.cards.values()].some(x=>x.attachedTo===material.id))unverified('Ascension payment has a linked object');
     }
   }else need(payments.length===0,'Not an ascension play');
   this.spend(1);
   for(const p of payments){this.exile(p.id);this.event('ascend-payment',{id:p.id,symbol:p.symbol});}
   this.event('play',{id,seat});
   if(c.type==='spell'){this.move(id,'limbo');return this.open({source:id,seat,kind:'spell',effect:c.spell,doom:c.doom});}
   this.move(id,'field');c.entry='action';
   if(c.type==='follower'&&support)this.attachSupport(id,support.target,support.kind,support.n);
   if(c.type==='follower'&&c.sing)return this.open({source:id,seat,kind:'song',effect:c.sing,doom:c.doom});
   return null;
 }
 place(id,seat,entry='effect'){
   const c=this.card(id);this.effectOK(c);
   need(c.zone!=='field'&&c.owner===seat,'Invalid placement');
   need(!c.ascend,'Ascension follower cannot enter by card effect or accusation');
   if(entry==='effect'&&c.type==='leader')unverified('Leader enters by effect');
   this.move(id,'field');c.entry=entry;this.event('enter',{id,seat,entry});
 }
 rebuild(id){const c=this.card(id);this.effectOK(c);need(c.type==='ritual'&&c.owner===this.turn&&c.zone==='discard','Missing ritual in own discard');this.spend(2);this.place(id,this.turn,'effect');this.event('rebuild',{id});}
 location(id){
   const c=this.card(id);this.effectOK(c);need(c.type==='location'&&c.zone==='field'&&c.owner===this.turn&&typeof c.location==='function','Not a location action');
   this.spend(1);return this.open({source:id,seat:this.turn,kind:'location',effect:c.location,doom:c.doom});
 }
 quick(id,key){
   const c=this.card(id);this.ensure();this.effectOK(c);need(this.phase==='main'&&!this.pending&&c.owner===this.turn&&this.activeEffects(id)&&typeof c.quick?.[key]==='function','Unavailable quick action');
   const u=id+'#'+key;need(!this.quickUsed.has(u),'Quick action used this turn');
   this.quickUsed.add(u);this.event('quick',{id,key});c.quick[key](this,this.turn);
 }
 open(spec){
   this.ensure();need(!this.pending&&this.teams[spec.seat]!==undefined,'Another effect pending or invalid seat');
   const p={...spec};
   if(p.kind==='spell'){
     const c=this.card(p.source);this.effectOK(c);
     p.star=Number.isInteger(c.starCost)&&this.stardust(p.seat)>=c.starCost;
     this.event('stardust-lock',{id:p.source,count:this.stardust(p.seat),met:p.star});
     if(p.star&&c.starDoom!==undefined){
       need(typeof p.doom==='number','Missing base doom');
       p.doom+=typeof c.starDoom==='function'?c.starDoom(this,p.seat):c.starDoom;
     }
   }
   this.pending=p;
   this.event('execute',{id:p.source,kind:p.kind,doom:p.doom});
   if(p.doom!==undefined)this.event('counter-window',{id:p.source,doom:p.doom});
   return {id:p.source,doom:p.doom,star:p.star};
 }
 canCounter(seat,id){
   const p=this.pending,c=this.cards.get(id);
   if(!p||p.doom===undefined||!c||this.friendly(seat,p.seat))return false;
   if(c.zone==='hand'&&c.owner===seat&&c.type==='follower')this.effectOK(c);
   if(this.teams.length!==2)unverified('2v2 counter selection requires a fully verified policy');
   return c.zone==='hand'&&c.owner===seat&&c.type==='follower'&&!c.ascend&&!c.keywords.includes('offering')&&c.volume>=p.doom;
 }
 resolve({response,seat,select}={}){
   const p=this.pending;need(p,'No pending effect');
   if(response!==undefined){
     need(typeof response==='string'&&this.canCounter(seat,response),'Illegal counter; need one eligible follower');
     const c=this.card(response);
     this.pending=null;
     this.event('counter-reveal',{id:response,seat});this.event('effect-nullified',{id:p.source,by:response});
     if(c.onAccuse){this.event('on-counter',{id:c.id});c.onAccuse(this,seat);}
     this.place(response,seat,'counter');this.sin(response);
     if(p.kind==='spell')this.move(p.source,'discard');
     return {cancelled:true,star:p.star};
   }
   this.pending=null;
   this.event('trigger',{id:p.source,kind:p.kind});
   let target;
   if(p.selects){need(typeof select==='function','Explicit target selection required');target=select(this,p.seat);this.event('target-selected',{id:p.source,target});}
   const c=p.kind==='spell'?this.card(p.source):null;
   const used=p.star&&c?.starReplace?c.starReplace:p.effect;
   let success;
   if(used!==undefined){need(typeof used==='function','Effect must be executable');success=used(this,p.seat,target);}
   if(p.star&&c?.starExtra&&!this.result){
     if(success===false&&c.starAfterFailure!==true)unverified('Specific base failure and Stardust interaction not verified');
     this.event('stardust-extra',{id:p.source});c.starExtra(this,p.seat,target);
   }
   if(p.kind==='spell'&&this.card(p.source).zone==='limbo'&&!this.result)this.move(p.source,'discard');
   return {cancelled:false,star:p.star,success};
 }
 direct(source,fn,seat=this.turn){if(this.pending)unverified('Direct effect during open counter window');this.event('direct-trigger',{id:source});return fn(this,seat);}
 sequence(steps){for(const step of steps){if(this.result)return true;if(step()===false)return false;}return true;}
 parallel(steps){for(const step of steps){if(this.result)return;step();}}
 orderSimultaneous(effects){
   const order=seat=>(seat-this.turn+this.teams.length)%this.teams.length;
   const kinds=new Set(effects.map(e=>e.timing)),seats=new Set(effects.map(e=>e.seat));
   if(kinds.size>1&&seats.size>1)unverified('Mixed seat and when/after ordering requires explicit ruling');
   const rank=e=>e.timing==='when'?0:1;
   return [...effects].sort((a,b)=>rank(a)-rank(b)||order(a.seat)-order(b.seat));
 }
 repeatSymbol(seat,symbol,k,fn){
   need(Number.isInteger(k)&&k>0,'Bad repeat divisor');
   const count=Math.floor((this.symbolMap(seat)[symbol]||0)/k);this.event('repeats-lock',{seat,symbol,count});
   for(let i=0;i<count&&!this.result;i++)fn(i);
   return count;
 }
 startEnd(ritual){
   this.ensure();need(this.phase==='main'&&!this.pending,'Cannot end now');
   const seat=this.turn;
   if(ritual!==undefined){
     const c=this.card(ritual);this.effectOK(c);
     need(c.owner===seat&&this.ritualReady(ritual),'Ritual cannot execute');
     this.phase='end';this.ending=true;
     return this.open({source:ritual,seat,kind:'ritual',effect:g=>g.complete(ritual),doom:c.doom});
   }
   this.phase='end';this.ending=true;
   if(this.list(seat,'deck').length===0&&!(this.teams.length===4&&this.list(seat,'score').length===3)){
     const opponent=this.teams.find(t=>t!==this.teams[seat]);this.win(opponent,'empty-deck-ritual-not-executed');
   }
   return null;
 }
 finishEnd(discards=[]){
   if(this.result)return;
   need(this.phase==='end'&&this.ending&&!this.pending,'End resolution incomplete');
   const seat=this.turn,hand=this.list(seat,'hand');
   need(discards.length===Math.max(0,hand.length-6),'Wrong ending discard count');
   const n=this.list(seat,'deck').length;
   if(discards.length)this.drop(seat,discards);
   if(n>0){
     this.draw(seat,Math.min(2,n));
     if(n<2)this.event('draw-shortfall',{seat,requested:2,drawn:n});
   }
   else this.event('end-draw-empty',{seat});
   this.next();
 }
 // Narrow, source-reviewed helpers. The logic is not a universal card interpreter.
 foxCompletion(source,target,extraTarget){
   const c=this.card(source), t=this.card(target);
   const print=c.printedId??c.id;
   need(c.zone==='field'&&t.zone==='field'&&t.type==='ritual'&&t.owner===c.owner,'Invalid white fox targets');
   if(print==='fox06'){
     const sites=this.field(c.owner).filter(x=>x.type==='location'&&x.locationType==='聖地');
     need(sites.length>=2&&sites.some(x=>x.id===extraTarget),'White fox temple requirement not met');
     this.complete(target);if(!this.result)this.destroy(extraTarget);
   }else if(print==='fox20'){
     need(this.guard(source)>=10,'Forgotten Shrine guard below 10');this.complete(target);if(!this.result)this.destroy(source);
   }else unverified('No direct ritual bypass ruling for this card');
 }
 kitchenCompletion(seat,id){need(this.card(id).owner===seat&&this.ritualReady(id),'精心燉煮 requires own eligible ritual');this.complete(id);}
 specificMagic(print,seat,selection){
   if(this.teams.length!==2)unverified('Alternate victory scope in 2v2 is unsettled');
   const c=this.card(selection.spell);
   need(c.type==='spell'&&c.owner===seat&&c.zone==='hand'&&c.fixture===true&&(c.printedId??c.id)===print&&seat===this.turn,'Wrong spell or invalid zone');
   const rival=this.teams.findIndex((_,s)=>!this.friendly(seat,s));
   if(print==='vir24'){
     c.doom=3;c.starCost=5;
     c.spell=(g,actor,id)=>{
       const target=g.card(id);need(target.owner===actor&&target.zone==='field'&&target.type==='follower','Choose own field follower');
       const volume=target.volume;g.exile(id);
       for(const x of [...g.followers(actor),...g.followers(rival)])if(x.volume===volume)g.exile(x.id);
     };
     c.starExtra=(g,actor)=>{const own=g.followers(actor,'exile').length;const total=g.followers(actor).length+g.followers(rival).length;g.event('alt-compare',{print,own,total});if(own>total)g.win(g.teams[actor],print);};
   }else if(print==='cen24'){
     c.doom=5;c.starCost=8;
     c.spell=(g,actor)=>g.sequence([()=>g.draw(actor,1),()=>g.drop(actor,selection.discard)]);
     c.starExtra=(g,actor)=>{const own=g.symbolMap(actor)['野性']||0;const total=g.followers(rival).length;g.event('alt-compare',{print,own,total});if(own>total)g.win(g.teams[actor],print);};
     need(selection.discard?.length===2,'Exactly two discard ids required for this fixture');
   }else unverified('Unknown special victory card');
   this.play(c.id);
   if(print==='vir24')this.pending.selects=true;
 }
}
return {Engine,IllegalMove,UnsupportedRule,buildDeck};
})(core);
