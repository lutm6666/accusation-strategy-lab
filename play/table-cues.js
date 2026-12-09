'use strict';
(() => {
 const revealMs=2400, effectMs=760;
 const effects={
  attack:['襲擊','⚔'],destroy:['破壞','✦'],guard:['駐守','盾'],sacrifice:['獻祭','▰'],
  deconstruct:['解構','◇'],exile:['除外','↗'],attach:['附著','∞'], 'counter-reveal':['控訴','！'],
  'effect-nullified':['效果失效','⊘'],'ritual-complete':['儀式完成','◎']
 };
 function frames(g,from){
  const out=[], paid=new Map(), reduced=new Map();
  // Scan the prefix only to carry ascension costs across a response prompt.
  // Never present the unrevealed ascender until its public play event.
  for(let i=0;i<g.trace.length;i++){
   const e=g.trace[i];
   if(e.name==='ascend-payment'){paid.set(e.id,(paid.get(e.id)??0)+1);continue;}
   if(e.name==='ascend-reduction'){reduced.set(e.id,(reduced.get(e.id)??0)+e.symbols.length);continue;}
   if(e.name==='play'){
    const n=paid.get(e.id)??0, reduction=reduced.get(e.id)??0;
    if(i>=from)out.push({kind:'face',id:e.id,seat:e.seat,type:e.type,ms:revealMs,
     ...(n||reduction||g.condition?.(e.id,'ascension')?{ascend:true,n,reduction}:{})});
    paid.delete(e.id);reduced.delete(e.id);
    continue;
   }
   if(i<from)continue;
   const effect=effects[e.name];
   if(!effect)continue;
   if(e.name==='sacrifice'){
    // An offering is face down. Do not retain its ID, name, or original zone.
    out.push({kind:e.name,label:effect[0],glyph:effect[1],sources:[],target:e.ritual,ms:effectMs});
    continue;
   }
   const sources=e.name==='attack'?[...e.ids]:['guard','deconstruct','attach','counter-reveal'].includes(e.name)?[e.id]:[];
   const target=e.target??e.against??e.id;
   out.push({kind:e.name,label:e.holyWar?'聖戰襲擊':effect[0],glyph:effect[1],sources,target,ms:effectMs,
    ...(e.name==='attack'?{value:e.total+' 聲量｜門檻 '+e.guard}:e.name==='guard'?{value:'守護 +'+e.n}:e.name==='deconstruct'?{value:'解構 '+e.n}: {})});
  }
  return out;
 }
 function controller({dialog,content,read,next,skip,step,named,face,enabled}){
  let active=null;
  const el=(tag,txt,cls)=>{const x=document.createElement(tag);if(txt)x.textContent=txt;if(cls)x.className=cls;return x;};
  function stop(){
   if(!active)return;
   const end=active;active=null;clearTimeout(end.timer);
   if(dialog.open)dialog.close();
   content.replaceChildren();
   end.resolve();
  }
  function schedule(){
   clearTimeout(active.timer);
   if(!active.paused)active.timer=setTimeout(advance,active.frames[active.index].ms);
  }
  function draw(){
   const {g,frames,index}=active,c=frames[index];
   step.textContent=(index+1)+'／'+frames.length;
   read.textContent='停留';read.hidden=c.kind!=='face';
   read.setAttribute('aria-pressed','false');
   next.textContent=index===frames.length-1?'繼續對局':'下一段';
   const pane=el('div',null,'table-cue-pane');
   pane.dataset.cue=c.ascend?'ascend':c.kind;
   if(c.kind==='face'){
    const who=c.seat===0?'你':'電腦';
    pane.append(el('p',who+(c.ascend?' · 飛升':' · 打出卡牌'),'table-cue-kicker'));
    pane.append(face(g,c));
    if(c.ascend)pane.append(el('p','除外素材 '+c.n+' 張'+(c.reduction?' · 減免 '+c.reduction+' 個符號':''),'table-cue-value'));
   }else{
    const emblem=el('span',c.glyph,'table-cue-emblem');emblem.setAttribute('aria-hidden','true');
    pane.append(el('h3',c.label),emblem);
    const names=c.sources.map(id=>named(g,id)).join('、');
    const origin=c.kind==='sacrifice'?'1 張覆面供品':names||(c.kind==='attack'?'卡牌效果':'');
    const route=el('p',null,'table-cue-route');
    if(origin)route.append(el('span',origin),el('span',' → ','table-cue-arrow'));
    route.append(el('strong',named(g,c.target)));
    pane.append(route);
    if(c.value)pane.append(el('p',c.value,'table-cue-value'));
   }
   content.replaceChildren(pane);
   content.scrollTop=0;
   schedule();
  }
  function advance(){
   if(!active)return;
   if(++active.index===active.frames.length){stop();return;}
   active.paused=false;draw();
  }
  next.addEventListener('click',advance);
  skip.addEventListener('click',stop);
  read.addEventListener('click',()=>{
   if(!active)return;
   active.paused=!active.paused;
   read.textContent=active.paused?'恢復播放':'停留';
   read.setAttribute('aria-pressed',String(active.paused));
   schedule();
  });
  dialog.addEventListener('cancel',e=>{e.preventDefault();stop();});
  return {stop,willPlay:frames=>frames.length>0&&enabled(),show(g,frames){
   stop();
   if(!frames.length||!enabled())return null;
   const done=new Promise(resolve=>{active={g,frames,index:0,resolve,paused:false,timer:null};});
   draw();dialog.showModal();skip.focus({preventScroll:true});
   return done;
  }};
 }
 const api={frames,controller,revealMs,effectMs};
 if(typeof module!=='undefined')module.exports=api;else globalThis.ACC_TABLE_CUES=api;
})();
