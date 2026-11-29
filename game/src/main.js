// Tumble Yard — bootstrap, HUD, modes, campaign, screenshot staging,
// in-page self-test. Canvas 1280x656 + DOM HUD/overlay (pattern: heist).
import { MATERIALS, MATERIAL_KEYS, SPAWNS } from './materials.js';
import {
  createWorld, makeParticle, makeBeam, makeBall, stepWorld, explode,
  triggerQuake, triggerWind, detonateAllTnt, breakBeam, addDebris,
  GROUND_Y, WORLD_W,
} from './physics.js';
import { MISSIONS, setupMission, evaluateMission, missionProgress, buildTower, buildBox, addNode, addBeam, updateBallRespawn, braceTopBox, slingEgg } from './levels.js';
import { drawWorld } from './render.js';
import { createInput } from './input.js';
import * as audio from './audio.js';

const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');
const selftestMode = params.get('selftest') === '1';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const el = (id) => document.getElementById(id);
const hud = {
  mode: el('mode-name'), timer: el('timer-text'), score: el('score-text'),
  budget: el('budget-text'), progress: el('progress-text'), progressFill: el('progress-fill'),
  message: el('message-text'), overlay: el('overlay'),
  overlayTitle: el('overlay-title'), overlayBody: el('overlay-body'), overlayButtons: el('overlay-buttons'),
};

let world = null;
let phase = 'title'; // title | playing | paused | missionWin | missionLose | campaignWin
let mode = 'sandbox'; // sandbox | demolish | campaign
let missionId = 1;
let budget = 1000;
let score = 0;
let missionTime = 0;
let missionStartScore = 0;
let gravityIdx = 1; // 0 low, 1 normal, 2 high
const GRAVITY_SCALES = [0.35, 1, 1.8];
const GRAVITY_NAMES = ['RENDAH', 'NORMAL', 'TINGGI'];
let quakeFired = false;
let lastBreaks = 0;
let lastTnt = 0;
let messageUntil = 0;
let messageText = '';

const ui = {
  tool: 'build', selectedMaterial: 'wood',
  dragStart: null, dragCurrent: null, grabbed: null, snap: 20,
};

function loadStars() {
  try { return JSON.parse(localStorage.getItem('tumble-yard-stars') || '{}'); } catch { return {}; }
}
function saveStars(s) { try { localStorage.setItem('tumble-yard-stars', JSON.stringify(s)); } catch { /* offline-safe */ } }
function loadBest() {
  try { return JSON.parse(localStorage.getItem('tumble-yard-best') || '{}'); } catch { return {}; }
}
function saveBest(b) { try { localStorage.setItem('tumble-yard-best', JSON.stringify(b)); } catch { /* offline-safe */ } }

function fmtTime(s) {
  const m = Math.floor(s / 60), sec = Math.floor(s % 60);
  return `${m}:${String(sec).padStart(2, '0')}`;
}
function say(text, seconds = 2.5) {
  messageText = text; messageUntil = (world ? world.time : 0) + seconds;
}
function showOverlay(title, bodyHtml, buttons) {
  hud.overlayTitle.textContent = title;
  hud.overlayBody.innerHTML = bodyHtml;
  hud.overlayButtons.innerHTML = '';
  for (const b of buttons) {
    const btn = document.createElement('button');
    btn.textContent = b.label;
    btn.addEventListener('click', () => { audio.playClick(); b.onClick(); });
    hud.overlayButtons.appendChild(btn);
  }
  hud.overlay.classList.remove('hidden');
}
function hideOverlay() { hud.overlay.classList.add('hidden'); }

// ---- Mode setup ----------------------------------------------------------
function newWorld() {
  world = createWorld();
  missionTime = 0; gravityIdx = 1; quakeFired = false;
  lastBreaks = 0; lastTnt = 0;
  ui.dragStart = null; ui.dragCurrent = null; ui.grabbed = null;
}

function startSandbox() {
  mode = 'sandbox'; newWorld();
  budget = 1000; score = 0; missionStartScore = 0;
  // Dress the yard: a starter tower + a ball, so the scene is never empty.
  buildTower(world, 180, GROUND_Y, 3, 80, 58, 'wood');
  buildTower(world, 980, GROUND_Y, 2, 80, 58, 'stone');
  phase = 'playing'; hideOverlay();
  say('Sandbox bebas — bangun apa saja! Budget $1000.', 4);
}

function startDemolish() {
  mode = 'demolish'; newWorld();
  budget = 200; score = 0; missionStartScore = 0;
  world.targetBeams = buildTower(world, 760, GROUND_Y, 5, 95, 62, 'stone');
  const crown = buildBox(world, 760, GROUND_Y - 5 * 62 - 62, 95, 62, 'glass');
  world.targetBeams.push(...world.beams.slice(-6));
  braceTopBox(world, crown, GROUND_Y - 5 * 62, 62);
  slingEgg(world, crown.tl, crown.tr, 807, GROUND_Y - 5 * 62 - 62 - 13);
  phase = 'playing'; hideOverlay();
  say('ROBOHKAN kastil! Hancurkan ≥70% balok. Bola & TNT dari toolbar.', 4);
}

function startMission(id) {
  mode = 'campaign'; missionId = id; newWorld();
  const m = MISSIONS[id - 1];
  budget = m.budget; score = missionStartScore;
  setupMission(world, id);
  phase = 'playing'; hideOverlay();
  say(`Misi ${id}: ${m.name} — ${m.target}`, 4);
}

