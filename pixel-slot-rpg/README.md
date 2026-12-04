# FATE FOUNDRY · 운명의 주조장

A one-thumb pixel-art arena brawler where a 3-reel fate slot drives the run.
Round 2 build (SPEC.md Round 1 + all 21 items of R2_NOTES.md). The whole game ships as one self-contained `index.html`
(about 280 KB): code, sprite sheet (inlined as base64 PNG), font and synth audio. It makes no network requests.

## Repo tree

```
index.html              <- the shipped game (generated, opens from file://)
art/build_sprites.py    <- procedural sprite builder (Python + PIL, dev only)
assets/sprites.png      <- generated sprite sheet (512x1004, 32 colours)
assets/sprites.json     <- frame map {name:{frames:[[x,y,w,h]..],fps,anchor,loop}}
src/template.html       <- HTML shell
src/js/01..06_*.js      <- engine, audio, data, game, render, main (concatenated in order)
tools/build.py          <- inlines PNG/JSON/JS into index.html
tests/acceptance.js     <- SPEC section 5 acceptance tests (Playwright)
tests/bot.js            <- auto-play balance bot
tests/smoke.js          <- quick screenshot smoke test
tests/playtest.js       <- real-time playtest (fps/errors) + review screenshots
screenshots/            <- R2 review screenshots
```

## Build

```bash
python3 art/build_sprites.py   # redraw sprites -> assets/
python3 tools/build.py         # -> index.html
node tests/acceptance.js       # 20 checks
node tests/playtest.js 90      # real-time 390x844 bot run + 4 screenshots
node tests/bot.js 3 180        # 3 bot runs at 4x speed
```

The sprite builder fails the build if any two frames of one animation are identical,
or if any pixel is outside the locked 32-colour palette.

## Controls

- **Move:** drag anywhere on the left 70% of the screen (virtual stick, 8 directions, constant speed).
- **SPIN:** the big round button at bottom right. It costs 1 spin (momentum).
- **DASH:** the smaller button. It gives about 0.3 s of i-frames and slashes enemies you pass through.
- **Attack:** automatic, at the nearest enemy in range.
- **Keyboard:** WASD/arrows to move, Space to spin, Shift or J to dash, 1/2/3 to pick a card, M to mute, F3 for the debug overlay (FPS, entity counts). Adding `?debug` to the URL also shows the overlay.

## Balance (chosen numbers)

| Item | Value |
|---|---|
| Hero WANDERER | 100 HP, 10 dmg, 0.62 s swing, 20 px reach, 120° arc, 72 px/s (+1.5 px bob) |
| BLADEMASTER | 110 HP, 76 px/s, 14 dmg, swing 0.50 s (+25% atk speed), 25 px reach, 160° cleave; dash deals 1.6x and leaves a slash trail |
| WARDEN | 140 HP, 68 px/s, 13 dmg, 0.7 s, 140° bash; every 3rd swing a shockwave (32 px); thorns reflect 60%; -40% damage while shielded |
| REAPER | 110 HP, 13 dmg, 0.64 s, 200° scythe, 15% lifesteal; skull aura 22 px every 0.6 s |
| STARSEER | 105 HP, 10 dmg melee; homing star bolt (1.5x dmg) every 1.2 s; slow field 38 px (enemies at 55% speed) |
| Crit | 5% base (+10% per KEEN EYE stack, +25% from a STAR pair); x2 damage, 160 ms hitstop (normal hit 70 ms) |
| Hero scaling | +2.5% damage per wave |
| Dash | 210 px/s for 0.18 s, 1.4 s cooldown |
| Enemies (wave 1) | goblin 16 HP / bat 9 / skeleton 28 / slime 24 / wraith 20 (ranged skull wave); speeds goblin 38, bat 54, skeleton 28, slime 23; elite 300 HP; boss 1600 HP (phase 2 below 50%: faster casts, summons 4, drops a heal orb worth 15% of max HP) |
| Wave scaling | HP +30% per wave, damage +17% per wave, speed +2% per wave; enemies alive capped at 12 on wave 1, +4 per wave, up to 40 from wave 8; spawns stay inside the visible arena |
| Waves | 20, 26, 26, 30, 34, 22 + elite duo, 40, 44, 40 + elite, 50, 46 + elite duo, boss + 12 |
| Variants | 5% of spawns (half gold, half void). Gold: 3x HP, double gold, guaranteed rare core. Void: damaging pulse ring every 2.2 s, drops a gamble core (50% core / 30% +2 spins / 20% curse of -15 HP) |
| Momentum (spins) | starts at 3, max 3 (+1 per SURGE stack); +1 per 8 kills, +1 per wave clear |
| Slot weights | SWORD 4, SHIELD 4, SKULL 4, STAR 3, COIN 4, blanks 2/2/1. Reel 2 copies reel 1 34% of the time; reel 3 completes a pair 30% of the time. **Pity:** after 4 spins without a triple, the next spin is a guaranteed triple |
| Pairs | SWORD +20% dmg 5 s; SHIELD +15 shield; SKULL heal 6 + 30 px nova; STAR +25% crit 5 s; COIN +10 gold; blanks heal 8 |
| Triples | SWORD blade storm (8 piercing slashes, 2.4x); SHIELD 50 shield + knockback nova (50 px, 1.5x); SKULL drain nova (60 px, 3x) + heal 20% of max HP; COIN 30 gold burst + 4 s magnet; blanks heal 15 |
| STAR triple | evolves the hero to STARSEER if still a WANDERER; after evolving, it triggers **FATE RUSH**: 6 s, enemies at 0.6x speed, 2x damage, screen tint |
| Combo | each consecutive matching spin adds +10% effect power (max +50%) |
| Evolution | every triple gives +1 charge; at 3 charges the evolving spin's symbol picks the class (COIN or blank falls back to the symbol with the most triples so far) |
| Auras | max 3, oldest replaced, a duplicate levels up (+50%, max level 3). Flame ring 3 orbiters, 7 dmg; ice shards 2 orbiters, 6 dmg + slow; chain bolt 12 dmg x3 every 1.4 s; poison cloud 3 dmg per 0.5 s in 28 px; bone sentry 11 dmg every 1 s; void pull every 3 s (55 px pull + 8 dmg) |
| Cores | +8% atk; +1 spin max; slot echo (40/65/90% chance to repeat the result at 50%); kills heal 2; +10% crit; dash leaves fire; +15% move speed; gold also adds score. Stack to 3 |

