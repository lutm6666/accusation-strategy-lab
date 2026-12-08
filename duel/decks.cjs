'use strict';
const assert=require('node:assert/strict');
const catalogs=Object.fromEntries(['fox','cro','dor','asy','mot','kit','vir','cen','exi'].map(key=>[key,require('../data/card-rules/'+key+'.json')]));
const cards=new Map(Object.values(catalogs).flat().map(c=>[c.id,c]));
function build(main,sub,mainIds,subIds){
  assert.ok(main!==sub&&main!=='exi'&&sub!=='exi'&&catalogs[main]&&catalogs[sub],'Unknown or identical main/sub faction');
  const fixed=catalogs[main].filter(c=>['儀式','教主'].includes(c.type)).map(c=>c.id);
  assert.equal(fixed.length,4);
  const resolve=(ids,faction,n)=>{
    assert.ok(Array.isArray(ids)&&ids.length===n&&new Set(ids).size===n,'Illegal custom slot count or repeated card');
    return ids.map(id=>{
      const card=cards.get(id);
      assert.ok(card&&(id.startsWith(faction)||id.startsWith('exi'))&&!['教主','儀式'].includes(card.type),'Illegal faction/ordinary card slot: '+id);return card;
    });
  };
  const list=[...fixed.map(id=>cards.get(id)),...resolve(mainIds,main,12),...resolve(subIds,sub,8)];
  assert.equal(new Set(list.map(c=>c.id)).size,24,'Repeated card across main and secondary slots');
  return list;
}
const variants={
 'moth-cinnabar':build('mot','cen',
  ['mot05','mot06','mot07','mot09','mot10','mot11','mot13','mot17','mot18','mot19','mot20','mot24'],
  ['cen05','cen06','cen07','cen11','cen17','cen18','cen19','cen22']),
 'virus-gate':build('vir','dor',
  ['vir05','vir06','vir08','vir09','vir10','vir11','vir13','vir14','vir16','vir17','vir19','vir23'],
  ['dor05','dor06','dor09','dor11','dor15','dor19','dor23','dor24']),
 'fox-kitchen':build('fox','kit',
  ['fox05','fox06','fox07','fox08','fox10','fox11','fox14','fox15','fox17','fox18','fox19','fox20'],
  ['kit06','kit08','kit10','kit12','kit14','kit15','kit19','kit23']),
 'crow-kitchen':build('cro','kit',
  ['cro05','cro06','cro07','cro09','cro10','cro13','cro15','cro16','cro18','cro19','cro21','cro23'],
  ['kit06','kit08','kit10','kit12','kit14','kit15','kit19','kit22']),
 'asylum-moth':build('asy','mot',
  ['asy05','asy07','asy09','asy10','asy11','asy12','asy13','asy14','asy15','asy16','asy17','asy23'],
  ['mot05','mot06','mot09','mot11','mot13','mot17','mot19','mot20']),
 'cinnabar-fox':build('cen','fox',
  ['cen05','cen06','cen07','cen09','cen10','cen11','cen12','cen15','cen19','cen20','cen22','cen24'],
  ['fox05','fox06','fox08','fox10','fox14','fox15','fox17','fox18']),
 'fox-exiles':build('fox','dor',
  ['fox05','fox06','fox07','fox08','fox11','fox15','fox18','fox20','exi03','exi04','exi11','exi32'],
  ['dor05','dor06','dor09','dor15','dor19','exi01','exi16','exi18']),
 'cinnabar-exiles':build('cen','vir',
  ['cen05','cen06','cen07','cen08','cen10','cen12','cen18','cen22','exi05','exi06','exi07','exi17'],
  ['vir07','vir09','vir12','vir16','vir19','exi08','exi12','exi33']),
 'kitchen-exiles':build('kit','mot',
  ['kit05','kit06','kit07','kit08','kit09','kit10','kit18','kit20','exi02','exi09','exi13','exi15'],
  ['mot05','mot13','mot17','mot19','mot23','exi10','exi14','exi31']),
 'kitchen-exiles-no-dog':build('kit','mot',
  ['kit05','kit06','kit07','kit08','kit09','kit10','kit18','kit20','exi02','exi09','exi13','exi15'],
  ['mot05','mot13','mot17','mot19','mot23','exi10','exi14','mot20']),
 'cinnabar-gate':build('cen','dor',
  ['cen05','cen06','cen07','cen08','cen09','cen10','cen11','cen12','cen17','cen18','cen19','cen22'],
  ['dor05','dor06','dor09','dor11','dor15','dor19','dor23','dor24']),
 'cinnabar-gate-ascension':build('cen','dor',
  ['cen05','cen06','cen07','cen08','cen09','cen10','cen11','cen12','cen14','cen17','cen19','cen22'],
  ['dor05','dor06','dor09','dor11','dor15','dor19','dor23','dor24']),
 'cinnabar-virus':build('cen','vir',
  ['cen05','cen06','cen07','cen08','cen09','cen10','cen12','cen13','cen17','cen19','cen23','cen24'],
  ['vir07','vir08','vir09','vir12','vir16','vir17','vir19','vir21']),
 'virus-moth':build('vir','mot',
  ['vir05','vir06','vir08','vir10','vir11','vir13','vir14','vir15','vir16','vir17','vir19','vir21'],
  ['mot05','mot06','mot09','mot13','mot17','mot18','mot20','mot23']),
 'virus-asylum':build('vir','asy',
  ['vir05','vir07','vir08','vir09','vir12','vir14','vir16','vir17','vir19','vir20','vir21','vir24'],
  ['asy07','asy09','asy12','asy13','asy15','asy16','asy22','asy23']),
 'virus-asylum-draw':build('vir','asy',
  ['vir05','vir07','vir08','vir09','vir12','vir14','vir16','vir17','vir18','vir19','vir21','vir24'],
  ['asy07','asy09','asy12','asy13','asy15','asy16','asy22','asy23']),
 'gate-virus':build('dor','vir',
  ['dor05','dor06','dor07','dor08','dor09','dor10','dor11','dor15','dor16','dor19','dor23','dor24'],
  ['vir08','vir09','vir11','vir14','vir17','vir19','vir20','vir23']),
 'gate-virus-library':build('dor','vir',
  ['dor05','dor06','dor07','dor08','dor09','dor10','dor11','dor15','dor16','dor19','dor23','dor24'],
  ['vir08','vir09','vir11','vir13','vir17','vir19','vir20','vir23']),
 'gate-fox':build('dor','fox',
  ['dor05','dor06','dor07','dor08','dor09','dor10','dor11','dor15','dor16','dor19','dor21','dor24'],
  ['fox05','fox06','fox08','fox13','fox15','fox16','fox18','fox19']),
 'gate-crow':build('dor','cro',
  ['dor05','dor06','dor07','dor08','dor09','dor10','dor11','dor15','dor16','dor19','dor23','dor24'],
  ['cro06','cro07','cro08','cro09','cro10','cro18','cro19','cro22']),
 'asylum-gate':build('asy','dor',
  ['asy06','asy07','asy09','asy11','asy12','asy14','asy15','asy16','asy17','asy19','asy21','asy23'],
  ['dor05','dor06','dor09','dor11','dor15','dor19','dor21','dor24']),
 'asylum-crow':build('asy','cro',
  ['asy05','asy07','asy09','asy11','asy12','asy14','asy15','asy16','asy17','asy19','asy21','asy23'],
  ['cro05','cro06','cro07','cro10','cro16','cro17','cro21','cro23']),
 'moth-fox':build('mot','fox',
  ['mot05','mot07','mot09','mot10','mot11','mot13','mot14','mot17','mot18','mot19','mot20','mot24'],
  ['fox08','fox09','fox13','fox14','fox16','fox17','fox18','fox20']),
 'moth-gate':build('mot','dor',
  ['mot05','mot06','mot08','mot09','mot11','mot12','mot13','mot17','mot18','mot19','mot20','mot23'],
  ['dor05','dor06','dor09','dor11','dor15','dor18','dor19','dor24']),
 'fox-moth':build('fox','mot',
  ['fox05','fox06','fox08','fox09','fox10','fox13','fox14','fox16','fox17','fox18','fox19','fox20'],
  ['mot05','mot09','mot11','mot13','mot14','mot17','mot19','mot24']),
 'gate-moth':build('dor','mot',
  ['dor05','dor06','dor08','dor09','dor11','dor15','dor16','dor17','dor18','dor19','dor21','dor24'],
  ['mot06','mot08','mot11','mot12','mot18','mot20','mot22','mot23']),
 'kitchen-moth':build('kit','mot',
  ['kit05','kit06','kit07','kit08','kit09','kit10','kit13','kit15','kit18','kit19','kit20','kit23'],
  ['mot05','mot09','mot10','mot13','mot17','mot18','mot19','mot24']),
 'kitchen-crow':build('kit','cro',
  ['kit05','kit06','kit07','kit08','kit09','kit10','kit12','kit14','kit15','kit17','kit18','kit20'],
  ['cro06','cro08','cro09','cro10','cro16','cro19','cro20','cro23']),
 'moth-kitchen':build('mot','kit',
  ['mot05','mot07','mot08','mot09','mot11','mot13','mot14','mot17','mot18','mot19','mot20','mot24'],
  ['kit05','kit07','kit09','kit10','kit13','kit18','kit20','kit23'])
};
const sweep=require('./sweep-decks.cjs').compositions(catalogs,build,variants);
for(const row of Object.values(sweep))variants[row.name]=row.cards;
Object.assign(variants,require("./gate-cinnabar-swaps.cjs").buildSwaps(variants["grid-dor-cen"],build));
module.exports={catalogs,build,variants,sweep};
