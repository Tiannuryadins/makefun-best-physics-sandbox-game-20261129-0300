// Missions, preset structures and builders for Tumble Yard.
import { MATERIALS } from './materials.js';
import { makeParticle, makeBeam, makeBall, GROUND_Y } from './physics.js';

export const MISSIONS = [
  {
    id: 1, name: 'Jembatan Pertama', budget: 300, timeLimit: 120,
    brief: 'Bangun jembatan kayu menyeberangi jurang. Bola baja harus menggelinding sampai ke bendera hijau.',
    target: 'Bola mencapai bendera',
    hint: 'Segitiga kuat! Tambah balok diagonal, jangan cuma balok datar.',
    unlock: 'Baja terbuka',
  },
  {
    id: 2, name: 'Menara Langit', budget: 400, timeLimit: 150,
    brief: 'Bangun menara setinggi mungkin. Puncak menara harus bertahan di atas garis 240px selama 3 detik.',
    target: 'Puncak ≥ garis tinggi, tahan 3 dtk',
    hint: 'Lebarkan alas, silang diagonal tiap lantai. Kaca di atas, baja di bawah.',
    unlock: 'Karet + Tali terbuka',
  },
  {
    id: 3, name: 'Runtuhkan Kastil', budget: 200, timeLimit: 90,
    brief: 'Kastil batu berdiri di bukit. Hancurkan ≥70% baloknya dengan bola penghancur & TNT. Telur raja di dalam? Jangan peduli.',
    target: 'Hancurkan ≥70% balok kastil',
    hint: 'TNT di dasar = runtuh total. Bola penghancur dari ketinggian paling ampuh.',
    unlock: 'TNT + Balon terbuka',
  },
  {
    id: 4, name: 'Selamatkan Telur', budget: 350, timeLimit: 120,
    brief: 'Telur bertengger di menara. Lindungi dengan sangkar, lalu tahan GEMPA 10 detik. Telur pecah = gagal.',
    target: 'Telur utuh setelah gempa 10 dtk',
    hint: 'Sangkar karet meredam guncangan. Balon bisa menahan atap tetap di tempat.',
    unlock: 'Es + Batu terbuka',
  },
  {
    id: 5, name: 'Ujian Terakhir', budget: 500, timeLimit: 180,
    brief: 'Kastil baja + menara kaca. Hancurkan ≥60% balok DAN gelindingkan bola ke bendera. Gempa datang di tengah jalan.',
    target: 'Hancurkan ≥60% + bola ke bendera',
    hint: 'Pakai semua yang kau pelajari: segitiga, TNT di fondasi, bola dari atas.',
    unlock: 'Mahkota Fisika',
  },
];

// Build helpers ------------------------------------------------------------
export function addNode(world, x, y, mat = 'wood', opts = {}) {
  const overPit = world.gap && x > world.gap.x0 && x < world.gap.x1;
  const p = makeParticle(x, y, mat, { ...opts, pinned: opts.pinned || (y >= GROUND_Y - 2 && !overPit) });
  p.groundPinned = p.pinned; // foundation pins survive the build-rule release
  world.particles.push(p);
  return p;
}
export function addBeam(world, a, b, matKey) {
  const beam = makeBeam(a, b, matKey, MATERIALS[matKey]);
  world.beams.push(beam);
  return beam;
}
// A rectangular frame of nodes+beams with diagonals.
export function buildBox(world, x, y, w, h, matKey, opts = {}) {
  const tl = addNode(world, x, y, matKey, opts);
  const tr = addNode(world, x + w, y, matKey, opts);
  const bl = addNode(world, x, y + h, matKey, opts);
  const br = addNode(world, x + w, y + h, matKey, opts);
  addBeam(world, tl, tr, matKey);
  addBeam(world, bl, br, matKey);
  addBeam(world, tl, bl, matKey);
  addBeam(world, tr, br, matKey);
  addBeam(world, tl, br, matKey);
  addBeam(world, tr, bl, matKey);
  return { tl, tr, bl, br };
}
// A tower of stacked boxes. Each floor SHARES the previous floor's top
// edge as its own bottom edge, so the stack is one rigid truss. (Building
// each floor as its own box and linking them with two long beams left every
// floor hanging off pendulum arms / a 4-bar swing, so every tower
// self-collapsed in ~3-5s with zero beams broken.) Beam count per tower is
// unchanged: 6 per floor + 2 cross-braces per boundary.
export function buildTower(world, x, baseY, floors, w, h, matKey) {
  const beams = [];
  let prev = null;
  for (let f = 0; f < floors; f++) {
    const y = baseY - (f + 1) * h;
    let box;
    if (prev) {
      const tl = addNode(world, x, y, matKey);
      const tr = addNode(world, x + w, y, matKey);
      const bl = prev.tl, br = prev.tr; // shared edge with the floor below
      addBeam(world, tl, tr, matKey);
      addBeam(world, bl, br, matKey);
      addBeam(world, tl, bl, matKey);
      addBeam(world, tr, br, matKey);
      addBeam(world, tl, br, matKey);
      addBeam(world, tr, bl, matKey);
      box = { tl, tr, bl, br };
    } else {
      box = buildBox(world, x, y, w, h, matKey);
    }
    beams.push(...world.beams.slice(-6));
    if (prev) {
      // Cross-brace the boundary (redundant now that the edge is shared,
      // but it stiffens the stack and reads as triangulation).
      addBeam(world, prev.bl, box.tr, matKey);
      addBeam(world, prev.br, box.tl, matKey);
      beams.push(...world.beams.slice(-2));
    }
    prev = box;
  }
  return beams;
}
// A bridge deck across a gap: nodes along the deck + triangle trusses below.
export function buildBridgeDeck(world, x0, x1, y, matKey) {
  const n = 6;
  const nodes = [];
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    nodes.push(addNode(world, x, y, matKey, { pinned: i === 0 || i === n }));
  }
  for (let i = 0; i < n; i++) addBeam(world, nodes[i], nodes[i + 1], matKey);
  return nodes;
}

