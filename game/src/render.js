// render.js — builds every screen as HTML strings: title, the
// duel table, help overlay, and victory/defeat. Input handling
// lives in main.js via data-action attributes.
"use strict";
window.TE = window.TE || {};

TE.esc = function (text) {
  return String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;");
};

TE.targetKey = function (target) {
  return target.kind + ":" + target.side + ":" +
    (target.uid === null ? "cap" : target.uid);
};

TE.validTargetKeys = function (ui) {
  var keys = {};
  var state = ui.state;
  if (!state) return keys;
  if (ui.pendingSpell) {
    var card = TE.cardById(state.player.hand[ui.pendingSpell]);
    if (!card) return keys;
    var addCreatures = function (side) {
      state[side].board.forEach(function (c) {
        keys[TE.targetKey({ kind: "creature", side: side, uid: c.uid })] = 1;
      });
    };
    if (card.needsTarget === "any") {
      addCreatures("player"); addCreatures("enemy");
      keys["captain:player:cap"] = 1;
      keys["captain:enemy:cap"] = 1;
    } else if (card.needsTarget === "friendly") {
      addCreatures("player");
      keys["captain:player:cap"] = 1;
    } else if (card.needsTarget === "allyCreature") {
      addCreatures("player");
    }
  } else if (ui.selectedAttacker) {
    TE.validAttackTargets(state, ui.selectedAttacker).forEach(
      function (t) { keys[TE.targetKey(t)] = 1; });
  }
  return keys;
};

TE.floaterHtml = function (ui, side, uid) {
  var out = "";
  (ui.floaters || []).forEach(function (f) {
    if (f.side === side && f.uid === uid) {
      out += '<span class="floater floater-' + f.kind + '">' +
        TE.esc(f.text) + "</span>";
    }
  });
  return out;
};

TE.cardFaceHtml = function (card, extraClass, attrs) {
  var badges = TE.keywordBadges(card).map(function (b) {
    return '<span class="badge">' + b + "</span>";
  }).join("");
  var stats = card.type === "creature"
    ? '<span class="stat stat-atk" title="Attack">' + card.atk +
      '</span><span class="stat stat-hp" title="Health">' + card.hp +
      "</span>"
    : '<span class="stat stat-spell">SPELL</span>';
  return '<div class="card faction-' + card.faction + " " +
    (extraClass || "") + '" ' + (attrs || "") + ">" +
    '<span class="card-cost" title="Energy cost">' + card.cost +
    "</span>" +
    '<div class="card-name">' + TE.esc(card.name) + "</div>" +
    '<div class="card-art art-' + card.faction + '">' +
    '<span class="card-icon">' + card.icon + "</span></div>" +
    '<div class="card-badges">' + badges + "</div>" +
    '<div class="card-text">' + TE.esc(card.text) + "</div>" +
    '<div class="card-stats">' + stats + "</div></div>";
};

TE.creatureHtml = function (ui, side, creature, targetKeys) {
  var key = TE.targetKey(
    { kind: "creature", side: side, uid: creature.uid });
  var classes = "creature faction-" + creature.faction;
  if (side === "player" && creature.ready && !ui.busy &&
      ui.state.turn === "player") classes += " ready";
  if (side === "player" && !creature.ready) classes += " spent";
  if (ui.selectedAttacker === creature.uid) classes += " selected";
  if (targetKeys[key]) classes += " targetable";
  if (creature.hp < creature.maxHp) classes += " wounded";
  var badges = [];
  if (creature.guard) badges.push("GUARD");
  if (creature.swift) badges.push("SWIFT");
  if (creature.splash) badges.push("SPLASH " + creature.splash);
  if (creature.lifesteal) badges.push("LIFESTEAL");
  var badgeHtml = badges.map(function (b) {
    return '<span class="badge">' + b + "</span>";
  }).join("");
  return '<div class="' + classes + '" data-action="creature" ' +
    'data-side="' + side + '" data-uid="' + creature.uid + '">' +
    TE.floaterHtml(ui, side, creature.uid) +
    '<div class="creature-name">' + TE.esc(creature.name) + "</div>" +
    '<div class="creature-art art-' + creature.faction + '">' +
    '<span class="card-icon">' + creature.icon + "</span></div>" +
    '<div class="card-badges">' + badgeHtml + "</div>" +
    '<span class="stat stat-atk">' + creature.atk + "</span>" +
    '<span class="stat stat-hp">' + creature.hp + "</span></div>";
};

TE.captainHtml = function (ui, sideKey, targetKeys) {
  var side = ui.state[sideKey];
  var key = TE.targetKey({ kind: "captain", side: sideKey, uid: null });
  var classes = "captain captain-" + sideKey;
  if (targetKeys[key]) classes += " targetable";
  if (ui.state.turn === sideKey && !ui.state.winner) {
    classes += " active-turn";
  }
  var portrait = sideKey === "player" ? "⚓" : "☠";
  var label = sideKey === "player" ? "YOU" : "CAPTAIN VESS";
  return '<div class="' + classes + '" data-action="captain" ' +
    'data-side="' + sideKey + '">' +
    TE.floaterHtml(ui, sideKey, null) +
    '<div class="captain-portrait">' + portrait + "</div>" +
    '<div class="captain-meta"><div class="captain-label">' + label +
    '</div><div class="captain-deck">Deck ' + side.deck.length +
    " · Hand " + side.hand.length + "</div></div>" +
    '<div class="captain-life" title="Life">' + side.life + "</div>" +
    "</div>";
};

