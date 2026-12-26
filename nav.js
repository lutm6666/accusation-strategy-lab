'use strict';
// 手機頁首收成一行：保留「查卡」「電腦對戰」，其餘放進選單。沒有腳本時仍顯示完整導覽。
(()=>{
 const bar=document.querySelector('.top .bar'), nav=bar?.querySelector('nav');
 if(!nav)return;
 const button=document.createElement('button');
 button.type='button';button.className='menu-toggle';button.textContent='選單 ≡';
 nav.id='site-nav';button.setAttribute('aria-controls','site-nav');
 const set=open=>{bar.classList.toggle('menu-open',open);button.setAttribute('aria-expanded',String(open));};
 button.addEventListener('click',()=>set(!bar.classList.contains('menu-open')));
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&bar.classList.contains('menu-open')){set(false);button.focus();}});
 document.addEventListener('click',e=>{if(!bar.contains(e.target))set(false);});
 bar.classList.add('menu-ready');set(false);bar.append(button);
})();
