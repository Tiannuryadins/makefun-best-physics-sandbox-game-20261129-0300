// Materials for Tumble Yard — 10 materials, each with distinct gameplay
// properties: cost, break strain, stiffness, friction, bounciness, special.
// Costs shape every build decision; strength shapes what survives a quake.

export const MATERIALS = {
  wood:   { key: 'wood',   name: 'Kayu',   cost: 10, color: '#b07a3a', dark: '#7c5424', breakStrain: 0.22, stiff: 1.0, friction: 0.55, bounce: 0.15, width: 7, desc: 'Murah & lentur' },
  steel:  { key: 'steel',  name: 'Baja',   cost: 30, color: '#9fb4c7', dark: '#5f7488', breakStrain: 0.10, stiff: 1.0, friction: 0.45, bounce: 0.10, width: 6, desc: 'Kuat, mahal, kaku' },
  glass:  { key: 'glass',  name: 'Kaca',   cost: 15, color: '#a5e8f0', dark: '#5fb8c9', breakStrain: 0.06, stiff: 1.0, friction: 0.30, bounce: 0.20, width: 5, desc: 'Rapuh — pecah duluan' },
  rubber: { key: 'rubber', name: 'Karet',  cost: 20, color: '#e05252', dark: '#9c2f2f', breakStrain: 0.45, stiff: 0.55, friction: 0.80, bounce: 0.75, width: 8, desc: 'Melenting, memantul' },
  rope:   { key: 'rope',   name: 'Tali',   cost: 5,  color: '#d9c27a', dark: '#a68d45', breakStrain: 0.35, stiff: 0.35, friction: 0.60, bounce: 0.05, width: 3, desc: 'Tarik saja, tak tahan tekan', rope: true },
  tnt:    { key: 'tnt',    name: 'TNT',    cost: 25, color: '#e03131', dark: '#7a1010', breakStrain: 0.10, stiff: 1.0, friction: 0.50, bounce: 0.05, width: 9, desc: 'Meledak! Radius 200px', explosive: true },
  balloon:{ key: 'balloon',name: 'Balon',  cost: 20, color: '#f472b6', dark: '#b23a7d', breakStrain: 0.30, stiff: 0.4, friction: 0.20, bounce: 0.30, width: 4, desc: 'Mengangkat ke atas', lift: true },
  ice:    { key: 'ice',    name: 'Es',     cost: 12, color: '#cfe9ff', dark: '#7fb6e8', breakStrain: 0.12, stiff: 1.0, friction: 0.05, bounce: 0.25, width: 6, desc: 'Licin — selip jauh' },
  stone:  { key: 'stone',  name: 'Batu',   cost: 18, color: '#8a8f98', dark: '#565b64', breakStrain: 0.16, stiff: 1.0, friction: 0.70, bounce: 0.05, width: 9, desc: 'Berat & kokoh' },
  egg:    { key: 'egg',    name: 'Telur',  cost: 0,  color: '#fff3c4', dark: '#d9b64a', breakStrain: 0.03, stiff: 1.0, friction: 0.40, bounce: 0.10, width: 6, desc: 'Rapuh — lindungi!', fragile: true },
};

export const MATERIAL_KEYS = ['wood', 'steel', 'glass', 'rubber', 'rope', 'tnt', 'balloon', 'ice', 'stone'];
export const TOOL_KEYS = ['build', 'ball', 'wrecker', 'pendulum', 'domino', 'tnt', 'erase', 'grab'];

// Spawnable balls / units (each a distinct mechanic, not a number variant).
export const SPAWNS = {
  ball:     { name: 'Bola Baja', r: 16, mass: 2.2, bounce: 0.55, cost: 15, color: '#cbd5e1' },
  wrecker:  { name: 'Bola Penghancur', r: 26, mass: 6.0, bounce: 0.25, cost: 40, color: '#334155', wrecking: true },
  pendulum: { name: 'Pendulum', r: 18, mass: 3.0, bounce: 0.40, cost: 20, color: '#f59e0b' },
  domino:   { name: 'Domino ×8', r: 9, mass: 0.8, bounce: 0.10, cost: 20, color: '#facc15' },
  eggball:  { name: 'Telur', r: 13, mass: 1.0, bounce: 0.10, cost: 0, color: '#fff3c4', fragile: true },
};

// Disasters: quake, wind, TNT blast, gravity flip/low/high.
export const DISASTERS = {
  quake: { name: 'GEMPA', key: 'Space', desc: 'Guncang tanah 3 dtk' },
  wind:  { name: 'ANGIN', key: 'W', desc: 'Hembusan kencang' },
  blast: { name: 'LEDAKAN', key: 'E', desc: 'Ledakkan semua TNT' },
  gravity: { name: 'GRAVITASI', key: 'G', desc: 'Rendah → normal → tinggi' },
};