// A tower's crown / glass-top box is a separate buildBox: its bottom nodes
// merely coincide with the tower top nodes, so without a link the box
// free-falls through the tower at mission start. Brace it to the tower top
// floor with a glass X so it actually sits on the castle.
export function braceTopBox(world, box, topY, floorH) {
  const bl = world.particles.find((p) => p.x === box.bl.x && p.y === topY + floorH);
  const br = world.particles.find((p) => p.x === box.br.x && p.y === topY + floorH);
  if (bl && br) {
    addBeam(world, box.bl, br, 'glass');
    addBeam(world, box.br, bl, 'glass');
  }
}
// Perch an egg in a rubber sling between two top-corner nodes. Particles
// never collide with beams, so a loose egg falls straight through the tower
// and shatters on the ground. The sling holds it on the perch, yet lets it
// break free if the structure underneath collapses.
export function slingEgg(world, tl, tr, eggX, eggY) {
  const egg = addNode(world, eggX, eggY, 'egg', { isEgg: true, r: 12 });
  if (tl) addBeam(world, egg, tl, 'rubber');
  if (tr) addBeam(world, egg, tr, 'rubber');
  world.egg = egg;
  return egg;
}
// Mission 1/5: a ball flung past the flag and left at rest against the far
// wall soft-locks the mission (only the 120s timeout or R could end it).
// Respawn it at its start point after 2s at rest beyond the flag.
export function updateBallRespawn(world, missionId, dt) {
  if (missionId !== 1 && missionId !== 5) return false;
  const flag = world.flag, spawn = world.ballSpawn;
  if (!flag || !spawn) return false;
  let respawned = false;
  for (const b of world.balls) {
    if (b.dead) continue;
    const speed = Math.hypot(b.vx || 0, b.vy || 0);
    if (b.x > flag.x + 90 && speed < 40) {
      b.stuckT = (b.stuckT || 0) + dt;
      if (b.stuckT >= 2) {
        b.x = spawn.x; b.y = spawn.y; b.px = spawn.x; b.py = spawn.y;
        b.vx = 0; b.vy = 0; b.stuckT = 0;
        world.events.push('Bola kembali ke titik awal!');
        respawned = true;
      }
    } else b.stuckT = 0;
  }
  return respawned;
}
export function setupMission(world, missionId) {
  const gy = GROUND_Y;
  if (missionId === 1) {
    // Two cliffs with a gap; flag on the right cliff.
    world.cliffs = [{ x0: 0, x1: 430 }, { x0: 850, x1: 1280 }];
    world.gap = { x0: 430, x1: 850 };
    world.flag = { x: 1080, y: gy - 40 };
    const ball = makeBall(120, gy - 60, { r: 16, mass: 2.2, bounce: 0.55, color: '#cbd5e1', name: 'Bola Baja' });
    world.balls.push(ball);
    world.ballSpawn = { x: 120, y: gy - 60 };
    world.buildHint = { x0: 430, x1: 850, y: gy };
  } else if (missionId === 2) {
    world.heightLine = 240;
    world.flag = null;
  } else if (missionId === 3) {
    world.targetBeams = buildTower(world, 780, gy, 5, 90, 62, 'stone');
    // A fragile glass crown + the king's egg on top.
    const crown = buildBox(world, 780, gy - 5 * 62 - 62, 90, 62, 'glass');
    world.targetBeams.push(...world.beams.slice(-6));
    braceTopBox(world, crown, gy - 5 * 62, 62);
    slingEgg(world, crown.tl, crown.tr, 825, gy - 5 * 62 - 62 - 13);
    world.flag = null;
  } else if (missionId === 4) {
    buildTower(world, 560, gy, 3, 110, 70, 'wood');
    // Egg slung to the tower top corners so it perches instead of falling
    // through the tower (particles never collide with beams).
    const topY = gy - 3 * 70;
    const tl = world.particles.find((p) => p.x === 560 && p.y === topY);
    const tr = world.particles.find((p) => p.x === 670 && p.y === topY);
    slingEgg(world, tl, tr, 615, topY - 13);
    world.quakeAt = 12; // gempa otomatis 12 detik setelah misi dimulai
    world.flag = null;
  } else if (missionId === 5) {
    world.targetBeams = buildTower(world, 700, gy, 4, 100, 66, 'steel');
    const glassTop = buildBox(world, 700, gy - 4 * 66 - 66, 100, 66, 'glass');
    world.targetBeams.push(...world.beams.slice(-6));
    braceTopBox(world, glassTop, gy - 4 * 66, 66);
    world.cliffs = [{ x0: 0, x1: 380 }, { x0: 900, x1: 1280 }];
    world.gap = { x0: 380, x1: 900 };
    world.flag = { x: 1120, y: gy - 40 };
    const ball = makeBall(110, gy - 60, { r: 16, mass: 2.2, bounce: 0.55, color: '#cbd5e1', name: 'Bola Baja' });
    world.balls.push(ball);
    world.ballSpawn = { x: 110, y: gy - 60 };
    world.buildHint = { x0: 380, x1: 900, y: gy };
    world.quakeAt = 45;
  }
}

