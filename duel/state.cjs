'use strict';

class UnsupportedRule extends Error {
  constructor(message, context={}) { super(message); this.name='UnsupportedRule'; this.context={...context}; }
}
class InvariantError extends Error {
  constructor(message, context={}) { super(message); this.name='InvariantError'; this.context={...context}; }
}
class IllegalMove extends Error {
  constructor(message) { super(message); this.name='IllegalMove'; }
}
const requireMove=(ok,msg)=>{if(!ok)throw new IllegalMove(msg);};
const kinds={'信徒':'follower','地點':'location','儀式':'ritual','魔法':'spell','教主':'leader'};
const zones=new Set(['deck','hand','field','discard','plot','exile','score','sacrifice','limbo']);
const distinct=xs=>new Set(xs).size===xs.length;
const integer=(n,min)=>Number.isInteger(n)&&n>=min;
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);

class Game {
  constructor({decks,handlers,choose,shuffle,random,first=0}) {
    requireMove(Array.isArray(decks)&&decks.length===2&&(first===0||first===1),'Pilot supports 1v1 with assigned first seat');
    requireMove(typeof choose==='function'&&typeof shuffle==='function','Explicit chooser and shuffle are required');
    this.handlers=handlers;this.dynamicLocationTypes=decks.flat().some(c=>(handlers instanceof Map?handlers.get(c.id):handlers[c.id])?.makesGuardedWoodland);this.chooser=choose;this.shuffle=shuffle;this.random=random;
    this.teams=Object.freeze([0,1]);this.first=first;this.turn=first;this.turnNumber=1;this.actions=1;this.phase='mulligan';
    this.mulliganSeat=first;this.mulliganCount=0;this.result=null;this.trace=[];this.registry=new Map();
    this.quickUsed=new Set();this.spellsPlayed=new Set();this.raidsMade=new Set();this.turnLocks=new Map();this.attackLocks=new Map();this.attackBonuses=new Map();this.accusationLocks=new Map();this.modifiers=[];
    this.chantDepth=new Map();this.chantsSeen=new Set();this.stack=[];this.reason=null;this.hasHostedEffects=false;this.stopped=null;
    for(let seat=0;seat<2;seat++){
      const list=decks[seat];
      requireMove(Array.isArray(list)&&list.length===24&&distinct(list.map(x=>x.id)),'Deck needs 24 unique printed IDs per seat');
      const types=list.map(x=>kinds[x.type]||x.type);
      requireMove(types.filter(x=>x==='leader').length===1&&types.filter(x=>x==='ritual').length===3,'Need one leader and three rituals');
      list.forEach((raw,i)=>{
        const type=types[i];
        requireMove(Object.values(kinds).includes(type)&&typeof raw.id==='string','Invalid catalog row');
        const id=seat+':'+raw.id,zone=type==='leader'?'plot':type==='ritual'?'hand':'deck';
        const card={...raw,raw:{...raw},id,printedId:raw.id,owner:seat,originalOwner:seat,type,zone,sin:false,
          symbols:[...(raw.symbols||[])],guardTarget:null,guardAmount:0,deconstructTarget:null,deconstructAmount:0,attachedTo:null,sacrificedTo:null};
        if(type==='location')Object.defineProperty(card,'locationType',{enumerable:true,get:()=>{
          if(this.dynamicLocationTypes&&card.zone==='field'&&this.cardsIn(card.owner,'field',f=>f.guardTarget===id&&!f.sin&&this.spec(f.id).makesGuardedWoodland).length)
            return '荒野';
          return raw.locationType;
        }});
        this.registry.set(id,card);
      });
      this.event('setup',{seat,rituals:this.cardsIn(seat,'hand').map(c=>c.id),leader:this.cardsIn(seat,'plot')[0].id});
      this.shuffleZone(seat);
      this.draw(seat,3);
    }
    this.invariant();
  }
  event(name,detail={}) { this.trace.push({seq:this.trace.length,turn:this.turnNumber,seat:this.turn,...detail,name}); }
  log(name,detail={}) { this.event(name,detail); }
  fail(msg,extra={}) {
    const context={turn:this.turnNumber,seat:this.turn,origin:this.stack.at(-1)||null,...extra};
    const e=new UnsupportedRule(msg,context);
    if(!this.stopped){this.stopped=e;this.result=null;this.event('unsupported',{message:msg,context});}
    throw e;
  }
  unsupported(message,context={}){return this.fail(message,context);}
  friendly(a,b){return a===b;}
  alive(){ if(this.stopped)throw this.stopped; requireMove(!this.result,'Match already ended'); }
  opponents(seat){ requireMove(seat===0||seat===1,'Bad seat');return [1-seat]; }
  card(id){requireMove(this.registry.has(id),'Unknown instance: '+id);return this.registry.get(id);}
  cardsIn(owner,zone,predicate=()=>true){
    return [...this.registry.values()].filter(c=>(owner==null||owner===c.owner)&&(zone==null||c.zone===zone)&&predicate(c));
  }
  hasSpec(printed){return this.handlers instanceof Map?this.handlers.has(printed):!!this.handlers&&own(this.handlers,printed);}
  spec(id){
    const c=this.card(id);
    if(!this.hasSpec(c.printedId))this.fail('Missing playable-card handler',{id,printedId:c.printedId});
    const spec=this.handlers instanceof Map?this.handlers.get(c.printedId):this.handlers[c.printedId];
    if(!spec||typeof spec!=='object')this.fail('Invalid playable-card handler',{id,printedId:c.printedId});
    return c.parasite||this.muted(id)?{}:spec;
  }
  attachmentEffect(id,flag){
    if(!this.hasHostedEffects)return false;
    return this.cardsIn(null,'field',c=>c.attachedTo===id&&
      (this.handlers instanceof Map?this.handlers.get(c.printedId):this.handlers[c.printedId])?.[flag]).length>0;
  }
  muted(id){
    const c=this.card(id);
    return c.zone==='field'&&(c.type==='follower'&&this.attachmentEffect(id,'muteHost')||
      c.type==='leader'&&this.attachmentEffect(id,'muteLeader'));
  }
  unlinkSupport(id){
    const c=this.card(id);
    requireMove(c.zone==='field'&&c.type==='follower','Invalid support removal');
    this.unguard(id);
    if(c.deconstructTarget){
      const target=c.deconstructTarget;c.deconstructTarget=null;c.deconstructAmount=0;
      this.event('unlink-deconstruction',{id,target});
    }
  }
  seize(id,seat){
    const c=this.card(id);
    requireMove(c.type==='follower'&&c.zone==='field'&&[0,1].includes(seat)&&c.owner!==seat,'Invalid control transfer');
    if(c.guardTarget||c.deconstructTarget)this.fail('Control transfer of a supported follower needs a ruling',{id});
    return this.move(id,'field',seat);
  }
  transformWoodland(id,attachment){
    const c=this.card(id),a=this.card(attachment);
    requireMove(c.type==='follower'&&c.zone==='field'&&c.sin&&a.attachedTo===id,'Invalid woodland transformation');
    c.parasite=attachment;c.type='location';c.guard=c.volume;c.locationType='荒野';c.sin=false;
    this.event('transform-woodland',{id,attachment,guard:c.guard});
    return true;
  }
  seizeWoodland(id,seat){
    const c=this.card(id);
    requireMove(c.type==='location'&&c.parasite&&c.zone==='field'&&c.owner!==seat,'Invalid transformed woodland transfer');
    if(this.cardsIn(c.owner,'field',x=>x.guardTarget===id).length)this.fail('Control transfer of a guarded woodland needs a ruling',{id});
    return this.move(id,'field',seat);
  }
  exileDuringAccusation(id){
    const c=this.card(id);
    requireMove(['hand','limbo','field'].includes(c.zone),'Invalid accusation exile zone');
    if(c.zone==='field')return this.exile(id);
    this.move(id,'exile');this.event('exile',{id,owner:c.owner});return true;
  }
  withOrigin(origin,fn){
    this.stack.push(Object.freeze({...origin}));
    try{return fn();}
    catch(e){
      if(e instanceof UnsupportedRule&&!this.stopped)this.fail(e.message,{...e.context,origin});
      throw e;
    }finally{this.stack.pop();}
  }
  run(id,name,data={},seat=this.card(id).owner){
    const c=this.card(id),fn=this.spec(id)[name];
    if(fn==null)return undefined;
    if(typeof fn!=='function')this.fail('Non-executable handler '+name,{id});
    return this.withOrigin({id,printedId:c.printedId,handler:name},()=>fn(this,id,seat,data));
  }
  condition(id,name,data={}){
    const v=this.spec(id)[name];
    if(v==null)return false;
    if(typeof v==='boolean')return v;
    if(typeof v==='function')return !!this.run(id,name,data);
    this.fail('Invalid predicate '+name,{id});
  }
  choose(seat,label,ids,{min=1,max=1}={}){
    const options=[...ids];
    requireMove((seat===0||seat===1)&&integer(min,0)&&integer(max,min)&&distinct(options),'Invalid choice specification');
    if(options.length<min) this.fail('Mandatory choice has insufficient options',{seat,label,min,count:options.length});
    max=Math.min(max,options.length);
    if(options.length===0){this.event('choice',{seat,label,options:[],selected:[]});return [];}
    const answer=this.chooser({seat,label,options:[...options],min,max,game:this});
    requireMove(Array.isArray(answer)&&answer.length>=min&&answer.length<=max&&distinct(answer)&&answer.every(id=>options.includes(id)),'Invalid chooser response: '+label);
    this.event('choice',{seat,label,options,selected:[...answer]});return [...answer];
  }
  orderTargets(seat,label,ids){
    return ids.length>1?this.choose(seat,label,ids,{min:ids.length,max:ids.length}):[...ids];
  }
  randomPick(ids,seat=this.turn){
    if(!ids.length)return null;
    if(typeof this.random!=='function')this.fail('Random choice needs injected random(seat)',{seat});
    const value=this.random(seat);
    if(typeof value!=='number'||!Number.isFinite(value)||value<0||value>=1)this.fail('Invalid RNG output',{seat,value});
    const pick=ids[Math.floor(value*ids.length)];
    this.event('random-choice',{seat,options:[...ids],selected:pick});return pick;
  }
  shuffleZone(seat){
    const original=this.cardsIn(seat,'deck').map(c=>c.id),out=this.shuffle([...original],seat);
    requireMove(Array.isArray(out)&&out.length===original.length&&distinct(out)&&out.every(id=>original.includes(id)),'Shuffle must return the exact deck permutation');
    for(const id of out){const c=this.card(id);this.registry.delete(id);this.registry.set(id,c);}
    this.event('shuffle',{seat,count:out.length});return [...out];
  }
  opening(timing){
    for(const seat of [this.first,1-this.first])for(const card of this.cardsIn(seat,'hand')){
      const rule=this.spec(card.id);
      if(rule.opening&&rule.openingTiming===timing)this.run(card.id,'opening');
    }
  }
  mulligan(seat,ids=[]){
    this.alive();
    if(this.mulliganCount===0){
      const pending=this.cardsIn(null,'hand',c=>this.spec(c.id).opening&&!this.spec(c.id).openingTiming)[0];
      if(pending)this.fail('Return to Primordial opening timing needs a ruling',{id:pending.id});
      this.opening('beforeMulligan');
    }
    requireMove(this.phase==='mulligan'&&this.mulliganSeat===seat&&Array.isArray(ids)&&distinct(ids)&&ids.every(id=>{const c=this.card(id);return c.owner===seat&&c.zone==='hand';}),'Invalid mulligan order or card choice');
    this.event('mulligan-reveal',{seat,ids:[...ids]});
    for(const id of ids)this.move(id,'limbo');
    requireMove(this.draw(seat,ids.length),'Insufficient setup deck');
    for(const id of ids)this.move(id,'deck');
    this.shuffleZone(seat);this.mulliganCount++;
    if(this.mulliganCount===2){this.opening('afterMulligan');this.phase='main';this.event('turn-start',{actions:this.actions});}
    else this.mulliganSeat=1-seat;
    this.invariant();
  }
  fire(name,event,onlySeat=null){return this.fireTogether([{name,event,onlySeat}]);}
  fireTogether(events){
    const callbacks=events.flatMap(({name,event,onlySeat=null,handSource})=>
      (handSource?[this.card(handSource)]:this.cardsIn(onlySeat,'field',c=>this.active(c))).flatMap(c=>{
        const f=handSource?this.spec(c.id).castFromHand:this.spec(c.id).triggers?.[name];
        return f?[{c,f,name,event}]:[];
      }));
    for(const owner of [this.turn,1-this.turn]){
      const jobs=callbacks.filter(x=>x.c.owner===owner);
      const counts=new Map();
      for(const x of jobs)counts.set(x.c.id,(counts.get(x.c.id)??0)+1);
      const byId=new Map(jobs.map(x=>[counts.get(x.c.id)>1?x.c.id+'@'+x.name:x.c.id,x]));
      const keys=[...byId.keys()];
      const label=events.length===1?'simultaneous-'+events[0].name:'simultaneous-'+events.map(x=>x.name).join('+');
      const order=keys.length>1?this.choose(owner,label,keys,{min:keys.length,max:keys.length}):keys;
      for(const key of order){
        if(this.result)return;
        const {c,f,name,event}=byId.get(key);
        if(typeof f!=='function')this.fail('Invalid trigger',{id:c.id,name});
        this.withOrigin({id:c.id,handler:'trigger:'+name},()=>f(this,c.id,owner,event));
      }
    }
  }
  active(c){return c.zone==='field'&&!c.sin;}
  passive(stat,target,seat,mode){
    const ownSource=target&&target.type==='follower'&&target.zone==='hand'&&mode==='accuse'?[target]:[];
    const sources=this.cardsIn(null,'field',c=>this.active(c)).concat(ownSource);
    let sum=0;
    for(const c of sources){
      const f=this.spec(c.id).passive;if(f==null)continue;
      if(typeof f!=='function')this.fail('Invalid passive',{id:c.id,stat});
      const mod=this.withOrigin({id:c.id,printedId:c.printedId,handler:'passive:'+stat},()=>f(this,c.id,{stat,target,seat,mode}));
      if(mod!=null&&!Number.isFinite(mod))this.fail('Passive must return finite delta',{id:c.id,stat,mod});
      sum+=mod??0;
    }
    return sum+this.modifiers.filter(m=>m.stat===stat&&(m.id===target?.id||m.id===seat)).reduce((n,m)=>n+m.delta,0);
  }
  symbols(seat,symbol){return this.cardsIn(seat,'field').reduce((n,c)=>n+c.symbols.filter(s=>s===symbol).length,0);}
  voice(id,mode='normal'){
    const c=this.card(id);requireMove(c.type==='follower','No follower voice: '+id);
    return (c.volume??0)+this.passive('voice',c,c.owner,mode)+(mode==='attack'?this.passive('attackVoice',c,c.owner,mode):0);
  }
  guard(id){
    const c=this.card(id);requireMove(c.type==='location'&&c.zone==='field','No field location: '+id);
    return (c.guard??0)+this.cardsIn(c.owner,'field',x=>x.guardTarget===id&&!x.sin).reduce((n,x)=>n+x.guardAmount,0)
      +this.passive('guard',c,c.owner,'normal');
  }
  stardustCost(id){
    const c=this.card(id);return integer(c.stardust,0)?Math.max(0,c.stardust-this.passive('stardustReduction',c,c.owner,'play')):null;
  }
  stardust(seat){return this.cardsIn(seat,'field',c=>c.type==='follower'&&!c.sin).length;}
  calamity(id){
    const c=this.card(id);return (c.calamity??0)+this.passive('calamity',c,c.owner,c.type==='ritual'?'ritual_execution':'normal')+(c.type==='ritual'?this.passive('ritualCalamity',c,c.owner,'ritual_execution'):c.type==='spell'?this.passive('spellCalamity',c,c.owner,'normal'):0);
  }
  mod(id,stat,delta,expiry='turn'){
    requireMove((this.registry.has(id)||[0,1].includes(id))&&typeof stat==='string'&&Number.isFinite(delta),'Invalid modifier');
    if(expiry!=='turn')this.fail('Unverified modifier expiry: '+expiry,{id,stat});
    if(stat==='nextAttackVolume'&&[0,1].includes(id))return this.addRaidBonus(id,delta);
    this.modifiers.push({id,stat,delta,expiry});this.event('modifier',{id,stat,delta,expiry});
  }
  addRaidBonus(seat,n){requireMove(seat===this.turn&&integer(n,0),'Invalid raid modifier');this.attackBonuses.set(seat,this.raidBonus(seat)+n);this.event('raid-bonus',{seat,delta:n,value:this.raidBonus(seat)});}
  raidBonus(seat){return this.attackBonuses.get(seat)||0;}
  lockAttack(seat){
    requireMove(seat===0||seat===1,'Bad attack-lock seat');
    const until=this.turnNumber+(seat===this.turn?2:1);
    this.attackLocks.set(seat,until);this.event('attack-locked',{seat,until});
  }
  blockAttack(seat){return this.lockAttack(seat);}
  attackLocked(seat){return this.attackLocks.get(seat)===this.turnNumber;}
  suppressAccusations(seat,scope){
    requireMove(seat===this.turn&&['chant','all'].includes(scope),'Invalid suppression');
    const prev=this.accusationLocks.get(seat);
    this.accusationLocks.set(seat,prev==='all'?'all':scope);this.event('accusation-locked',{seat,scope});
  }
  lockNextTurn(seat,kind){
    requireMove(seat===1-this.turn&&['ritual','location'].includes(kind),'Invalid next-turn restriction');
    this.turnLocks.set(seat+':'+kind,this.turnNumber+1);
    this.event('next-turn-lock',{targetSeat:seat,kind,until:this.turnNumber+1});
  }
  locked(seat,kind){return this.turnLocks.get(seat+':'+kind)===this.turnNumber;}
  playCost(id){
    const c=this.card(id);
    return c.type==='spell'&&!this.spellsPlayed.has(c.owner)&&this.passive('freeFirstSpell',c,c.owner,'play')>0?0:1;
  }
  sacrifice(id,ritual){
    const c=this.card(id),r=this.card(ritual);
    requireMove(c.id!==r.id&&c.owner===r.owner&&r.type==='ritual'&&r.zone==='field'&&
      ['deck','field','limbo','discard','hand'].includes(c.zone),'Invalid sacrifice');
    if(c.zone==='limbo'&&c.type!=='spell')this.fail('Only a resolving spell can sacrifice itself from limbo',{id});
    this.move(id,'sacrifice');c.sacrificedTo=ritual;
    this.event('sacrifice',{id,ritual,owner:c.owner,faceDown:true});
    return true;
  }
  move(id,zone,owner,{deferFieldLeft=false}={}){
    const c=this.card(id),from=c.zone,fromOwner=c.owner;
    const fieldLeft=from==='field'&&zone!=='field'?{id,owner:fromOwner,type:c.type,locationType:c.locationType}:null;
    let restoredHost=null;
    requireMove(zones.has(zone)&&(owner===undefined||[0,1].includes(owner)),'Unknown zone/controller');
    if(from==='exile')this.fail('Cannot move an exiled card',{id,zone});
    if(from==='field'&&zone!=='field'){
      if(c.attachedTo){
        const host=this.card(c.attachedTo);
        if(host.zone==='field'&&host.parasite===id)restoredHost=host;
      }
      if(c.type==='leader')this.fail('Leader cannot leave field',{id,zone});
      if(c.attachedTo){c.attachedTo=null;zone='discard';owner=fromOwner;}
      this.unguard(id);
      c.deconstructTarget=null;c.deconstructAmount=0;
      for(const linked of this.cardsIn(null,'field',x=>x.guardTarget===id||x.deconstructTarget===id)){
        if(linked.guardTarget===id)this.unguard(linked.id);
        if(linked.deconstructTarget===id){linked.deconstructTarget=null;linked.deconstructAmount=0;this.event('unlink-deconstruction',{id:linked.id,target:id});}
      }
    }
    c.zone=zone;c.owner=owner??fromOwner;
    if(zone!=='field')c.sin=false;
    this.registry.delete(id);this.registry.set(id,c);
    this.event('zone',{id,from,to:zone,fromOwner,owner:c.owner});
    if(restoredHost){
      // Ending this attachment restores the previous sinful follower in place.
      // The already resolved stardust control transfer is independent.
      for(const guard of this.cardsIn(null,'field',x=>x.guardTarget===restoredHost.id))this.unguard(guard.id);
      delete restoredHost.parasite;delete restoredHost.guard;delete restoredHost.locationType;
      restoredHost.type='follower';restoredHost.sin=true;
      this.event('restore-parasite-host',{id:restoredHost.id,attachment:id,owner:restoredHost.owner,sin:true});
    }
    if(from==='field'&&zone!=='field'){
      for(const x of this.cardsIn(null,'field',a=>a.attachedTo===id)){this.move(x.id,'discard',x.owner);}
      for(const x of this.cardsIn(null,'sacrifice',a=>a.sacrificedTo===id)){x.sacrificedTo=null;this.move(x.id,'discard');}
      if(c.parasite){delete c.parasite;delete c.guard;delete c.locationType;c.type='follower';}
      if(fieldLeft&&!deferFieldLeft&&!this.result)this.fire('fieldLeft',fieldLeft,fieldLeft.owner);
    }
    return c;
  }
  draw(seat,n,{upTo=false}={}){
    requireMove(integer(n,0),'Draw count must be a nonnegative integer');
    if(!n)return true;
    const list=this.cardsIn(seat,'deck');
    if(!upTo&&list.length>0&&list.length<n)this.fail('Partial multi-draw requires a case-specific ruling',{seat,n,remaining:list.length});
    if(list.length===0){this.event('draw-empty',{seat,n});return false;}
    const ids=list.slice(0,n).map(c=>c.id);
    for(const id of ids)this.move(id,'hand');
    this.event('draw',{seat,n:ids.length,ids});
    if(ids.length<n)this.event('draw-shortfall',{seat,requested:n,drawn:ids.length});
    return ids.length===n;
  }
  discardSacrifice(id){
    const c=this.card(id);requireMove(c.zone==='sacrifice','Must discard a sacrificed card');
    c.sacrificedTo=null;this.move(id,'discard');
    this.event('discard-sacrifice',{id,owner:c.owner});return true;
  }
  enter(id,mode){
    const c=this.card(id);this.event('enter',{id,mode});
    if(!this.result&&c.zone==='field')this.fire('entered',{id,owner:c.owner,type:c.type,printedVoice:c.volume,mode},c.owner);
  }
  discard(id){
    const c=this.card(id);requireMove(c.zone==='hand','Must discard hand card');
    this.move(id,'discard');this.event('discard',{id,owner:c.owner});return true;
  }
  destroy(id){
    const c=this.card(id);requireMove(c.zone==='field','Must destroy field card');
    if(c.type==='leader'||this.passive('preventDestroy',c,c.owner,'normal')>0){this.event('destroy-prevented',{id});return false;}
    const locationType=c.type==='location'?c.locationType:undefined;
    const before={owner:c.owner,guard:c.type==='location'?this.guard(id):undefined};
    const ownTrigger=this.active(c)?this.spec(id).destroyed:undefined;
    const conveyor=c.type==='follower'&&this.passive('redirectDestroyedFollower',c,c.owner,'destroy')>0;
    // FAQ 6: its own destruction effect resolves before the conveyor.
    this.move(id,conveyor?'limbo':'discard');
    this.event('destroy',{id,...before});
    if(!this.result&&ownTrigger)this.withOrigin({id,printedId:c.printedId,handler:'destroyed'},()=>ownTrigger(this,id,before.owner,before));
    if(!this.result&&conveyor&&c.zone==='limbo')this.move(id,'plot');
    if(!this.result)this.fire('destroyed',{id,...before,locationType});
    return true;
  }
  exile(id){
    const c=this.card(id);requireMove(c.zone==='field','Must exile field card');
    if(c.type==='leader'||this.passive('preventExile',c,c.owner,'normal')>0){this.event('exile-prevented',{id});return false;}
    const owner=c.owner,type=c.type;
    this.move(id,'exile');this.event('exile',{id,owner});
    if(!this.result)this.fire('exiled',{id,owner,type},owner);
    return true;
  }
  exileFromOwnHand(seat,id){
    const c=this.card(id);requireMove(c.owner===seat&&c.zone==='hand','Must exile own hand card');
    this.move(id,'exile');this.event('exile',{id,owner:seat});return true;
  }
  exileOutOfField(id){
    const c=this.card(id);requireMove(['deck','discard'].includes(c.zone),'Invalid off-field exile zone');
    this.move(id,'exile');this.event('exile',{id,owner:c.owner});return true;
  }
  find(seat,id,{to='field'}={}){
    const c=this.card(id);
    requireMove(c.owner===seat&&['deck','discard'].includes(c.zone)&&['field','hand','plot'].includes(to),'Invalid search choice');
    const source=c.zone;this.event('search-reveal',{seat,id,source,to});
    if(to==='field')this.place(id);else this.move(id,to);
    if(source==='deck')this.shuffleZone(seat);return true;
  }
  place(id,{chant=false}={}){
    const c=this.card(id);this.spec(id);
    requireMove(!['field','exile','score','sacrifice'].includes(c.zone),'Illegal effect placement');
    if(c.type==='leader'||this.condition(id,'ascension'))this.fail('Special card cannot be effect-placed in pilot',{id});
    this.move(id,'field');this.enter(id,'effect');
    if(chant)this.triggerChant(id);return true;
  }
  triggerChant(id){
    const c=this.card(id);requireMove(c.type==='follower'&&['field','hand'].includes(c.zone),'Invalid direct chant source');
    if(c.zone==='field'&&c.sin)return false;
    if(!this.spec(id).chant)return false;
    this.event('chant-direct',{id});return this.resolveChant(id,true);
  }
  resolveChant(id,direct,seat=this.card(id).owner){
    const depth=this.chantDepth.get(seat)??0;
    const first=depth===0&&!this.chantsSeen.has(seat);
    this.chantsSeen.add(seat);
    this.chantDepth.set(seat,depth+1);
    try {
      const lights=this.cardsIn(seat,'field',x=>this.active(x)&&this.spec(x.id).chantDraw);
      if(lights.length>1)this.fail('Multiple leader chant-draw effects require a specific ordering',{id});
      const chant=()=>this.run(id,'chant',{direct},seat);
      let value;
      if(lights.length){
        const [order]=this.choose(seat,'chant-and-leader-order',['chant','leader'],{min:1,max:1});
        if(order==='leader'){this.run(lights[0].id,'chantDraw');if(!this.result)value=chant();}
        else {value=chant();if(!this.result&&this.active(lights[0]))this.run(lights[0].id,'chantDraw');}
      }else value=chant();
      if(first&&!this.result){
        const monasteries=this.cardsIn(seat,'field',x=>this.active(x)&&this.spec(x.id).monastery&&this.run(x.id,'monastery'));
        if(monasteries.length>1)this.fail('Multiple Monasteries need a specific repetition ruling',{id});
        if(monasteries.length){
          // Repeat the resolving chant even if its source moved or became sinful.
          // This does not grant an otherwise invalid standalone direct chant.
          this.event('monastery-repeat',{id,site:monasteries[0].id});
          this.event('chant-direct',{id});
          this.resolveChant(id,true,seat);
        }
      }
      return value;
    } finally {this.chantDepth.set(seat,depth);}
  }
  sin(id,value=true){
    const c=this.card(id);requireMove(c.zone==='field'&&c.type==='follower'&&typeof value==='boolean','Must change sin of a field follower');
    if(!value&&this.attachmentEffect(id,'cannotClearHostSin')){this.event('clear-sin-prevented',{id});return false;}
    if(value&&(this.condition(id,'immuneSin')||this.attachmentEffect(id,'preventHostSin'))){this.event('sin-prevented',{id});return false;}
    const changed=c.sin!==value;
    c.sin=value;this.event(value?'sin':'clear-sin',{id});if(value){
      this.unguard(id);
      if(c.deconstructTarget){c.deconstructTarget=null;c.deconstructAmount=0;this.event('unlink-deconstruction',{id});}
      if(changed)this.run(id,'becameSinful');
    }return true;
  }
  unguard(id){const c=this.card(id);if(c.guardTarget){const target=c.guardTarget;c.guardTarget=null;c.guardAmount=0;this.event('unguard',{id,target});} }
  mayGuard(id,target){
    const x=this.card(target);
    return !this.condition(id,'noWoodlandGuard')||x.locationType!=='荒野';
  }
  guardTo(id,target,n){
    const c=this.card(id),x=this.card(target);
    requireMove(integer(n,1)&&c.type==='follower'&&!c.sin&&c.zone==='field'&&x.type==='location'&&x.zone==='field'&&x.owner===c.owner&&this.mayGuard(id,target),'Invalid guard placement');
    c.guardTarget=target;c.guardAmount=n;this.event('guard',{id,target,n});
    if(this.dynamicLocationTypes&&this.spec(id).makesGuardedWoodland){
      // Exiles FAQ: the site becomes a Woodland, immediately releasing Swamp Witch.
      for(const old of this.cardsIn(c.owner,'field',f=>f.guardTarget===target&&!this.mayGuard(f.id,target)))this.unguard(old.id);
    }
    return true;
  }
  attach(id,target){
    const c=this.card(id),t=this.card(target);
    requireMove(c.type==='spell'&&(['limbo','field'].includes(c.zone)||c.zone==='discard'&&this.stack.some(x=>x.id===id&&x.handler==='directDiscardSpell'))&&t.zone==='field'&&(['follower','location'].includes(t.type)||
      t.type==='leader'&&t.owner!==c.owner&&this.condition(id,'muteLeader')),'Invalid attachment');
    if(c.zone!=='field')this.move(id,'field');
    c.attachedTo=target;this.hasHostedEffects=true;this.event('attach',{id,target,controller:c.owner});return true;
  }
  ritualDeficit(id,requirements=this.spec(id).symbolNeeds){
    const c=this.card(id);
    const removed=this.cardsIn(c.owner,'field',x=>x.deconstructTarget===id&&!x.sin)
      .reduce((n,x)=>n+(this.spec(x.id).liveDeconstruction?this.run(x.id,'deconstructValue'):x.deconstructAmount),0)
      +this.cardsIn(c.owner,'sacrifice',x=>x.sacrificedTo===id).length
      +this.passive('ritualReduction',c,c.owner,'ritual_execution');
    return Math.max(0,Object.entries(requirements??{}).reduce((n,[symbol,v])=>n+Math.max(0,v-this.symbols(c.owner,symbol)),0)-removed);
  }
  ritualSymbols(id,requirements){return this.ritualDeficit(id,requirements)===0;}
  ritualReady(id){
    const c=this.card(id);requireMove(c.type==='ritual'&&c.zone==='field','Not a field ritual');
    const s=this.spec(id);
    if(!s.ritualReady&&!s.symbolNeeds)this.fail('Missing executable ritual requirements',{id});
    return this.ritualSymbols(id,s.symbolNeeds)&&(!s.ritualReady||!!this.run(id,'ritualReady'));
  }
  unlocked(){return this.cardsIn(null,'score').length>0;}
  complete(id){
    const c=this.card(id);requireMove(c.type==='ritual'&&c.zone==='field','Only field ritual completes');
    this.move(id,'score',undefined,{deferFieldLeft:true});this.event('ritual-complete',{id,owner:c.owner});
    if(this.cardsIn(c.owner,'score').length===2)this.win(c.owner,'ritual-count');
    else this.fireTogether([
      {name:'fieldLeft',event:{id,owner:c.owner,type:'ritual'},onlySeat:c.owner},
      {name:'ritualCompleted',event:{id,owner:c.owner},onlySeat:c.owner}
    ]);
    return true;
  }
  win(seat,reason){this.alive();this.result={winner:seat,reason};this.reason=reason;this.phase='ended';this.event('win',this.result);}
  spend(n){
    this.alive();requireMove(this.phase==='main'&&integer(n,0)&&n<=this.actions,'Insufficient normal actions');
    this.actions-=n;if(n)this.event('spend',{n,remaining:this.actions});
  }

