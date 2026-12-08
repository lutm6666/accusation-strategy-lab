'use strict';
function seeded(seed,salt){
 let x=(seed^salt)>>>0;
 return ()=>{x=(x+0x6D2B79F5)>>>0;let v=x;v=Math.imul(v^(v>>>15),v|1);v^=v+Math.imul(v^(v>>>7),v|61);return ((v^(v>>>14))>>>0)/4294967296;};
}
module.exports={seeded};