function missionStars(timeLeft, limit) {
  if (timeLeft > limit * 0.5) return 3;
  if (timeLeft > limit * 0.25) return 2;
  return 1;
}

function endMission(result) {
  const m = MISSIONS[missionId - 1];
  const timeLeft = Math.max(0, m.timeLimit - missionTime);
  if (result === 'win') {
    const stars = missionStars(timeLeft, m.timeLimit);
    const timeBonus = Math.round(timeLeft) * 5;
    score += timeBonus;
    const starsMap = loadStars();
    starsMap[missionId] = Math.max(starsMap[missionId] || 0, stars);
    saveStars(starsMap);
    const best = loadBest();
    if (score > (best[missionId] || 0)) { best[missionId] = score; saveBest(best); }
    phase = 'missionWin';
    audio.playWin();
    const isLast = missionId >= MISSIONS.length;
    const starsTxt = '★'.repeat(stars) + '☆'.repeat(3 - stars);
    showOverlay(
      isLast ? 'KAMPANYE SELESAI! 👑' : `MISI ${missionId} SELESAI!`,
      `<p class="stars">${starsTxt}</p>
       <p><b>${m.name}</b> — Skor: <b>${score}</b> (bonus waktu +${timeBonus})</p>
       <p>🔓 Terbuka: <b>${m.unlock}</b></p>
       <p>${isLast ? 'Kau menaklukkan semua 5 misi Tumble Yard. Mahkota Fisika milikmu!' : `Misi berikutnya: <b>${MISSIONS[missionId].name}</b>`}</p>`,
      isLast
        ? [{ label: 'MAIN LAGI DARI MISI 1', onClick: () => { missionStartScore = 0; startMission(1); } },
           { label: 'SANDBOX BEBAS', onClick: startSandbox }]
        : [{ label: `LANJUT MISI ${missionId + 1}`, onClick: () => { missionStartScore = score; startMission(missionId + 1); } },
           { label: 'ULANG MISI INI', onClick: () => startMission(missionId) },
           { label: 'MENU UTAMA', onClick: showTitle }],
    );
  } else {
    phase = 'missionLose';
    audio.playLose();
    showOverlay(
      'MISI GAGAL',
      `<p>${m.name} — ${result === 'timeout' ? 'Waktu habis!' : 'Target gagal.'}</p>
       <p>Skor: <b>${score}</b> · Coba lagi dengan strategi lain — segitiga, TNT di fondasi, karet peredam.</p>`,
      [{ label: 'COBA LAGI', onClick: () => startMission(missionId) },
       { label: 'MENU UTAMA', onClick: showTitle }],
    );
  }
}

function showTitle() {
  phase = 'title';
  mode = 'sandbox'; newWorld();
  // Dressed backdrop: bridge + tower + wrecking ball, mid-scene.
  buildTower(world, 150, GROUND_Y, 3, 85, 60, 'wood');
  buildTower(world, 1020, GROUND_Y, 4, 85, 60, 'stone');
  const deck = [];
  for (let i = 0; i <= 5; i++) deck.push(addNode(world, 480 + i * 60, 420, 'wood', { pinned: i === 0 || i === 5 }));
  for (let i = 0; i < 5; i++) addBeam(world, deck[i], deck[i + 1], 'wood');
  addBeam(world, deck[0], deck[2], 'rope');
  addBeam(world, deck[3], deck[5], 'rope');
  const wb = makeBall(640, 300, SPAWNS.wrecker, { ropeTo: { x: 640, y: 120 }, ropeLen: 180 });
  world.balls.push(wb);
  const stars = loadStars();
  const totalStars = Object.values(stars).reduce((a, b) => a + b, 0);
  const missionList = MISSIONS.map((m) => {
    const s = stars[m.id] || 0;
    return `<div class="mission-row"><b>${m.id}. ${m.name}</b> ${'★'.repeat(s)}${'☆'.repeat(3 - s)} — ${m.target}</div>`;
  }).join('');
  showOverlay(
    'TUMBLE YARD',
    `<p class="tagline">Bangun jembatan dari <b>9 material</b>, lalu <b>gempa, angin &amp; TNT</b> mengujinya — robohkan kastil, selamatkan telur!</p>
     <p>🧱 <b>9 material</b> (kayu, baja, kaca, karet, tali, TNT, balon, es, batu) · 🎳 <b>5 alat spawn</b> (bola, penghancur, pendulum, domino, telur) · 🌋 <b>4 bencana</b> (gempa, angin, ledakan, gravitasi) · 🎯 <b>3 mode</b> (Sandbox, Demolish, Campaign 5 misi)</p>
     <p>⭐ Bintang campaign: <b>${totalStars}/15</b></p>
     <div class="mission-list">${missionList}</div>
     <p><b>Menang:</b> selesaikan target misi sebelum waktu habis. <b>Drag mouse</b> membangun balok · <b>1–9</b> ganti material · <b>Spasi</b> gempa · <b>E</b> ledakan · <b>G</b> gravitasi · <b>R</b> reset · <b>P</b> jeda</p>`,
    [
      { label: '▶ CAMPAIGN — MISI 1', onClick: () => { missionStartScore = 0; startMission(1); } },
      { label: '💥 DEMOLISH', onClick: startDemolish },
      { label: '🧱 SANDBOX', onClick: startSandbox },
      { label: '❓ CARA MAIN', onClick: showHowTo },
    ],
  );
}

