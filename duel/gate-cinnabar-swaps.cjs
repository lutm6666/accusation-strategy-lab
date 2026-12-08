'use strict';
const recipes=Object.freeze({
 'gate-cen-alchemist':['cen22','cen11'],
 'gate-cen-gnaw':['cen22','cen23'],
 'gate-cen-offerings':['cen22','cen21'],
 'gate-cen-snow':['cen22','cen05'],
 'gate-cen-lake':['cen18','cen20'],
 'gate-cen-spider':['cen10','cen14']
});
function buildSwaps(base,build){
 const ids=base.map(c=>c.id);
 const main=ids.slice(4,16),sub=ids.slice(16);
 return Object.fromEntries(Object.entries(recipes).map(([name,[out,inc]])=>{
  if(!sub.includes(out)||ids.includes(inc))throw Error('Invalid single-slot intervention: '+name);
  return [name,build('dor','cen',main,sub.map(id=>id===out?inc:id))];
 }));
}
module.exports={recipes,buildSwaps};
