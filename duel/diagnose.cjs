'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { replay } = require('./match.cjs');

function archived() {
  const dir = path.join(__dirname, '../review/white-fox-pilot');
  return fs.readdirSync(dir).filter(f => /^attempts-\d+\.json$/.test(f))
    .flatMap(f => { const {rows, reasons} = require(path.join(dir, f)); return rows.map(r => [r, reasons]); })
    .sort(([a], [b]) => a[0] - b[0] || Number(a[1]) - Number(b[1]));
}

function diagnose() {
  const rows = archived();
  const counters = () => ({first:0, firstAndWon:0, wins:0, winReasons:{}, readyChoices:0, executes:0,
    nullified:0, destroyed:0, exiled:0, completed:0, byRitual:{}});
  const data = {total:rows.length, valid:0, unresolved:0, noRitual:0, original:counters(), custom:counters()};
  assert.equal(rows.length,3110);
  for (const [[seed, customFirst, outcome, reason, turn, sha], reasons] of rows) {
    const g = replay(seed, customFirst, {withTrace:true});
    assert.equal(g.traceSha256, sha);
    assert.equal(g.outcome, outcome);
    assert.equal(g.turn, turn);
    if (g.outcome === 'unresolved') { data.unresolved++; continue; }
    assert.equal(g.reason, reasons[reason]);
    data.valid++;
    const win = outcome.replace('_win','');
    data[win].wins++;
    data[win].winReasons[g.reason] = (data[win].winReasons[g.reason] || 0) + 1;
    let first = null;
    for (const d of g.decisions) if (d.action.kind === 'end' && d.action.ritual) data[g.seats[d.seat]].readyChoices++;
    for (const e of g.trace) {
      if (!e.id || !/^\d:fox0[234]$/.test(e.id)) continue;
      const stat = e.name === 'ritual-complete' ? 'completed' : e.name === 'execute' && e.kind === 'ritual' ? 'executes' :
        e.name === 'effect-nullified' && e.kind === 'ritual' ? 'nullified' : e.name === 'destroy' ? 'destroyed' :
        e.name === 'exile' ? 'exiled' : null;
      if (!stat) continue;
      const side = g.seats[e.owner ?? Number(e.id.split(':')[0])];
      const idx = e.id.split(':')[1];
      data[side][stat]++;
      const per = data[side].byRitual[idx] ??= {};
      per[stat] = (per[stat] || 0) + 1;
      if (stat === 'completed' && first === null) first = side;
    }
    if (first === null) data.noRitual++;
    else { data[first].first++; if (first === win) data[first].firstAndWon++; }
  }
  return data;
}
if (require.main === module) process.stdout.write(JSON.stringify(diagnose(),null,2)+'\n');
module.exports = {diagnose};