  resolveCountered(kind,id,resolve,doom=this.calamity(id),{stagedTrigger=false}={}){
    const c=this.card(id),seat=c.owner,op=1-seat;
    this.event('execute',{id,kind,doom});
    if(kind==='ritual')this.fire('ritualExecuting',{id,doom},seat);
    const lock=this.accusationLocks.get(seat);
    const blocked=lock==='all'||(lock==='chant'&&kind==='chant');
    if(!blocked){
      const ids=this.cardsIn(op,'hand',x=>x.type==='follower'&&!this.condition(x.id,'ascension')&&!this.condition(x.id,'offering')&&!this.condition(x.id,'cannotAccuse')&&this.voice(x.id,'accuse')>=doom).map(x=>x.id);
      this.event('counter-window',{seat:op,id,kind,doom});
      let response;
      const previousCounterSource=this.counterSource;this.counterSource=id;
      try{[response]=this.choose(op,'accuse',ids,{min:0,max:1});}
      finally{this.counterSource=previousCounterSource??null;}
      if(response!==undefined){
        if(this.condition(response,'immuneSin')&&!this.condition(response,'mayAccuseWhileImmune')&&this.passive('preventAccuseSin',this.card(response),op,'accuse')<=0)this.fail('Countering with a follower that cannot become sinful needs a specific ruling',{id:response,against:id});
        this.event('counter-reveal',{seat:op,id:response,against:id});this.event('effect-nullified',{id,kind,by:response});
        const responds=typeof this.spec(response).accused==='function';
        const stations=responds?this.cardsIn(null,'field',x=>this.condition(x.id,'accusationEffectScreen')):[];
        if(stations.length){
          const precedence=[this.turn,1-this.turn].map(s=>stations.filter(x=>x.owner===s)).find(a=>a.length>0);
          const selected=precedence.length===1?precedence[0].id:this.choose(precedence[0].owner,'accusation-effect-screen',precedence.map(x=>x.id))[0];
          this.event('accusation-effect-nullified',{id:response,by:selected});
          this.move(selected,'plot');
        }else this.run(response,'accused',{against:id,kind,doom});
        if(!this.result&&this.card(response).zone==='hand'){
          this.move(response,'field');this.enter(response,'accuse');
          if(this.passive('preventAccuseSin',this.card(response),op,'accuse')<=0)this.sin(response);
          else this.event('accuse-sin-prevented',{id:response});
          if(!this.result)this.fire('afterAccusation',{response,against:id,kind});
        }
        return {cancelled:true,value:false,by:response};
      }
    }else this.event('counter-suppressed',{id,kind,by:lock});
    if(!stagedTrigger)this.event('trigger',{id,kind});return {cancelled:false,value:resolve()};
  }
  guarded(id){
    const c=this.card(id),guardValue=this.spec(id).guardValue;
    const n=typeof guardValue==='function'?this.run(id,'guardValue'):guardValue;
    if(!n||c.zone!=='field'||c.sin)return false;
    if(!integer(n,1))this.fail('Guard value must be a positive integer',{id,n});
    const opts=this.cardsIn(c.owner,'field',x=>x.type==='location'&&this.mayGuard(id,x.id)).map(x=>x.id);
    const [target]=this.choose(c.owner,'guard',opts,{min:0,max:1});
    return target?this.guardTo(id,target,n):false;
  }
  deconstructTo(id,target,n){
    const c=this.card(id),r=this.card(target);
    requireMove(integer(n,1)&&c.type==='follower'&&!c.sin&&c.zone==='field'&&r.type==='ritual'&&r.zone==='field'&&r.owner===c.owner,'Invalid deconstruction placement');
    c.deconstructTarget=target;c.deconstructAmount=n;this.event('deconstruct',{id,target,n});return true;
  }
  deconstruct(id){
    const c=this.card(id),value=this.spec(id).deconstructValue;
    const n=typeof value==='function'?this.run(id,'deconstructValue'):value;
    if(!n||c.zone!=='field'||c.sin)return false;
    if(!integer(n,1))this.fail('Deconstruction value must be a positive integer',{id,n});
    const opts=this.cardsIn(c.owner,'field',x=>x.type==='ritual').map(x=>x.id);
    const [target]=this.choose(c.owner,'deconstruct',opts,{min:0,max:1});
    return target?this.deconstructTo(id,target,n):false;
  }
  isAttachmentSpell(id){
    const s=this.spec(id);
    return !!(s.attachmentSpell||s.grantsHolyWar||s.muteHost||s.muteLeader||s.cannotRaidHost);
  }
  playEffectSpell(id,source,allowedZones){
    const c=this.card(id);
    requireMove(c.type==='spell'&&c.owner===this.turn&&this.card(source).owner===c.owner&&allowedZones.includes(c.zone),'Invalid effect spell play');
    const s=this.spec(id);
    if(typeof s.spell!=='function')this.fail('Missing spell executor',{id});
    this.event('effect-play',{id,source,from:c.zone});
    this.event('play',{id,type:c.type});
    return this.withOrigin({id,printedId:c.printedId,handler:'castSpell'},()=>this.castSpell(id,c,s));
  }
  directDiscardSpell(id){
    const c=this.card(id);requireMove(c.type==='spell'&&c.owner===this.turn&&c.zone==='discard','Must directly trigger own discarded spell');
    const rule=this.spec(id);
    if(typeof rule.spell!=='function')this.fail('Missing spell executor',{id});
    if(this.stack.filter(o=>o.handler==='directDiscardSpell').length>=24)this.fail('Direct spell recursion exceeds verified boundary',{id});
    return this.withOrigin({id,printedId:c.printedId,handler:'directDiscardSpell'},()=>{
      this.event('spell-direct',{id,source:'discard'});
      // Leave an ordinary spell in discard while resolving its basic effect. If it
      // attaches, attach() moves it from discard to field, so it cannot be exiled there.
      return this.run(id,'spell',{star:false,directFromDiscard:true});
    });
  }
  castSpell(id,c,s){
    if(this.stack.filter(o=>o.handler==='castSpell').length>=24)this.fail('Recursive spell play exceeded resolution boundary',{id});
    this.spellsPlayed.add(c.owner);
    this.move(id,'limbo');
    const dust=this.stardust(c.owner),cost=this.stardustCost(id),star=cost!==null&&dust>=cost&&this.passive('preventStardust',c,c.owner,'play')<=0;
    this.event('stardust-lock',{id,dust,cost,met:star});
    const boost=star&&s.starCalamity!==undefined?this.run(id,'starCalamity',{star,dust}):0;
    if(!Number.isInteger(boost)||boost<0)this.fail('Stardust calamity adjustment invalid',{id,boost});
    const doom=this.calamity(id)+boost;
    this.fireTogether([
      {name:'spellPlayed',event:{id,doom,star},onlySeat:c.owner},
      ...this.cardsIn(c.owner,'hand',x=>this.spec(x.id).castFromHand)
        .map(x=>({name:'castFromHand',event:{id,doom,star},onlySeat:c.owner,handSource:x.id}))
    ]);
    if(this.result)return {cancelled:false,value:false};
    const r=this.resolveCountered('spell',id,()=>{
      const value=this.run(id,star&&s.starReplace?'starReplace':'spell',{star,dust});
      if(star&&s.starExtra&&!this.result){
        this.event('stardust-extra',{id,baseSucceeded:value!==false});
        this.run(id,'starExtra',{star,dust,baseSucceeded:value!==false,baseResult:value});
      }
      return value;
    },doom);
    if(c.zone==='limbo'&&!this.result)this.move(id,'discard');
    return r;
  }
  play(id,payments=[]){
    const c=this.card(id),s=this.spec(id),initialOwner=c.owner;
    requireMove(c.owner===this.turn&&['hand','plot'].includes(c.zone),'Must play own hand or plot card');
    if(c.type==='leader')requireMove(this.unlocked(),'Leader locked until first completion');
    const ascend=this.condition(id,'ascension');
    const reduced=ascend?this.validateAscension(id,payments):[];
    if(!ascend)requireMove(Array.isArray(payments)&&payments.length===0,'Non-ascension card cannot use material');
    if(c.type==='spell'&&typeof s.spell!=='function')this.fail('Missing spell executor',{id});
    this.spend(this.playCost(id));
    if(reduced.length)this.event('ascend-reduction',{id,symbols:reduced});
    for(const payment of payments){
      const material=this.card(payment.id);
      if(material.zone!=='field'||material.owner!==c.owner||!this.exile(payment.id))
        this.fail('Ascension material changed before its exile completed',{id,material:material.id});
      this.event('ascend-payment',{id,material:payment.id,symbol:payment.symbol});
      if(this.result)return {cancelled:false,value:false};
    }
    this.event('play',{id,type:c.type});
    if(c.type==='spell')return this.castSpell(id,c,s);
    this.move(id,'field');this.enter(id,'play');
    if(this.result||c.type!=='follower')return {cancelled:false};
    const chant=()=>s.chant?this.resolveCountered('chant',id,()=>this.resolveChant(id,false)):null;
    const support=s.guardValue?'guard':s.deconstructValue?'deconstruct':null;
    if(s.guardValue&&s.deconstructValue)this.fail('Multiple simultaneous support abilities are outside this pilot',{id});
    const applySupport=(by)=>{
      // The player who spent the action must still control the follower
      // when its normal-entry support would activate. Explicit later
      // activations are separate and use the new controller's own targets.
      if(support&&c.zone==='field'&&c.owner!==initialOwner){
        this.event('entry-'+support+'-unavailable',{id,by,initialOwner,owner:c.owner});
        return false;
      }
      return support==='guard'?this.guarded(id):support==='deconstruct'?this.deconstruct(id):false;
    };
    const hasTarget=support&&this.cardsIn(c.owner,'field',x=>x.type===(support==='guard'?'location':'ritual')).length;
    let r;
    if(s.chant&&hasTarget){
      // QA Q8: unaccused chant/support order is chosen by the player.
      // User-confirmed: an accusation only cancels the Calamity effect, not normal-entry support.
      r=this.resolveCountered('chant',id,()=>{
        const [first]=this.choose(c.owner,'chant-or-'+support,['chant',support]);
        const triggerChant=()=>{this.event('trigger',{id,kind:'chant'});return this.resolveChant(id,false);};
        let value;
        if(first===support){applySupport();if(!this.result)value=triggerChant();}
        else{value=triggerChant();if(!this.result)applySupport();}
        return value;
      },this.calamity(id),{stagedTrigger:true});
      if(r.cancelled&&!this.result)applySupport(r.by);
    }else{
      r=chant();if(!this.result)applySupport(r?.by);
    }
    return r??{cancelled:false};
  }
  locationAction(id){
    const c=this.card(id);requireMove(c.owner===this.turn&&c.type==='location'&&this.active(c)&&!this.locked(c.owner,'location')&&typeof this.spec(id).location==='function','Invalid location action');
    this.spend(1);
    return this.resolveCountered('location',id,()=>{this.fire('locationTriggered',{id},c.owner);return this.run(id,'location');});
  }
  quick(id){
    const c=this.card(id);requireMove(c.owner===this.turn&&this.active(c)&&typeof this.spec(id).quick==='function'&&!this.quickUsed.has(id)&&(!this.spec(id).canQuick||this.run(id,'canQuick')),'Quick action unavailable');
    this.quickUsed.add(id);this.event('quick',{id});return this.run(id,'quick');
  }
  rebuild(id){
    const c=this.card(id);requireMove(c.owner===this.turn&&c.type==='ritual'&&c.zone==='discard','Need own discarded ritual');
    this.spend(2);this.place(id);this.event('rebuild',{id});
  }
  ascensionSlots(id){
    const rule=this.spec(id);
    if(!rule.ascension)return [];
    const needs=rule.ascensionNeeds;
    if(!needs||!Object.keys(needs).length||Object.values(needs).some(n=>!integer(n,1)))
      this.fail('Missing executable ascension requirements',{id});
    return Object.entries(needs).flatMap(([symbol,n])=>Array(n).fill(symbol));
  }
  ascensionMaterials(seat,symbol){
    return this.cardsIn(seat,'field',c=>c.type!=='leader'&&
      (c.symbols.includes(symbol)||(this.active(c)&&this.condition(c.id,'wildAscensionMaterial')))&&
      this.passive('preventExile',c,seat,'normal')<=0);
  }
  ascensionReduction(c,slots){
    const n=this.passive('ascensionReduction',c,c.owner,'play');
    return Math.min(slots.length,Math.max(0,n));
  }
  hasAscensionLinks(id){
    const c=this.card(id);
    return Boolean(c.attachedTo||c.guardTarget||c.deconstructTarget||
      this.cardsIn(null,'field',x=>x.attachedTo===id||x.guardTarget===id||x.deconstructTarget===id).length||
      this.cardsIn(null,'sacrifice',x=>x.sacrificedTo===id).length);
  }
  ascensionPlans(id){
    const c=this.card(id),slots=this.ascensionSlots(id),out=[];
    const reduced=this.ascensionReduction(c,slots);
    const visited=new Set();
    const visit=(index,used,skips)=>{
      if(index===slots.length){
        const key=JSON.stringify(used.map(p=>reduced?[p.id,p.symbol]:p.id).sort());
        if(visited.has(key))return;
        visited.add(key);
        const hasBridge=used.some(p=>this.card(p.id).printedId==='cen17'&&this.active(this.card(p.id)));
        const orderMatters=used.length>1&&(used.some(p=>this.hasAscensionLinks(p.id))||
          hasBridge&&used.some(p=>this.card(p.id).type==='follower')&&this.cardsIn(c.owner,'discard').length>0);
        const add=payments=>out.push({kind:'play',id,payments});
        if(!orderMatters){add(used);return;}
        // A paid host can feed the discard pile before a later Bridge trigger.
        // Let the player order the materials; prefer Bridge last in stable policy ties.
        const bridgeLast=[...used].sort((a,b)=>Number(this.card(a.id).printedId==='cen17')-
          Number(this.card(b.id).printedId==='cen17'));
        const order=(pending,prefix)=>{
          if(!pending.length){add(prefix);return;}
          for(const p of pending)order(pending.filter(q=>q!==p),[...prefix,p]);
        };
        order(bridgeLast,[]);
        return;
      }
      const symbol=slots[index];
      if(slots.length-index>skips){
        for(const m of this.ascensionMaterials(c.owner,symbol)){
          if(!used.some(p=>p.id===m.id))visit(index+1,[...used,{id:m.id,symbol}],skips);
        }
      }
      if(skips>0)visit(index+1,used,skips-1);
    };
    visit(0,[],reduced);return out;
  }
  validateAscension(id,payments){
    const c=this.card(id),slots=this.ascensionSlots(id);
    const reduction=this.ascensionReduction(c,slots);
    const reduced=[...slots];
    requireMove(c.type==='follower'&&Array.isArray(payments)&&payments.every(p=>p&&typeof p.id==='string'&&typeof p.symbol==='string')&&
      payments.length===slots.length-reduction&&distinct(payments.map(p=>p.id)),'Invalid ascension slots');
    // The unpaid slots receive the reductions. Lock the cost before any
    // material leaves, just as a symbol requirement is checked before resolving.
    for(const {symbol} of payments){
      const index=reduced.indexOf(symbol);
      requireMove(index!==-1,'Invalid ascension slots');
      reduced.splice(index,1);
    }
    // Player-confirmed: exile and fully settle each chosen material in order.
    // The Bridge listens only while active. Do not assume timings for other hooks.
    if(payments.length&&this.cardsIn(c.owner,'field',x=>this.active(x)&&
      (x.printedId!=='kit16'&&this.spec(x.id).triggers?.fieldLeft||x.printedId!=='cen17'&&
       this.spec(x.id).triggers?.exiled&&payments.some(a=>this.card(a.id).type==='follower'))).length)
      this.fail('Ascension payment with a pending leave/exile trigger needs a ruling',{id});
    for(const p of payments){
      requireMove(this.ascensionMaterials(c.owner,p.symbol).some(m=>m.id===p.id),'Invalid ascension material');
      const m=this.card(p.id);
      // Ordinary hosts and support cards use the normal field-leaving path:
      // drop links now, settle this material's triggers, then pay the next one.
      // Printed attachment spells have no material symbol. Do not infer the
      // destination for independently paying a hypothetical attached card.
      if(m.attachedTo)this.fail('Ascension payment selected an attached card directly',{id,material:m.id});
    }
    return reduced;
  }
  hasHolyWar(id){
    return this.condition(id,'holyWar')||this.attachmentEffect(id,'grantsHolyWar');
  }
  raidCost(seat,free=false){
    return free||!this.raidsMade.has(seat)&&this.passive('freeFirstRaid',null,seat,'attack')>0?0:1;
  }
  eligibleAttackers(seat,{holyWar=false}={}){
    requireMove(seat===0||seat===1,'Invalid attacker seat');
    return this.cardsIn(seat,'field',c=>c.type==='follower'&&!c.sin&&!this.condition(c.id,'offering')&&!this.condition(c.id,'cannotAttack')&&
      !this.attachmentEffect(c.id,'cannotRaidHost')&&this.passive('preventRaid',c,seat,'attack')<=0&&this.voice(c.id,'attack')>=1&&(!holyWar||this.hasHolyWar(c.id))).map(c=>c.id);
  }
  attackTargetAllowed(seat,id,holyWar=false) {
    const c=this.card(id);
    return c.zone==='field'&&c.owner!==seat&&(holyWar?c.type==='follower'&&c.sin:c.type==='location'||c.type==='follower'&&!c.sin&&this.condition(id,'offering'))&&
      this.passive('preventAttackTarget',c,c.owner,'attack')<=0;
  }
  raidPlans(seat,{free=false,extraVoice=0}={}){
    requireMove(seat===this.turn&&integer(extraVoice,0),'Invalid raid plan request');
    if(this.attackLocked(seat)||this.actions<this.raidCost(seat,free))return [];
    const plans=[],base=extraVoice+this.raidBonus(seat);
    for(const holyWar of free?[false]:[false,true]){
      const attackers=this.eligibleAttackers(seat,{holyWar}).map(id=>({id,v:this.voice(id,'attack'),solo:this.condition(id,'soloRaid')})).filter(x=>!(free&&extraVoice>0&&x.solo));
      if(!attackers.length&&!(free&&extraVoice>0))continue;
      const suffix=Array(attackers.length+1).fill(0);
      for(let i=attackers.length-1;i>=0;i--)suffix[i]=suffix[i+1]+attackers[i].v;
      for(const target of this.cardsIn(1-seat,'field',c=>this.attackTargetAllowed(seat,c.id,holyWar))){
        const required=(target.type==='follower'?this.voice(target.id,'normal'):this.guard(target.id))-base;
        const visit=(i,chosen,sum)=>{
          if(sum>=required&&(chosen.length||free&&extraVoice>0)){
            if((chosen.length===1&&!free)||chosen.every(x=>sum-x.v<required)){
              const plan={ids:chosen.map(x=>x.id),target:target.id,uncertain:false};
              if(holyWar)plan.holyWar=true;
              plans.push(plan);
            }
            return;
          }
          if(sum+suffix[i]<required)return;
          for(let j=i;j<attackers.length;j++){
            if(chosen.some(x=>x.solo)||chosen.length&&attackers[j].solo)continue;
            visit(j+1,[...chosen,attackers[j]],sum+attackers[j].v);
          }
        };
        visit(0,[],0);
      }
    }
    return plans;
  }
  attack(seat,ids,target,{free=false,extraVoice=0,holyWar=false}={}){
    this.alive();
    requireMove(seat===this.turn&&this.phase==='main'&&!this.attackLocked(seat)&&Array.isArray(ids)&&distinct(ids)&&integer(extraVoice,0)
      &&(ids.length>0||(free&&extraVoice>0))&&(!holyWar||!free&&extraVoice===0)&&this.attackTargetAllowed(seat,target,holyWar),'Illegal raid declaration');
    const legal=this.eligibleAttackers(seat,{holyWar});
    requireMove(ids.every(id=>legal.includes(id)),'Invalid raiding follower');
    requireMove(!ids.some(id=>this.condition(id,'soloRaid'))||(ids.length===1&&extraVoice===0),'A solo raider cannot join other attackers');
    const total=ids.reduce((n,id)=>n+this.voice(id,'attack'),0)+extraVoice+this.raidBonus(seat),
      guard=this.card(target).type==='follower'?this.voice(target,'normal'):this.guard(target);
    requireMove(total>=guard,'Eligible attackers fall short of guard');
    const after=new Map(ids.filter(id=>this.spec(id).afterOwnRaid).map(id=>[id,this.spec(id).afterOwnRaid]));
    this.spend(this.raidCost(seat,free));this.raidsMade.add(seat);const bonus=this.raidBonus(seat);this.attackBonuses.delete(seat);
    const event={seat,ids:[...ids],target,total,guard,free,extraVoice,bonus};
    if(holyWar)event.holyWar=true;
    this.event('attack',event);
    this.fire('raidDeclared',event,seat);
    let exileInstead=false;
    for(const id of ids){
      if(!this.result&&this.card(id).zone==='field'&&this.run(id,'raidExileReplacement',event))exileInstead=true;
    }
    for(const id of ids)if(this.card(id).zone==='field')this.sin(id);
    let targetRemoved=false;
    if(!this.result&&this.card(target).zone==='field')targetRemoved=exileInstead?this.exile(target):this.destroy(target);
    for(const [id,fn] of after)if(!this.result)this.withOrigin({id,handler:'afterOwnRaid'},()=>fn(this,id,seat,{...event,targetRemoved,exileInstead}));
    return true;
  }
  legalActions(seat){
    this.alive();
    requireMove(seat===this.turn&&this.phase==='main','Not current main phase');
    const out=[];
    for(const c of this.cardsIn(seat,'field')){
      const s=this.spec(c.id);
      if(this.active(c)&&s.quick&&!this.quickUsed.has(c.id)&&(!s.canQuick||this.run(c.id,'canQuick')))out.push({kind:'quick',id:c.id});
      if(this.actions>0&&c.type==='location'&&s.location&&!this.locked(seat,'location'))out.push({kind:'location',id:c.id});
      if(c.type==='ritual'&&!this.locked(seat,'ritual')&&this.ritualReady(c.id))out.push({kind:'end',ritual:c.id});
    }
    if(this.cardsIn(seat,'deck').length||!out.some(x=>x.kind==='end'))out.push({kind:'end'});
    for(const c of this.cardsIn(seat,null,x=>['hand','plot'].includes(x.zone)))
      if((c.type!=='leader'||this.unlocked())&&this.actions>=this.playCost(c.id)){
        if(this.condition(c.id,'ascension'))out.push(...this.ascensionPlans(c.id));
        else out.push({kind:'play',id:c.id});
      }
    if(this.actions>=this.raidCost(seat))out.push(...this.raidPlans(seat).map(x=>({kind:'attack',...x})));
    if(this.actions>=2)for(const c of this.cardsIn(seat,'discard',x=>x.type==='ritual'))out.push({kind:'rebuild',id:c.id});
    return out;
  }
  end(ritual){
    const seat=this.turn;
    if(ritual!==undefined){
      const c=this.card(ritual);requireMove(c.owner===seat&&!this.locked(seat,'ritual')&&this.ritualReady(ritual),'Not an eligible ritual');
      this.resolveCountered('ritual',ritual,()=>this.complete(ritual));
    }else if(!this.cardsIn(seat,'deck').length){this.win(1-seat,'empty-deck-ritual-not-executed');return;}
    if(this.result)return;
    const hand=this.cardsIn(seat,'hand').map(c=>c.id),
      n=hand.length-Math.max(0,6-this.passive('handLimitReduction',null,seat,'endTurn'));
    if(n>0){
      for(const id of this.choose(seat,'ending-discard',hand,{min:n,max:n}))this.discard(id);
    }
    this.draw(seat,2,{upTo:true});
    this.event('turn-end',{seat,remainingActions:this.actions});
    this.attackLocks.forEach((until,owner)=>{if(until<=this.turnNumber)this.attackLocks.delete(owner);});
    this.modifiers=[];this.attackBonuses.clear();this.accusationLocks.clear();this.quickUsed.clear();this.chantsSeen.clear();this.spellsPlayed.clear();this.raidsMade.clear();
    for(const [key,turn] of this.turnLocks)if(turn<=this.turnNumber)this.turnLocks.delete(key);
    this.turn=1-seat;this.turnNumber++;this.actions=2;this.event('turn-start',{actions:this.actions});
  }
  act(action){
    this.alive();requireMove(this.phase==='main'&&action&&typeof action.kind==='string','Invalid game action');
    return this.withOrigin({action:{...action},seat:this.turn},()=>{
      this.event('action',{action:{...action}});
      let result;
      switch(action.kind){
        case 'play':result=this.play(action.id,action.payments);break;
        case 'quick':result=this.quick(action.id);break;
        case 'location':result=this.locationAction(action.id);break;
        case 'rebuild':result=this.rebuild(action.id);break;
        case 'attack':result=this.attack(this.turn,action.ids,action.target,{holyWar:!!action.holyWar});break;
        case 'end':result=this.end(action.ritual);break;
        default:throw new IllegalMove('Unknown action '+action.kind);
      }
      this.invariant();return result;
    });
  }
  invariant() {
    const invariantFail=(msg,context={})=>{throw new InvariantError(msg,context);};
    if(this.registry.size!==48)invariantFail('Card conservation invariant',{count:this.registry.size});
    for(const [id,c] of this.registry){
      if(c.id!==id||!zones.has(c.zone)||!id.startsWith(c.originalOwner+':')||![0,1].includes(c.owner))
        invariantFail('Identity or zone invariant',{id,c});
      if(c.parasite){
        const attachment=this.registry.get(c.parasite);
        if(c.zone!=='field'||c.type!=='location'||c.locationType!=='荒野'||c.guard!==c.volume||
           attachment?.zone!=='field'||attachment?.attachedTo!==id)invariantFail('Transformed woodland invariant',{id});
      }
      if(c.sin&&(c.zone!=='field'||c.type!=='follower'))invariantFail('Sin applies only to a field follower',{id});
      if(c.guardTarget){
        const target=this.registry.get(c.guardTarget);
        if(c.zone!=='field'||c.type!=='follower'||c.sin||!integer(c.guardAmount,1)||target?.zone!=='field'||target?.owner!==c.owner||target?.type!=='location')
          invariantFail('Guard relation invariant',{id});
      }else if(c.guardAmount!==0)invariantFail('Orphan guard amount',{id});
      if(c.deconstructTarget){
        const target=this.registry.get(c.deconstructTarget);
        if(c.zone!=='field'||c.type!=='follower'||c.sin||!integer(c.deconstructAmount,1)||target?.zone!=='field'||target?.owner!==c.owner||target?.type!=='ritual')
          invariantFail('Deconstruction relation invariant',{id});
      }else if(c.deconstructAmount!==0)invariantFail('Orphan deconstruction amount',{id});
      if(c.attachedTo&&(c.zone!=='field'||c.type!=='spell'||this.registry.get(c.attachedTo)?.zone!=='field'))invariantFail('Attachment invariant',{id});
      if(c.zone==='sacrifice'){
        const target=this.registry.get(c.sacrificedTo);
        if(target?.zone!=='field'||target?.type!=='ritual'||target?.owner!==c.owner)invariantFail('Sacrifice relation invariant',{id});
      }else if(c.sacrificedTo)invariantFail('Orphan sacrifice pointer',{id});
      if(c.zone==='score'&&c.type!=='ritual')invariantFail('Non-ritual in score zone',{id});
      if(c.zone==='limbo'&&!this.result)invariantFail('Unresolved limbo card at action boundary',{id});
    }
    if(!integer(this.actions,0)||this.actions>(this.turnNumber===1?1:2))invariantFail('Action budget invariant',{actions:this.actions});
    return true;
  }
}
module.exports={Game,UnsupportedRule,IllegalMove,InvariantError};
