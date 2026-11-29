[![make.fun](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Tiannuryadins/makefun-best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Tiannuryadins/makefun-best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

# Tumble Yard — Sandbox Fisika

A complete, original 2D physics sandbox game that runs offline in a desktop
browser from static files. Build bridges and towers from 9 materials with
different strengths, then test them against earthquakes, wind, TNT blasts
and shifting gravity — demolish the stone castle, and keep the egg alive.

[Play the bounty on make.fun](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

## How to play

- **Build:** pick a material with **1–9**, then **drag the mouse** from one
  point to another — a beam appears along the line, charged per 80 px.
  Yellow nodes are anchors; nodes on the ground are pinned.
- **Spawn:** **B** steel ball ($15) · **K** wrecking ball ($40, hangs from a
  rope) · **V** pendulum ($20) · **D** domino ×8 ($20). Click to place.
- **Disasters:** **Space** earthquake (3 s) · **W** wind gust · **E** detonate
  all TNT · **G** gravity low → normal → high.
- **Tools:** **X** erase a beam · **H** grab a node or fling a ball ·
  **R** reset · **P** pause · **Esc** menu · **M** mute.

## Materials (9)

| Material | Cost | Trait |
|---|---|---|
| Kayu (wood) | $10 | Cheap & flexible |
| Baja (steel) | $30 | Strong, stiff, expensive |
| Kaca (glass) | $15 | Breaks first |
| Karet (rubber) | $20 | Springy, bouncy, damps shocks |
| Tali (rope) | $5 | Strong only in tension |
| TNT | $25 | Explodes — blast radius 200 px |
| Balon (balloon) | $20 | Lifts structures |
| Es (ice) | $12 | Nearly frictionless |
| Batu (stone) | $18 | Heavy & sturdy |

Beams snap when strain passes their material limit (glass 6%, steel 10%,
wood 22%, rubber 45%). Triangles hold; flat spans fall.

## Modes

- **Sandbox** — free build, $1000 budget, every disaster on tap.
- **Demolish** — the stone castle must lose ≥70% of its beams in 2:00.
- **Campaign — 5 missions:** 1. Jembatan Pertama (bridge the gap, roll the
  ball to the flag) · 2. Menara Langit (hold the tower top above the line
  for 3 s) · 3. Runtuhkan Kastil (destroy ≥70%) · 4. Selamatkan Telur
  (cage the egg, survive a 10 s earthquake) · 5. Ujian Terakhir (destroy
  ≥60% AND roll the ball to the flag, mid-quake). Stars 1–3 per mission,
  best scores saved locally, materials unlock as you progress.

## Scoring

- Beam broken: +5 · Target beam destroyed: +10 · Time bonus: +5 per
  second left · Stars: 3 if over half the time remains, 2 if over a
  quarter, otherwise 1.

All art is drawn procedurally on canvas at run time — no image files, no
network. The physics engine (verlet particles + breakable beams) is
hand-written — no libraries. All sounds are synthesized with WebAudio —
no audio files.

## Run it

```sh
node serve.ts        # serves game/ at http://localhost:8080
```

or serve `game/` with any static server and open `index.html`. No build step.
