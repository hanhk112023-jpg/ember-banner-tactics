# Ember Banner — Turn-Based Tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/hanhk112023-jpg/ember-banner-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/hanhk112023-jpg/ember-banner-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

A complete turn-based tactics campaign built for the [make.fun](https://make.fun)
bounty "Make the best turn-based tactics game". Six original heroes — Kael the
swordmaster, Bruna the knight, Sylvi the archer, Orun the pyromancer, Mira the
cleric and Tova the banner rider — fight through **three chapters** on 12×9
grid maps: a river ford, a pinewood ambush, and a fort held by Warlord Brakka.

Every tactics staple is in and readable at a glance: blue **movement range**
with terrain costs and a path preview, red **attack reach**, a **turn-order**
strip, and a **combat forecast** showing damage, hit and crit for both sides
before you commit. Defenders counterattack, units 4+ speed faster strike
twice, crits deal triple, and the **weapon triangle** (sword > axe > lance >
sword) tilts every exchange. **Terrain** matters — forest and hills grant
avoid and defence, forts heal, rivers block all but the bridge. Each hero has
a passive: Bruna shields neighbours, Tova's charge hits harder after a long
ride, Orun burns through resistance, Mira mends the wounded. The **enemy AI**
scores every reachable tile — expected damage, kill security, hunting the
cleric, counterattack risk, cover — before it moves. Heroes level up between
chapters; three difficulties; seeded battles replay exactly with `?seed=N`.

## Run it

```sh
node serve.ts          # then open http://localhost:8080
```

Click a hero to move, click a blue tile, then click a foe in range and confirm
the forecast. **E** ends the turn, **Esc** cancels or undoes a move, **H**
shows help, **M** mutes the synthesized sound effects. `?scene=battle|forecast|title|victory`
stages the moments used for the screenshots.

## Layout

- `game/index.html`, `game/style.css` — page shell around one 1280×720 canvas
- `game/src/data.js` — terrain, weapons, classes, heroes, the three chapter maps
- `game/src/engine.js` — rules: Dijkstra movement, forecasts, combat, enemy AI
- `game/src/render.js` — painted board, unit sprites, side panel, screens
- `game/src/main.js` — input, turn flow, enemy-phase sequencing, staged scenes
- `game/src/audio.js` — WebAudio synth effects, no audio files
- `main.ts` — copies `game/` + `screenshots/` to `/output`, writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
