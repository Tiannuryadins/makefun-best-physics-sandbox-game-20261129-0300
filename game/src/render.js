// Canvas rendering for Tumble Yard — sky, ground, structures, balls,
// toolbar, meters. Everything procedural; no images, no network.
import { MATERIALS, MATERIAL_KEYS } from './materials.js';
import { WORLD_W, GROUND_Y } from './physics.js';

const TOOLBAR_Y = 596; // bottom strip inside canvas (below ground line is ground; toolbar overlays bottom 60px)

export function drawWorld(ctx, world, ui) {
  const W = WORLD_W, H = 656;
  // Sky gradient.
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#1e3a5f');
  sky.addColorStop(0.55, '#2c5f8a');
  sky.addColorStop(1, '#7fb3d5');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  // Sun + clouds.
  ctx.fillStyle = '#fde68a';
  ctx.beginPath(); ctx.arc(1120, 70, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (const [cx, cy, s] of [[180, 80, 1], [520, 55, 0.7], [860, 110, 0.85], [300, 160, 0.6]]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, 46 * s, 15 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 30 * s, cy + 6, 34 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Distant hills.
  ctx.fillStyle = '#3f6b4f';
  ctx.beginPath(); ctx.moveTo(0, GROUND_Y);
  ctx.quadraticCurveTo(220, 470, 460, GROUND_Y);
  ctx.quadraticCurveTo(760, 500, 1000, GROUND_Y);
  ctx.quadraticCurveTo(1160, 520, 1280, GROUND_Y);
  ctx.closePath(); ctx.fill();
  // Ground.
  ctx.fillStyle = '#5d4a2f';
  ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
  ctx.fillStyle = '#6fae5e';
  ctx.fillRect(0, GROUND_Y, W, 10);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (let x = 20; x < W; x += 90) ctx.fillRect(x, GROUND_Y + 22, 46, 5);
  // Mission gap / cliffs: draw the pit.
  if (world.gap) {
    ctx.fillStyle = '#0b1526';
    ctx.fillRect(world.gap.x0, GROUND_Y, world.gap.x1 - world.gap.x0, H - GROUND_Y);
    ctx.fillStyle = '#1e3a5f';
    ctx.fillRect(world.gap.x0, GROUND_Y, world.gap.x1 - world.gap.x0, 6);
    ctx.fillStyle = '#f87171';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('JURANG — bangun jembatan!', (world.gap.x0 + world.gap.x1) / 2, GROUND_Y + 34);
  }
  // Height line (mission 2).
  if (world.heightLine) {
    ctx.strokeStyle = '#facc15';
    ctx.setLineDash([8, 6]);
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, world.heightLine); ctx.lineTo(W, world.heightLine); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('▲ GARIS TINGGI — puncak menara harus di atas garis ini', 14, world.heightLine - 8);
  }
  // Build hint zone.
  if (world.buildHint) {
    ctx.strokeStyle = 'rgba(250,204,21,0.7)';
    ctx.setLineDash([6, 6]);
    ctx.strokeRect(world.buildHint.x0, world.buildHint.y - 70, world.buildHint.x1 - world.buildHint.x0, 70);
    ctx.setLineDash([]);
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ZONA BANGUN', (world.buildHint.x0 + world.buildHint.x1) / 2, world.buildHint.y - 76);
  }
  // Flag.
  if (world.flag) {
    const f = world.flag;
    ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(f.x, f.y + 60); ctx.lineTo(f.x, f.y - 30); ctx.stroke();
    ctx.fillStyle = '#22c55e';
    ctx.beginPath(); ctx.moveTo(f.x, f.y - 30); ctx.lineTo(f.x + 34, f.y - 18); ctx.lineTo(f.x, f.y - 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('FINISH', f.x - 22, f.y + 76);
  }
  // Beams.
  for (const beam of world.beams) {
    if (beam.broken) continue;
    const { a, b } = beam;
    ctx.strokeStyle = beam.color;
    ctx.lineWidth = beam.width;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    if (beam.explosive) {
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 9px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('TNT', (a.x + b.x) / 2, (a.y + b.y) / 2 + 3);
    }
  }
  // Particles (nodes).
  for (const p of world.particles) {
    if (p.dead) continue;
    if (p.isEgg) {
      ctx.fillStyle = '#fff3c4';
      ctx.beginPath(); ctx.ellipse(p.x, p.y, 12, 15, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#d9b64a'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#334155';
      ctx.beginPath(); ctx.arc(p.x - 4, p.y - 2, 1.6, 0, Math.PI * 2); ctx.arc(p.x + 4, p.y - 2, 1.6, 0, Math.PI * 2); ctx.fill();
      continue;
    }
    if (p.isBalloon) {
      ctx.fillStyle = '#f472b6';
      ctx.beginPath(); ctx.ellipse(p.x, p.y - 8, 14, 17, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#b23a7d'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(p.x, p.y + 9); ctx.lineTo(p.x, p.y + 22); ctx.stroke();
      continue;
    }
    ctx.fillStyle = p.pinned ? '#facc15' : '#e2e8f0';
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 1; ctx.stroke();
  }
  // Balls.
  for (const b of world.balls) {
    if (b.dead) continue;
    if (b.ropeTo) {
      ctx.strokeStyle = '#d9c27a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(b.ropeTo.x, b.ropeTo.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.beginPath(); ctx.arc(b.ropeTo.x, b.ropeTo.y, 6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = b.color;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 0.55, 0, Math.PI * 2); ctx.stroke();
    if (b.wrecking) {
      ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('💥', b.x, b.y + 4);
    }
    if (b.fragile) {
      ctx.fillStyle = '#334155'; ctx.font = 'bold 10px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('TELUR', b.x, b.y - b.r - 6);
    }
  }
  // TNT charges (lit fuses).
  for (const t of world.tnts) {
    const blink = t.fuse < 0.4 ? (Math.floor(t.fuse * 20) % 2 === 0 ? '#ef4444' : '#facc15') : '#e03131';
    ctx.fillStyle = blink;
    ctx.beginPath(); ctx.arc(t.x, t.y, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 10px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('TNT', t.x, t.y + 3);
  }
  // Debris.
  for (const d of world.debris) {
    ctx.globalAlpha = Math.max(0, Math.min(1, d.life));
    ctx.fillStyle = d.color;
    ctx.fillRect(d.x - d.size / 2, d.y - d.size / 2, d.size, d.size);
  }
  ctx.globalAlpha = 1;
  // Drag preview (build line).
  if (ui.dragStart && ui.dragCurrent) {
    const mat = MATERIALS[ui.selectedMaterial];
    ctx.strokeStyle = mat.color; ctx.lineWidth = mat.width; ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(ui.dragStart.x, ui.dragStart.y); ctx.lineTo(ui.dragCurrent.x, ui.dragCurrent.y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'left';
    const len = Math.hypot(ui.dragCurrent.x - ui.dragStart.x, ui.dragCurrent.y - ui.dragStart.y);
    const cost = Math.ceil(len / 80) * mat.cost;
    ctx.fillText(`panjang ${Math.round(len)}px · biaya ${cost}`, ui.dragCurrent.x + 10, ui.dragCurrent.y - 10);
  }
  // Wind / quake banners.
  if (Math.abs(world.wind) > 0.5) {
    ctx.fillStyle = 'rgba(15,23,42,0.75)';
    ctx.fillRect(10, 10, 190, 30);
    ctx.fillStyle = '#7dd3fc'; ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(world.wind > 0 ? '💨 ANGIN → kuat' : '💨 ANGIN ← kuat', 20, 31);
  }
  if (world.quakeT > 0) {
    ctx.fillStyle = 'rgba(127,29,29,0.8)';
    ctx.fillRect(440, 10, 400, 34);
    ctx.fillStyle = '#fecaca'; ctx.font = 'bold 17px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(`🌋 GEMPA! ${world.quakeT.toFixed(1)} dtk`, 640, 34);
  }
  drawToolbar(ctx, ui);
}

export function drawToolbar(ctx, ui) {
  const y = 596, h = 60;
  ctx.fillStyle = 'rgba(10,16,28,0.92)';
  ctx.fillRect(0, y, WORLD_W, h);
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 12px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('MATERIAL  [1-9] — drag untuk membangun', 12, y + 15);
  ctx.fillStyle = '#94a3b8'; ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('B bola · K penghancur · V pendulum · D domino ×8 · X hapus · H tarik simpul', 330, y + 15);
  const cellW = 84;
  MATERIAL_KEYS.forEach((key, i) => {
    const m = MATERIALS[key];
    const cx = 12 + i * cellW;
    const sel = ui.selectedMaterial === key && ui.tool === 'build';
    ctx.fillStyle = sel ? '#facc15' : '#1f2937';
    ctx.fillRect(cx, y + 21, cellW - 5, 33);
    ctx.fillStyle = m.color;
    ctx.fillRect(cx + 6, y + 31, 13, 12);
    ctx.fillStyle = sel ? '#111827' : '#e2e8f0';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(`${i + 1} ${m.name}`, cx + 24, y + 35);
    ctx.fillStyle = sel ? '#111827' : '#94a3b8';
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(`$${m.cost}`, cx + 24, y + 48);
  });
  const chips = ['Spasi GEMPA', 'E LEDAKAN', 'G GRAVITASI', 'W ANGIN'];
  ctx.font = 'bold 12px system-ui, sans-serif';
  let cx = WORLD_W - 12;
  for (let i = chips.length - 1; i >= 0; i--) {
    const w = ctx.measureText(chips[i]).width + 18;
    cx -= w + 6;
    ctx.fillStyle = '#7f1d1d';
    ctx.fillRect(cx, y + 21, w, 33);
    ctx.fillStyle = '#fecaca';
    ctx.fillText(chips[i], cx + 9, y + 43);
  }
}
