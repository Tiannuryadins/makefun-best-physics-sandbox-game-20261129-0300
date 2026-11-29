// Verlet physics for Tumble Yard — particles + breakable beams + balls.
// No libraries, no external requests. Deterministic given a fixed step list.

export const GRAVITY = 900; // px/s^2 at gravity scale 1
export const WORLD_W = 1280;
export const WORLD_H = 656;
export const GROUND_Y = 540; // ground line; toolbar overlays y 596-656

let nextId = 1;

export function makeParticle(x, y, mat = 'wood', opts = {}) {
  return {
    id: nextId++, x, y, px: x, py: y, mat,
    pinned: !!opts.pinned, mass: opts.mass ?? 1,
    r: opts.r ?? 5, dead: false, isEgg: !!opts.isEgg,
    isBalloon: mat === 'balloon', vx: 0, vy: 0,
  };
}

export function makeBeam(a, b, matKey, mat) {
  const dx = b.x - a.x, dy = b.y - a.y;
  return {
    id: nextId++, a, b, mat: matKey,
    rest: Math.hypot(dx, dy), broken: false,
    breakStrain: mat.breakStrain, stiff: mat.stiff, rope: !!mat.rope,
    width: mat.width, color: mat.color, dark: mat.dark,
    explosive: !!mat.explosive, lift: !!mat.lift,
  };
}

export function makeBall(x, y, def, opts = {}) {
  return {
    id: nextId++, x, y, px: x, py: y, r: def.r, mass: def.mass,
    bounce: def.bounce, color: def.color, name: def.name,
    fragile: !!def.fragile, wrecking: !!def.wrecking,
    ropeTo: opts.ropeTo || null, ropeLen: opts.ropeLen || 0,
    dead: false, vx: 0, vy: 0,
  };
}

export function createWorld() {
  return {
    particles: [], beams: [], balls: [], tnts: [], // tnts: {x,y,fuse,lit}
    debris: [], // {x,y,vx,vy,life,color,size}
    gravityScale: 1, wind: 0, windTarget: 0, quake: 0, quakeT: 0,
    time: 0, shakeX: 0,
    stats: { beamsBroken: 0, ballsSpawned: 0, tntExploded: 0, score: 0 },
    events: [], // strings for the message feed
  };
}

export function addDebris(world, x, y, color, n, speed = 260) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = speed * (0.3 + Math.random() * 0.7);
    world.debris.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 120, life: 0.7 + Math.random() * 0.5, color, size: 2 + Math.random() * 4 });
  }
}

export function explode(world, x, y, radius = 200, power = 1700) {
  world.stats.tntExploded++;
  world.events.push('BOOM! Ledakan!');
  addDebris(world, x, y, '#f97316', 26, 420);
  addDebris(world, x, y, '#facc15', 18, 320);
  addDebris(world, x, y, '#64748b', 12, 200);
  const push = (p, mass) => {
    const dx = p.x - x, dy = p.y - y;
    const d = Math.hypot(dx, dy) || 1;
    if (d > radius) return;
    const f = (1 - d / radius) * power / mass;
    p.px -= (dx / d) * f * 0.016;
    p.py -= (dy / d) * f * 0.016 - f * 0.010;
  };
  for (const p of world.particles) if (!p.pinned && !p.dead) push(p, p.mass);
  for (const b of world.balls) if (!b.dead) push(b, b.mass);
  // Beams with an endpoint inside the blast snap.
  for (const beam of world.beams) {
    if (beam.broken) continue;
    const da = Math.hypot(beam.a.x - x, beam.a.y - y);
    const db = Math.hypot(beam.b.x - x, beam.b.y - y);
    if (Math.min(da, db) < radius * 0.85) breakBeam(world, beam, 'blast');
  }
}

