'use strict';
// 從教團攻略頁帶 ?faction=代號 進來時，先替玩家選好原裝牌組。自訂牌組（#deck=）優先。
(()=>{
 const code=new URLSearchParams(location.search).get('faction');
 const player=document.getElementById('battle-player'), opponent=document.getElementById('battle-opponent'), note=document.getElementById('battle-setup-note');
 if(!/^[a-z]{3}$/.test(code??'')||!player||!opponent||player.value==='custom')return;
 const option=[...player.options].find(o=>o.value===code);
 if(!option)return;
 player.value=code;
 if(opponent.value===code)opponent.value=code==='fox'?'cro':'fox';
 if(note)note.textContent='已幫你選好「'+option.textContent+'」，按「開始對戰」就能打。';
})();
