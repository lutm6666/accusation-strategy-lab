'use strict';
(() => {
 const cards=[['fox02','狐嫁夜'],['fox03','稻魂祭'],['fox04','返靈舞'],['fox08','稻草人'],['fox18','稻原'],['fox24','結靈']];
 const bases={local:'assets/card-art-pilot/',origin:'https://accusation-card-tool.pages.dev/images/'};
 const labels={local:'同站',origin:'原站'};
 const byId=id=>document.getElementById(id);
 const btn=byId('run'),status=byId('status'),out=byId('results'),faces=byId('cards');
 const format=x=>x.elapsed==null?'未完成':x.elapsed.toFixed(0)+' ms';
 async function variant(key) {
  const signal=AbortSignal.timeout(15000),start=performance.now();
  const rows=await Promise.allSettled(cards.map(async ([id,name])=>{
   const r=await fetch(bases[key]+id+'-w160.webp',{cache:'reload',referrerPolicy:'no-referrer',credentials:'omit',signal});
   if(!r.ok||!r.headers.get('content-type')?.startsWith('image/webp'))throw Error('圖檔未載入');
   const bits=await r.blob(),src=URL.createObjectURL(bits),img=new Image();
   img.width=80;img.height=112;img.alt=name;
   try{img.src=src;await img.decode();return {img,src,bytes:bits.size};}
   catch(e){URL.revokeObjectURL(src);throw e;}
  }));
  const loaded=rows.flatMap(x=>x.status==='fulfilled'?[x.value]:[]);
  const result=loaded.length===cards.length?{elapsed:performance.now()-start,bytes:loaded.reduce((sum,x)=>sum+x.bytes,0)}:{elapsed:null};
  if(loaded.length===cards.length)faces.replaceChildren(...loaded.map(x=>x.img));
  for(const x of loaded)URL.revokeObjectURL(x.src);
  return result;
 }
 btn.addEventListener('click',async ()=>{
  btn.disabled=true;out.replaceChildren();faces.replaceChildren();
  try{
   for(let round=1;round<=5;round++){
    const order=round%2?['local','origin']:['origin','local'],result={};
    for(const key of order){
     status.textContent='第 '+round+'／5 輪：'+labels[key];
     result[key]=await variant(key);
    }
    const tr=document.createElement('tr');
    for(const text of [round+'（'+labels[order[0]]+'）',format(result.local),format(result.origin)]){
     const td=document.createElement('td');td.textContent=text;tr.append(td);
    }
    out.append(tr);
   }
   status.textContent='比較完成。';
  }catch{status.textContent='測試未能完成，可按鈕重試。';}
  finally{btn.disabled=false;}
 });
})();
