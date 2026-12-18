# Tide & Ember — Harbor Duel

[![make.fun bounty](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/maelaozera/tide-and-ember-harbor-duel/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/maelaozera/tide-and-ember-harbor-duel/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

A complete original card duel for the browser. You are a harbor captain
at dusk, trading blows with Captain Vess across a lantern-lit dock.
Summon tide and ember creatures, cast harbor spells, guard your life
total, and bring the enemy captain from 20 life to zero.

## How to play

- Pick a difficulty (Calm, Storm, or Tempest) and press **Start Duel**.
- Each turn your energy refills and grows by one, up to 8.
- Click a card in your hand to play it. Targeted spells and buffs then
  ask you to click a creature or captain.
- Click one of your ready creatures, then click an enemy creature or
  the enemy captain to attack. Creatures deal damage to each other.
- **Guard** creatures must be attacked first. **Swift** creatures can
  attack the turn they are played. **Splash** singes neighbours,
  **Lifesteal** heals your captain, and some cards draw or buff allies.
- Press **End Turn** and the rival captain plays back automatically.

- Keyboard: `1`–`5` select a hand card, `Enter`/`Space` ends the
  turn, `Esc` cancels a selection, `H` opens help, `M` mutes sound.
- If a deck runs out, its captain takes growing fatigue damage.
- Win by reducing the rival captain to 0 life before they do the same
  to you. The end screen reports rounds, damage dealt, and cards
  played, with **Play Again** and **Title** buttons.

## Running locally

Open `game/index.html` in any modern browser, or serve the `game/`
folder with a static file server. No network access, libraries, or
build step are needed: plain HTML, CSS, and classic JavaScript, with
WebAudio oscillator sound effects.

Deterministic showcase states are available for screenshots:
`?shot=title`, `?shot=battle`, `?shot=victory`, and `?shot=defeat`.
Each one renders through the same game code as a normal duel.