export function breakBeam(world, beam, cause = 'strain') {
  if (beam.broken) return;
  beam.broken = true;
  world.stats.beamsBroken++;
  world.stats.score += 5;
  const mx = (beam.a.x + beam.b.x) / 2, my = (beam.a.y + beam.b.y) / 2;
  addDebris(world, mx, my, beam.color, 4, 160);
  if (beam.explosive) {
    world.tnts.push({ x: mx, y: my, fuse: 0.05, lit: true });
  }
  if (cause === 'strain') world.events.push('KRAK! Balok patah!');
}

function integrate(p, dt, world) {
  if (p.pinned || p.dead) return;
  const g = GRAVITY * world.gravityScale;
  let ax = world.wind * 60 + world.shakeX;
  let ay = g;
  if (p.isBalloon) ay -= 1250; // balloons lift
  const vx = (p.x - p.px) * 0.995;
  const vy = (p.y - p.py) * 0.995;
  p.px = p.x; p.py = p.y;
  p.x += vx + ax * dt * dt;
  p.y += vy + ay * dt * dt;
  p.vx = vx / dt; p.vy = vy / dt;
}

function inGap(world, x) {
  return world.gap && x > world.gap.x0 && x < world.gap.x1;
}
function collideGround(p, friction, world) {
  if (world && inGap(world, p.x)) {
    if (p.y > WORLD_H + 40) p.dead = true;
    return; // no ground over the pit — things fall in
  }
  if (p.y + p.r > GROUND_Y) {
    const impactVy = Math.abs(p.y - p.py) / (1 / 60);
    const vyBefore = p.y - p.py;
    if (p.isEgg && impactVy > 560) {
      p.dead = true;
      addDebris(world, p.x, p.y, '#fde68a', 14, 200);
      world.events.push('Telur PECAH!');
      return;
    }
    p.y = GROUND_Y - p.r;
    p.py = p.y + vyBefore * 0.25; // reverse: bounce upward
    p.px += (p.x - p.px) * friction; // friction damps horizontal slide
  }
  if (p.x < p.r) { p.x = p.r; p.px = p.x; }
  if (p.x > WORLD_W - p.r) { p.x = WORLD_W - p.r; p.px = p.x; }
  if (p.y < p.r) { p.y = p.r; }
}

function solveBeams(world) {
  for (const beam of world.beams) {
    if (beam.broken) continue;
    const { a, b } = beam;
    if (a.dead || b.dead) continue;
    let dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 0.0001;
    const strain = (len - beam.rest) / beam.rest;
    if (beam.rope && strain < 0) continue; // rope goes slack under compression — never breaks from being pushed
    if (Math.abs(strain) > beam.breakStrain) { breakBeam(world, beam); continue; }
    const diff = (len - beam.rest) / len;
    const k = 0.85 * beam.stiff;
    const wa = a.pinned ? 0 : 1 / a.mass;
    const wb = b.pinned ? 0 : 1 / b.mass;
    const wsum = wa + wb;
    if (wsum === 0) continue;
    const ox = dx * diff * k, oy = dy * diff * k;
    if (!a.pinned) { a.x += ox * (wa / wsum); a.y += oy * (wa / wsum); }
    if (!b.pinned) { b.x -= ox * (wb / wsum); b.y -= oy * (wb / wsum); }
  }
}

