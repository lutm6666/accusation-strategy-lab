'use strict';
(() => {
 const dict=entries=>Object.fromEntries(entries.trim().split('\n').flatMap(line=>line.trim().split('|')).filter(x=>x.includes('=')).map(x=>x.split('=')));
 const kinds=dict(`
 ritual=儀式條件|chant=詠頌|stardust=星塵強化|spell_base=魔法基本效果|spell=魔法效果|location_action=地點行動
 activated=快速／啟動效果|triggered=觸發效果|continuous=持續效果|modifier=數值修正|passive=被動效果|keyword=關鍵字|replacement=替代效果
 `);
 const words=dict(`
 self=己方|opponent=對手|enemy=敵方|both=雙方|all_players=所有玩家|each_player=每位玩家|both_players=雙方玩家|either=任一方|source=此卡|this_card=此卡|self_card=此卡|this_spell=此魔法
 field=場上|board=場上|hand=手牌|discard=棄牌區|deck=牌庫|deck_top=牌庫頂|plot=陰謀區|intrigue=陰謀區|exile=除外區|score=計分區|sacrifice=供品區|under_self_ritual=己方儀式下方
 follower=信徒|followers=信徒|location=地點|locations=地點|spell=魔法|spells=魔法|ritual=儀式|rituals=儀式|leader=教主|card=牌|cards=牌
 volume=聲量|voice=聲量|original_volume=印刷聲量|calamity=災厄|printed_calamity=印刷災厄|original_calamity=原災厄
 attack_volume=襲擊聲量|attack_voice=襲擊聲量|raid_volume=襲擊聲量|accuse_volume=控訴聲量|accusation_volume=控訴聲量|accusation_voice=控訴聲量
 total_guard=總守護|guard=守護|calamity=災厄|ritual_calamity=儀式災厄|ritual_execution_calamity=執行儀式的災厄|execute_ritual_calamity=執行儀式的災厄
 stardust=星塵|stardust_requirement=星塵需求|flight_requirement=飛升需求|symbol_count=符號數|card_count=張數|volume_sum=合計聲量
 distinct_symbol_count=不同符號類別數|sacrificed_card_count=供品張數|completed_rituals=已完成儀式數|field_locations=場上地點數|exiled_followers=除外區信徒數|field_followers=場上信徒數
 ritual_any_symbol_requirement=任意種類的儀式符號需求|this_card_in_zone=此卡位於指定區域|any_card_present=至少有一張符合的牌|target_still_in_zone=目標仍在指定區域|stardust_requirement_satisfied=星塵已達門檻
 gte=至少|lte=至多|gt=嚴格大於|lt=小於|eq=等於|all=全部|any=任意|any_number=任意張數
 this_turn=本回合|current_turn=本回合|own_turn=自己的回合|opponent_next_turn=對手下回合|chosen_opponent_next_turn=指定對手的下回合|target_enemy_next_turn=指定敵方下回合|next_attack_this_turn=本回合下一次襲擊
 while_attached=附著期間|while_this_leader_in_play=此教主在場期間|while_self_guards_that_location=此卡駐守該地點期間|at_effect_trigger=效果觸發時|at_spell_play=打出魔法時|immediately_before_destruction=破壞之前
 floor=無條件捨去|random=隨機|top=最上方|normal=通常方式|non_sinful=非罪惡|sinful=罪惡|attached=已附著|attached_to_by_magic=被魔法附著
 attack=襲擊|raid=襲擊|become_sinful=變為罪惡|accuse=控訴|accuse_chant=控訴詠頌|trigger_stardust=觸發星塵|perform_location_action=執行地點行動|execute_ritual=執行儀式|after_accusing=控訴後
 own_board_followers=己方場上信徒|own_board_follower=己方場上信徒|own_field_follower=己方場上信徒|any_field_follower=場上任一信徒|all_field_followers=全場信徒|enemy_board_follower=敵方場上信徒|enemy_board_followers=敵方場上信徒
 own_board_ritual=己方場上儀式|own_ritual_execution=己方正在執行的儀式|self_ritual_execution=己方正在執行的儀式|target_enemy_hand=指定敵方的手牌
 own_discard_other_card=己方棄牌區另一張牌|own_sacrificed_card=己方供品|card_attacked_by_self=此卡襲擊的目標|first_exiled_follower=第一張被除外的信徒|attached_follower=被附著信徒|attachment_target=附著目標
 optional=可選|combined=合計|base_only=僅基本效果|base=基本效果|base_destroy=基本破壞效果|source_keyword_value=此卡原關鍵字數值|paper_verified=依核對過的紙本規則
 destroy_available=不足時破壞可用目標|destroyed_woodland=已破壞的荒野|destroyed_woodlands=已破壞荒野的張數|restored_follower=恢復為非罪惡的信徒|placed_follower=本效果放置的信徒|cards_discarded_by_this_effect=本效果棄掉的牌
 activated=啟動|chant=詠頌|player=玩家|controller=控制者|chosen_opponent=所選對手|target_opponent=指定對手|original=原印刷|owners=所有者|ally=己方|own=己方|those=這些|same=相同
 `);
 const triggers=dict(`
 continuous=效果持續有效時|own_turn_quick_effect=自己的回合使用快速效果時|ritual_execution=執行本儀式時|chant_resolves=詠頌結算時|normal_play_or_explicit_keyword_activation=用回合行動打出或明確啟動關鍵字時
 while_source_effect_active=此卡的效果有效期間|location_action_resolves=地點行動結算時|spell_resolves=魔法結算時|after_base_resolution=基本效果結算後|own_chant_triggered=己方觸發詠頌時|source_accuses=此卡控訴時|follower_after_accusation=信徒控訴後
 self_first_chant_of_turn_after_resolution=此回合己方首次詠頌結算後|spell_played_before_accusation=打出魔法後、開放控訴前|replace_base=替代基本效果時|source_becomes_sinful=此卡變為罪惡時|self_accuses=此卡控訴時|card_keyword=適用此卡關鍵字時|self_accuses_or_becomes_sinful=此卡控訴或變為罪惡時
 controller_location_action_triggers=控制者觸發地點行動時|controller_plays_spell=控制者打出魔法時|chant=詠頌時|location_action=執行地點行動時|spell_resolves_instead_of_base=魔法結算時替代基本效果|after_base_spell=魔法基本效果後|game_start=遊戲開始時
 after_self_raids=此卡襲擊後|own_wilderness_location_destroyed=己方荒野被破壞時|controller_raids=控制者襲擊時|enemy_end_turn_hand_limit_step=敵方結束回合的手牌上限步驟|self_destroyed=此卡被破壞時
 own_graveyard_location_leaves_board=己方墓園地點離場時|own_ritual_leaves_board=己方儀式離場時|controller_executes_ritual=控制者執行儀式時|after_own_board_ritual_completed=己方場上儀式完成後|after_own_board_follower_destroyed=己方場上信徒被破壞後
 while_active=此卡有效期間|own_spell_played=己方打出魔法時|own_field_wilderness_destroyed=己方場上荒野被破壞時|spell_base_resolves=魔法基本效果結算時|stardust_resolves=星塵結算時|follower_enters_field=信徒進場時|self_card_used_for_flight=此卡作為飛升素材時
 flight_requirement=支付飛升素材時|self_attacks=此卡襲擊時|own_field_follower_exiled=己方場上信徒被除外時|guard_assignment=選擇駐守時|self_becomes_sinful=此卡變為罪惡時|any_follower_accuse_ability_would_trigger=任何信徒的控訴附帶能力即將觸發時
 `);
 const ops=dict(`
 modify=修正數值|search_and_place=搜尋並放置|complete_ritual=完成儀式|repeat=重複下列步驟|move=移動牌|destroy=破壞|apply_keyword=使用關鍵字
 prevent=防止|clear_sinful=解除罪惡|activate_keyword=啟動關鍵字|search=搜尋|choice=選擇分支|discard=棄牌|draw=抽牌|destroy_all=破壞所有符合的牌
 attack=進行襲擊|trigger_effect=觸發效果|set_sinful=變為罪惡|replace=替換效果|exile=除外|sacrifice=獻祭成為供品|set_keyword_value=設定關鍵字數值
 move_all=移動所有符合的牌|restrict=限制|shuffle_into_deck=洗回牌庫|set_action_cost=設定行動消耗|own_symbol_count_at_least=所需己方符號|keyword=關鍵字
 compare=比較|exclude_card_type=排除牌種|prohibit=禁止|cannot_become_sinful=無法變為罪惡|modify_stat_by_lookup=依數量表修正數值|spell_calamity_at_least=魔法災厄下限
 repeat_for_each_full_group=每滿一組重複|modify_stat=修正數值|prevent_becoming_sinful=禁止變為罪惡|stardust_at_least=星塵需求|attach=附著|suppress_effect_box=使效果欄失效
 take_control=奪取控制權|remove_sinful_state=解除罪惡|reveal=公開牌|repeat_for_each=每符合一次重複|raid_must_be_solo=只能單獨襲擊|replace_location_type=變更地點類型
 current_turn_is_controller=目前是控制者回合|move_with_replacement=移動並套用替代|waive_turn_action_cost=免消耗一般行動|first_per_controller_turn=控制者每回合第一次|grant_keyword=賦予關鍵字
 replace_hand_limit=調整手牌上限|discard_hand_excess=超過手牌上限的牌棄掉|optional_or_else=可選，否則改執行另一項|conditional_operation=依條件選擇結算|replace_destination=改變去向
 gain_control=取得控制權|place=放置|return=拿回|play=打出|prohibit_attack=禁止襲擊|attach_spell=附著魔法|prohibit_sin=不能變為罪惡|replace_card_type=變更卡牌類型
 win=獲得勝利|trigger_base_effect=觸發基礎效果|remove_sin=解除罪惡|trigger_spell_base=觸發魔法基礎效果|allow_any_symbol=可用任意符號
 prohibit_accuse=禁止控訴|require_flight_symbols=要求的飛升素材符號|replace_attack_result=替代襲擊結果|allow_guard=允許駐守|prohibit_guard_location_type=禁止駐守指定類型地點
 negate=無效化|disable_printed_abilities=停用印刷能力|has_keyword=具有關鍵字|require_solo_attack=必須單獨襲擊
 `);
 const fields=dict(`
 conditions=條件|operations=依序效果|effects=附帶效果|operation=效果|targets=目標限制|target=目標|duration=持續時間|limits=使用限制|trigger=觸發時機|activation=強化門檻|kind=方式
 stat=數值項目|metric=計算項目|value=數值|amount=數量|count=數量|delta=增減量|owner=歸屬|toOwner=交給|ownerAny=可選歸屬|player=玩家|chooser=由誰選擇|chosenBy=由誰選擇|tie_chooser=平手由誰選擇|actor=執行者|cardType=牌種|cardTypes=牌種|type=類型|newType=變更為類型
 symbol=符號|symbols=符號|locationType=地點類型|location_type=地點類型|from=來源區域|fromZone=來源區域|fromZones=來源區域|fromAny=任一來源|source=來源|sources=可用來源|zone=所在區域|to=移至|toZone=移至|destination=去向|default_destination=預設去向
 conditions=條件|condition=條件|relation=比較|operator=比較|snapshot=判定時間|evaluate_at=判定時間|timing=時機|stage=階段|groupSize=每組大小|group_size=每組大小|rounding=取整|round=取整|perGroup=每滿一組|per_symbol_group=符號分組|repeat=重複次數|per=每
 optional=可選|optional_sequence=可選整段|optional_replacement=替代可選|maximumTargets=目標最多|minimumTargets=目標最少|maxAmount=至多|max_count=至多|max=至多|min=至少|gte=至少|lte=至多|gt=大於|lt=小於|eq=等於|all=包含全部|query=計算方式|left=左側|right=右側|threshold=門檻
 event=事件|events=事件|keyword=關鍵字|name=名稱|state=狀態|selection=選取方式|options=可選項|filter=限制|filters=限制|where=目標須符合|subject=主體|exclude=排除|except=排除|excludeCardType=排除牌種
 result=結果|record_result=記錄結果|resultRef=對照結果|bind=記錄為|bind_result=記錄結果為|of=對照|equal_to=等於|sameCountAs=同等數量|onInsufficientTargets=不足時|position=位置
 uses=使用次數|perTurn=每回合次數|regularActionCost=消耗一般行動|turnActionCost=消耗一般行動|replaces=替代|replacement=替代做法|otherwise=否則|if_true=若成立|if_false=若不成立|one_of=任選其一|limitScope=上限計算範圍
 canceled_if_spell_accused=遭控訴時一併取消|requiresRitualOriginalConditions=須符合原儀式條件|createAccusationWindow=可被控訴|additionalTimes=額外次數|allowsOtherFollowers=可與其他信徒襲擊|reveal=公開
 action=行動種類|effect=效果|fraction=比例|floor_divide=整除後取下限|part=適用段落|procedure=適用程序|guardFrom=守護取自|key=比對項目|table=數值表|groupConstraint=合計限制|valueType=計算方式|fallback=備用結算|sinful=罪惡|guarding=須正在駐守|deconstructing=須正在解構|soloOnly=只能單獨|criterion=判斷項目|before_self_enters_field=本卡進場前|previous_exile_occurred=前段已有卡被除外|reference=對照來源|evidence=裁定依據
 `);
 const compounds=dict(`
 own=己方|enemy=敵方|opponent=對手|both=雙方|each=各|either=任一|first=首次|next=下一次|top=最上方|starting=起始|resolved=已結算|chain=連鎖|entering=進場|follower=信徒|followers=信徒|location=地點|locations=地點|ritual=儀式|rituals=儀式|spell=魔法|spells=魔法|leader=教主
 card=牌|cards=牌|board=場上|field=場上|hand=手牌|deck=牌庫|discard=棄牌區|intrigue=陰謀區|plot=陰謀區|count=數量|turn=回合|in=於|per=每|before=之前|after=之後|used=使用|paid=支付|destroyed=已破壞|wilderness=荒野|exiled=已除外|exile=除外|moved=已移動|other=其他
 target=目標|this=本|self=此卡|chosen=指定|attached=被附著|sacrificed=已獻祭|newly=剛|discarded=已棄掉|symbols=符號|symbol=符號|volume=聲量|accuse=控訴|accused=被控訴|accusing=發起控訴的|playing=打出|source=來源|due=因|player=玩家|non=非|sinful=罪惡|triggering=正在觸發的|ability=能力|execution=執行|current=目前|its=其|that=該|with=帶有|minimum=最低|removed=已移除|base=基本|effect=效果|revealed=已公開|of=的|by=經由|owning=擁有|guarded=被駐守的|guard=駐守|raid=襲擊|deconstruct=解構
 `);
 const corrections={
  fox06:'直接完成並非正常執行：不檢查目標儀式原需求，但仍須自己的詠頌成立。',
  fox07:'先鎖定荒野破壞前的總守護（含駐守加成）。兩名目標逐張處理；後處理者若已離場，不重複破壞也不另選。',
  kit18:'破壞三名不同信徒是代價，玩家排序，必須直接成功破壞三名；連鎖另破壞的不算。其後若沒有儀式可完成，不破壞烤箱，已支付的代價不倒回。',
  cen24:'手牌不足時棄至可棄的上限；星塵勝利仍以己方野性符號數嚴格大於敵方場上信徒數判定。',
  vir07:'每次除外成功後獨立結算：從己方棄牌區放置至多兩張可用荒野，不足照現有張數。',
  vir21:'若附著魔法先離場，仍在場的原信徒立刻恢復原罪惡狀態，不視為重新進場或變罪惡；解除原荒野的駐守，已完成的控制權移轉保留。',
  vir23:'星塵奪取已駐守或已解構的信徒時，先解除現有連結；其附著牌的控制者不變。',
  vir24:'兩段除外的比對只用信徒印刷聲量，不套用控訴或襲擊聲量修正；同聲量的牌由玩家排序逐張除外。',
  dor23:'基本效果與星塵效果不是互為代價。個別步驟依可用卡數盡可能結算。',
  cen11:'免罪不會使本牌喪失控訴資格。合法控訴進場仍不變為罪惡；非罪惡時可參與襲擊。'
 };
 function word(x){
  if(typeof x==='boolean')return x?'是':'否';
  if(typeof x!=='string')return (typeof x==='number'&&x<0?'−'+Math.abs(x):String(x));
  if(words[x])return words[x];
  if(/^(?:https?:|rules\/|[a-z]{3}\d{2})/.test(x)||!/[a-z]/.test(x)||/[\u3400-\u9fff]/.test(x))return x;
  if(x.includes('.'))return x.split('.').map(word).join('的');
  return x.includes('_')?x.split('_').map(k=>compounds[k]??words[k]??k).join(' '):compounds[x]??x;
 }
 function label(k){return fields[k]??words[k]??word(k.replace(/[A-Z]/g,m=>'_'+m.toLowerCase()));}
 function inline(v){return v==null?'':Array.isArray(v)?v.map(inline).join('、'):typeof v==='object'?
  Object.entries(v).filter(([,x])=>x!=null).map(([k,x])=>k==='op'?(ops[x]??word(x)):label(k)+' '+inline(x)).join('；'):word(v);}
 function condition(c){
  if(c&&typeof c==='object'&&!Array.isArray(c)){
   const {metric,stat,relation,operator,owner,symbol,target,value,amount,zone,...rest}=c;
   const cmp=relation??operator??['gte','lte','gt','lt','eq'].find(k=>k in rest);
   if((metric||stat)&&cmp!=null){
    const rhs=value??amount??rest[cmp];delete rest[cmp];
    return [owner&&word(owner),zone&&word(zone),target&&targetText(target),symbol,word(metric??stat),word(cmp),inline(rhs),
     ...Object.entries(rest).map(([k,x])=>label(k)+' '+inline(x))].filter(Boolean).join(' ');
   }
  }return inline(c);
 }
 function targetText(t){
  if(!t||typeof t!=='object'||Array.isArray(t))return inline(t);
  const {owner,zone,cardType,locationType,...other}=t;
  return [owner&&word(owner),zone&&word(zone),locationType||cardType&&word(cardType),
   ...Object.entries(other).map(([k,v])=>label(k)+' '+inline(v))].filter(Boolean).join('');
 }
 function operation(o){
  if(o==null||typeof o!=='object'||Array.isArray(o))return {text:inline(o),children:[]};
  const part=[],children=[];
  if(o.op==='apply_keyword'&&o.keyword==='駐守'&&Number.isInteger(o.value)&&Object.keys(o).length===3)
   return {text:'選擇一個合法的己方地點駐守，使該地點守護 +'+o.value+'。',children};
  if(o.op==='apply_keyword'&&o.keyword==='解構'&&Number.isInteger(o.value)&&Object.keys(o).length===3)
   return {text:'選擇一張合法的己方場上儀式解構，依規則降低 '+o.value+' 點符號需求。',children};
  if(o.op==='modify'&&o.perGroup?.metric==='symbol_count'&&o.target==='source'&&o.metric==='attack_volume'&&o.perGroup.owner==='self'&&Number.isInteger(o.delta)&&Object.keys(o).length===5){
   const g=o.perGroup;
   return {text:'效果觸發時，每有 '+g.groupSize+' 枚己方「'+g.symbol+'」符號，此卡襲擊聲量 '+(o.delta>=0?'+':'−')+Math.abs(o.delta)+'（不足一組不計）。',children};
  }
  for(const [k,v] of Object.entries(o)){
   if(v==null||k==='op')continue;
   if(['operations','effects','operation','replacement','if_true','if_false','one_of','options'].includes(k)&&typeof v==='object'){
    children.push({text:label(k),children:(Array.isArray(v)?v:[v]).map(operation)});
   }else if(k==='requiresRitualOriginalConditions')part.push(v?'須符合原儀式條件':'不必符合原儀式條件');
   else part.push(label(k)+' '+(k==='target'?targetText(v):inline(v)));
  }
  return {text:[ops[o.op]??(o.op?word(o.op):null),...part].filter(Boolean).join(' · '),children};
 }
 function format(record){
  if(!record)return null;
  return {note:corrections[record.id],sections:record.effects.map(e=>{
   const rest=Object.entries(e).filter(([k,v])=>v!=null&&!['id','kind','trigger','activation','conditions','operations'].includes(k));
   const a=e.activation;
   const meta=[e.trigger&&(triggers[e.trigger]??word(e.trigger)),
    a&&[word(a.metric),word(a.operator),a.amount,a.snapshot&&'（'+word(a.snapshot)+'）',a.canceled_if_spell_accused&&'；被控訴則不結算'].filter(x=>x!=null&&x!==false).join(' '),
    ...(e.conditions??[]).map(c=>'條件：'+condition(c)),...rest.map(([k,v])=>label(k)+'：'+inline(v))].filter(Boolean);
   return {title:kinds[e.kind]??word(e.kind),meta,steps:(e.operations??[]).map(operation)};
  })};
 }
 const records=new Map(), groups=['fox','cro','dor','asy','mot','kit','vir','cen','exi'];
 function hydrate(lists){
  for(const list of lists)for(const record of list)records.set(record.id,record);
  if(records.size!==213)throw Error('卡牌資料未齊');
 }
 const ready=typeof document==='undefined'?null:Promise.all(groups.map(async group=>{
  const res=await fetch('data/card-rules/'+group+'.json');
  if(!res.ok)throw Error('卡牌資料未載入');
  return res.json();
 })).then(rows=>{hydrate(rows);return true;}).catch(()=>false);
 function append(host,id,summary){
  const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
  const data=format(records.get(id));
  if(!data){host.append(el('p',summary??'效果資料未載入，請看原卡面。','table-card-effect'));return;}
  const outer=el('div',null,'table-full-effects');
  if(summary)outer.append(el('p',summary,'table-card-effect'));
  const list=(parent,steps)=>{
   if(!steps.length)return;
   const l=el(steps.length===1?'ul':'ol',null,'table-effect-list');parent.append(l);
   for(const s of steps){const item=el('li',s.text);list(item,s.children);l.append(item);}
  };
  for(const part of data.sections){
   const section=el('section',null,'table-effect-part');
   section.append(el('h5',part.title));
   for(const m of part.meta)section.append(el('p',m,'table-effect-meta'));
   list(section,part.steps);
   outer.append(section);
  }
  if(!data.sections.length)outer.append(el('p','無額外效果。','table-effect-meta'));
  if(data.note){const p=el('p','裁定：'+data.note,'table-effect-note');outer.append(p);}
  host.append(outer);
 }
 const ritualConditions=id=>records.get(id)?.effects.find(e=>e.kind==='ritual')?.conditions;
 const api={format,append,ready,ritualConditions};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 else globalThis.ACC_CARD_EFFECTS=api;
})();
