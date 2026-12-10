'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
test('solo starts with bundled rules and exact ritual guidance, without fetching card-rule display JSON',()=>{
 const read=name=>fs.readFileSync(name,'utf8');
 const demo=read('battle-demo.html'),boot=read('play/battle.js'),table=read('play/table-demo.js');
 a.doesNotMatch(demo,/card-effects\.js/);
 a.match(demo,/ritual-conditions\.js/);
 a.doesNotMatch(boot,/ACC_CARD_EFFECTS|\.ready\.then\(enable\)/);
 a.match(boot,/ready=true;\$\('start'\)\.disabled=false;showSave\(\)/);
 a.match(table,/ACC_RITUAL_CONDITIONS/);
 const box=vm.createContext({fetch:()=>a.fail('Ritual hints need no fetch')});
 vm.runInContext(read('play/ritual-conditions.js'),box);
 let total=0;
 for(const group of ['fox','cro','dor','asy','mot','kit','vir','cen','exi']){
  for(const c of JSON.parse(read('data/card-rules/'+group+'.json'))){
   const expected=c.effects.find(e=>e.kind==='ritual')?.conditions;
   if(expected)total++;
   a.equal(JSON.stringify(box.ACC_RITUAL_CONDITIONS(c.id)),JSON.stringify(expected),c.id);
  }
 }
 a.equal(total,24);
 a.equal(box.ACC_RITUAL_CONDITIONS('__proto__'),undefined);
});