function collideBallWorld(world, ball) {
  const dt = 1 / 60;
  const g = GRAVITY * world.gravityScale;
  let ax = world.wind * 60 + world.shakeX;
  const vx = (ball.x - ball.px) * 0.995;
  const vy = (ball.y - ball.py) * 0.995;
  ball.px = ball.x; ball.py = ball.y;
  ball.x += vx + ax * dt * dt;
  ball.y += vy + g * dt * dt;
  ball.vx = vx / dt; ball.vy = vy / dt;
  // Rope to a fixed anchor (wrecking ball / pendulum).
  if (ball.ropeTo) {
    const dx = ball.x - ball.ropeTo.x, dy = ball.y - ball.ropeTo.y;
    const len = Math.hypot(dx, dy) || 0.0001;
    if (len > ball.ropeLen) {
      ball.x = ball.ropeTo.x + (dx / len) * ball.ropeLen;
      ball.y = ball.ropeTo.y + (dy / len) * ball.ropeLen;
    }
  }
  // Ground + walls (no ground over the pit).
  if (ball.y > WORLD_H + 60) { ball.dead = true; return; }
  if (!(world.gap && ball.x > world.gap.x0 && ball.x < world.gap.x1) && ball.y + ball.r > GROUND_Y) {
    const vy2 = ball.y - ball.py; // pre-clamp velocity
    ball.y = GROUND_Y - ball.r;
    ball.py = ball.y + vy2 * ball.bounce; // reverse: bounce upward
    ball.px += (ball.x - ball.px) * 0.008; // rolling friction is tiny — a flung ball must cross the gap
    if (ball.fragile && Math.abs(vy2) / dt > 620) {
      ball.dead = true;
      addDebris(world, ball.x, ball.y, '#fde68a', 14, 200);
      world.events.push('Telur PECAH!');
    }
  }
  if (ball.x < ball.r) { ball.x = ball.r; ball.px = ball.x; }
  if (ball.x > WORLD_W - ball.r) { ball.x = WORLD_W - ball.r; ball.px = ball.x; }
  if (ball.y < ball.r) { ball.y = ball.r; }
  // Ball vs particles: push apart, damage beams on hard hits.
  // A joint that belongs to a beam is part of the beam surface (handled by
  // the beam collision below), not a bollard the ball must bounce off.
  const hasBeam = (p) => world.beams.some((bm) => !bm.broken && (bm.a === p || bm.b === p));
  for (const p of world.particles) {
    if (p.dead || p.pinned || hasBeam(p)) continue;
    const dx = ball.x - p.x, dy = ball.y - p.y;
    const d = Math.hypot(dx, dy);
    const min = ball.r + p.r;
    if (d > 0 && d < min) {
      const push = (min - d) / d;
      const wBall = 1 / ball.mass, wP = 1 / p.mass;
      const ws = wBall + wP;
      ball.x += dx * push * (wBall / ws);
      ball.y += dy * push * (wBall / ws);
      p.x -= dx * push * (wP / ws);
      p.y -= dy * push * (wP / ws);
      const impact = Math.hypot(ball.vx, ball.vy);
      if (impact > 500 && p.isEgg) {
        p.dead = true;
        addDebris(world, p.x, p.y, '#fde68a', 14, 200);
        world.events.push('Telur PECAH!');
      }
    }
  }
  // Ball vs beams (segment distance): bounce the ball, stress the beam.
  for (const beam of world.beams) {
    if (beam.broken) continue;
    const { a, b } = beam;
    const abx = b.x - a.x, aby = b.y - a.y;
    const len2 = abx * abx + aby * aby || 1;
    let t = ((ball.x - a.x) * abx + (ball.y - a.y) * aby) / len2;
    t = Math.max(0, Math.min(1, t));
    const cx = a.x + abx * t, cy = a.y + aby * t;
    const dx = ball.x - cx, dy = ball.y - cy;
    const d = Math.hypot(dx, dy);
    const min = ball.r + beam.width / 2;
    if (d > 0 && d < min) {
      // Push along the beam's geometric normal (perpendicular to the beam),
      // on the side the ball came from (previous position). Pushing along
      // the previous-position direction instead drags a rolling ball
      // backwards and kills slow rolls across a deck; the geometric normal
      // lets it roll, while the side choice still stops the ball tunneling
      // through the beam when it crosses the beam line between steps.
      const blen = Math.sqrt(len2) || 1;
      let nx = -aby / blen, ny = abx / blen;
      const pdx = ball.px - cx, pdy = ball.py - cy;
      if (nx * pdx + ny * pdy < 0) { nx = -nx; ny = -ny; }
      const overlap = min - d;
      ball.x += nx * overlap * 0.7;
      ball.y += ny * overlap * 0.7;
      if (!a.pinned) { a.x -= nx * overlap * 0.15; a.y -= ny * overlap * 0.15; }
      if (!b.pinned) { b.x -= nx * overlap * 0.15; b.y -= ny * overlap * 0.15; }
      // Hard wrecking-ball hits strain the beam toward breaking.
      const impact = Math.hypot(ball.vx, ball.vy);
      if (ball.wrecking && impact > 300) {
        const cur = Math.hypot(b.x - a.x, b.y - a.y);
        if (Math.abs(cur - beam.rest) / beam.rest > beam.breakStrain * 0.4) breakBeam(world, beam, 'wrecker');
      }
    }
  }
}