// Mission win/lose evaluation. Returns 'win' | 'lose' | null.
export function evaluateMission(world, missionId, elapsed) {
  if (missionId === 1 || missionId === 5) {
    if (world.flag) {
      for (const b of world.balls) {
        if (!b.dead && Math.hypot(b.x - world.flag.x, b.y - world.flag.y) < 70) {
          if (missionId === 1) return 'win';
          const total = world.targetBeams?.length || 1;
          const broken = world.targetBeams.filter((bm) => bm.broken).length;
          if (broken / total >= 0.6) return 'win';
        }
      }
    }
    if (missionId === 5) {
      for (const b of world.balls) if (!b.dead && b.y > GROUND_Y + 30) return 'lose';
    }
    if (missionId === 1) {
      for (const b of world.balls) if (!b.dead && b.y > GROUND_Y + 30) return 'lose';
    }
    return null;
  }
  if (missionId === 2) {
    const alive = world.particles.filter((p) => !p.dead && !p.pinned);
    if (alive.length === 0) return null;
    const top = Math.min(...alive.map((p) => p.y));
    if (top <= world.heightLine) {
      world.holdT = (world.holdT || 0) + 1 / 60;
      if (world.holdT >= 3) return 'win';
    } else world.holdT = 0;
    return null;
  }
  if (missionId === 3) {
    const total = world.targetBeams.length;
    const broken = world.targetBeams.filter((b) => b.broken).length;
    if (broken / total >= 0.7) return 'win';
    return null;
  }
  if (missionId === 4) {
    if (world.egg?.dead) return 'lose';
    if (world.quakeDone && world.time - world.quakeDoneAt > 10) return 'win';
    return null;
  }
  return null;
}

export function missionProgress(world, missionId) {
  if (missionId === 3 || missionId === 5) {
    const total = world.targetBeams?.length || 1;
    const broken = world.targetBeams?.filter((b) => b.broken).length || 0;
    return { label: `Hancur ${broken}/${total} (${Math.round((broken / total) * 100)}%)`, pct: broken / total };
  }
  if (missionId === 2) {
    const alive = world.particles.filter((p) => !p.dead && !p.pinned);
    const top = alive.length ? Math.min(...alive.map((p) => p.y)) : 9999;
    return { label: `Puncak ${Math.max(0, Math.round(GROUND_Y - top))}px`, pct: Math.min(1, (GROUND_Y - top) / (GROUND_Y - world.heightLine)) };
  }
  if (missionId === 4) {
    return { label: world.egg?.dead ? 'Telur PECAH' : 'Telur aman', pct: world.egg?.dead ? 0 : 1 };
  }
  if (missionId === 1) {
    const b = world.balls[0];
    const pct = b && !b.dead ? Math.min(1, Math.max(0, (b.x - 100) / 980)) : 0;
    return { label: `Bola di x=${b ? Math.round(b.x) : 0}`, pct };
  }
  return { label: '', pct: 0 };
}
