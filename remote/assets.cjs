'use strict';
const assets={
 '/remote.html':['remote.html','text/html; charset=utf-8'],
 '/remote/room.css':['remote/room.css','text/css; charset=utf-8'],
 '/remote/room.js':['remote/room.js','application/javascript; charset=utf-8'],
 '/play/card-effects.js':['play/card-effects.js','application/javascript; charset=utf-8']
};
for(const name of ['fox','cro','dor','asy','mot','kit','vir','cen','exi','index'])assets['/data/card-rules/'+name+'.json']=['data/card-rules/'+name+'.json','application/json; charset=utf-8'];
const policies={'Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; base-uri 'none'; form-action 'self'; object-src 'none'"};
module.exports={assets,policies};
