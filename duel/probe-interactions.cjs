'use strict';
// Paired one-slot study: keep seed, seating, policy and opponent identical.
const {matrix,unpack}=require('./probe-gate.cjs');
const [ledgers,traces]=process.argv.slice(2);
if(!ledgers||!traces)throw Error('Usage: node duel/probe-interactions.cjs LEDGER_DIR TRACE_DIR');
const result=matrix(5400,50,traces,{
 challengers:['gate-virus','gate-virus-library'],
 opponents:['white-fox','crow','virus'],
 pilots:['policy','gate-policy','gate-virus-policy'].map(name=>require('./'+name+'.cjs'))
});
process.stdout.write(JSON.stringify(unpack(result,ledgers),null,2)+'\n');
