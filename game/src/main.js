// main.js — screen flow, mouse and keyboard input, the animated
// enemy turn, toasts/floating numbers, and deterministic
// ?shot= showcase states rendered through the normal game code.
"use strict";
window.TE = window.TE || {};

var ui = {
  screen: "title", state: null, difficulty: "storm",
  selectedHand: null, selectedAttacker: null, pendingSpell: null,
  helpOpen: false, muted: false, busy: false,
  banner: "", floaters: []
};

function render() { TE.render(ui); }

var toastTimer = null;
function showToast(text) {
  var el = document.getElementById("toast");
  el.textContent = text;
  el.hidden = false;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () {
    el.classList.remove("show");
    el.hidden = true;
  }, 2200);
}

function consumeEvents() {
  if (!ui.state) return;
  var events = ui.state.events.splice(0, ui.state.events.length);
  var sound = null;
  events.forEach(function (e) {
    if (e.text && (e.kind === "hurt" || e.kind === "heal" ||
        e.kind === "buff" || e.kind === "death")) {
      ui.floaters.push({ side: e.side, uid: e.uid,
        kind: e.kind, text: e.text });
    }
    if ((e.kind === "play" || e.kind === "spell") &&
        e.side === "enemy") {
      showToast("Vess plays " + e.text);
    }
    if (e.kind === "attack") sound = "attack";
    else if (e.kind === "spell" && !sound) sound = "spell";
    else if (e.kind === "play" && !sound) sound = "play";
    else if (e.kind === "heal" && !sound) sound = "heal";
    else if (e.kind === "draw" && !sound) sound = "draw";
  });
  if (sound) TE.audio.play(sound);
  if (ui.floaters.length) {
    setTimeout(function () {
      ui.floaters = [];
      if (ui.screen === "battle") render();
    }, 1150);
  }
}

function clearSelection() {
  ui.selectedHand = null;
  ui.selectedAttacker = null;
  ui.pendingSpell = null;
}

function afterAction() {
  consumeEvents();
  render();
  if (ui.state && ui.state.winner && ui.screen === "battle") {
    ui.busy = true;
    var won = ui.state.winner === "player";
    setTimeout(function () {
      ui.screen = "end";
      ui.busy = false;
      TE.audio.play(won ? "win" : "lose");
      render();
    }, 1000);
  }
}

function startDuel() {
  ui.state = TE.newGame(ui.difficulty);
  ui.screen = "battle";
  ui.busy = false;
  ui.banner = "Your turn";
  ui.floaters = [];
  clearSelection();
  consumeEvents();
  TE.audio.play("turn");
  render();
}

function tryPlayHandCard(index) {
  var state = ui.state;
  if (!state || ui.busy || state.turn !== "player" || state.winner) {
    return;
  }
  var card = TE.cardById(state.player.hand[index]);
  if (!card) return;
  if (!TE.cardPlayable(state, "player", index)) {
    if (card.cost > state.player.energy) {
      showToast("Not enough energy for " + card.name +
        " (needs " + card.cost + ").");
    } else if (card.type === "creature") {
      showToast("Your board is full — 4 creatures maximum.");
    } else {
      showToast(card.name + " needs a creature on your board.");
    }
    TE.audio.play("click");
    return;
  }
  clearSelection();
  ui.selectedHand = index;
  if (card.needsTarget) {
    ui.pendingSpell = index;
    render();
    return;
  }
  if (TE.playCard(state, "player", index, null)) {
    clearSelection();
    afterAction();
  }
}

function tryTarget(target) {
  var state = ui.state;
  if (!state || ui.busy || state.turn !== "player") return;
  var keys = TE.validTargetKeys(ui);
  var key = TE.targetKey(target);
  if (ui.pendingSpell !== null) {
    if (!keys[key]) {
      showToast("That is not a valid target for this spell.");
      return;
    }
    var index = ui.pendingSpell;
    clearSelection();
    if (TE.playCard(state, "player", index, target)) afterAction();
    return;
  }
  if (ui.selectedAttacker) {
    if (!keys[key]) {
      var foeGuards = state.enemy.board.some(function (c) {
        return c.guard;
      });
      showToast(foeGuards
        ? "A Guard creature must be attacked first!"
        : "That target cannot be attacked.");
      return;
    }
    var attackerUid = ui.selectedAttacker;
    clearSelection();
    if (TE.attack(state, attackerUid, target)) afterAction();
  }
}

function endPlayerTurn() {
  var state = ui.state;
  if (!state || ui.busy || state.turn !== "player" || state.winner) {
    return;
  }
  clearSelection();
  ui.busy = true;
  ui.banner = "Vess is playing…";
  TE.endTurnTo(state, "enemy");
  consumeEvents();
  TE.audio.play("turn");
  render();
  setTimeout(aiStep, 800);
}

function aiStep() {
  var state = ui.state;
  if (!state || ui.screen !== "battle") return;
  if (state.winner) { afterAction(); return; }
  var step = TE.aiPlanStep(state);
  if (!step) {
    TE.endTurnTo(state, "player");
    ui.busy = false;
    ui.banner = "Your turn";
    consumeEvents();
    TE.audio.play("turn");
    render();
    if (state.winner) afterAction();
    return;
  }
  if (step.kind === "play") {
    TE.playCard(state, "enemy", step.index, step.target);
  } else {
    TE.attack(state, step.attackerUid, step.target);
  }
  consumeEvents();
  render();
  if (state.winner) { afterAction(); return; }
  setTimeout(aiStep, 850);
}

