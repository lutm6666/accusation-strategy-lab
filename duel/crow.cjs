'use strict';

// Primary evidence: https://accusation-card-tool.pages.dev/cards.json
// Individual and general rulings:
// https://accusation-card-tool.pages.dev/#/qa/鴉教團
// https://accusation-card-tool.pages.dev/#/qa/通用規則
const hasType = type => c => c.type === type;
const isFollower = hasType('follower');
const isLocation = hasType('location');
const isRitual = hasType('ritual');
// These four printed card IDs actually have the entry keyword; a reference to
// 飛升 elsewhere in card text (e.g. cen11) does not make a card 飛升-only.
const flightOnly = new Set(['cen13', 'cen14', 'cen15', 'cen16']);
const one = (g, seat, label, cards, optional = false) => cards.length
  ? g.choose(seat, label, cards.map(c => c.id), {min: optional ? 0 : 1, max: 1})[0]
  : undefined;
const enemy = (g, seat, owner) => typeof g.friendly === 'function'
  ? !g.friendly(seat, owner)
  : Array.isArray(g.teams)
    ? g.teams[seat] !== g.teams[owner]
    : owner !== seat;

module.exports = {
  // 鴉仕女
  cro05: {
    chant(g, id, seat) {
      return g.draw(seat, 1);
    },
  },
  // 鴉司祭: no action spent, second counter window, or support deployment.
  cro06: {
    chant(g, id, seat) {
      const x = one(g, seat, '鴉司祭：選擇至多一名進場的手牌信徒',
        g.cardsIn(seat, 'hand', c => isFollower(c) && !c.ascend && !flightOnly.has(c.printedId ?? c.id)),
        true);
      if (x === undefined) return true;
      g.place(x, {chant: true});
      return true;
    },
  },
  // 烏血醫生
  cro08: {
    chant(g, id, seat) {
      const x = one(g, seat, '烏血醫生：選擇一名場上信徒轉為罪惡',
        g.cardsIn(null, 'field', isFollower));
      if (x === undefined) return false;
      return g.sin(x, true);
    },
  },
  // 失眠掘墓人: the recovered card is still in hand during its explicit chant.
  cro09: {
    chant(g, id, seat) {
      const x = one(g, seat, '失眠掘墓人：回收一名聲量不大於三的棄牌區信徒',
        g.cardsIn(seat, 'discard', c => isFollower(c) && g.voice(c.id) <= 3));
      if (x === undefined) return false;
      g.move(x, 'hand');
      if (g.cardsIn(seat, 'field', c => isLocation(c) && c.locationType === '墓園').length) {
        g.triggerChant(x);
      }
      return true;
    },
  },
  // 迷路的亡魂
  cro10: {
    chant(g, id, seat) {
      const x = one(g, seat, '迷路的亡魂：破壞敵方場上一張儀式',
        g.cardsIn(null, 'field', c => isRitual(c) && enemy(g, seat, c.owner)));
      if (x === undefined) return false;
      return g.destroy(x);
    },
  },
  // 鐘塔守衛: this resolves as the counter card is being used, before it enters.
  cro12: {
    accused(g, id, seat) {
      const x = one(g, seat, '鐘塔守衛：拿回己方棄牌區一張地點',
        g.cardsIn(seat, 'discard', isLocation));
      if (x === undefined) return false;
      g.move(x, 'hand');
      return true;
    },
  },
  // 烏骨療法: acquired Stardust is evaluated even if the base had no target.
  cro22: {
    spell(g, id, seat) {
      const x = one(g, seat, '烏骨療法：解除一名場上信徒的罪惡',
        g.cardsIn(null, 'field', c => isFollower(c) && c.sin));
      if (x === undefined) return false;
      return g.sin(x, false);
    },
    starExtra(g, id, seat) {
      const x = one(g, seat, '烏骨療法星塵：可將一名場上信徒轉為罪惡',
        g.cardsIn(null, 'field', isFollower), true);
      if (x === undefined) return true;
      return g.sin(x, true);
    },
  },
  // 失聲詛咒: only subsequent windows are affected, not this spell's own window.
  cro23: {
    spell(g, id, seat) {
      return g.suppressAccusations(seat, 'chant');
    },
    starReplace(g, id, seat) {
      return g.suppressAccusations(seat, 'all');
    },
  },
};
