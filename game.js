const canvas = document.getElementById('battle-canvas');
const ctx = canvas.getContext('2d');

const SYMBOLS = [
  { id: 'knight', icon: '⚔️', label: 'KNIGHT',  hp: 95,  dmg: 22, range: 32,  speed: 60, color: '#3182ce' },
  { id: 'archer', icon: '🏹', label: 'ARCHER',  hp: 58,  dmg: 18, range: 165, speed: 48, color: '#38a169' },
  { id: 'guard',  icon: '🛡️', label: 'PALADIN', hp: 175, dmg: 14, range: 30,  speed: 42, color: '#dd6b20' },
  { id: 'coin',   icon: '🪙', label: 'GOLD',    hp: 0,   dmg: 0,  range: 0,   speed: 0,  color: '#ffd700' }
];

const UPGRADES = [
  { name: '⚔️ Royal Greatsword', desc: '+30% Hero & Army Attack Damage', apply: s => { s.dmgMult += 0.30; s.hero.dmg = Math.round(s.hero.dmg * 1.3); } },
  { name: '🛡️ Golden Plate',     desc: '+35% Hero & Army Max Health',    apply: s => { s.hpMult += 0.35; s.hero.maxHp += 80; s.hero.hp = s.hero.maxHp; } },
  { name: '☄️ Dragon Fury',      desc: 'Fire Strike charges 45% faster', apply: s => s.meteorRate += 0.45 },
  { name: '🪙 Royal Treasury',   desc: '+12 Bonus Gold after every stage', apply: s => s.bonusGold += 12 },
  { name: '🏰 Fortress Masons',  desc: 'Restore +40 Castle Health now',  apply: s => s.castleHp = Math.min(100, s.castleHp + 40) }
];

const state = {
  screen: 'TITLE',
  castleHp: 100,
  gold: 45,
  spinCost: 5,
  stage: 1,
  maxStages: 30,
  spinning: false,
  grid: ['knight', 'archer', 'knight', 'guard', 'coin', 'archer', 'knight', 'guard', 'coin'],
  hero: { x: 115, y: 180, tx: 115, ty: 180, hp: 240, maxHp: 240, dmg: 34, range: 38, cd: 0 },
  units: [],
  enemies: [],
  projectiles: [],
  particles: [],
  texts: [],
  clouds: [{ x: 40, y: 24, s: 1 }, { x: 190, y: 16, s: 0.75 }, { x: 310, y: 30, s: 0.9 }],
  dmgMult: 1,
  hpMult: 1,
  bonusGold: 0,
  meteorCharge: 100,
  meteorRate: 1,
  spawnTimer: 1.4,
  enemiesLeft: 6,
  shake: 0,
  lastTime: 0,
  width: 360,
  height: 300,
  dragging: false
};

function resizeCanvas() {
  const rect = canvas.parentElement.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = rect.width * dpr;
  canvas.height = rect.height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  state.width = rect.width;
  state.height = rect.height;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

function handlePointer(e) {
  const rect = canvas.getBoundingClientRect();
  const clientX = e.touches ? e.touches[0].clientX : e.clientX;
  const clientY = e.touches ? e.touches[0].clientY : e.clientY;
  const px = clientX - rect.left;
  const py = clientY - rect.top;

  if (state.screen === 'TITLE') {
    SoundFX.init();
    startCampaign();
    return;
  }
  if (state.screen !== 'PLAYING') return;

  state.hero.tx = Math.max(48, Math.min(state.width - 20, px));
  state.hero.ty = Math.max(state.height * 0.36, Math.min(state.height - 16, py));
}

canvas.addEventListener('mousedown', e => { state.dragging = true; handlePointer(e); });
canvas.addEventListener('mousemove', e => { if (state.dragging) handlePointer(e); });
window.addEventListener('mouseup', () => { state.dragging = false; });
canvas.addEventListener('touchstart', e => { e.preventDefault(); state.dragging = true; handlePointer(e); }, { passive: false });
canvas.addEventListener('touchmove', e => { e.preventDefault(); if (state.dragging) handlePointer(e); }, { passive: false });
window.addEventListener('touchend', () => { state.dragging = false; });

const slotGrid = document.getElementById('slot-grid');
const spinBtn = document.getElementById('spin-btn');
const meteorBtn = document.getElementById('meteor-btn');
const soundBtn = document.getElementById('sound-btn');

soundBtn.addEventListener('click', () => {
  SoundFX.muted = !SoundFX.muted;
  soundBtn.textContent = SoundFX.muted ? '🔇' : '🔊';
});

function addText(x, y, text, color = '#fff') {
  state.texts.push({ x, y, text, color, life: 1.05 });
}

function addParticles(x, y, color, count = 8) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 40 + Math.random() * 95;
    state.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, color, life: 0.42 });
  }
}

function renderSlots(matched = []) {
  slotGrid.innerHTML = '';
  state.grid.forEach((id, idx) => {
    const sym = SYMBOLS.find(s => s.id === id);
    const cell = document.createElement('div');
    cell.className = 'slot-cell' + (matched.includes(idx) ? ' matched' : '');
    cell.innerHTML = `<div style="display:flex;flex-direction:column;align-items:center;line-height:1.1;">
      <span>${sym ? sym.icon : '⚔️'}</span>
      <span style="font-size:0.56rem;color:#d6c7b2;font-weight:700;margin-top:2px;">${sym ? sym.label : ''}</span>
    </div>`;
    slotGrid.appendChild(cell);
  });
}

function updateHUD() {
  document.getElementById('castle-hp').textContent = Math.max(0, Math.floor(state.castleHp));
  document.getElementById('wave-num').textContent = state.stage;
  document.getElementById('gold-count').textContent = state.gold;
  document.getElementById('spin-cost').textContent = state.spinCost;

  const active = state.screen === 'PLAYING';
  spinBtn.disabled = !active || state.spinning || state.gold < state.spinCost;
  const ready = state.meteorCharge >= 100;
  meteorBtn.disabled = !active || !ready;
  document.getElementById('meteor-sub').textContent = ready ? 'READY! TAP NOW' : `${Math.floor(state.meteorCharge)}%`;
}

function summonUnit(type, level = 1) {
  const base = SYMBOLS.find(s => s.id === type);
  if (!base || base.id === 'coin') return;

  const same = state.units.find(u => u.type === type && u.level === level && level < 3);
  if (same) {
    state.units = state.units.filter(u => u !== same);
    SoundFX.mergeUp();
    addParticles(same.x, same.y, '#ffd700', 18);
    addText(same.x, same.y - 26, '★ CHAMPION EVOLVED!', '#ffd700');
    summonUnit(type, level + 1);
    return;
  }

  const mult = Math.pow(1.9, level - 1);
  state.units.push({
    type, level,
    x: 52 + Math.random() * 25,
    y: state.height * 0.42 + Math.random() * (state.height * 0.45),
    hp: Math.round(base.hp * mult * state.hpMult),
    maxHp: Math.round(base.hp * mult * state.hpMult),
    dmg: Math.round(base.dmg * mult * state.dmgMult),
    range: base.range,
    speed: base.speed,
    color: base.color,
    cd: 0
  });
  addText(68, state.height * 0.48, `+1 ${base.label}`, '#90cdf4');
}