document.addEventListener("click", function (event) {
  var el = event.target.closest("[data-action]");
  if (!el) return;
  var action = el.getAttribute("data-action");
  if (action === "start" || action === "play-again") {
    TE.audio.ensure();
    startDuel();
  } else if (action === "difficulty") {
    ui.difficulty = el.getAttribute("data-value");
    TE.audio.play("click");
    render();
  } else if (action === "how") {
    ui.helpOpen = true;
    render();
  } else if (action === "close-help") {
    ui.helpOpen = false;
    render();
  } else if (action === "sound") {
    ui.muted = TE.audio.toggleMute();
    if (!ui.muted) TE.audio.play("click");
    render();
  } else if (action === "title") {
    ui.screen = "title";
    ui.state = null;
    clearSelection();
    render();
  } else if (action === "end-turn") {
    endPlayerTurn();
  } else if (action === "hand-card") {
    tryPlayHandCard(parseInt(el.getAttribute("data-index"), 10));
  } else if (action === "creature") {
    var side = el.getAttribute("data-side");
    var uid = parseInt(el.getAttribute("data-uid"), 10);
    if (ui.pendingSpell !== null || ui.selectedAttacker) {
      if (ui.selectedAttacker === uid && ui.pendingSpell === null) {
        clearSelection();
        render();
      } else {
        tryTarget({ kind: "creature", side: side, uid: uid });
      }
    } else if (side === "player" && !ui.busy &&
        ui.state && ui.state.turn === "player") {
      var found = TE.findCreature(ui.state, uid);
      if (found && found.creature.ready) {
        clearSelection();
        ui.selectedAttacker = uid;
        TE.audio.play("click");
        render();
      } else {
        showToast("That creature is spent or just arrived " +
          "(Swift creatures may attack at once).");
      }
    }
  } else if (action === "captain") {
    tryTarget({ kind: "captain",
      side: el.getAttribute("data-side"), uid: null });
  }
});

document.addEventListener("keydown", function (event) {
  var key = event.key;
  if (key === "h" || key === "H") {
    ui.helpOpen = !ui.helpOpen;
    render();
  } else if (key === "m" || key === "M") {
    ui.muted = TE.audio.toggleMute();
    render();
  } else if (key === "Escape") {
    if (ui.helpOpen) ui.helpOpen = false;
    clearSelection();
    render();
  } else if (ui.screen === "battle" && !ui.helpOpen) {
    if (key >= "1" && key <= "7") {
      tryPlayHandCard(parseInt(key, 10) - 1);
    } else if (key === "Enter" || key === " ") {
      event.preventDefault();
      endPlayerTurn();
    }
  } else if (ui.screen === "title" && key === "Enter") {
    TE.audio.ensure();
    startDuel();
  }
});

// ---- deterministic showcase states for screenshots ----
function seededRng(seed) {
  var s = seed >>> 0;
  return function () {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function shotBattle() {
  var state = TE.newGame("storm", seededRng(20261218));
  state.round = 6;
  state.turn = "player";
  state.player.life = 14;
  state.enemy.life = 11;
  state.player.maxEnergy = 7;
  state.player.energy = 5;
  state.enemy.maxEnergy = 7;
  state.enemy.energy = 0;
  state.player.board = [];
  state.enemy.board = [];
  TE.summon(state, "player", "coral-siren");
  TE.summon(state, "player", "lighthouse-keeper");
  var eel = TE.summon(state, "player", "sparkfin-eel");
  TE.summon(state, "enemy", "emberclaw-crab");
  var turtle = TE.summon(state, "enemy", "reefback-turtle");
  TE.summon(state, "enemy", "inkveil-octopus");
  state.player.board.forEach(function (c) { c.ready = true; });
  state.enemy.board.forEach(function (c) { c.ready = false; });
  turtle.hp = 5;
  state.player.board[0].hp = 3;
  state.player.hand = ["ember-bolt", "ashwing-phoenix",
    "healing-tide", "harbor-sprite"];
  state.enemy.hand = ["ember-bolt", "dock-golem",
    "chart-course", "storm-petrel"];
  state.player.deck = state.player.deck.slice(0, 9);
  state.enemy.deck = state.enemy.deck.slice(0, 11);
  state.stats.damageDealt = 17;
  state.stats.cardsPlayed = 9;
  state.log = [
    "Vess plays Reefback Turtle.",
    "Coral Siren attacks Captain Vess for 3.",
    "Lifesteal restores your captain.",
    "Emberclaw Crab singes its neighbours.",
    "Round 6 — your turn.",
    "Sparkfin Eel crackles — ready to strike the Guard."
  ];
  state.events = [];
  ui.state = state;
  ui.screen = "battle";
  ui.banner = "Your turn";
  ui.selectedAttacker = eel.uid;
}

function shotEnd(won) {
  var state = TE.newGame("storm", seededRng(won ? 777 : 31337));
  state.round = won ? 8 : 9;
  state.winner = won ? "player" : "enemy";
  state.player.life = won ? 9 : 0;
  state.enemy.life = won ? 0 : 6;
  state.stats.damageDealt = won ? 34 : 21;
  state.stats.cardsPlayed = won ? 15 : 13;
  state.events = [];
  ui.state = state;
  ui.screen = "end";
}

(function init() {
  var shot = new URLSearchParams(window.location.search).get("shot");
  if (shot === "battle") shotBattle();
  else if (shot === "victory") shotEnd(true);
  else if (shot === "defeat") shotEnd(false);
  else ui.screen = "title";
  render();
})();
