const sym=(symbol,amount)=>({metric:'symbol_count',owner:'self',zone:'field',symbol,operator:'gte',amount});
const card=(owner,zone,cardType,amount,test={})=>({metric:'card_count',owner,zone,cardType,operator:'gte',amount,...test});
const have=(...ids)=>({metric:'any_card_present',owner:'self',zone:'field',cardIds:ids});
const complete={op:'complete_ritual',target:'this_card'};
const priority={};
const rt=(id,...conditions)=>(priority[id]={effects:[{kind:'ritual',trigger:'ritual_execution',conditions,targets:['this_card'],operations:[complete]}]});
rt('cro02',sym('凋零',4),card('self','discard','信徒',4));
rt('cro03',card('self','field','地點',3));
rt('cro04',card('self','field','信徒',4,{symbol:'夜幕'}));
rt('fox02',sym('野性',5),have('fox01','fox10'));
rt('fox03',sym('自然',5));
rt('fox04',{metric:'total_guard',owner:'self',zone:'field',cardType:'地點',operator:'gte',amount:18});
rt('dor02',sym('知識',6));
rt('dor03',sym('煉金',6));
rt('dor04',sym('煉金',5),sym('知識',5),card('self','field','地點',1,{locationType:'圖書館'}));
rt('asy02',sym('醫藥',5));
rt('asy03',card('self','field','信徒',5,{state:'non_sinful'}));
rt('asy04',sym('夜幕',4),card('self','field','信徒',5,{state:'sinful'}));
rt('mot02',sym('自然',4),sym('灰燼',4));
rt('mot03',card('chosen_enemy','field','信徒',3,{operator:'lte'}));
rt('mot04',card('self','field','地點',4),card('self','field','地點',1,{locationType:'橋'}));
rt('kit02',sym('凋零',4),sym('禁忌',4));
rt('kit03',card('self','discard',null,9));
rt('kit04',sym('自然',4),card('chosen_enemy','deck',null,0,{operator:'eq'}));
rt('vir02',card('self','exile','信徒',4));
rt('vir03',sym('自然',4),card('all_players','field','魔法',3,{state:'attached'}));
rt('vir04',{metric:'distinct_symbol_count',owner:'self',zone:'field',operator:'gte',amount:6});
rt('cen02',sym('野性',4),card('self','field','信徒',3,{voice:{operator:'gte',amount:5}}));
rt('cen03',card('self','exile',null,6));
rt('cen04',sym('知識',4),sym('醫藥',4));
priority.mot03.effects[0].targets.push('chosen_enemy');
priority.mot03.effects.push({kind:'triggered',trigger:'game_start',conditions:[{metric:'this_card_in_zone',owner:'self',zone:'hand'}],operations:[{op:'discard',owner:'self',from:'hand',amount:'all',except:'this_card'}]});
priority.kit04.effects[0].targets.push('chosen_enemy');
priority.vir02.effects.push({kind:'modifier',trigger:'ritual_execution',conditions:[card('self','exile','信徒',7)],targets:['this_card'],operations:[{op:'modify',stat:'calamity',amount:1,target:'this_card'}]});
priority.cro04.notes=['須計算夜幕信徒，不以解構或獻祭抵人頭。'];priority.cro04.qaCategories=['鴉教團'];
priority.vir03.notes=['原文未限定己方；依基本規則，未限定的「場上」涵蓋雙方。'];
priority.vir04.notes=['所需的是符號種類，不因解構或上鎖的檔案庫而抵免。'];priority.vir04.qaCategories=['疫病中心'];
const T=(owner,zone,cardType,filter={})=>({owner,zone,cardType,...filter});
const field='field',hand='hand',discard='discard',deck='deck';
const VS=(operator,amount)=>({stat:'voice',operator,amount});
const mod=(stat,amount,target)=>({op:'modify',stat,amount,target});
const pass=(trigger,operations,targets,conditions=[],duration='while_this_leader_in_play')=>({kind:trigger==='continuous'?'modifier':'triggered',trigger,conditions,targets,operations,duration});
const fast=(targets,operations)=>({kind:'activated',trigger:'own_turn_quick_effect',targets,operations,limits:{uses:1,per:'own_turn',regularActionCost:0}});
const lead=(id,a,b,notes=[],qaCategories=[])=>{priority[id]={effects:[a,b],...(notes.length?{notes}:{}),...(qaCategories.length?{qaCategories}:{})};};
const ownSpells={owner:'self',cardType:'魔法'};
const enemyAttached=T('enemy',field,'信徒',{state:'attached_to_by_magic'});
lead('cro01',pass('own_chant_triggered',[{op:'draw',owner:'self',from:deck,to:hand,amount:1}],['self'],[],null),
fast([T('self',hand,null,{amount:2}),T('self',discard,null,{amount:1,exclude:'cards_discarded_by_this_effect'})],[{op:'discard',owner:'self',from:hand,to:discard,amount:2},{op:'move',owner:'self',from:discard,to:hand,amount:1,exclude:'cards_discarded_by_this_effect'}]),
['詠頌被控訴不算觸發。詠頌未被控訴、只是自身條件不足，仍觸發教主抽牌。'],['鴉教團']);
lead('fox01',pass('continuous',[mod('ritual_execution_calamity',1,'own_ritual_execution')],['own_ritual_execution']),
fast([T('self',[discard,deck],'地點',{locationType:'荒野',maxAmount:1})],[{op:'search_and_place',owner:'self',fromAny:[discard,deck],to:field,cardType:'地點',locationType:'荒野',maxAmount:1}]));
lead('dor01',pass('continuous',[mod('calamity',1,ownSpells)],[ownSpells]),
fast([T('self',discard,'魔法',{amount:1})],[{op:'sacrifice',owner:'self',from:discard,cardType:'魔法',amount:1}]));
lead('asy01',pass('continuous',[mod('accusation_voice',1,{owner:'self',cardType:'信徒'})],[{owner:'self',cardType:'信徒'}]),
fast([T('self',discard,'信徒',{filter:VS('lte',2),amount:1})],[{op:'move',owner:'self',from:discard,to:hand,cardType:'信徒',filter:VS('lte',2),amount:1}]),
['控訴聲量加值不影響快速效果比對的聲量。'],['瘋人院']);
lead('mot01',pass('continuous',[mod('attack_voice',1,{owner:'self',cardType:'信徒'})],[{owner:'self',cardType:'信徒'}]),
fast([T('self',field,'地點',{amount:1}),T('self',field,'信徒',{amount:1})],[{op:'destroy',targetIndex:0,amount:1},{op:'remove_sinful_state',targetIndex:1,amount:1}]));
lead('kit01',pass('enemy_end_turn_hand_limit_step',[{op:'replace_hand_limit',player:'current_enemy',amount:5},{op:'discard_hand_excess',player:'current_enemy'}],['current_enemy'],[card('current_enemy',hand,null,5,{operator:'gt'})],null),
fast([T('self',field,'信徒',{amount:1}),{ownerAny:['self','chosen_enemy'],kind:'draw_recipient'}],[{op:'destroy',targetIndex:0,amount:1,resultRef:'destroyed_follower'},{op:'draw',targetIndex:1,from:'own_deck_of_recipient',to:'own_hand_of_recipient',amount:{metric:'distinct_symbol_count',of:'destroyed_follower'}}]),
['敵方回合結束手牌上限由 6 調成 5，不改正常抽牌步驟。'],['禁忌廚房']);
lead('vir01',pass('continuous',[mod('voice',-1,enemyAttached)],[enemyAttached]),
fast([T('enemy',field,'信徒',{filter:VS('lte',0),amount:1})],[{op:'gain_control',targetIndex:0,recipient:'self',amount:1}]));
const eligibleMagic=T('self',discard,'魔法',{amount:1,filters:[{stat:'printed_calamity',operator:'gte',amount:4},{metric:'stardust_requirement_satisfied',owner:'self'}]});
lead('cen01',pass('continuous',[mod('stardust_requirement',-1,ownSpells)],[ownSpells]),
fast([eligibleMagic],[{op:'trigger_base_effect',targetIndex:0,part:'base_only'},{op:'exile',targetIndex:0,from:discard,amount:1,conditions:[{metric:'target_still_in_zone',targetIndex:0,zone:discard,owner:'self'}]}]),
['附著魔法若在結算後已移上場，不能執行最後的除外。'],['紫靈山']);
export default priority;