export function stepWorld(world, dt) {
  world.time += dt;
  // Quake: decaying horizontal shake.
  if (world.quakeT > 0) {
    world.quakeT -= dt;
    world.shakeX = Math.sin(world.time * 31) * 2600 * Math.min(1, world.quakeT);
  } else world.shakeX = 0;
  // Wind eases toward its target.
  world.wind += (world.windTarget - world.wind) * Math.min(1, dt * 1.5);
  for (const p of world.particles) integrate(p, dt, world);
  // 40 relaxation passes at 0.85 correction: a flat deck is a chain of
  // rigid rods, and with 10 passes at 0.5 the residual stretch sagged it
  // 20+ px into a V, so a slow ball could not cross. 40 passes at 0.85
  // holds the settled sag under ~10 px (measured by real mouse drags).
  for (let i = 0; i < 40; i++) solveBeams(world);
  for (const p of world.particles) {
    if (p.dead) continue;
    const mat = p.mat === 'ice' ? 0.005 : p.mat === 'rubber' ? 0.12 : 0.09;
    collideGround(p, mat, world);
  }
  for (const b of world.balls) if (!b.dead) collideBallWorld(world, b);
  // TNT fuses.
  for (const t of world.tnts) {
    t.fuse -= dt;
    if (t.fuse <= 0 && !t.done) { t.done = true; explode(world, t.x, t.y); }
  }
  world.tnts = world.tnts.filter((t) => !t.done);
  // Debris.
  for (const d of world.debris) {
    d.life -= dt;
    d.vy += 900 * dt;
    d.x += d.vx * dt; d.y += d.vy * dt;
    if (d.y > GROUND_Y) { d.y = GROUND_Y; d.vy *= -0.3; d.vx *= 0.7; }
  }
  world.debris = world.debris.filter((d) => d.life > 0);
  // Prune dead particles that fell off-screen (eggs stay as debris).
  world.particles = world.particles.filter((p) => !p.dead || p.y < WORLD_H + 40);
}

export function triggerQuake(world, seconds = 3) {
  world.quakeT = seconds;
  world.events.push('GEMPA! Tanah berguncang!');
}
export function triggerWind(world, strength = 1) {
  world.windTarget = strength * 14;
  world.events.push(strength > 0 ? 'ANGIN kencang dari barat!' : 'ANGIN kencang dari timur!');
  setTimeout(() => { world.windTarget = 0; }, 4000);
}
export function detonateAllTnt(world) {
  const lit = world.tnts.length;
  for (const t of world.tnts) t.fuse = 0.01;
  // Also ignite TNT beams directly.
  for (const beam of world.beams) {
    if (!beam.broken && beam.explosive) {
      const mx = (beam.a.x + beam.b.x) / 2, my = (beam.a.y + beam.b.y) / 2;
      world.tnts.push({ x: mx, y: my, fuse: 0.05, lit: true });
      breakBeam(world, beam, 'blast');
    }
  }
  if (lit === 0) world.events.push('Tidak ada TNT yang menyala.');
}
