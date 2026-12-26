'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=f=>fs.readFileSync(f,'utf8');
require('../data/catalog.js');require('../data/faction-guides.js');require('../data/faction-matchups.js');
const pages=globalThis.ACC_FACTION_PAGES, byId=new Map(globalThis.ACC_CARDS.map(c=>[c.id,c]));
test('every faction guide item has text, a known source label and cards from its own faction',()=>{
 assert.ok(pages.dor);
 for(const [code,p] of Object.entries(pages)){
  assert.ok(byId.has(code+'01'),code);assert.ok(p.tagline);assert.equal(p.tags.length,3);
  for(const key of ['opening','mid','pit','players'])for(const i of p[key]){assert.ok(i.text);assert.ok(['rule','sim','infer','player'].includes(i.src),code+key);}
  for(const key of ['opening','mid','pit'])assert.ok(p[key].length>=2&&p[key].length<=3,code+key);
  assert.ok(p.cards.length>=3&&p.cards.length<=5);
  for(const c of p.cards){assert.ok(c.id.startsWith(code)&&byId.has(c.id),c.id);assert.ok(c.tip);assert.ok(['rule','infer'].includes(c.src));}
  for(const s of p.sims)assert.ok(s.scope&&/^https:\/\/github\.com\/lutm6666\//.test(s.href));
  // 文中引號內的名稱必須是真的卡名。
  const names=new Set(globalThis.ACC_CARDS.map(c=>c.name));
  for(const i of [...p.opening,...p.mid,...p.pit])for(const [,n] of i.text.matchAll(/「([^」]+)」/g))assert.ok(names.has(n),n);
 }
});
test('glossary explains the core terms and follows the rulebook on sacrifice',()=>{
 const g=globalThis.ACC_GLOSSARY;
 for(const word of ['解構','獻祭','詠頌','控訴','聲量','罪惡'])assert.ok(g[word],word);
 assert.match(g.獻祭,/蓋在自己場上的儀式下/);assert.doesNotMatch(g.獻祭,/棄牌/);
 assert.match(read('faction-guide.js'),/replaceChildren\(head,\.\.\.glossary\(f\)/);
});
test('leader timing and chant recovery are stated without the common mistakes',()=>{
 assert.ok(pages.dor.mid.some(i=>i.text.includes('任一方完成第一張儀式後，雙方才可在自己的回合打出教主')));
 assert.match(pages.dor.cards.find(c=>c.id==='dor11').tip,/詠頌成功/);
});
test('all eight factions have a finished guide with a one-line introduction',()=>{
 assert.deepEqual(Object.keys(pages).sort(),['asy','cen','cro','dor','fox','kit','mot','vir']);
 for(const [code,p] of Object.entries(pages))assert.ok(p.tagline.length<=30,code+p.tagline.length);
});
test('the clown is never recommended without mentioning its zero volume',()=>{
 assert.match(pages.asy.opening.map(i=>i.text).join(''),/「小丑」聲量是 0/);
 assert.equal(byId.get('asy07').volume,0);
});
test('published matchup rates match the recorded games',()=>{
 const total=new Map();
 for(const line of read('review/faction-matchups/games.ndjson').trim().split('\n')){
  const [a,b,v,,...pair]=JSON.parse(line), key=[a,b,v].join(), n=total.get(key)??[0,0];
  for(const g of pair){assert.ok(g[0]===0||g[0]===1);n[0]++;if(g[0]===0)n[1]++;}
  total.set(key,n);
 }
 const rows=globalThis.ACC_MATCHUPS;
 assert.equal(rows.length,28);assert.equal(new Set(rows.map(r=>[r[0],r[1]].sort().join())).size,28);
 for(const [a,b,v4,r4,v3,r3] of rows)for(const [v,rate,range] of [[4,v4,r4],[3,v3,r3]]){
  const [games,wins]=total.get([a,b,v].join());
  assert.equal(games,400);assert.equal(wins/4,rate,a+b+v);assert.ok(range[0]<rate&&rate<range[1]);
 }
});
test('a matchup reads as the mirror image from the other side',()=>{
 const source=read('faction-guide.js').match(/const matchupsOf=[\s\S]*?\.sort\(.*\);\n/)[0];
 const of=vm.runInNewContext(source+'matchupsOf',{ACC_MATCHUPS:globalThis.ACC_MATCHUPS});
 for(const code of Object.keys(pages)){
  const mine=of(code);assert.equal(mine.length,7);
  for(const [foe,rate,[lo,hi]] of mine){const back=of(foe).find(m=>m[0]===code);assert.equal(back[1],100-rate);assert.equal(back[2][0],100-hi);assert.equal(back[2][1],100-lo);}
 }
});
test('matchup verdicts separate clear, slight, undecided and conflicting results',()=>{
 const source=read('faction-guide.js').match(/ function verdict\([\s\S]*?\n \}/)[0], verdict=vm.runInNewContext('('+source+')');
 const up=[60,[55,65]],flat=[50,[45,55]],down=[40,[35,45]];
 for(const [a,b,want] of [[up,up,'佔優勢'],[down,down,'吃虧'],[up,flat,'略佔優勢'],[flat,down,'略吃虧'],[flat,flat,'優劣未定'],[up,down,'策略分歧'],[down,up,'策略分歧']])
  assert.equal(verdict(['xxx',...a,...b]),want);
 assert.equal(verdict(globalThis.ACC_MATCHUPS.find(m=>m[0]==='dor'&&m[1]==='asy').slice(1)),'優劣未定');
});
test('faction page always labels simulations as not real-player rates',()=>{
 const js=read('faction-guide.js'),html=read('factions.html');
 assert.ok(js.includes('這是電腦打電腦，不是真人勝率。')&&js.includes('電腦模擬，不是真人勝率。'));
 const at=n=>{const i=html.indexOf(n);assert.ok(i>0,n);return i;};
 assert.ok(at('src="app.js')<at('src="faction-guide.js')&&at('src="data/faction-guides.js')<at('src="faction-guide.js')&&at('src="data/faction-matchups.js')<at('src="faction-guide.js'));
 assert.match(html,/id="faction-tabs"/);
});
test('phone menu script is on every page with the main header',()=>{
 for(const f of ['index.html','learn.html','factions.html','cards.html','deck.html','research.html','battle.html','battle-demo.html'])assert.match(read(f),/<\/header><script src="nav\.js/,f);
});
test('battle link preselects a printed deck but never replaces a custom deck',()=>{
 assert.ok(read('battle-demo.html').indexOf('play/battle.js')<read('battle-demo.html').indexOf('play/preselect.js'));
 const run=(search,player='fox')=>{
  const options=['fox','cro','dor','custom'].map(value=>({value,textContent:value}));
  const els={'battle-player':{value:player,options},'battle-opponent':{value:'cro'},'battle-setup-note':{textContent:''}};
  vm.runInNewContext(read('play/preselect.js'),{URLSearchParams,location:{search},document:{getElementById:id=>els[id]}});
  return [els['battle-player'].value,els['battle-opponent'].value];
 };
 assert.deepEqual(run('?faction=dor'),['dor','cro']);
 assert.deepEqual(run('?faction=cro'),['cro','fox']);
 assert.deepEqual(run('?faction=zzz'),['fox','cro']);
 assert.deepEqual(run(''),['fox','cro']);
 assert.deepEqual(run('?faction=dor','custom'),['custom','cro']);
});