TE.energyHtml = function (side) {
  var pips = "";
  for (var i = 0; i < TE.ENERGY_CAP; i++) {
    var cls = "pip";
    if (i < side.energy) cls += " pip-full";
    else if (i < side.maxEnergy) cls += " pip-spent";
    pips += '<span class="' + cls + '"></span>';
  }
  return '<div class="energy"><div class="energy-label">ENERGY</div>' +
    '<div class="energy-number">' + side.energy + "<small>/" +
    side.maxEnergy + '</small></div><div class="pips">' + pips +
    "</div></div>";
};

TE.enemyHandHtml = function (state) {
  var backs = "";
  for (var i = 0; i < state.enemy.hand.length; i++) {
    backs += '<div class="card-back"><span>✦</span></div>';
  }
  return '<div class="enemy-hand">' + backs +
    '<div class="enemy-hand-count">Vess holds ' +
    state.enemy.hand.length + " cards</div></div>";
};

TE.playerHandHtml = function (ui) {
  var state = ui.state;
  var cards = state.player.hand.map(function (cardId, index) {
    var card = TE.cardById(cardId);
    var playable = state.turn === "player" && !ui.busy &&
      TE.cardPlayable(state, "player", index);
    var cls = playable ? "playable" : "unplayable";
    if (ui.selectedHand === index || ui.pendingSpell === index) {
      cls += " selected";
    }
    return TE.cardFaceHtml(card, cls,
      'data-action="hand-card" data-index="' + index + '"');
  }).join("");
  return '<div class="player-hand">' + cards + "</div>";
};

TE.boardHtml = function (ui, sideKey, targetKeys) {
  var board = ui.state[sideKey].board;
  var slots = "";
  for (var i = 0; i < TE.BOARD_LIMIT; i++) {
    if (board[i]) {
      slots += TE.creatureHtml(ui, sideKey, board[i], targetKeys);
    } else {
      slots += '<div class="empty-slot"><span>' +
        (sideKey === "player" ? "⚓" : "☠") + "</span></div>";
    }
  }
  return '<div class="board board-' + sideKey + '">' + slots + "</div>";
};

TE.logHtml = function (state) {
  var lines = state.log.slice(-7).map(function (line) {
    return '<div class="log-line">' + TE.esc(line) + "</div>";
  }).join("");
  return '<div class="log"><div class="log-title">HARBOR LOG</div>' +
    lines + "</div>";
};

TE.battleHtml = function (ui) {
  var state = ui.state;
  var targetKeys = TE.validTargetKeys(ui);
  var banner = ui.banner ||
    (state.turn === "player" ? "Your turn" : "Vess is playing…");
  var hint = "Play a glowing card, or click a ready creature " +
    "to attack.";
  if (ui.pendingSpell !== null && ui.pendingSpell !== undefined) {
    hint = "Choose a pulsing target for your spell. Esc cancels.";
  } else if (ui.selectedAttacker) {
    hint = "Choose a pulsing target to attack. Esc cancels.";
  } else if (ui.busy) {
    hint = "Captain Vess is making her move…";
  }
  var endDisabled = ui.busy || state.turn !== "player" || state.winner;
  return '<div class="battle">' +
    '<aside class="side-panel">' +
    TE.captainHtml(ui, "enemy", targetKeys) +
    '<div class="score-box"><div class="score-row"><span>ROUND</span>' +
    "<strong>" + state.round + '</strong></div>' +
    '<div class="score-row"><span>DAMAGE DEALT</span><strong>' +
    state.stats.damageDealt + '</strong></div>' +
    '<div class="score-row"><span>CARDS PLAYED</span><strong>' +
    state.stats.cardsPlayed + "</strong></div></div>" +
    TE.captainHtml(ui, "player", targetKeys) +
    TE.energyHtml(state.player) +
    "</aside>" +
    '<main class="table">' +
    TE.enemyHandHtml(state) +
    TE.boardHtml(ui, "enemy", targetKeys) +
    '<div class="divider"><span class="banner">' + TE.esc(banner) +
    "</span></div>" +
    TE.boardHtml(ui, "player", targetKeys) +
    TE.playerHandHtml(ui) +
    "</main>" +
    '<aside class="side-panel">' +
    '<button class="end-turn" data-action="end-turn"' +
    (endDisabled ? " disabled" : "") + ">END<br>TURN</button>" +
    '<div class="hint">' + TE.esc(hint) + "</div>" +
    TE.logHtml(state) +
    '<div class="panel-buttons">' +
    '<button data-action="how">? Help (H)</button>' +
    '<button data-action="sound">' +
    (ui.muted ? "🔇 Sound off (M)" : "🔊 Sound on (M)") +
    "</button></div>" +
    "</aside></div>";
};