function showHowTo() {
  showOverlay(
    'CARA MAIN',
    `<p><b>Bangun:</b> pilih material (1–9), drag mouse dari satu titik ke titik lain — balok muncul mengikuti garis, biaya per 80px. Simpul kuning = titik jangkar.</p>
     <p><b>Spawn:</b> tekan B (bola $15), K (bola penghancur $40, tergantung tali), V (pendulum $20), D (domino ×8 $20). Klik untuk menaruh.</p>
     <p><b>Bencana:</b> Spasi = gempa 3 dtk · W = angin · E = ledakkan semua TNT · G = gravitasi rendah/normal/tinggi.</p>
     <p><b>Material:</b> kayu murah-lentur · baja kuat-mahal · kaca rapuh · karet memantul &amp; meredam · tali hanya kuat ditarik · TNT meledak · balon mengangkat · es licin · batu berat-kokoh.</p>
     <p><b>Skor:</b> tiap balok patah +5 · robohkan target +10/balok · bonus waktu +5/dtk tersisa · bintang 1–3 per misi.</p>`,
    [{ label: 'KEMBALI', onClick: showTitle }],
  );
}

// ---- Building & spawning -------------------------------------------------
function snap(v) { return Math.round(v / ui.snap) * ui.snap; }
function nearestNode(x, y, maxD = 26) {
  let best = null, bd = maxD;
  for (const p of world.particles) {
    if (p.dead) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}
function beamCost(len, matKey) { return Math.ceil(len / 80) * MATERIALS[matKey].cost; }

function finishBuild(a, b) {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  if (len < 18) return;
  const matKey = ui.selectedMaterial;
  const cost = beamCost(len, matKey);
  if (cost > budget) { say(`Budget kurang! Butuh $${cost}, sisa $${budget}.`, 2.5); return; }
  budget -= cost;
  const mat = MATERIALS[matKey];
  const beamCount = (node) => world.beams.filter((bm) => !bm.broken && (bm.a === node || bm.b === node)).length;
  if (matKey === 'balloon') {
    // Balloon lifts from the midpoint of the span.
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    const bal = makeParticle(mx, my - 14, 'balloon', { r: 6 });
    world.particles.push(bal);
    addBeam(world, a, bal, 'balloon');
    addBeam(world, bal, b, 'balloon');
    say('Balon terpasang — mengangkat struktur!', 2);
  } else if (matKey === 'tnt') {
    addBeam(world, a, b, 'tnt');
    say('TNT terpasang — tekan E untuk meledakkan!', 2);
  } else {
    addBeam(world, a, b, matKey);
  }
  // A joint holding exactly one beam is pinned while you build, so a fresh
  // beam end cannot swing away like a pendulum before the next beam lands.
  // The pin releases the moment a second beam connects to the joint.
  for (const node of [a, b]) {
    if (beamCount(node) === 1) node.pinned = true;
    else if (beamCount(node) >= 2 && !node.groundPinned) node.pinned = false;
  }
  audio.playClick();
}

function spawnAt(tool, x, y) {
  const defs = { ball: SPAWNS.ball, wrecker: SPAWNS.wrecker, pendulum: SPAWNS.pendulum, domino: SPAWNS.domino };
  const def = defs[tool];
  if (!def) return;
  if (def.cost > budget) { say(`Budget kurang! ${def.name} butuh $${def.cost}.`, 2.5); return; }
  budget -= def.cost;
  if (tool === 'domino') {
    const gy = GROUND_Y;
    for (let i = 0; i < 8; i++) {
      const d = makeBall(x + i * 26, gy - 22, { r: 9, mass: 0.8, bounce: 0.1, color: '#facc15', name: 'Domino' });
      d.tilt = 0;
      world.balls.push(d);
    }
    say('Domino ×8 terpasang!', 2);
  } else if (tool === 'wrecker') {
    const ball = makeBall(x, y, def, { ropeTo: { x, y: 40 }, ropeLen: Math.max(80, y - 40) });
    ball.px = x + (x < 640 ? -3 : 3); // released swinging toward the middle
    world.balls.push(ball);
    say('Bola penghancur digantung — mengayun!', 2);
  } else if (tool === 'pendulum') {
    world.balls.push(makeBall(x, y + 90, def, { ropeTo: { x, y }, ropeLen: 90 }));
    say('Pendulum terpasang!', 2);
  } else {
    world.balls.push(makeBall(x, y, def));
  }
  world.stats.ballsSpawned++;
  audio.playClick();
}

function eraseAt(x, y) {
  let best = null, bd = 22;
  for (const beam of world.beams) {
    if (beam.broken) continue;
    const mx = (beam.a.x + beam.b.x) / 2, my = (beam.a.y + beam.b.y) / 2;
    const d = Math.hypot(mx - x, my - y);
    if (d < bd) { bd = d; best = beam; }
  }
  if (best) { breakBeam(world, best, 'erase'); audio.playBreak(); }
}

// ---- HUD -----------------------------------------------------------------
function updateHud() {
  if (!world) return;
  const modeName = mode === 'sandbox' ? '🧱 SANDBOX BEBAS'
    : mode === 'demolish' ? '💥 DEMOLISH — ROBOHKAN KASTIL'
    : `🎯 MISI ${missionId} · ${MISSIONS[missionId - 1].name}`;
  hud.mode.textContent = modeName;
  const limit = mode === 'campaign' ? MISSIONS[missionId - 1].timeLimit : mode === 'demolish' ? 120 : 0;
  hud.timer.textContent = limit ? fmtTime(Math.max(0, limit - missionTime)) : '∞';
  hud.timer.classList.toggle('danger', limit > 0 && limit - missionTime < 30);
  hud.score.textContent = String(score + world.stats.score);
  hud.budget.textContent = `$${budget}`;
  hud.budget.classList.toggle('danger', budget < 30);
  let prog = { label: '', pct: 0 };
  if (mode === 'campaign') prog = missionProgress(world, missionId);
  else if (mode === 'demolish') {
    const total = world.targetBeams?.length || 1;
    const broken = world.targetBeams?.filter((b) => b.broken).length || 0;
    prog = { label: `Hancur ${broken}/${total} (${Math.round((broken / total) * 100)}%)`, pct: broken / total };
  } else {
    prog = { label: `Balok patah ${world.stats.beamsBroken} · TNT ${world.stats.tntExploded}`, pct: Math.min(1, world.stats.beamsBroken / 40) };
  }
  hud.progress.textContent = prog.label;
  hud.progressFill.style.width = `${Math.round(prog.pct * 100)}%`;
  hud.message.textContent = world.time < messageUntil ? messageText : '';
}

// ---- Frame loop ----------------------------------------------------------
function frame() {
  requestAnimationFrame(frame);
  if (!world) return;
  const dt = 1 / 60;
  if (phase === 'playing') {
    missionTime += dt;
    // Auto-quake for missions 4 & 5.
    if ((missionId === 4 || missionId === 5) && mode === 'campaign' && !quakeFired && missionTime >= (world.quakeAt || 999)) {
      quakeFired = true;
      triggerQuake(world, 3);
      say('🌋 GEMPA DATANG!', 3);
    }
    if (quakeFired && world.quakeT <= 0 && world.quakeDoneAt === undefined && missionId === 4) {
      world.quakeDone = true; world.quakeDoneAt = world.time;
    }
    stepWorld(world, dt);
    if (world.stats.beamsBroken > lastBreaks) { audio.playBreak(); lastBreaks = world.stats.beamsBroken; }
    if (world.stats.tntExploded > lastTnt) { audio.playBoom(); lastTnt = world.stats.tntExploded; }
    // A ball flung past the flag and left at rest against the far wall
    // soft-locks missions 1/5 — respawn it at its start point.
    if (mode === 'campaign' && (missionId === 1 || missionId === 5) && !ui.grabbedBall) {
      if (updateBallRespawn(world, missionId, dt)) say('Bola kembali ke titik awal — coba lagi!', 2.5);
    }
    // Grabbed particle follows the mouse.
    if (ui.grabbed) { ui.grabbed.x = ui.grabX; ui.grabbed.y = ui.grabY; ui.grabbed.px = ui.grabX; ui.grabbed.py = ui.grabY; }
    if (mode === 'campaign') {
      const result = evaluateMission(world, missionId, missionTime);
      if (result === 'win') { score += world.stats.score; endMission('win'); }
      else if (result === 'lose') endMission('lose');
      else if (missionTime > MISSIONS[missionId - 1].timeLimit) endMission('timeout');
    } else if (mode === 'demolish') {
      const total = world.targetBeams?.length || 1;
      const broken = world.targetBeams?.filter((b) => b.broken).length || 0;
      if (broken / total >= 0.7) {
        score += broken * 10 + Math.round(Math.max(0, 120 - missionTime)) * 5;
        phase = 'missionWin';
        audio.playWin();
        showOverlay('KASTIL RUNTUH! 💥',
          `<p class="stars">★★★</p><p>Hancur ${broken}/${total} balok (${Math.round((broken / total) * 100)}%). Skor: <b>${score}</b></p>
           <p>Coba Sandbox untuk membangun kastilmu sendiri — lalu robohkan lagi.</p>`,
          [{ label: 'MAIN LAGI', onClick: startDemolish }, { label: 'SANDBOX', onClick: startSandbox }, { label: 'MENU', onClick: showTitle }]);
      } else if (missionTime > 120) {
        phase = 'missionLose'; audio.playLose();
        showOverlay('WAKTU HABIS',
          `<p>Hanya ${broken}/${total} balok hancur. Butuh ≥70%. Skor: <b>${score}</b></p>
           <p>Tips: TNT di fondasi, bola penghancur dari ketinggian.</p>`,
          [{ label: 'COBA LAGI', onClick: startDemolish }, { label: 'MENU', onClick: showTitle }]);
      }
    }
  }
  drawWorld(ctx, world, ui);
  updateHud();
}

// ---- Input wiring --------------------------------------------------------
const input = createInput(canvas, {
  onDown: (p) => {
    if (phase !== 'playing' || !world) return;
    if (p.y > 596) return; // toolbar zone — not the play field
    if (ui.tool === 'build') {
      const snapped = { x: snap(p.x), y: snap(p.y) };
      ui.dragStart = nearestNode(snapped.x, snapped.y) || addNode(world, snapped.x, snapped.y, ui.selectedMaterial);
      // Anchor to a cliff edge: a node at the gap's edge is pinned to the rock.
      if (world.gap && (Math.abs(snapped.x - world.gap.x0) <= 25 || Math.abs(snapped.x - world.gap.x1) <= 25)) { ui.dragStart.pinned = true; ui.dragStart.groundPinned = true; }
      ui.dragStartWasPinned = ui.dragStart.pinned;
      ui.dragStart.pinned = true; // held by the mouse while dragging
      ui.dragCurrent = snapped;
    } else if (ui.tool === 'erase') eraseAt(p.x, p.y);
    else if (ui.tool === 'grab') {
      // Grab a ball first (fling it on release), else a node.
      ui.grabbedBall = null;
      for (const b of world.balls) {
        if (!b.dead && Math.hypot(b.x - p.x, b.y - p.y) < b.r + 12) { ui.grabbedBall = b; break; }
      }
      if (ui.grabbedBall) { ui.grabX = p.x; ui.grabY = p.y; ui.grabPrev = { x: p.x, y: p.y }; }
      else {
        ui.grabbed = nearestNode(p.x, p.y, 30);
        if (ui.grabbed) { ui.grabX = p.x; ui.grabY = p.y; }
      }
    } else spawnAt(ui.tool, p.x, p.y);
  },
  onMove: (p) => {
    if (ui.dragStart) ui.dragCurrent = { x: snap(p.x), y: snap(p.y) };
    if (ui.grabbed) { ui.grabX = p.x; ui.grabY = p.y; }
    if (ui.grabbedBall) {
      ui.grabPrev = { x: ui.grabbedBall.x, y: ui.grabbedBall.y };
      ui.grabbedBall.x = p.x; ui.grabbedBall.y = p.y;
      ui.grabbedBall.px = p.x; ui.grabbedBall.py = p.y;
    }
  },
  onUp: () => {
    if (ui.dragStart && ui.dragCurrent) {
      const end = nearestNode(ui.dragCurrent.x, ui.dragCurrent.y)
        || addNode(world, ui.dragCurrent.x, ui.dragCurrent.y, ui.selectedMaterial);
      if (world.gap && (Math.abs(ui.dragCurrent.x - world.gap.x0) <= 25 || Math.abs(ui.dragCurrent.x - world.gap.x1) <= 25)) { end.pinned = true; end.groundPinned = true; }
      finishBuild(ui.dragStart, end);
      if (!ui.dragStartWasPinned && ui.dragStart) {
        // Release the mouse-hold unless the joint rule keeps it pinned.
        const n = world.beams.filter((bm) => !bm.broken && (bm.a === ui.dragStart || bm.b === ui.dragStart)).length;
        if (n >= 2) ui.dragStart.pinned = false;
      }
    }
    if (ui.grabbedBall) {
      // Fling: velocity from the last drag movement.
      const b = ui.grabbedBall;
      const clampV = (v) => Math.max(-14, Math.min(14, v));
      const vx = clampV((b.x - ui.grabPrev.x) * 3), vy = clampV((b.y - ui.grabPrev.y) * 3);
      b.px = b.x - vx; b.py = b.y - vy;
      ui.grabbedBall = null;
    }
    ui.dragStart = null; ui.dragCurrent = null; ui.grabbed = null;
  },
  onKey: (key) => {
    if (key === 'p' || key === 'escape') {
      if (phase === 'playing') {
        phase = 'paused';
        showOverlay('JEDA', '<p>Istirahat sejenak. Fisika menunggu.</p>', [
          { label: 'LANJUTKAN', onClick: () => { phase = 'playing'; hideOverlay(); } },
          { label: 'MENU UTAMA', onClick: showTitle },
        ]);
      } else if (phase === 'paused') { phase = 'playing'; hideOverlay(); }
      return;
    }
    if (phase !== 'playing' || !world) {
      if (key === 'enter' && phase === 'title') { missionStartScore = 0; startMission(1); }
      return;
    }
    const matIdx = MATERIAL_KEYS.indexOf(key);
    if (key >= '1' && key <= '9') {
      ui.selectedMaterial = MATERIAL_KEYS[Number(key) - 1];
      ui.tool = 'build';
      say(`Material: ${MATERIALS[ui.selectedMaterial].name} — ${MATERIALS[ui.selectedMaterial].desc}`, 2);
      return;
    }
    if (key === ' ') { triggerQuake(world, 3); audio.playBoom(); }
    else if (key === 'e') detonateAllTnt(world);
    else if (key === 'g') {
      gravityIdx = (gravityIdx + 1) % 3;
      world.gravityScale = GRAVITY_SCALES[gravityIdx];
      say(`Gravitasi ${GRAVITY_NAMES[gravityIdx]}`, 2);
    } else if (key === 'w') triggerWind(world, Math.random() > 0.5 ? 1 : -1);
    else if (key === 'r') {
      if (mode === 'campaign') startMission(missionId);
      else if (mode === 'demolish') startDemolish();
      else startSandbox();
    } else if (key === 'b') { ui.tool = 'ball'; say('Alat: Bola Baja ($15) — klik untuk menaruh', 2); }
    else if (key === 'k') { ui.tool = 'wrecker'; say('Alat: Bola Penghancur ($40) — klik untuk menggantung', 2); }
    else if (key === 'p' && phase === 'playing') { /* handled above */ }
    else if (key === 'd') { ui.tool = 'domino'; say('Alat: Domino ×8 ($20) — klik untuk menaruh', 2); }
    else if (key === 'x') { ui.tool = 'erase'; say('Alat: Hapus — klik balok untuk melepasnya', 2); }
    else if (key === 'h') { ui.tool = 'grab'; say('Alat: Tarik simpul — drag node untuk memindah', 2); }
    else if (key === 'm') { const m = audio.toggleMute(); say(m ? 'Suara mati' : 'Suara hidup', 1.5); }
    // Pendulum uses its own key via 'v' to avoid clashing with pause 'p'.
    if (key === 'v') { ui.tool = 'pendulum'; say('Alat: Pendulum ($20) — klik titik gantung', 2); }
  },
});

// ---- Deterministic screenshot staging ------------------------------------
function stageShot(name) {
  if (name === 'title') {
    showTitle();
    drawWorld(ctx, world, ui);
    updateHud();
    window.__shotReady = true;
    return;
  }
  if (name === 'build') {
    mode = 'sandbox'; newWorld();
    budget = 640; score = 120;
    // A big bridge mid-construction across the gap + tall towers both sides,
    // a swinging wrecker and a pendulum up high, balloons in the sky — the
    // upper half of the frame must read as a busy yard, not empty sky.
    world.gap = { x0: 430, x1: 850 };
    world.cliffs = [{ x0: 0, x1: 430 }, { x0: 850, x1: 1280 }];
    world.buildHint = { x0: 430, x1: 850, y: GROUND_Y };
    world.flag = { x: 1080, y: GROUND_Y - 90 };
    buildTower(world, 120, GROUND_Y, 4, 90, 60, 'wood');
    buildTower(world, 1120, GROUND_Y, 4, 90, 60, 'stone');
    const crown = buildBox(world, 1120, GROUND_Y - 4 * 60 - 60, 90, 60, 'glass');
    braceTopBox(world, crown, GROUND_Y - 4 * 60, 60);
    const deck = [];
    for (let i = 0; i <= 6; i++) deck.push(addNode(world, 430 + i * 70, GROUND_Y, 'wood', { pinned: i === 0 }));
    for (let i = 0; i < 6; i++) addBeam(world, deck[i], deck[i + 1], 'wood');
    addBeam(world, deck[0], deck[2], 'steel');
    addBeam(world, deck[2], deck[4], 'steel');
    addBeam(world, deck[1], deck[3], 'rubber');
    const bal = makeParticle(780, GROUND_Y - 110, 'balloon', { r: 6 });
    world.particles.push(bal);
    addBeam(world, deck[4], bal, 'balloon');
    // Sky fill: free balloons, a wrecking ball hung from the top, a pendulum.
    world.particles.push(makeParticle(300, 150, 'balloon', { r: 6 }));
    world.particles.push(makeParticle(980, 120, 'balloon', { r: 6 }));
    world.balls.push(makeBall(640, 310, SPAWNS.wrecker, { ropeTo: { x: 640, y: 70 }, ropeLen: 240 }));
    world.balls.push(makeBall(950, 180, SPAWNS.pendulum, { ropeTo: { x: 950, y: 90 }, ropeLen: 90 }));
    world.balls.push(makeBall(165, GROUND_Y - 4 * 60 - 16, SPAWNS.ball));
    const b1 = makeBall(240, GROUND_Y - 60, SPAWNS.ball);
    world.balls.push(b1);
    ui.selectedMaterial = 'steel'; ui.tool = 'build';
    ui.dragStart = deck[4]; ui.dragCurrent = { x: 860, y: GROUND_Y - 40 };
    phase = 'playing';
    for (let i = 0; i < 8; i++) stepWorld(world, 1 / 60);
    ui.dragStart = null; ui.dragCurrent = null;
    drawWorld(ctx, world, ui);
    updateHud();
    window.__shotReady = true;
    return;
  }
  if (name === 'collapse') {
    mode = 'demolish'; newWorld();
    budget = 60; score = 340;
    world.targetBeams = buildTower(world, 700, GROUND_Y, 5, 95, 62, 'stone');
    const crown = buildBox(world, 700, GROUND_Y - 5 * 62 - 62, 95, 62, 'glass');
    world.targetBeams.push(...world.beams.slice(-6));
    braceTopBox(world, crown, GROUND_Y - 5 * 62, 62);
    slingEgg(world, crown.tl, crown.tr, 747, GROUND_Y - 5 * 62 - 62 - 13);
    // A wooden tower collapsing on the left fills the upper-left sky.
    const leftTower = buildTower(world, 120, GROUND_Y, 5, 90, 60, 'wood');
    leftTower.forEach((b, i) => { if (i % 2 === 0) breakBeam(world, b, 'blast'); });
    // Wrecking balls mid-swing left and right + a pendulum top-centre +
    // a balloon rising + TNT blasts at the base and mid-castle.
    world.balls.push(makeBall(560, 330, SPAWNS.wrecker, { ropeTo: { x: 480, y: 60 }, ropeLen: 290 }));
    world.balls.push(makeBall(1030, 300, SPAWNS.wrecker, { ropeTo: { x: 1080, y: 50 }, ropeLen: 260 }));
    world.balls.push(makeBall(640, 240, SPAWNS.pendulum, { ropeTo: { x: 640, y: 40 }, ropeLen: 200 }));
    world.particles.push(makeParticle(500, 320, 'balloon', { r: 6 }));
    world.balls.push(makeBall(950, 200, SPAWNS.ball));
    world.balls.push(makeBall(900, 300, SPAWNS.ball));
    world.tnts.push({ x: 850, y: 300, fuse: 0.4, lit: true });
    const tntBeam = world.beams.find((b) => b.a.y > GROUND_Y - 70 && b.mat === 'stone');
    if (tntBeam) {
      const mx = (tntBeam.a.x + tntBeam.b.x) / 2, my = (tntBeam.a.y + tntBeam.b.y) / 2;
      world.tnts.push({ x: mx, y: my, fuse: 0.01, lit: true });
    }
    triggerQuake(world, 2);
    phase = 'playing';
    for (let i = 0; i < 55; i++) stepWorld(world, 1 / 60);
    drawWorld(ctx, world, ui);
    updateHud();
    window.__shotReady = true;
    return;
  }
  if (name === 'campaign') {
    mode = 'campaign'; missionId = 3; newWorld();
    const m = MISSIONS[2];
    budget = 120; score = 1280;
    // The REAL mission 3 setup (44 target beams incl. glass crown + the
    // king's egg slung on top), ruined to 33/44 like a finished run.
    setupMission(world, 3);
    world.targetBeams.forEach((b, i) => { if (i % 4 !== 0) breakBeam(world, b, 'blast'); });
    for (let i = 0; i < 40; i++) stepWorld(world, 1 / 60);
    world.stats.score = 0; // overlay shows the global score (1280); HUD must match
    phase = 'missionWin';
    const starsMap = { 1: 3, 2: 2, 3: 3 };
    showOverlay('MISI 3 SELESAI!',
      `<p class="stars">★★★</p>
       <p><b>Runtuhkan Kastil</b> — Skor: <b>1280</b> (bonus waktu +225)</p>
       <p>🔓 Terbuka: <b>TNT + Balon</b></p>
       <p>Misi berikutnya: <b>Selamatkan Telur</b> · Bintang campaign: <b>8/15</b></p>`,
      [{ label: 'LANJUT MISI 4', onClick: () => {} }]);
    drawWorld(ctx, world, ui);
    updateHud();
    window.__shotReady = true;
    return;
  }
  showTitle();
  drawWorld(ctx, world, ui);
  updateHud();
  window.__shotReady = true;
}

// ---- In-page self-test ----------------------------------------------------
function runSelfTest() {
  const results = [];
  const check = (name, fn) => {
    try { results.push({ name, ok: fn() === true }); }
    catch (e) { results.push({ name, ok: false, error: String(e) }); }
  };
  const beamBetween = (matKey, x0, y0, x1, y1) => {
    const w = createWorld();
    const a = makeParticle(x0, y0, matKey);
    const b = makeParticle(x1, y1, matKey);
    w.particles.push(a, b);
    const beam = makeBeam(a, b, matKey, MATERIALS[matKey]);
    w.beams.push(beam);
    return { w, a, b, beam };
  };
  check('beam breaks under big strain', () => {
    const { w, b, beam } = beamBetween('wood', 100, 100, 200, 100);
    b.x = 260; // strain 0.6 > wood 0.22
    stepWorld(w, 1 / 60);
    return beam.broken === true;
  });
  check('wood beam holds small strain', () => {
    const { w, b, beam } = beamBetween('wood', 100, 100, 200, 100);
    b.x = 210; // strain 0.1 < 0.22
    stepWorld(w, 1 / 60);
    return beam.broken === false;
  });
  check('glass breaks before wood at same strain', () => {
    const g = beamBetween('glass', 100, 100, 200, 100);
    const wd = beamBetween('wood', 100, 100, 200, 100);
    g.b.x = 208; wd.b.x = 208; // strain 0.08 > glass 0.06, < wood 0.22
    stepWorld(g.w, 1 / 60); stepWorld(wd.w, 1 / 60);
    return g.beam.broken === true && wd.beam.broken === false;
  });
  check('TNT blast breaks nearby beam', () => {
    const { w, beam } = beamBetween('stone', 400, 300, 500, 300);
    explode(w, 450, 300, 170, 1400);
    stepWorld(w, 1 / 60);
    return beam.broken === true;
  });
  check('quake shakes a free particle sideways', () => {
    const w = createWorld();
    const p = makeParticle(400, 200, 'wood');
    w.particles.push(p);
    triggerQuake(w, 1);
    const x0 = p.x;
    for (let i = 0; i < 30; i++) stepWorld(w, 1 / 60);
    return Math.abs(p.x - x0) > 2;
  });
  check('low gravity falls slower than high gravity', () => {
    const mk = (scale) => {
      const w = createWorld(); w.gravityScale = scale;
      const p = makeParticle(400, 100, 'wood');
      w.particles.push(p);
      for (let i = 0; i < 30; i++) stepWorld(w, 1 / 60);
      return p.y;
    };
    return mk(0.35) < mk(1.8);
  });
  check('ball bounces off the ground', () => {
    const w = createWorld();
    const b = makeBall(400, 300, SPAWNS.ball);
    b.py = b.y - 8; // moving down fast
    w.balls.push(b);
    let bounced = false;
    for (let i = 0; i < 120; i++) { stepWorld(w, 1 / 60); if (i > 10 && b.y < 480) bounced = true; }
    return bounced === true && b.dead === false;
  });
  check('balloon lifts its node', () => {
    const w = createWorld();
    const p = makeParticle(400, 300, 'balloon');
    w.particles.push(p);
    for (let i = 0; i < 60; i++) stepWorld(w, 1 / 60);
    return p.y < 300;
  });
  check('egg breaks on a hard fall', () => {
    const w = createWorld();
    const b = makeBall(400, 100, SPAWNS.eggball);
    b.py = b.y - 30;
    w.balls.push(b);
    for (let i = 0; i < 120; i++) stepWorld(w, 1 / 60);
    return b.dead === true;
  });
  check('mission 3 win at 70% destroyed', () => {
    const w = createWorld();
    setupMission(w, 3);
    const total = w.targetBeams.length;
    const need = Math.ceil(total * 0.7);
    w.targetBeams.slice(0, need).forEach((b) => breakBeam(w, b, 'test'));
    return evaluateMission(w, 3, 10) === 'win';
  });
  check('mission 3 not won at 0% destroyed', () => {
    const w = createWorld();
    setupMission(w, 3);
    return evaluateMission(w, 3, 10) === null;
  });
  check('mission 4 lose when egg breaks', () => {
    const w = createWorld();
    setupMission(w, 4);
    w.egg.dead = true;
    return evaluateMission(w, 4, 10) === 'lose';
  });
  check('mission 1 lose when ball falls in the gap', () => {
    const w = createWorld();
    setupMission(w, 1);
    const b = w.balls[0];
    b.y = GROUND_Y + 40; // below ground line = fell in the pit
    return evaluateMission(w, 1, 10) === 'lose';
  });
  check('domino spawn is 8 balls', () => {
    const w = createWorld();
    world = w; budget = 1000;
    spawnAt('domino', 300, GROUND_Y - 22);
    const n = w.balls.length;
    world = createWorld();
    return n === 8;
  });
  check('rope goes slack under compression', () => {
    const { w, a, b, beam } = beamBetween('rope', 100, 100, 200, 100);
    b.x = 150; // compressed to half rest length
    stepWorld(w, 1 / 60);
    return beam.broken === false && b.x <= 152;
  });
  check('mission 4 egg stays perched and mission wins after quake', () => {
    const w = createWorld();
    setupMission(w, 4);
    for (let i = 0; i < 60; i++) stepWorld(w, 1 / 60); // settle 1s
    if (!w.egg || w.egg.dead || w.egg.y > 400) return false; // must still sit on the tower top
    triggerQuake(w, 3);
    for (let i = 0; i < 180; i++) stepWorld(w, 1 / 60); // 3s quake
    if (w.egg.dead) return false;
    w.quakeDone = true; w.quakeDoneAt = w.time;
    for (let i = 0; i < 660; i++) stepWorld(w, 1 / 60); // 11s more
    return w.egg.dead === false && evaluateMission(w, 4, 25) === 'win';
  });
  check('mission 1 ball respawns after resting past the flag', () => {
    const w = createWorld();
    setupMission(w, 1);
    const b = w.balls[0];
    b.x = 1264; b.y = GROUND_Y - 16; b.px = 1264; b.py = GROUND_Y - 16; b.vx = 0; b.vy = 0;
    for (let i = 0; i < 150; i++) updateBallRespawn(w, 1, 1 / 60);
    return Math.abs(b.x - 120) < 1 && Math.abs(b.y - (GROUND_Y - 60)) < 1;
  });
  check('flat 6-beam deck sags less than 15px', () => {
    const w = createWorld();
    w.gap = { x0: 430, x1: 850 };
    const nodes = [];
    for (let i = 0; i <= 6; i++) {
      const p = makeParticle(430 + i * 70, GROUND_Y, 'wood', { pinned: i === 0 || i === 6 });
      w.particles.push(p); nodes.push(p);
    }
    for (let i = 0; i < 6; i++) w.beams.push(makeBeam(nodes[i], nodes[i + 1], 'wood', MATERIALS.wood));
    for (let i = 0; i < 180; i++) stepWorld(w, 1 / 60);
    return Math.max(...nodes.map((p) => p.y)) - GROUND_Y < 15;
  });
  check('trussed deck sags less than 15px', () => {
    const w = createWorld();
    w.gap = { x0: 430, x1: 850 };
    const nodes = [];
    for (let i = 0; i <= 6; i++) {
      const p = makeParticle(430 + i * 70, GROUND_Y, 'wood', { pinned: i === 0 || i === 6 });
      w.particles.push(p); nodes.push(p);
    }
    for (let i = 0; i < 6; i++) w.beams.push(makeBeam(nodes[i], nodes[i + 1], 'wood', MATERIALS.wood));
    const low1 = makeParticle(570, GROUND_Y + 60, 'wood');
    const low2 = makeParticle(710, GROUND_Y + 60, 'wood');
    w.particles.push(low1, low2);
    w.beams.push(makeBeam(nodes[1], low1, 'wood', MATERIALS.wood));
    w.beams.push(makeBeam(low1, nodes[3], 'wood', MATERIALS.wood));
    w.beams.push(makeBeam(nodes[3], low2, 'wood', MATERIALS.wood));
    w.beams.push(makeBeam(low2, nodes[5], 'wood', MATERIALS.wood));
    for (let i = 0; i < 180; i++) stepWorld(w, 1 / 60);
    return Math.max(...nodes.map((p) => p.y)) - GROUND_Y < 15;
  });
  const passed = results.filter((r) => r.ok).length;
  const summary = { passed, total: results.length, results };
  window.__selftest = summary;
  document.title = `SELFTEST ${passed}/${results.length}`;
  const pre = document.createElement('pre');
  pre.id = 'selftest-results';
  pre.textContent = JSON.stringify(summary, null, 2);
  document.body.appendChild(pre);
  return summary;
}

// ---- Boot ----------------------------------------------------------------
window.__tumbleYard = {
  get phase() { return phase; },
  get world() { return world; },
  get mode() { return mode; },
  get score() { return score; },
  get budget() { return budget; },
  get tool() { return ui.tool; },
  get grabbedBall() { return !!ui.grabbedBall; },
  startSandbox, startDemolish, startMission, showTitle,
};

if (selftestMode) {
  newWorld();
  phase = 'playing';
  const summary = runSelfTest();
  drawWorld(ctx, world, ui);
  updateHud();
  window.__shotReady = true;
  console.log(`SELFTEST ${summary.passed}/${summary.total}`);
} else if (shotMode) {
  stageShot(shotMode);
} else {
  showTitle();
  requestAnimationFrame(frame);
}
