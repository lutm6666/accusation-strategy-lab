'use strict';
(() => {
 const $=id=>document.getElementById(id), node=(tag,t,cl)=>{const n=document.createElement(tag);if(t!=null)n.textContent=t;if(cl)n.className=cl;return n;};
 const button=(t,fn,cl)=>{const b=node('button',t,cl);b.type='button';b.addEventListener('click',fn);return b;};
 const deckNames={fox:'白狐神社',cro:'鴉教團',dor:'門教團',asy:'瘋人院',mot:'逐光者',kit:'禁忌廚房',vir:'疫病中心',cen:'紫靈山'};
 Object.entries(deckNames).forEach(([key,label])=>$('deck').append(new Option(label,key)));
 const zones={field:'場上',hand:'手牌',deck:'牌庫',plot:'陰謀區',discard:'棄牌區',exile:'除外區',score:'計分區',sacrifice:'獻祭牌'};
 const root=$('setup-go').dataset.backend||location.origin;
 const storageKey='accusation.remote-1v1.last.v1';
 const storage=(kind,val)=>{try{return kind==='read'?JSON.parse(localStorage.getItem(storageKey)):localStorage.setItem(storageKey,JSON.stringify(val));}catch{return null;}};
 const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
 const fragment=new URLSearchParams(location.hash.slice(1));
 const joinRoom=/^[0-9a-f]{32}$/.test(fragment.get('room')??'')?fragment.get('room'):null;
 let invite=/^[0-9a-f]{64}$/.test(fragment.get('invite')??'')?fragment.get('invite'):null;
 if(location.hash)history.replaceState(null,'',location.pathname+location.search);
 let pollBusy=false, saved=storage('read'),room=null,auth=null,pendingToken=null,view=null,busy=false,timer=null,failures=0,choice=[],raid=null,dialogHidden=false;
 const cue=$('play-preview'),previewSetting=$('preview-enabled'),previewKey='accusation.remote-1v1.preview.v1';
 const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
 let cueQueue=[],cueTimer;
 try{previewSetting.checked=localStorage.getItem(previewKey)!=='false';}catch{}
 previewSetting.addEventListener('change',()=>{
  try{localStorage.setItem(previewKey,String(previewSetting.checked));}catch{}
  if(!previewSetting.checked){cueQueue=[];if(cue.open)cue.close();}
 });
 function nextPreview(){
  clearTimeout(cueTimer);
  const card=cueQueue.shift();
  if(!card){drawDecision();return;}
  $('preview-title').textContent=(card.kind==='counter-reveal'?'控訴：':'打出：')+card.name;
  const host=$('preview-card');host.replaceChildren();
  globalThis.ACC_PRINTED_CARD.append(host,card,{facts:true,art:'reveal'});
  if($('decision').open)$('decision').close();
  if(!cue.open)cue.showModal();
  cueTimer=setTimeout(()=>cue.close(),2400);
 }
 cue.addEventListener('close',()=>{clearTimeout(cueTimer);$('preview-card').replaceChildren();if(!cue.open)nextPreview();});
 $('preview-skip').addEventListener('click',()=>{cueQueue=[];cue.close();});
 const announce=t=>$('notice').textContent=t;
 const showError=t=>{$('error').textContent=t;$('decision-error').textContent=t;$('refresh').hidden=!room||!t;};
 const api=async (part,{post,credential=auth}={})=>{
  const headers={};if(credential)headers.Authorization='Bearer '+credential;
  if(post!==undefined)headers['Content-Type']='application/json';
  const response=await fetch(root+'/api/duel/rooms'+part,{method:post!==undefined?'POST':'GET',headers,body:post!==undefined?JSON.stringify(post):undefined,
   credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(10000)});
  const result=await response.json().catch(()=>({}));
  if(!response.ok){const e=Error(result.error||'目前無法連到遠端對戰服務。');e.status=response.status;throw e;}
  return result;
 };
 function inviteLink(){const url=new URL(location.pathname,location.origin);url.hash=new URLSearchParams({room,invite});return url.href;}
 function store(){if(room&&auth)storage('write',{room,auth,invite:view?.seat===0&&view.status==='waiting'?invite:null});}
 function apply(result){
  const sameRoom=room===result.room;
  if(!sameRoom)room=result.room;
  if(view&&view.revision>result.view.revision||view?.revision===result.view.revision&&view.status===result.view.status)return;
  const incoming=result.view;
  const prior=Object.is(view?.seat,incoming.seat)&&view?.history&&sameRoom?view.history.findLast(e=>e.preview)?.preview.serial??-1:null;
  if(prior!=null&&previewSetting.checked&&!reducedMotion.matches&&!document.hidden&&!$('inspect').open){
   const newCues=(incoming.history??[]).flatMap(e=>e.preview?.serial>prior?[e.preview]:[]);
   cueQueue.push(...newCues.slice(-3));
   if(newCues.length&&!cue.open)nextPreview();
  }
  view=incoming;choice=[];raid=null;dialogHidden=false;store();render();
 }
 function schedule(){
  clearTimeout(timer);
  if(room&&!['finished','stopped'].includes(view?.status))
   timer=setTimeout(poll,document.hidden?10000:Math.min(1500*2**failures,12000));
 }
 async function poll(){
  if(busy||pollBusy||!room||!auth){schedule();return;}
  pollBusy=true;try{apply(await api('/'+room));failures=0;showError('');}
  catch(e){failures++;showError(e.status?e.message:'暫時連不上，正在重新連線。');if(e.status===403||e.status===404){clearTimeout(timer);pollBusy=false;return;}}
  pollBusy=false;schedule();
 }
 async function begin(e){
  e.preventDefault();if(busy)return;busy=true;$('setup-go').disabled=true;showError('');
  try{
   pendingToken??=token();
   const result=joinRoom&&invite?await api('/'+joinRoom+'/join',{post:{deck:$('deck').value,token:pendingToken,invite},credential:null}):
    await api('',{post:{deck:$('deck').value,token:pendingToken},credential:null});
   auth=pendingToken;pendingToken=null;invite=result.invite??null;apply(result);
  }catch(e){showError(e.status?e.message:'無法連上對戰服務，請稍後重試。');}
  finally{busy=false;$('setup-go').disabled=false;schedule();}
 }
 function inspect(c){
  $('card-title').textContent=c.name;
  const h=$('card-effects');h.replaceChildren();
  globalThis.ACC_PRINTED_CARD.append(h,c,{facts:true,art:'detail'});
  const status=[c.sin?'罪惡':'',c.guard?'駐守 '+c.guard:'',c.deconstruct?'解構 '+c.deconstruct:'',c.attachment?'附著 '+c.attachment:''];
  if(c.printedVoice!=null&&c.voice!==c.printedVoice)status.push('目前聲量 '+c.voice);
  if(c.guardValue!=null)status.push('目前守護 '+c.guardValue);
  const flags=status.filter(Boolean);
  if(flags.length)h.append(node('p','本局狀態：'+flags.join(' · '),'card-live-status'));
  const source=node('a','查看完整卡文與裁定');source.href='https://accusation-card-tool.pages.dev/card/'+encodeURIComponent(c.printedId)+'/';source.target='_blank';source.rel='noopener noreferrer';h.append(source);
  if(!$('inspect').open)$('inspect').showModal();
 }
 function describe(c){
  return [c.type,c.sin?'罪惡':c.type==='信徒'?'非罪惡':'',c.voice!=null?'聲量 '+c.voice+(c.printedVoice!=null&&c.printedVoice!==c.voice?'（原 '+c.printedVoice+'）':''):'',
   c.guardValue!=null?'守護 '+c.guardValue:'',...(c.symbols||[]),c.guard?'駐守 '+c.guard:'',c.deconstruct?'解構 '+c.deconstruct:'',c.attachment?'附著 '+c.attachment:''].filter(Boolean).join(' · ');
 }
 function list(cs){
  const out=node('div',null,'cards');
  for(const c of cs){const b=button(null,()=>inspect(c),'card');if(c.sin)b.dataset.sin='true';globalThis.ACC_PRINTED_CARD.thumbnail(b,c);b.append(node('span',c.name),node('small',describe(c)));out.append(b);}
  return out;
 }
 function openZone(side,key){
  const zone=view.sides[side][key];
  $('zone-title').textContent=(side===view.seat?'你':'對手')+' · '+zones[key]+' '+zone.count+' 張';
  $('zone-cards').replaceChildren(zone.cards.length?list(zone.cards):node('p',zone.count?'此區卡牌未公開':'這區目前沒有牌','counts'));
  if(!$('zone-view').open)$('zone-view').showModal();
 }
 function board(side){
  const s=view.sides[side], own=side===view.seat,p=node('section',null,'side');
  p.append(node('h2',(own?'你':'對手')+' · '+view.labels[side]),
   node('p',`手牌 ${s.hand.count} 張｜計分 ${s.score.count}／2`,'counts'));
  const field=s.field.cards.length?list(s.field.cards):node('p','場上無牌','counts');
  const board=globalThis.ACC_PAPER_BOARD.make({opponent:!own,field,count:key=>s[key].count,onOpen:key=>openZone(side,key)});
  p.append(board);
  if(s.sacrifice.count)p.append(button('供品 '+s.sacrifice.count+' 張',()=>openZone(side,'sacrifice'),'paper-offerings'));
  if(own)p.append(node('h3','你的手牌'),list(s.hand.cards));
  return p;
 }
 const reasons={'ritual-count':'完成兩張儀式','empty-deck-ritual-not-executed':'牌庫用盡且未執行儀式','gu-ancestor':'蠱祖降臨','rat-king':'鼠王'};
 function render(){
  $('lobby').hidden=true;$('invite-panel').hidden=view.status!=='waiting'||!invite;$('play').hidden=view.status==='waiting';
  if(view.status==='waiting'){
   $('invite-out').value=invite?inviteLink():'';if(!invite)showError('房主正在等待對手。請使用建立房間時的邀請連結。');
   return;
  }
  $('match-title').textContent=view.labels.map((v,i)=>(i===view.seat?'你：':'對手：')+v).join('　vs　');
  $('turn').textContent=(view.phase==='mulligan'?'開局調度':'第 '+view.turn+' 回合｜剩 '+view.actions+' 個一般行動')+
   (view.status==='active'?'｜'+(view.pending===view.seat?'等你選擇':'等待對手操作'):'');
  if(view.sides)$('table').replaceChildren(board(1-view.seat),board(view.seat));
  $('history').replaceChildren(...(view.history||[]).map(e=>{
   const row=node('li','第 '+e.turn+' 回合 · '+e.text);
   if(e.preview)row.append(button('看卡',()=>inspect(e.preview),'history-card'));
   return row;
  }));
  announce(view.status==='finished'?(view.result.winner===view.seat?'你獲勝':'對手獲勝')+'：'+(reasons[view.result.reason]??'符合牌卡勝利條件'):
   view.stop||'');
  drawDecision();
 }
 async function commit(answer){
  if(busy)return;busy=true;drawDecision();showError('');
  try{apply(await api('/'+room+'/act',{post:{revision:view.revision,answer}}));}
  catch(e){showError(e.status?e.message:'操作傳送未確認，重新同步後再試。');if(e.status===409||!e.status){busy=false;await poll();}}
  finally{busy=false;drawDecision();schedule();}
 }
 function drawDecision(){
  const d=$('decision'),p=view?.decision,opts=$('decision-options'),send=$('decision-submit'),note=$('decision-note');
  if(cue.open){$('decision-open').hidden=true;return;}
  $('decision-open').hidden=!p||!dialogHidden;
  if(!p||dialogHidden){if(d.open)d.close();return;}
  if(!d.open)d.showModal();
  $('decision-title').textContent=p.kind==='action'?(raid==null?'選擇行動':'選擇參與襲擊的信徒'):p.label;
  note.textContent=p.calamity!=null?`${p.source||'對手的效果'} · 災厄 ${p.calamity}`:
   p.kind!=='action'?(p.order?'依點選順序結算。':'')+' 已選 '+choice.length+'／需選 '+(p.min===p.max?p.min:p.min+'–'+p.max)+' 項。':'';
  opts.replaceChildren();send.replaceChildren();
  opts.classList.toggle('remote-mulligan-grid',p.kind==='mulligan');
  const add=(text,fn,{card=null,index=null}={})=>{
   const r=node('div',null,'pick-line'),b=button(text,fn);
   b.disabled=busy;
   if(index!==null)b.setAttribute('aria-pressed',String(choice.includes(index)));
   if(card){
    if(p.kind==='mulligan'){b.textContent=card.name;b.setAttribute('aria-label','換掉 '+card.name);}
    globalThis.ACC_PRINTED_CARD.thumbnail(b,card);
   }
   r.append(b);if(card&&p.kind!=='mulligan')r.append(button('放大',()=>inspect(card),'info'));opts.append(r);
  };
  function toggle(i,max){
   if(choice.includes(i))choice=choice.filter(n=>n!==i);else if(max===1)choice=[i];else if(choice.length<max)choice.push(i);
   drawDecision();
  }
  if(p.kind==='action'){
   if(raid==null){p.options.forEach((x,i)=>add(x.text,()=>commit(i),{card:x.card}));
    p.raids.forEach((x,i)=>add(x.text,()=>{raid=i;choice=[];drawDecision();}));}
   else {
    const r=p.raids[raid];
    r.attackers.forEach((a,i)=>add(a.text+'（聲量 '+a.voice+(a.solo?'，限單獨襲擊':'')+'）',()=>toggle(i,r.attackers.length),{index:i}));
    const voice=choice.reduce((sum,i)=>sum+r.attackers[i].voice,0);
    note.textContent='已選聲量 '+voice+'／需要 '+r.required;
    const submit=button('確認襲擊',()=>commit({plan:raid,attackers:choice}),'primary');
    submit.disabled=busy||!choice.length||voice<r.required||choice.length>1&&choice.some(i=>r.attackers[i].solo);
    send.append(button('上一步',()=>{raid=null;choice=[];drawDecision();}),submit);
   }
  }else{
   p.options.forEach((x,i)=>add((p.order&&choice.includes(i)?choice.indexOf(i)+1+'. ':'')+x.text,()=>toggle(i,p.max),{index:i,card:x.card}));
   const submit=button(p.kind==='mulligan'&&!choice.length?'保留整手，不調度':p.calamity!=null&&!choice.length?'不控訴':'確認選擇',()=>commit(choice),'primary');
   submit.disabled=busy||choice.length<p.min||choice.length>p.max;send.append(submit);
  }
 }
 $('setup').addEventListener('submit',begin);
 $('resume').addEventListener('click',()=>{room=saved.room;auth=saved.auth;invite=saved.invite;poll();});
 $('refresh').addEventListener('click',()=>poll());
 $('decision-hide').addEventListener('click',()=>{dialogHidden=true;drawDecision();});
 $('decision').addEventListener('cancel',()=>{dialogHidden=true;$('decision-open').hidden=false;});
 $('decision-open').addEventListener('click',()=>{dialogHidden=false;drawDecision();});
 $('zone-close').addEventListener('click',()=>$('zone-view').close());
 $('card-close').addEventListener('click',()=>$('inspect').close());
 $('copy').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(inviteLink());$('copy').textContent='已複製';}catch{$('invite-out').select();}});
 if(invite&&joinRoom){
  if(saved?.room===joinRoom&&saved.auth){room=joinRoom;auth=saved.auth;invite=saved.invite;poll();}
  else {$('setup-go').textContent='加入房間';$('title').textContent='加入朋友的對局';}
 }
 else if(saved?.room&&saved.auth)$('resume').hidden=false;
})();
