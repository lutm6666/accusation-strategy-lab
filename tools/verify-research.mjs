import fs from 'node:fs';
import vm from 'node:vm';
import A from 'node:assert/strict';
const load=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url)));
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const scope=vm.createContext({});for(const p of ['data/catalog.js','strategy.js','data/research-presets.js'])vm.runInContext(read(p),scope);
const catalog=JSON.parse(JSON.stringify(scope.ACC_CARDS));
const source='https://accusation-card-tool.pages.dev/';
const manifest=load('data/card-rules/index.json'), pairs=load('data/pairings.json'), mechanics=load('research/mechanics.json');
const r=manifest.groups.flatMap(g=>{const entries=load(g.path);A.equal(entries.length,g.count);return entries;});
const by=new Map(r.map(v=>[v.id,v]));
A.equal(by.size,213);A.equal(r.length,213);
const get=id=>by.get(id);
const counts={};for(const x of r){counts[x.type]=(counts[x.type]??0)+1;}
A.equal(counts.儀式,24);A.equal(counts.教主,8);
const fixed=c=>['教主','儀式'].includes(c.type);
for(const c of catalog){
 const x=get(c.id);A.ok(x);
 for(const k of Object.keys(c))A.deepEqual(x[k],c[k],c.id+' '+k);
 A.equal(x.sourceUrl,source+'card/'+x.id+'/');
 A.equal(x.effects.length===0,x.cardTextStatus==='explicit_no_effect');
 for(const e of x.effects){A.ok(e.trigger&&e.kind&&Array.isArray(e.operations));if(e.activation){A.equal(e.activation.amount,x.stardust);A.equal(e.activation.snapshot,'at_spell_play');}}
 if(x.type==='教主'){A.equal(x.effects.length,2);A.equal(x.effects[1].limits.uses,1);A.equal(x.effects[1].limits.regularActionCost,0);}
 if(x.type==='儀式') A.ok(x.effects.some(e=>e.trigger==='ritual_execution'&&e.conditions?.length));
}
A.equal(r.filter(c=>!c.effects.length).length,6);
A.equal(r.filter(c=>c.effects.some(x=>x.kind==='stardust')).length,42);
A.deepEqual(r.filter(c=>c.type==='信徒'&&c.stardust).map(c=>c.id),['exi01','exi05']);
A.deepEqual(get('fox04').effects[0].conditions.map(e=>[e.metric,e.amount]),[['total_guard',18]]);
A.equal(get('mot03').effects[1].trigger,'game_start');
A.equal(get('vir03').effects[0].conditions[1].owner,'all_players');
const ash=mechanics.mechanics.find(m=>m.id==='ash');A.equal(ash.distinctCards,r.filter(c=>c.symbols.includes('灰燼')).length);A.equal(ash.printedTotal,r.reduce((n,c)=>n+c.symbols.filter(s=>s==='灰燼').length,0));
const winners=r.filter(c=>c.effects.some(e=>e.operations.some(o=>o.op==='win')));A.deepEqual(winners.map(c=>c.id).sort(),['cen24','vir24']);
A.equal(new Set(pairs.pairs.map(p=>p.key)).size,56);A.equal(pairs.pairs.length,56);
for(const p of pairs.pairs){A.notEqual(p.main,p.sub);A.equal(p.supportIds.length,3);p.supportIds.forEach(id=>{A.equal(get(id).faction,p.sub);A.equal(fixed(get(id)),false);});}
A.equal(pairs.decks.length,11);
for(const d of pairs.decks){
 A.equal(d.fixedIds.length,4);A.ok(d.fixedIds.every(id=>get(id).faction===d.main&&fixed(get(id))));
 A.equal(d.mainIds.length,12);A.equal(d.subIds.length,8);
 A.equal(new Set([...d.fixedIds,...d.mainIds,...d.subIds]).size,24);
 for(const [side,ids] of [[d.main,d.mainIds],[d.sub,d.subIds]])for(const id of ids){A.ok([side,'放逐者'].includes(get(id).faction));A.equal(fixed(get(id)),false);}
 A.equal(d.gameWinRate,null);
}
A.equal(scope.ACC_RESEARCH_PRESETS.length,8);
const mot=pairs.decks.find(d=>d.key==='mot:fox');
A.equal(mot.opening.original.location.amongInitial3.toFixed(3),'0.601');A.equal(mot.opening.custom.location.amongInitial3.toFixed(3),'0.807');
console.log('PASS: catalog 213, rituals 24, leaders 8, 42 stardust branches, 2 alternate wins, 56 pairs, 11 recipes, known opener.');
