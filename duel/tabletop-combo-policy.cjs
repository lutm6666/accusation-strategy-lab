'use strict';
const purpose=require('./tabletop-purpose-policy.cjs');
const options={keepCastTriggers:true};
module.exports={...purpose,policyId:'tabletop-faction-v3',
 isPublicNoOp(g,seat,action){return purpose.isPublicNoOp(g,seat,action,options);},
 selectAction(g,seat,legal,played){return purpose.selectAction(g,seat,legal,played,options);}};
