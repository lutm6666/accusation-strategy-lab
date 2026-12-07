// node tools/audit-card-rule-consistency.mjs PATH_TO_cards.json PATH_TO_qaData.js
// Source snapshots are read only, never committed or evaluated. Output: stdout JSON.
import fs from 'node:fs';
import crypto from 'node:crypto';
import A from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=process.env.ACC_AUDIT_ROOT??fileURLToPath(new URL('../',import.meta.url));
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const J=p=>JSON.parse(read(p));
const [cardsPath,qaPath]=process.argv.slice(2);
A.ok(cardsPath&&qaPath,'Supply the raw upstream card and compiled QA snapshots.');
const manifest=J('data/card-rules/index.json'), rules=J('rules/rules.json');
const paper=read('rules/COMPLETE_RULEBOOK.md'), timing=read('rules/TIMING_AND_RESOLUTION.md');
const base='https://accusation-card-tool.pages.dev/';
const qaUrl=cat=>base+'#/qa/'+encodeURIComponent(cat);
const buffer=fs.readFileSync(cardsPath), qaBuffer=fs.readFileSync(qaPath);
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
A.equal(hash(buffer),manifest.upstream.sha256,'Upstream drift: review snapshot before trusting comparison.');
A.ok(paper.includes('P13')&&timing.includes('飛升支付在打出前完成'));
const flight=rules.keywords.ascension;
for(const [k,v] of Object.entries({entry:'turn_action_play_only',canAccuse:false,otherEffectEntryAllowed:false,paymentTiming:'before_play',materialOwner:'self',materialZone:'field',paymentDestination:'exile',maxSymbolsPerMaterial:1}))A.equal(flight[k],v,k);
A.deepEqual(flight.excludedMaterialTypes,['leader']);
A.equal(rules.keywords.holy_war.allAttackersMustHaveKeyword,true);
A.equal(rules.keywords.offering.canAccuse,false);
A.equal(rules.keywords.offering.canAttack,false);
A.deepEqual(rules.accusation.sequence,['reveal_eligible_follower','negate_enemy_effect','resolve_accuser_accusation_trigger','place_accuser_on_own_field','make_accuser_sinful']);
A.equal(rules.timing.directEffectTriggeredByAnotherEffectMayBeAccused,false);
const src=JSON.parse(buffer), rows=manifest.groups.flatMap(g=>J(g.path));
const index=new Map(rows.map(x=>[x.id,x]));
A.equal(src.length,213);A.equal(new Set(src.map(x=>x.id)).size,213);A.equal(rows.length,213); A.equal(index.size,213);
const tick=String.fromCharCode(96);
const categoryPattern=new RegExp('category:'+tick+'((?:\\\\.|[^'+tick+'])*)'+tick+',questions:\\[(.*?)\\]\\}','gs');
const qaPattern=new RegExp('q:'+tick+'((?:\\\\.|[^'+tick+'])*)'+tick+',a:'+tick+'((?:\\\\.|[^'+tick+'])*)'+tick,'gs');
const qa=new Map([...qaBuffer.toString('utf8').matchAll(categoryPattern)].map(m=>[
 m[1],[...m[2].matchAll(qaPattern)].map(q=>({question:q[1],answer:q[2]}))
]));
A.equal(qa.size,10);A.equal([...qa.values()].reduce((n,q)=>n+q.length,0),62);
const assertions=[
 ['通用規則',3,/控訴時/,/先觸發控訴時效果，再放置到場上/,'resolve accuser trigger before entering/own symbols'],
 ['通用規則',16,/觸發其他效果/,/先結算最新的效果/,'suspend current effect for nested trigger, then resume'],
 ['通用規則',19,/控制權/,/附著魔法的控制權未改變/,'attachment controller does not follow host controller'],
 ['通用規則',20,/基礎效果/,/再結算星塵效果/,'incomplete base does not itself suppress Stardust'],
 ['瘋人院',2,/安眠藥/,/再確認敵方是否控訴/,'Hypnotist returns a follower after applying the affected spell Calamity, before accusation'],
 ['瘋人院',4,/實習護士/,/打出《實習護士》的玩家/,'The player who played the follower selects enemy targets'],
 ['逐光者',1,/複數的聖戰/,/合計聲量仍需大於等於/,'eligible Holy War attackers can combine Voice'],
 ['白狐神社',1,/遺忘神龕/,/未被控訴，即可完成/,'specific direct completion ignores original ritual condition'],
 ['禁忌廚房',2,/供品信徒變為罪惡/,/只能被聖戰/,'sinful offering loses normal targeting eligibility'],
 ['禁忌廚房',3,/觸發供品信徒/,/先結算最新的效果/,'offering destruction interrupts current effect'],
 ['禁忌廚房',4,/冷藏櫃/,/不受敵方控訴影響/,'Fridge triggers at ritual execution attempt'],
 ['放逐者',1,/放逐者屬於/,/皆可/,'neutral ordinary card fits either side'],
 ['放逐者',2,/空白/,/先計算星塵/,'lock Stardust before Blank returns to hand'],
 ['放逐者',4,/黑尾/,/災厄、聲量可被減為負數/,'negative Voice and Calamity possible; do not clamp to zero']
];
const qaChecks=assertions.map(([category,n,q,a,fact])=>{const item=qa.get(category)?.[n-1];A.ok(item&&q.test(item.question)&&a.test(item.answer),category+' Q'+n+' changed');return{category,questionIndex:n,source:qaUrl(category),fact};});
const keys=['id','name','type','faction','source','calamity','volume','guard','stardust','locationType','symbols'];
const words={聖戰:'holy_war',供品:'offering',飛升:'ascension'};
const ranks={checked:0,source_anomaly:1,engine_boundary:2,stale_metadata:3,mismatch:4};
function* deep(x){if(x&&typeof x==='object'){yield x;for(const v of Object.values(x))yield* deep(v);}}
const has=(c,p)=>[...deep(c.effects)].some(v=>v.op&&p(v));
const same=(a,b)=>!!a&&!!b&&Object.keys(a).length===Object.keys(b).length&&Object.entries(a).every(([k,v])=>b[k]===v);
const paperRef=photo=>({type:'paper_verified',path:'rules/COMPLETE_RULEBOOK.md',photo});
const qaRef=(category,questionIndex)=>({type:'qa_snapshot_rechecked',category,questionIndex,url:qaUrl(category)});
const out=src.map(u=>{
 const c=index.get(u.id);A.ok(c,'missing '+u.id);
 const findings=[], ownKeywords=[];
 const add=(level,code,description,evidence={type:'upstream_card_snapshot',url:c.sourceUrl})=>findings.push({level,code,description,evidence});
 const raw=u.effect, empty=raw.includes('沒有任何效果');
 for(const k of keys)if(JSON.stringify(u[k])!==JSON.stringify(c[k]))add('mismatch','printed_field',k+' differs from source');
 if(c.sourceUrl!==base+'card/'+u.id+'/')add('mismatch','source_url','Incorrect permanent card link');
 if(empty!==(c.effects.length===0))add('mismatch','effect_presence','Explicit no effect vs encoded presence differs');
 for(const [word,k] of Object.entries(words)){
  const inherent=u.type==='信徒'&&raw.startsWith(word), found=c.keywords?.find(x=>x.rule===k);
  if(inherent)ownKeywords.push(k);
  if(raw.includes(word)!==!!found||(found&&found.referenceOnly===inherent))add('mismatch','keyword_ownership','Inherent instead of reference-only classification differs: '+word);
 }
 if(ownKeywords.includes('ascension')){
  const symbols=Object.fromEntries([...raw.split('。')[0].matchAll(/\((\d+)\*([^()]+)\)/g)].map(m=>[m[2],Number(m[1])]));
  if(!Object.keys(symbols).length||!has(c,o=>o.op==='require_flight_symbols'&&same(symbols,o.symbols)))add('mismatch','ascension_symbols','Starting icon requirements differ');
  if(!c.effects.some(e=>e.limits?.procedure==='paper_verified'&&e.limits?.reference==='rules/rules.json#/keywords/ascension'))add('stale_metadata','ascension_procedure_marker','General payment/placement procedure is verified by P13, not wholly unknown',paperRef('P13'));
  add('engine_boundary','ascension_reduction_edges','Do not infer reduction floor/order, payment-trigger interleaving or replacement-symbol edge cases',paperRef('P13'));
 }
 if(u.id==='cen11'&&c.notes.some(n=>n.includes('飛升通用程序待核')))add('stale_metadata','ascension_wildcard_note','Supplier-only card; general rules known, wildcard interactions still open',paperRef('P13'));
 if(['cen18','cen20','cen21'].includes(u.id)){
  const good=has(c,o=>o.stat==='flight_requirement'&&o.delta===-1&&(u.id==='cen20'?o.repeat?.per_symbol_group?.symbol==='醫藥'&&o.repeat?.per_symbol_group?.size===3:o.duration==='this_turn'));
  if(!good)add('mismatch','ascension_modifier','Printed modifier amount, group, or duration differs');
  add('engine_boundary','ascension_modifier_interaction','Do not assume a floor or discount allocation order from this modifier',paperRef('P13'));
 }
 for(const [rule,word] of [['holy_war','聖戰'],['offering','供品']])if(ownKeywords.includes(rule)&&!has(c,o=>(o.keyword??o.name)===word))add('mismatch','keyword_operation','Missing keyword operation: '+word);
 if(ownKeywords.includes('offering')){
  if(!c.effects.some(e=>e.trigger==='self_destroyed'))add('mismatch','offering_destroyed','Missing per-card destruction trigger');
  add('engine_boundary','offering_sinful_target','Sinful offering loses the keyword; ordinary attack no longer valid',qaRef('禁忌廚房',2));
 }
 if(['mot09','exi33'].includes(u.id)&&!has(c,o=>['raid_must_be_solo','require_solo_attack'].includes(o.op)))add('mismatch','solo_attack','Printed solo attack restriction not encoded');
 if(u.id==='mot23'&&!has(c,o=>o.op==='grant_keyword'&&o.keyword==='聖戰'))add('mismatch','attached_holy_war','Attached follower must receive Holy War');
 if(u.type==='信徒'&&raw.includes('無法控訴')&&!has(c,o=>o.op==='prohibit_accuse'||(o.op==='prevent'&&o.event==='accuse')))add('mismatch','explicit_no_accusation','Printed accusation prohibition not encoded');
 if(raw.includes('這個信徒控訴時')){
  if(!c.effects.some(e=>['source_accuses','self_accuses','self_accuses_or_becomes_sinful'].includes(e.trigger)))add('mismatch','own_accusation_trigger','Missing trigger');
  add('engine_boundary','accusation_entry_order','Resolve before entry or own symbol contribution; self-exile/replacements need dedicated execution cases',qaRef('通用規則',3));
 }
 const chant=raw.includes('詠頌：');
 if(chant&&!c.effects.some(e=>e.kind==='chant'||/^chant/.test(e.trigger)))add('mismatch','chant_marker','No event for printed chant');
 if(raw.includes('地點行動：')&&!c.effects.some(e=>e.kind==='location_action'||/^location_action/.test(e.trigger)))add('mismatch','location_action_marker','No event for printed location action');
 if(u.type==='儀式'&&!c.effects.some(e=>e.trigger==='ritual_execution'&&e.conditions?.length&&e.operations.some(o=>o.op==='complete_ritual')))add('mismatch','ritual_execution','Missing condition-governed ritual execution and completion');
 if(u.type==='教主'&&!c.effects.some(e=>e.trigger==='own_turn_quick_effect'&&e.limits?.uses===1&&e.limits?.regularActionCost===0))add('mismatch','leader_quick_effect','Missing own-turn once-per-effect zero regular action cost');
 const star=c.effects.find(e=>e.kind==='stardust');
 if(raw.includes('星塵效果：')!==!!star)add('mismatch','stardust_presence','Source stardust branch presence differs');
 if(star&&(star.activation?.snapshot!=='at_spell_play'||!star.activation?.canceled_if_spell_accused||star.activation?.amount!==u.stardust))add('mismatch','stardust_activation','Amount, snapshot or effect cancellation differs',paperRef('P11'));
 const modifiesOwnSpellCalamity=/星塵效果：[^]*這個魔法的?災厄增加/.test(raw);
 if(modifiesOwnSpellCalamity!== (star?.activation?.stage==='pre_accusation_calamity')||
    (modifiesOwnSpellCalamity&&star?.trigger!=='spell_played_before_accusation'))add('mismatch','stardust_calamity_timing','Own spell Calamity must be adjusted before opening accusation',paperRef('P11'));
 if(u.id==='asy12'&&!c.effects.some(e=>e.timing==='after_calamity_modifier_before_accusation'))add('mismatch','hypnotist_timing','Missing source-confirmed timing after Calamity adjustment before accusation',qaRef('瘋人院',2));
 if(u.id==='asy13'&&!has(c,o=>o.target==='enemy_board_followers'&&o.chooser==='source_playing_player'))add('mismatch','nurse_choice','Enemy targets are selected by the player who played this follower',qaRef('瘋人院',4));
 if(u.type==='信徒'&&u.stardust!==undefined&&!star)add('source_anomaly','follower_stardust_without_branch','Source numeric field exists but snapshot has no stardust branch; do not invent one');
 if(star?.conditions?.some(t=>t.stat==='stardust'&&!t.snapshot&&!t.evaluate_at))add('engine_boundary','no_second_stardust_guard','Use locked activation instead of rechecking redundant threshold at resolution',paperRef('P11'));
 if(['vir24','cen24'].includes(u.id)){
  const exact=u.id==='vir24'?{threshold:5,stat:'exiled_followers',owner:'both'}:{threshold:8,stat:'symbol_count',owner:'enemy'};
  if(star?.activation?.amount!==exact.threshold||!star.operations.some(o=>o.op==='win')||!star.conditions?.some(t=>t.stat===exact.stat&&t.gt?.stat==='field_followers'&&t.gt.owner===exact.owner))add('mismatch','alternate_win_comparison','Stardust alternate win requires correct strict-greater-than comparator and scopes');
  add('engine_boundary','alternate_win_stardust_eval','Use locked Stardust, live zone counts and no leaders in follower counts; end-to-end result untested',qaRef('通用規則',20));
 }
 if(u.id==='vir24')add('engine_boundary','reference_voice_after_exile','No separate ruling for retaining the selected follower’s dynamic Voice after exile');
 if(u.id==='mot03')add('engine_boundary','game_start_order','Printed start-of-game discard encoded; exact window relative to mulligan not independently confirmed');
 if(u.id==='kit19')add('engine_boundary','ritual_attempt_not_success','Triggers when an execution is attempted, even if accused; ritual completion is a separate event',qaRef('禁忌廚房',4));
 if(u.id==='exi03')add('engine_boundary','negative_stats','Calamity/Voice may be negative; no arbitrary clamp in any engine',qaRef('放逐者',4));
 if(u.id==='exi07')add('engine_boundary','stardust_before_return','Lock Stardust before returning Blank to hand; generic spell-play event is not a complete contract',qaRef('放逐者',2));
 const seen=new Set();
 for(const link of c.rulings){
  const cat=link.category;
  if(typeof cat!=='string'||!qa.has(cat)||link.source!==qaUrl(cat)||seen.has(cat))add('mismatch','qa_category_url','Malformed, unknown or duplicate QA category / URL');
  seen.add(cat);
  for(const n of link.questionIndexes)if(!Number.isInteger(n)||n<1||!qa.get(cat)?.[n-1])add('mismatch','qa_question_index','QA question is absent: '+String(cat)+' '+n);
 }
 return{id:u.id,name:u.name,type:u.type,sourceUrl:c.sourceUrl,ownKeywords,status:findings.reduce((status,r)=>ranks[r.level]>ranks[status]?r.level:status,'checked'),checks:{explicitNoEffect:empty,chant,stardust:!!star,engineExecutionVerified:false},findings};
});
const count=(xs,k)=>xs.reduce((acc,x)=>(acc[x[k]]=(acc[x[k]]??0)+1,acc),{});
const findings=out.flatMap(c=>c.findings);
const ash=src.map(c=>c.symbols.filter(x=>x==='灰燼').length);
console.log(JSON.stringify({schemaVersion:1,scope:'213 cards, selected semantic consistency checks; not independent full card translation or executable simulation',sources:{upstream:manifest.upstream,cardSha256:hash(buffer),qaSha256:hash(qaBuffer),paperRevision:rules.revision,rules:['rules/COMPLETE_RULEBOOK.md','rules/rules.json','rules/KEYWORDS.md','rules/TIMING_AND_RESOLUTION.md','rules/RULINGS.md']},qaChecks,counts:{cards:out.length,perStatus:count(out,'status'),findingsByLevel:count(findings,'level'),flying:out.filter(c=>c.ownKeywords.includes('ascension')).length,holyWar:out.filter(c=>c.ownKeywords.includes('holy_war')).length,offering:out.filter(c=>c.ownKeywords.includes('offering')).length,ashCards:ash.filter(Boolean).length,ashIcons:ash.reduce((a,b)=>a+b,0)},policy:'checked = selected tests passed, not complete effect or engine verification. Boundaries cannot default to no-op.',cards:out},null,2));
if(findings.some(f=>f.level==='mismatch'||f.level==='stale_metadata'))process.exitCode=1;
