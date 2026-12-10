'use strict';
(() => {
 // 《控訴》紙本規則第 1 頁「區域介紹」，由玩家視角看向對手。
 const layout={
  opponent:[['deck','discard'],['exile','plot','score']],
  player:[['score','plot','exile'],['discard','deck']]
 };
 const labels={deck:'牌庫',discard:'棄牌區',exile:'除外區',plot:'陰謀區',score:'計分區'};
 const create=(tag,cls,value)=>{const el=document.createElement(tag);el.className=cls;if(value!=null)el.textContent=value;return el;};
 function make({opponent,field,count,onOpen}){
  const side=opponent?'opponent':'player', grid=create('div','paper-board');
  grid.dataset.paperSide=side;
  const rail=zones=>{
   const col=create('div','paper-rail');
   for(const key of zones){
    const pile=key==='deck',n=count(key),item=create(pile?'div':'button','paper-zone');
    item.dataset.paperZone=key;
    const name=labels[key];
    item.setAttribute('aria-label',name+' '+n+' 張'+(pile?'，牌面不公開':''));
    if(!pile){item.type='button';item.addEventListener('click',()=>onOpen(key));}
    item.append(create('span','paper-zone-name',name),create('strong','paper-zone-count',String(n)));col.append(item);
   }
   return col;
  };
  const [left,right]=layout[side], space=create('div','paper-field');
  space.append(create('span','paper-field-label','場上'),field);
  grid.append(rail(left),space,rail(right));
  return grid;
 }
 const api={make,layout,labels};
 if(typeof module!=='undefined')module.exports=api;
 else globalThis.ACC_PAPER_BOARD=api;
})();
