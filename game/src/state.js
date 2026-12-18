// state.js — duel rules: turns, energy, playing cards, combat,
// fatigue, and win/loss detection. Pure logic, no DOM access.
"use strict";
window.TE = window.TE || {};

TE.BOARD_LIMIT = 4;
TE.HAND_LIMIT = 7;
TE.ENERGY_CAP = 8;
TE.START_LIFE = 20;
TE.LIFE_CAP = 30;

TE.otherSide = function (key) {
  return key === "player" ? "enemy" : "player";
};

TE.newSide = function (key, name, deck) {
  return {
    key: key, name: name, life: TE.START_LIFE,
    energy: 0, maxEnergy: 0, deck: deck, hand: [], board: [],
    fatigue: 0
  };
};

TE.newGame = function (difficulty, rng) {
  rng = rng || Math.random;
  var state = {
    difficulty: difficulty || "storm",
    round: 1, turn: "player", winner: null,
    uidSeq: 1, log: [], events: [],
    stats: { damageDealt: 0, cardsPlayed: 0, enemyCards: 0 },
    player: TE.newSide("player", "You — Harbor Captain",
      TE.buildDeck(rng)),
    enemy: TE.newSide("enemy", "Captain Vess, Ember Corsair",
      TE.buildDeck(rng))
  };
  TE.drawCards(state, "player", 5, true);
  TE.drawCards(state, "enemy", 5, true);
  TE.beginTurn(state, "player", false);
  TE.logEvent(state, "Lanterns lit — the duel begins. Your move.");
  return state;
};

TE.logEvent = function (state, text) {
  state.log.push(text);
  if (state.log.length > 40) state.log.shift();
};

TE.pushEvent = function (state, kind, side, uid, amount, text) {
  state.events.push({
    kind: kind, side: side, uid: uid, amount: amount, text: text
  });
};

TE.beginTurn = function (state, key, shouldDraw) {
  var side = state[key];
  state.turn = key;
  side.maxEnergy = Math.min(TE.ENERGY_CAP, side.maxEnergy + 1);
  side.energy = side.maxEnergy;
  side.board.forEach(function (c) { c.ready = true; });
  if (shouldDraw) TE.drawCards(state, key, 1, false);
};

TE.drawCards = function (state, key, count, opening) {
  var side = state[key];
  for (var i = 0; i < count; i++) {
    if (side.deck.length === 0) {
      side.fatigue += 1;
      TE.logEvent(state, side.name + " is out of cards — fatigue " +
        side.fatigue + "!");
      TE.damageCaptain(state, key, side.fatigue, "fatigue");
      continue;
    }
    var cardId = side.deck.pop();
    if (side.hand.length >= TE.HAND_LIMIT) {
      TE.logEvent(state, "A card burns away — hand is full.");
    } else {
      side.hand.push(cardId);
    }
  }
  if (!opening && count > 0) {
    TE.pushEvent(state, "draw", key, null, count, "");
  }
};

TE.findCreature = function (state, uid) {
  var keys = ["player", "enemy"];
  for (var k = 0; k < keys.length; k++) {
    var board = state[keys[k]].board;
    for (var i = 0; i < board.length; i++) {
      if (board[i].uid === uid) {
        return { side: keys[k], creature: board[i], index: i };
      }
    }
  }
  return null;
};

TE.summon = function (state, key, cardId) {
  var side = state[key];
  if (side.board.length >= TE.BOARD_LIMIT) return null;
  var card = TE.cardById(cardId);
  var creature = {
    uid: state.uidSeq++, cardId: card.id, name: card.name,
    faction: card.faction, icon: card.icon, cost: card.cost,
    atk: card.atk, hp: card.hp, maxHp: card.hp, text: card.text,
    guard: !!card.guard, swift: !!card.swift,
    splash: card.splash || 0, lifesteal: !!card.lifesteal,
    ready: !!card.swift
  };
  side.board.push(creature);
  return creature;
};

