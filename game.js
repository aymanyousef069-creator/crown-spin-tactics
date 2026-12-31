const canvas = document.getElementById('battle-canvas');
const ctx = canvas.getContext('2d');

const SYMBOLS = [
  { id: 'knight', icon: '⚔️', hp: 75,  dmg: 18, range: 28,  speed: 55, color: '#3182ce' },
  { id: 'archer', icon: '🏹', hp: 45,  dmg: 15, range: 155, speed: 42, color: '#38a169' },
  { id: 'guard',  icon: '🛡️', hp: 150, dmg: 11, range: 26,  speed: 36, color: '#dd6b20' },
  { id: 'coin',   icon: '🪙', hp: 0,   dmg: 0,  range: 0,   speed: 0,  color: '#ffd700' }
];

const UPGRADES = [
  { name: '⚔️ Sharp Blades', desc: '+30% Army Attack Damage',   apply: s => s.dmgMult += 0.30 },
  { name: '🛡️ Heavy Armor',  desc: '+35% Army Max Health',      apply: s => s.hpMult += 0.35 },
  { name: '☄️ Arcane Core',  desc: 'Fire Strike recharges 40% faster', apply: s => s.meteorRate += 0.4 },
  { name: '🏰 Royal Masons', desc: 'Restore +35 Castle Health', apply: s => s.castleHp = Math.min(100, s.castleHp + 35) }
];

const state = {
  castleHp: 100,
  gold: 40,
  spinCost: 5,
  stage: 1,
  maxStages: 10,
  status: 'PLAYING',
  spinning: false,
  grid: ['knight', 'archer', 'knight', 'guard', 'coin', 'archer', 'knight', 'guard', 'coin'],
  units: [],
  enemies: [],
  projectiles: [],
  particles: [],
  texts: [],
  dmgMult: 1,
  hpMult: 1,
  meteorCharge: 100,
  meteorRate: 1,
  spawnTimer: 1.5,
  enemiesLeftToSpawn: 5,
  shake: 0,
  lastTime: 0,
  width: 360,
  height: 300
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

const slotGrid = document.getElementById('slot-grid');
const spinBtn = document.getElementById('spin-btn');
const meteorBtn = document.getElementById('meteor-btn');
const soundBtn = document.getElementById('sound-btn');

soundBtn.addEventListener('click', () => {
  SoundFX.muted = !SoundFX.muted;
  soundBtn.textContent = SoundFX.muted ? '🔇' : '🔊';
});

function addText(x, y, text, color = '#fff') {
  state.texts.push({ x, y, text, color, life: 0.95 });
}

function addParticles(x, y, color, count = 8) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 40 + Math.random() * 90;
    state.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, color, life: 0.4 });
  }
}

function renderSlots(matched = []) {
  slotGrid.innerHTML = '';
  state.grid.forEach((id, idx) => {
    const sym = SYMBOLS.find(s => s.id === id);
    const cell = document.createElement('div');
    cell.className = 'slot-cell' + (matched.includes(idx) ? ' matched' : '');
    cell.textContent = sym ? sym.icon : '⚔️';
    slotGrid.appendChild(cell);
  });
}

function updateHUD() {
  document.getElementById('castle-hp').textContent = Math.max(0, Math.floor(state.castleHp));
  document.getElementById('wave-num').textContent = state.stage;
  document.getElementById('gold-count').textContent = state.gold;
  document.getElementById('spin-cost').textContent = state.spinCost;

  spinBtn.disabled = state.status !== 'PLAYING' || state.spinning || state.gold < state.spinCost;
  const ready = state.meteorCharge >= 100;
  meteorBtn.disabled = state.status !== 'PLAYING' || !ready;
  document.getElementById('meteor-sub').textContent = ready ? 'READY! TAP NOW' : `${Math.floor(state.meteorCharge)}%`;
}

function summonUnit(type, level = 1) {
  const base = SYMBOLS.find(s => s.id === type);
  if (!base || base.id === 'coin') return;

  // Auto-merge if 2 identical units of same level exist
  const same = state.units.find(u => u.type === type && u.level === level && level < 3);
  if (same) {
    state.units = state.units.filter(u => u !== same);
    SoundFX.mergeUp();
    addParticles(same.x, same.y, '#ffd700', 16);
    addText(same.x, same.y - 22, 'CHAMPION EVOLVED!', '#ffd700');
    summonUnit(type, level + 1);
    return;
  }

  const mult = Math.pow(1.9, level - 1);
  state.units.push({
    type, level,
    x: 46 + Math.random() * 25,
    y: state.height * 0.42 + Math.random() * (state.height * 0.46),
    hp: Math.round(base.hp * mult * state.hpMult),
    maxHp: Math.round(base.hp * mult * state.hpMult),
    dmg: Math.round(base.dmg * mult * state.dmgMult),
    range: base.range,
    speed: base.speed,
    color: base.color,
    cd: 0
  });
}
