'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const {renderer}=require('../play/table-demo.js'),{session}=require('../play/session.cjs');
require('../data/effects.js');
class Element{
 constructor(tag){this.tagName=tag;this.children=[];this.dataset={};this.textContent='';}
 append(...children){this.children.push(...children);}
 replaceChildren(...children){this.children=children;}
 setAttribute(){}
 addEventListener(){}
}
const descendants=n=>[n,...n.children.flatMap(descendants)];
const text=n=>descendants(n).map(x=>x.textContent).join(' ');
test('solo card, current resolution and animation show the same concise summary without engine labels',()=>{
 const {game:g}=session({seed:13,first:0,player:'fox',opponent:'cro',level:'basic'},[]);
 globalThis.document={createElement:tag=>new Element(tag)};
 globalThis.ACC_CARD_EFFECTS={append(){a.fail('structured mechanics must not render in a player card');}};
 const t=renderer({types:{follower:'信徒',ritual:'儀式'},named:()=>'',describe:()=>''});
 const fox=g.card('0:fox13');
 t.begin(g,{kind:'choice',source:fox.id});
 const pending=new Element('div');t.center(g,{kind:'choice'},pending);
 const detail=t.card(g,fox,{details:true}),reveal=t.reveal(g,{id:fox.id,type:'follower'});
 for(const surface of [detail,pending,reveal]){
  const summary=descendants(surface).filter(n=>n.className==='table-card-effect');
  a.equal(summary.length,1);
  a.equal(summary[0].textContent,'雙方場上每有 1 座橋，狐渡的控訴聲量就 +2。');
 }
 a.match(text(detail),/聲量 3/);
 a.equal(descendants(detail).find(n=>n.tagName==='a').href,fox.sourceUrl);
 const ritual={...g.card('0:fox03'),zone:'field'};
 globalThis.ACC_RITUAL_PROGRESS={progress:()=>({canEnd:true}),append(node){node.append(new Element('ul'));}};
 const details=descendants(t.card(g,ritual)).find(n=>n.tagName==='details');
 a.equal(details.children[0].textContent,'儀式可執行 · 查看條件');
 a.equal(details.open,undefined);
});
