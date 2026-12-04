# PIXEL SLOT RPG — Round 1 Build Spec (authoritative)

Working title: **운명의 주조장 / FATE FOUNDRY** (pick an original name; do not copy any existing game's name, art, or content).

Ship target: **ONE self-contained `index.html`** — all code, art, audio inside it. No CDN, no external requests at runtime, no framework.

---

## 1. Technical bar

- Canvas2D pixel engine. **Virtual resolution 195 x 422** (portrait, 1 unit = 1 pixel of game world).
- Integer nearest-neighbour upscale to the window (`Math.floor` scale), `ctx.imageSmoothingEnabled = false` on every context, letterbox with dark bars, handle `devicePixelRatio`, `resize`/`orientationchange`.
- Runs at 360, 390, 414, 430 CSS px width on Android Chrome; no page scroll, no pinch zoom, `touch-action: none`, `env(safe-area-inset-bottom)` respected for bottom controls.
- **Fixed timestep**: accumulator at 1000/60 ms, max 3 catch-up steps, render interpolation optional. No per-frame allocation in the hot loop: object pools for enemies, projectiles, particles, damage numbers, orbs.
- Perf target: 60 fps with 40 enemies + 120 particles. No `createRadialGradient` with NaN args (guard every draw call), no console errors, no NaN health/positions, arrays bounded.
- States: `TITLE -> RUN -> WAVE_CLEAR -> GAMEOVER` (+ `EVOLVE` cut-in overlay). Clean teardown; restart must not leak listeners.

## 2. Art pipeline (the #1 requirement)

The previous build was rejected: *"static illustration that just floats and slides around."* Every actor must be **frame-by-frame animated pixel art**, uniform style, locked palette.

- Write **`art/build_sprites.py`** (Python + PIL, dev-only, NOT shipped) that draws every sprite **procedurally as pixel data** and writes:
  - `assets/sprites.png` — one sprite sheet,
  - `assets/sprites.json` — frame map `{name: {frames:[[x,y,w,h],...], fps:int, anchor:[x,y], loop:bool}}`.
- The final HTML embeds `sprites.png` as a `data:image/png;base64,...` URL inside the file.
- **Locked 32-colour dark-fantasy palette** (do not introduce other colours):
  `#0b0a0f #16131c #221e2b #2f2940 #433a55 #5a4d6e #7a6a8f #a89bb5 #d8cfe0 #f2e8d5 #3a0d12 #6b1520 #a32230 #e0424a #ff8a5b #ffd166 #7a5cff #4a33b8 #1f6b4a #2fae7a #6ff2b0 #0d2a4a #1e5f8c #3fa9d8 #8ee6ff #4a2a12 #8a5a20 #c98a2e #f0b94a #8c1d3a #ff5fa2 #b8b8c8`
- Every actor sprite gets a **1px `#0b0a0f` outline**, no anti-aliasing, no gradients, strong silhouette readable at 1x.
- Frame sizes: hero 24x24, small enemy 16x16, elite 24x24, boss 40x40, projectile/effect 6x6, icon 8x8, floor tile 16x16, decor props 16x16.
- **Hero (4 classes) animation states:** `idle` 4 frames (breathing + cloak sway), `run` 6 frames, `attack` 4 frames (wind-up -> strike -> recover), `hurt` 2, `death` 5 (topple + flatten + fade).
  Legs and arms must change pixel position every frame — **no frame may be a duplicate of another frame**. Run uses contralateral motion (left leg forward with right arm forward), torso bobs 1px, weapon follows the hand.
- **Enemies (5 types):** goblin, bat, skeleton, slime, wraith. Each: `run` 4 (or flap/ooze bob), `attack` 4, `hurt` 1, `death` 4. Distinct silhouettes (goblin short+bat wide+wraith tall tail etc.).
- **Elite** (24x24, 2 recoloured+extra-armour frames set) and **boss** (40x40) with `idle` 4, `attack` 6, `hurt`, `death` 6.
- **Variant tint**: golden and void variants of each enemy — recolour at build time into separate sheet entries (not runtime tint), with a 2-frame sparkle.
- Also draw: 4 arena floor tiles + 2 cracked variants, 3 props (pillar, brazier, bones), 6 projectile/effect sprites (slash arc, impact spark, star bolt, skull wave, coin, aura ring), 8 slot symbols (32x32: SWORD, SHIELD, SKULL, STAR, COIN, plus 3 low-tier blanks), 8x8 icons for cores, health bar frame.
- **Bitmap font must be hand-drawn** (5x7 glyphs, A-Z 0-9 and `. , : ! ? / % + - x`) rendered to the sheet; no `fillText` for in-game numbers. Korean UI strings may be plain HTML overlay only in menus.

## 3. Gameplay (luck-first, one hand, original mechanics)

Arena horde combat, viewed top-down, camera locked to the arena with 1-2px parallax on the floor.

**Controls (one hand, thumb)**
- Drag anywhere on the left 70% => virtual stick, hero moves at constant speed with 8-direction run animation.
- Bottom-right big circular **SPIN** button (3-reel fate slot above it), and a smaller **DASH** button (short i-frames + slash).
- Auto-attack: hero swings automatically at the nearest enemy in range, on a cooldown, with an attack animation + hitstop.

**3-reel fate slot**
- Symbols: SWORD, SHIELD, SKULL, STAR, COIN, and blanks. Spin costs 1 Momentum (max 3, refills 1 per 8 kills and 1 per wave).
- Reel scroll animation ~600ms with accelerating then decelerating strips, per-reel stop with a `click` SFX, then result resolves.
- Results: 2-of-a-kind => small buff (e.g. 20% dmg 5s / 15 shield / 10 coins); 3 SWORD => **blade storm** (8 radial slashes); 3 SHIELD => **barrier + bash** (shield 50, knockback nova); 3 SKULL => **drain nova** (damage + heal 20%); 3 STAR => +1 evolve charge; 3 COIN => gold burst + magnet; 3 of any other symbol pair+mixed => small heal; **full jackpot (3 STAR at full charge / or star+star+star)** => 6s `FATE RUSH`: time-scale 0.6 on enemies, 2x damage, screen tint.
- Slot must feel meaningful: show the effect instantly with a banner, and show the combo counters.

**Class evolution (3 charges or 3 STAR)**
- WANDERER (starting) -> one of 3 by the dominant symbol of the evolving spin:
  - **BLADEMASTER** (SWORD): wide cleave arc, dash-strike trail, +25% atk speed.
  - **WARDEN** (SHIELD): shockwave bash, thorns, 40% damage reduction while shielded.
  - **REAPER** (SKULL): scythe 200-degree arc, lifesteal 15%, skull aura.
  - **STARSEER** (STAR): homing star bolts every 1.2s, slow-field aura.
- Evolution swaps sprite set, weapon, attack pattern, range and stats; plays a 1.2s cut-in (dim screen, class name, sigil) and the hero animates the new attack.

**Absorption**
- Elite and boss deaths drop a glowing mote; walking over it plays an absorb animation and grants that elite's signature ability as a permanent **orbital aura** (max 3, oldest replaced): flame ring, ice shards, chain lightning, poison cloud, bone sentry, void pull. Each aura has its own orbiting sprite + periodic damage.

**5% variant**
- Every spawn rolls 5%: gold variant (3x HP, drops double gold + guaranteed rare core, sparkles) or void variant (cursed altar behaviour: pulses a damaging ring, drops a gamble core).
- Variant spawn announces itself (screen flash + "VARIANT" text).

**Cores (8 passives, HUD row of icons)**: e.g. `+8% atk`, `+1 momentum max`, `slot results repeat once at 50%`, `kills heal 2`, `crit chance +10%`, `dash leaves fire`, `+15% move speed`, `gold = score`. Stack up to 3 each; show icons + stacks.

**Waves**
- 12 waves; enemy count/HP scale; wave 6 = elite duo, wave 12 = boss (2-phase: charge + summon + ring slam). Wave clear => pick 1 of 3 cards (core / aura / heal+gold), then 3s breather with the next wave telegraphing at the arena edge.
- Death => GAMEOVER with wave reached, kills, gold, best run saved in `localStorage`.

## 4. Feel and audio

- Hitstop 70ms on hit / 160ms on crit; screen shake (trauma-based, decaying); knockback; damage numbers that pop and rise; crit = bigger + star burst; hurt flash 80ms; kill = pixel debris burst; dash trail afterimages.
- Subtle vignette, floor pattern, brazier glow (palette-only dithered glow), and a 1px parallax.
- **WebAudio chiptune synth** started on the first `pointerdown` (mobile autoplay rule) with a visible "tap to sound on" hint on TITLE:
  - BGM: 16-step loop, square lead + triangle bass + noise drums, minor key, A/B sections, boss theme at 1.5x tempo. Low volume, no clipping, `masterGain` limiter.
  - SFX: swing, hit, crit, enemy death, hero hurt, reel tick, reel stop, jackpot fanfare, evolve swell, coin, wave clear, card pick.
- Mute button in the corner (persisted in `localStorage`).

## 5. Acceptance tests (must all hold before reporting)

1. Open `index.html` at 390x844 in Chrome DevTools mobile mode: title, start, play 60s, die, restart — **0 console errors**, 0 warnings about NaN.
2. Consecutive-frame check: capture 6 frames 100ms apart while the hero runs — limb pixels must differ between frames (write a small check or verify visually with screenshots).
3. Heroes and every enemy show at least run/attack/death animations; no actor is a single static image.
4. Audio starts on first tap (no exception when `AudioContext` is suspended); mute works.
5. 40 enemies on screen keeps >= 55 fps (measure with a debug overlay `F3`-style, hidden by default).
6. No layout overflow at 360x640 and 430x932.

## 6. Deliverables of this round

- Repo tree with `index.html`, `art/build_sprites.py`, `assets/sprites.png`, `assets/sprites.json`, `README.md`.
- `index.html` opens standalone (file://) with the PNG inlined as base64.
- Report: what is implemented, balance numbers chosen, known gaps.