Bot results with the R2 numbers (6 runs at 4x speed): 3 wins; deaths at waves 4, 6 and 9.

## Art

Every sprite is drawn in code, pixel by pixel, in `art/build_sprites.py`, with a 1px `#0b0a0f` outline.

- **Heroes (5 sprite sets: WANDERER plus 4 evolutions):** idle 4, run 6 (side), runD 6 (front), runU 6 (back), attack 4 (wind-up, strike, follow-through, recover), hurt 2, death 5 (topple, flatten, fade).
- **Enemies (goblin, bat, skeleton, slime, wraith):** run 4, attack 4, hurt 1, death 4, each with build-time gold and void recolours.
- **Elites:** 2 armoured recolour sets, with idle 4, run 4, attack 6, hurt, death 6.
- **Boss:** 48x48 with pauldrons and big horns, plus a phase-2 version with 3 cycling crack frames; with idle 4, run 4, attack 6, cast 4, hurt, death 6.
- **Other sprites:** floor tiles (4 plus 2 cracked, plus a wall tile), props (pillar, brazier with 3 animated frames, bones), effects, 8 slot symbols at 32x32, icons, UI parts, and a hand-drawn 5x7 font.

- **R2 additions:** 4-frame slash smears in 5 colours, a hero shadow, a top-left rim light on heroes, 16x16 portraits, and enemy eye accents.

The sheet holds 226 animations and 1077 frames in total.

## Round 2 changes (R2_NOTES.md)

- **A. Art:**
  - Faces have hood shadow, 1px eyes with a highlight, and a jaw line.
  - Each class has its own helmet or hood.
  - Back-view run shows shoulders, elbows, the weapon held low, and cloak folds.
  - The floor is about 18% darker; heroes get a rim light and a shadow.
  - Enemies have eye accents.
  - The boss is 48x48 and shows a crack overlay in phase 2.
- **B. Readability:**
  - Brazier particles are cut by 60%, drawn under actors, and set into the walls.
  - The hero is clamped 8px inside the arena.
  - Banners are at most 140px wide, 0.9 s long, have an icon, and sit in the top 22% of the screen.
  - DASH shows a radial cooldown sweep; SPIN has a pulsing outline.
  - Spawns appear only inside the visible arena.
  - The title screen is re-laid out with an animated boss silhouette.
  - The stat panel uses icons and bars and shows a portrait.
- **C. Feel:**
  - Slashes have a 4-frame smear and sparks.
  - Hits have knockback, hero recoil, a 50 ms flash, and screen trauma.
  - Deaths leave shards and a soul wisp; the boss collapses over 1.2 s with flashes.
  - Damage numbers are 8px, rise 12px, and fade over 0.5 s.
  - Hero speed is 72.
- **D. Crashes:**
  - `pickCard` and `startWave` are guarded.
  - The wave number is clamped to WAVE_COUNT.
- **E. Balance:**
  - The boss has 1600 HP and a phase 2.
  - The enemies-alive cap ramps from 12 up to 40.
