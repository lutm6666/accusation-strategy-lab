'use strict';
const assets={
 '/remote.html':['remote.html','text/html; charset=utf-8'],
 '/remote/room.css':['remote/room.css','text/css; charset=utf-8'],
 '/remote/room.js':['remote/room.js','application/javascript; charset=utf-8'],
 '/play/paper-board.css':['play/paper-board.css','text/css; charset=utf-8'],
 '/play/paper-board.js':['play/paper-board.js','application/javascript; charset=utf-8'],
 '/play/printed-card.css':['play/printed-card.css','text/css; charset=utf-8'],
 '/play/printed-card.js':['play/printed-card.js','application/javascript; charset=utf-8'],
 '/data/effects.js':['data/effects.js','application/javascript; charset=utf-8']
};
const policies={'Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; connect-src 'self' https://accusation-card-tool.pages.dev; img-src 'self' https://accusation-card-tool.pages.dev; base-uri 'none'; form-action 'self'; object-src 'none'"};
module.exports={assets,policies};