TE.cardPlayable = function (state, key, handIndex) {
  var side = state[key];
  var card = TE.cardById(side.hand[handIndex]);
  if (!card || state.winner) return false;
  if (card.cost > side.energy) return false;
  if (card.type === "creature" &&
      side.board.length >= TE.BOARD_LIMIT) return false;
  if (card.needsTarget === "allyCreature" &&
      side.board.length === 0) return false;
  return true;
};

// target: { kind: "captain"|"creature", side: key, uid: number }
TE.playCard = function (state, key, handIndex, target) {
  var side = state[key];
  if (!TE.cardPlayable(state, key, handIndex)) return false;
  var card = TE.cardById(side.hand[handIndex]);
  if (card.needsTarget && !target) return false;
  side.energy -= card.cost;
  side.hand.splice(handIndex, 1);
  if (key === "player") state.stats.cardsPlayed += 1;
  else state.stats.enemyCards += 1;
  var who = key === "player" ? "You play" : "Vess plays";
  TE.logEvent(state, who + " " + card.name + ".");
  TE.pushEvent(state, card.type === "spell" ? "spell" : "play",
    key, null, 0, card.name);

  if (card.type === "creature") {
    var summoned = TE.summon(state, key, card.id);
    if (card.drawOnPlay) TE.drawCards(state, key, card.drawOnPlay, false);
    if (card.buffAlly) TE.rallyAlly(state, key, summoned, card.buffAlly);
    return true;
  }
  TE.castSpell(state, key, card, target);
  TE.cleanupDeaths(state);
  TE.checkWinner(state);
  return true;
};

TE.rallyAlly = function (state, key, exclude, amount) {
  var best = null;
  state[key].board.forEach(function (c) {
    if (c !== exclude && (!best || c.atk > best.atk)) best = c;
  });
  if (best) {
    best.atk += amount;
    best.hp += amount;
    best.maxHp += amount;
    TE.logEvent(state, best.name + " rallies (+" + amount +
      "/+" + amount + ").");
    TE.pushEvent(state, "buff", key, best.uid, amount, "+" + amount);
  }
};

TE.castSpell = function (state, key, card, target) {
  if (card.spell === "damage") {
    TE.damageTarget(state, target, card.amount, key);
  } else if (card.spell === "heal") {
    TE.healTarget(state, target, card.amount);
  } else if (card.spell === "draw") {
    TE.drawCards(state, key, card.amount, false);
  } else if (card.spell === "shield") {
    TE.healCaptain(state, key, card.amount);
  } else if (card.spell === "buff") {
    var found = TE.findCreature(state, target.uid);
    if (found) {
      found.creature.atk += card.amount;
      found.creature.hp += card.amount;
      found.creature.maxHp += card.amount;
      TE.pushEvent(state, "buff", key, found.creature.uid,
        card.amount, "+" + card.amount + "/+" + card.amount);
    }
  }
};

TE.damageCaptain = function (state, key, amount, source) {
  var side = state[key];
  side.life -= amount;
  TE.pushEvent(state, "hurt", key, null, amount, "-" + amount);
  if (source === "playerAttack") state.stats.damageDealt += amount;
  TE.checkWinner(state);
};

TE.healCaptain = function (state, key, amount) {
  var side = state[key];
  var healed = Math.min(amount, TE.LIFE_CAP - side.life);
  side.life += healed;
  TE.pushEvent(state, "heal", key, null, healed, "+" + healed);
  return healed;
};

TE.damageTarget = function (state, target, amount, sourceSide) {
  if (!target) return;
  if (target.kind === "captain") {
    TE.damageCaptain(state, target.side, amount,
      sourceSide === "player" ? "playerAttack" : "enemy");
    return;
  }
  var found = TE.findCreature(state, target.uid);
  if (!found) return;
  found.creature.hp -= amount;
  TE.pushEvent(state, "hurt", found.side, found.creature.uid,
    amount, "-" + amount);
  if (sourceSide === "player") state.stats.damageDealt += amount;
};

