// ai.js — Captain Vess. One sensible action per call so the UI can
// animate her turn step by step. Difficulty changes how sharply
// she values trades, removal, and sailing straight at your captain.
"use strict";
window.TE = window.TE || {};

TE.aiCreatureValue = function (c) {
  var value = c.atk * 2 + c.hp;
  if (c.guard) value += 3;
  if (c.swift) value += 2;
  if (c.lifesteal) value += 3;
  if (c.splash) value += c.splash * 2;
  return value;
};

TE.aiSpellTarget = function (state, card) {
  var me = state.enemy;
  var foe = state.player;
  if (card.spell === "damage") {
    if (foe.life <= card.amount) {
      return { kind: "captain", side: "player", uid: null };
    }
    var killable = foe.board.filter(function (c) {
      return c.hp <= card.amount;
    }).sort(function (a, b) {
      return TE.aiCreatureValue(b) - TE.aiCreatureValue(a);
    });
    if (killable.length && TE.aiCreatureValue(killable[0]) >= 7) {
      return { kind: "creature", side: "player", uid: killable[0].uid };
    }
    if (state.difficulty === "tempest" && foe.board.length) {
      var biggest = foe.board.slice().sort(function (a, b) {
        return TE.aiCreatureValue(b) - TE.aiCreatureValue(a);
      })[0];
      if (biggest.atk >= 5) {
        return { kind: "creature", side: "player", uid: biggest.uid };
      }
    }
    return { kind: "captain", side: "player", uid: null };
  }
  if (card.spell === "heal") {
    if (me.life <= 13) {
      return { kind: "captain", side: "enemy", uid: null };
    }
    var hurt = me.board.filter(function (c) {
      return c.maxHp - c.hp >= 3;
    }).sort(function (a, b) { return b.atk - a.atk; });
    if (hurt.length) {
      return { kind: "creature", side: "enemy", uid: hurt[0].uid };
    }
    return null; // hold the tide until it matters
  }
  if (card.spell === "buff") {
    if (!me.board.length) return null;
    var best = me.board.slice().sort(function (a, b) {
      return TE.aiCreatureValue(b) - TE.aiCreatureValue(a);
    })[0];
    return { kind: "creature", side: "enemy", uid: best.uid };
  }
  return { kind: "captain", side: "enemy", uid: null };
};

TE.aiCardScore = function (state, card) {
  if (card.type === "creature") {
    return card.cost * 2 + card.atk + card.hp +
      (card.guard ? 2 : 0) + (card.swift ? 2 : 0);
  }
  if (card.spell === "draw") return 7;
  if (card.spell === "damage") return 8;
  if (card.spell === "buff") return 6;
  if (card.spell === "heal") return state.enemy.life <= 13 ? 8 : 1;
  if (card.spell === "shield") return state.enemy.life < 20 ? 5 : 2;
  return 3;
};

TE.aiBestPlay = function (state) {
  var me = state.enemy;
  var options = [];
  me.hand.forEach(function (cardId, index) {
    if (!TE.cardPlayable(state, "enemy", index)) return;
    var card = TE.cardById(cardId);
    var target = null;
    if (card.needsTarget) {
      target = TE.aiSpellTarget(state, card);
      if (!target) return;
    }
    options.push({
      index: index, card: card, target: target,
      score: TE.aiCardScore(state, card)
    });
  });
  if (!options.length) return null;
  options.sort(function (a, b) { return b.score - a.score; });
  if (state.difficulty === "calm" && options.length > 1 &&
      Math.random() < 0.45) {
    return options[Math.floor(Math.random() * options.length)];
  }
  // On Tempest she holds cheap removal for a worthy target.
  if (state.difficulty === "tempest" &&
      options[0].card.spell === "damage" &&
      options[0].target.kind === "captain" &&
      state.player.life > 12 && options.length > 1) {
    return options[1];
  }
  return options[0];
};

TE.aiBestAttack = function (state) {
  var ready = state.enemy.board.filter(function (c) { return c.ready; });
  if (!ready.length) return null;
  var foe = state.player;
  for (var i = 0; i < ready.length; i++) {
    var attacker = ready[i];
    var targets = TE.validAttackTargets(state, attacker.uid);
    var face = targets.filter(function (t) {
      return t.kind === "captain";
    })[0];
    if (face && attacker.atk >= foe.life) {
      return { attackerUid: attacker.uid, target: face };
    }
    var creatureTargets = targets.filter(function (t) {
      return t.kind === "creature";
    }).map(function (t) {
      return { target: t, creature: TE.findCreature(state, t.uid).creature };
    });
    // Favourable trade: kill something valuable and survive.
    var trades = creatureTargets.filter(function (entry) {
      return entry.creature.hp <= attacker.atk &&
        entry.creature.atk < attacker.hp;
    }).sort(function (a, b) {
      return TE.aiCreatureValue(b.creature) -
        TE.aiCreatureValue(a.creature);
    });
    if (trades.length &&
        (state.difficulty !== "calm" || Math.random() < 0.6)) {
      return { attackerUid: attacker.uid, target: trades[0].target };
    }
    if (face) {
      var pressure = state.difficulty === "calm" ? 0.55 : 0.9;
      if (Math.random() < pressure || !creatureTargets.length) {
        return { attackerUid: attacker.uid, target: face };
      }
    }
    if (creatureTargets.length) {
      creatureTargets.sort(function (a, b) {
        return TE.aiCreatureValue(b.creature) -
          TE.aiCreatureValue(a.creature);
      });
      return { attackerUid: attacker.uid,
        target: creatureTargets[0].target };
    }
  }
  return null;
};

// Returns { kind:"play", index, target } | { kind:"attack", ... } | null
TE.aiPlanStep = function (state) {
  if (state.winner) return null;
  var play = TE.aiBestPlay(state);
  if (play) {
    return { kind: "play", index: play.index, target: play.target };
  }
  var attack = TE.aiBestAttack(state);
  if (attack) {
    return { kind: "attack", attackerUid: attack.attackerUid,
      target: attack.target };
  }
  return null;
};
