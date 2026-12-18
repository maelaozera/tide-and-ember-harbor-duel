// cards.js — the original Tide & Ember card pool and deck recipe.
// Every card is invented for this harbor duel: tide creatures lean
// blue-teal, ember creatures lean orange-red, spells are neutral.
"use strict";
window.TE = window.TE || {};

TE.CARD_POOL = [
  { id: "harbor-sprite", name: "Harbor Sprite", cost: 1, type: "creature",
    faction: "tide", atk: 2, hp: 1, icon: "✦", swift: true,
    text: "Swift. Darts between the lantern posts." },
  { id: "emberclaw-crab", name: "Emberclaw Crab", cost: 2, type: "creature",
    faction: "ember", atk: 3, hp: 2, icon: "♨", splash: 1,
    text: "Splash 1. Its claws crackle like coals." },
  { id: "storm-petrel", name: "Storm Petrel", cost: 2, type: "creature",
    faction: "tide", atk: 2, hp: 2, icon: "➤", buffAlly: 1,
    text: "Arrival: give another ally +1/+1." },
  { id: "inkveil-octopus", name: "Inkveil Octopus", cost: 3, type: "creature",
    faction: "tide", atk: 2, hp: 4, icon: "◉", drawOnPlay: 1,
    text: "Arrival: draw a card from the deep." },
  { id: "lighthouse-keeper", name: "Lighthouse Keeper", cost: 3,
    type: "creature", faction: "ember", atk: 2, hp: 5, icon: "♜",
    guard: true, text: "Guard. The light does not move." },
  { id: "sparkfin-eel", name: "Sparkfin Eel", cost: 3, type: "creature",
    faction: "ember", atk: 4, hp: 2, icon: "ϟ", swift: true,
    text: "Swift. A live wire in the shallows." },
  { id: "coral-siren", name: "Coral Siren", cost: 4, type: "creature",
    faction: "tide", atk: 3, hp: 4, icon: "♪", lifesteal: true,
    text: "Lifesteal. Her song mends your sails." },
  { id: "reefback-turtle", name: "Reefback Turtle", cost: 4,
    type: "creature", faction: "tide", atk: 2, hp: 7, icon: "⬢",
    guard: true, text: "Guard. A breakwater with a heartbeat." },
  { id: "dock-golem", name: "Dock Furnace Golem", cost: 5, type: "creature",
    faction: "ember", atk: 5, hp: 6, icon: "♞", splash: 1,
    text: "Splash 1. It shovels coal and grudges." },
  { id: "brineplate-knight", name: "Brineplate Knight", cost: 5,
    type: "creature", faction: "tide", atk: 4, hp: 6, icon: "♟",
    guard: true, text: "Guard. Salt-crusted and unyielding." },
  { id: "ashwing-phoenix", name: "Ashwing Phoenix", cost: 6,
    type: "creature", faction: "ember", atk: 6, hp: 4, icon: "☀",
    lifesteal: true, splash: 2,
    text: "Lifesteal, Splash 2. Dawn, weaponised." },
  { id: "ember-bolt", name: "Ember Bolt", cost: 2, type: "spell",
    faction: "ember", icon: "ϟ", spell: "damage", amount: 3,
    needsTarget: "any", text: "Deal 3 damage to any target." },
  { id: "healing-tide", name: "Healing Tide", cost: 2, type: "spell",
    faction: "tide", icon: "≈", spell: "heal", amount: 5,
    needsTarget: "friendly", text: "Restore 5 health to a friendly target." },
  { id: "chart-course", name: "Chart the Course", cost: 2, type: "spell",
    faction: "tide", icon: "✧", spell: "draw", amount: 2,
    text: "Draw 2 cards. The stars agree." },
  { id: "harbor-shield", name: "Harbor Shield", cost: 1, type: "spell",
    faction: "ember", icon: "⛨", spell: "shield", amount: 4,
    text: "Your captain gains 4 life." },
  { id: "forge-blessing", name: "Forge Blessing", cost: 2, type: "spell",
    faction: "ember", icon: "⚒", spell: "buff", amount: 2,
    needsTarget: "allyCreature",
    text: "Give an ally creature +2/+2 for good." }
];

TE.cardById = function (id) {
  for (var i = 0; i < TE.CARD_POOL.length; i++) {
    if (TE.CARD_POOL[i].id === id) return TE.CARD_POOL[i];
  }
  return null;
};

// 24-card deck recipe: pairs of cheap openers, singles at the top.
TE.DECK_RECIPE = [
  ["harbor-sprite", 2], ["emberclaw-crab", 2], ["storm-petrel", 2],
  ["inkveil-octopus", 2], ["lighthouse-keeper", 2], ["sparkfin-eel", 2],
  ["coral-siren", 1], ["reefback-turtle", 1], ["dock-golem", 1],
  ["brineplate-knight", 1], ["ashwing-phoenix", 1],
  ["ember-bolt", 2], ["healing-tide", 1], ["chart-course", 1],
  ["harbor-shield", 1], ["forge-blessing", 2]
];

TE.buildDeck = function (rng) {
  var deck = [];
  TE.DECK_RECIPE.forEach(function (pair) {
    for (var i = 0; i < pair[1]; i++) deck.push(pair[0]);
  });
  for (var j = deck.length - 1; j > 0; j--) {
    var k = Math.floor(rng() * (j + 1));
    var tmp = deck[j]; deck[j] = deck[k]; deck[k] = tmp;
  }
  return deck;
};

TE.keywordBadges = function (card) {
  var badges = [];
  if (card.guard) badges.push("GUARD");
  if (card.swift) badges.push("SWIFT");
  if (card.splash) badges.push("SPLASH " + card.splash);
  if (card.lifesteal) badges.push("LIFESTEAL");
  if (card.drawOnPlay) badges.push("DRAW");
  if (card.buffAlly) badges.push("RALLY");
  return badges;
};