TE.healTarget = function (state, target, amount) {
  if (!target) return;
  if (target.kind === "captain") {
    TE.healCaptain(state, target.side, amount);
    return;
  }
  var found = TE.findCreature(state, target.uid);
  if (!found) return;
  var healed = Math.min(amount,
    found.creature.maxHp - found.creature.hp);
  found.creature.hp += healed;
  TE.pushEvent(state, "heal", found.side, found.creature.uid,
    healed, "+" + healed);
};

TE.cleanupDeaths = function (state) {
  ["player", "enemy"].forEach(function (key) {
    var board = state[key].board;
    for (var i = board.length - 1; i >= 0; i--) {
      if (board[i].hp <= 0) {
        TE.logEvent(state, board[i].name + " sinks beneath the waves.");
        TE.pushEvent(state, "death", key, board[i].uid, 0, "✕");
        board.splice(i, 1);
      }
    }
  });
};

TE.checkWinner = function (state) {
  if (state.winner) return state.winner;
  if (state.enemy.life <= 0 && state.player.life > 0) {
    state.winner = "player";
  } else if (state.player.life <= 0) {
    state.winner = "enemy";
  }
  if (state.winner) {
    TE.logEvent(state, state.winner === "player"
      ? "Captain Vess strikes her colors. You win the harbor!"
      : "Your lantern gutters out. The harbor is lost.");
  }
  return state.winner;
};

// Legal attack targets for a ready creature, honouring Guard.
TE.validAttackTargets = function (state, attackerUid) {
  var found = TE.findCreature(state, attackerUid);
  if (!found || !found.creature.ready || state.winner) return [];
  var foeKey = TE.otherSide(found.side);
  var guards = state[foeKey].board.filter(function (c) {
    return c.guard;
  });
  var pool = guards.length > 0 ? guards : state[foeKey].board;
  var targets = pool.map(function (c) {
    return { kind: "creature", side: foeKey, uid: c.uid };
  });
  if (guards.length === 0) {
    targets.push({ kind: "captain", side: foeKey, uid: null });
  }
  return targets;
};

TE.attack = function (state, attackerUid, target) {
  var legal = TE.validAttackTargets(state, attackerUid);
  var ok = legal.some(function (t) {
    return t.kind === target.kind && t.side === target.side &&
      t.uid === target.uid;
  });
  if (!ok) return false;
  var found = TE.findCreature(state, attackerUid);
  var attacker = found.creature;
  attacker.ready = false;
  TE.pushEvent(state, "attack", found.side, attacker.uid,
    attacker.atk, "");
  var targetName = target.kind === "captain"
    ? state[target.side].name
    : TE.findCreature(state, target.uid).creature.name;
  TE.logEvent(state, attacker.name + " attacks " + targetName +
    " for " + attacker.atk + ".");

  var defender = target.kind === "creature"
    ? TE.findCreature(state, target.uid) : null;
  TE.damageTarget(state, target, attacker.atk, found.side);
  if (attacker.lifesteal && attacker.atk > 0) {
    TE.healCaptain(state, found.side, attacker.atk);
  }
  if (defender) {
    // Splash singes the defender's neighbours on the board.
    if (attacker.splash > 0) {
      var board = state[defender.side].board;
      [defender.index - 1, defender.index + 1].forEach(function (i) {
        if (board[i]) {
          TE.damageTarget(state,
            { kind: "creature", side: defender.side, uid: board[i].uid },
            attacker.splash, found.side);
        }
      });
    }
    // The defender strikes back with its own attack value.
    if (defender.creature.atk > 0) {
      attacker.hp -= defender.creature.atk;
      TE.pushEvent(state, "hurt", found.side, attacker.uid,
        defender.creature.atk, "-" + defender.creature.atk);
    }
  }
  TE.cleanupDeaths(state);
  TE.checkWinner(state);
  return true;
};

TE.endTurnTo = function (state, nextKey) {
  if (nextKey === "player") state.round += 1;
  TE.beginTurn(state, nextKey, true);
  TE.logEvent(state, nextKey === "player"
    ? "Round " + state.round + " — your turn."
    : "Captain Vess takes the helm…");
};