TE.titleHtml = function (ui) {
  var sample = ["ashwing-phoenix", "coral-siren", "emberclaw-crab"]
    .map(function (id, i) {
      return TE.cardFaceHtml(TE.cardById(id), "float-card float-" + i, "");
    }).join("");
  var difficulties = [
    ["calm", "Calm", "A gentle tide"],
    ["storm", "Storm", "A fair fight"],
    ["tempest", "Tempest", "Vess at her sharpest"]
  ].map(function (d) {
    var cls = ui.difficulty === d[0] ? "diff selected" : "diff";
    return '<button class="' + cls + '" data-action="difficulty" ' +
      'data-value="' + d[0] + '"><strong>' + d[1] + "</strong>" +
      "<small>" + d[2] + "</small></button>";
  }).join("");
  return '<div class="title-screen">' +
    '<div class="title-cards">' + sample + "</div>" +
    '<div class="title-main">' +
    '<div class="title-kicker">A HARBOR CARD DUEL AT DUSK</div>' +
    "<h1>Tide <span>&amp;</span> Ember</h1>" +
    '<div class="title-sub">HARBOR DUEL</div>' +
    '<p class="title-blurb">Summon tide and ember creatures, ' +
    "cast harbor spells, and sink Captain Vess from 20 life to " +
    "zero before she returns the favour.</p>" +
    '<div class="diff-row">' + difficulties + "</div>" +
    '<button class="start-button" data-action="start">' +
    "⚓ Start Duel</button>" +
    '<div class="title-buttons">' +
    '<button data-action="how">How to Play</button>' +
    '<button data-action="sound">' +
    (ui.muted ? "🔇 Sound off" : "🔊 Sound on") + "</button></div>" +
    '<div class="title-keys">Keys 1–5 select · Enter ends turn · ' +
    "Esc cancels · H help · M mute</div>" +
    "</div></div>";
};

TE.endHtml = function (ui) {
  var state = ui.state;
  var won = state.winner === "player";
  return '<div class="end-screen ' + (won ? "victory" : "defeat") + '">' +
    '<div class="end-emblem">' + (won ? "🏆" : "☠") + "</div>" +
    "<h1>" + (won ? "Victory!" : "Defeat") + "</h1>" +
    '<p class="end-blurb">' + (won
      ? "Captain Vess strikes her colors. The harbor lanterns " +
        "burn for you tonight."
      : "Your lantern gutters out and Vess claims the harbor. " +
        "The tide will turn — duel again.") + "</p>" +
    '<div class="end-stats">' +
    '<div><strong>' + state.round + "</strong><span>Rounds</span></div>" +
    '<div><strong>' + state.stats.damageDealt +
    "</strong><span>Damage dealt</span></div>" +
    '<div><strong>' + state.stats.cardsPlayed +
    "</strong><span>Cards played</span></div>" +
    '<div><strong>' + state.player.life +
    "</strong><span>Your life</span></div>" +
    '<div><strong>' + state.enemy.life +
    "</strong><span>Vess life</span></div></div>" +
    '<div class="end-buttons">' +
    '<button class="start-button" data-action="play-again">' +
    "↻ Play Again</button>" +
    '<button data-action="title">Title Screen</button></div></div>';
};

TE.helpHtml = function () {
  return '<div class="overlay"><div class="help-card">' +
    "<h2>How to Play</h2>" +
    "<p><strong>Goal:</strong> reduce Captain Vess from 20 life " +
    "to 0 before she does the same to you.</p>" +
    "<p><strong>Energy:</strong> refills and grows by 1 each of " +
    "your turns, up to 8. Cards cost the number in their corner.</p>" +
    "<p><strong>Play:</strong> click a glowing hand card. Spells " +
    "with targets then ask you to click a pulsing creature or " +
    "captain. Your board holds at most 4 creatures.</p>" +
    "<p><strong>Attack:</strong> click a ready creature (gold " +
    "ring), then a pulsing enemy. Creatures damage each other; " +
    "the dead sink. New creatures wait a turn unless Swift.</p>" +
    "<p><strong>Keywords:</strong> Guard must be attacked first. " +
    "Swift attacks at once. Splash singes neighbours. Lifesteal " +
    "heals your captain. Rally buffs an ally on arrival.</p>" +
    "<p><strong>Fatigue:</strong> an empty deck deals growing " +
    "damage each draw. End your turn and Vess plays back.</p>" +
    '<button class="start-button" data-action="close-help">' +
    "Back to the duel</button></div></div>";
};

TE.render = function (ui) {
  var app = document.getElementById("app");
  var html = "";
  if (ui.screen === "title") html = TE.titleHtml(ui);
  else if (ui.screen === "end") html = TE.endHtml(ui);
  else html = TE.battleHtml(ui);
  if (ui.helpOpen) html += TE.helpHtml();
  app.innerHTML = html;
};
