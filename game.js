const canvas = document.getElementById('battle-canvas');
const ctx = canvas.getContext('2d');

const SYMBOLS = [
  { id: 'sword',  icon: '⚔️', name: 'Swordsman', hp: 55,  dmg: 14, range: 28,  speed: 52, color: '#63b3ed' },
  { id: 'bow',    icon: '🏹', name: 'Archer',    hp: 36,  dmg: 12, range: 135, speed: 42, color: '#68d391' },
  { id: 'shield', icon: '🛡️', name: 'Guardian',  hp: 110, dmg: 8,  range: 26,  speed: 36, color: '#f6ad55' },
  { id: 'mage',   icon: '🔮', name: 'Arcanist',  hp: 32,  dmg: 22, range: 120, speed: 38, color: '#b794f4' },
  { id: 'coin',   icon: '🪙', name: 'Treasury',  hp: 0,   dmg: 0,  range: 0,   speed: 0,  color: '#ffd700' }
];

const RELIC_POOL = [
  { id: 'sharpen',  name: '⚔️ Whetstone',    desc: '+25% Unit Attack Damage',      apply: s => s.dmgMult += 0.25 },
  { id: 'armor',    name: '🛡️ Iron Plating', desc: '+30% Unit Max Health',        apply: s => s.hpMult += 0.30 },
  { id: 'greed',    name: '🪙 Royal Tax',    desc: '+6 Gold after every wave',    apply: s => s.bonusGold += 6 },
  { id: 'discount', name: '🎰 Lucky Lever',  desc: 'Reduce Spin Cost by 1 Gold',  apply: s => s.spinCost = Math.max(2, s.spinCost - 1) },
  { id: 'mend',     name: '🏰 Mason Guild',  desc: 'Repair +25 Castle HP now',    apply: s => s.castleHp = Math.min(100, s.castleHp + 25) }
];

const state = {
  castleHp: 100,
  gold: 30,
  spinCost: 5,
  wave: 1,
  phase: 'PREP',
  grid: Array(9).fill('sword'),
  units: [],
  enemies: [],
  particles: [],
  floatingTexts: [],
  relics: [],
  dmgMult: 1,
  hpMult: 1,
  bonusGold: 0,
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

function addFloatingText(x, y, text, color = '#fff') {
  state.floatingTexts.push({ x, y, text, color, life: 0.9 });
}

function spawnParticles(x, y, color, count = 8) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const spd = 30 + Math.random() * 80;
    state.particles.push({
      x, y,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd,
      color,
      life: 0.4 + Math.random() * 0.25
    });
  }
}
const slotGrid = document.getElementById('slot-grid');
const spinBtn = document.getElementById('spin-btn');
const mergeBtn = document.getElementById('merge-btn');
const battleBtn = document.getElementById('battle-btn');
const soundBtn = document.getElementById('sound-btn');

soundBtn.addEventListener('click', () => {
  SoundFX.muted = !SoundFX.muted;
  soundBtn.textContent = SoundFX.muted ? '🔇' : '🔊';
});

function renderSlots(matchedIndices = []) {
  slotGrid.innerHTML = '';
  state.grid.forEach((symId, idx) => {
    const sym = SYMBOLS.find(s => s.id === symId);
    const cell = document.createElement('div');
    cell.className = 'slot-cell' + (matchedIndices.includes(idx) ? ' matched' : '');
    cell.textContent = sym ? sym.icon : '⚔️';
    slotGrid.appendChild(cell);
  });
}

function updateHUD() {
  document.getElementById('castle-hp').textContent = Math.max(0, Math.floor(state.castleHp));
  document.getElementById('wave-num').textContent = state.wave;
  document.getElementById('gold-count').textContent = state.gold;
  document.getElementById('spin-cost').textContent = state.spinCost;

  const isPrep = state.phase === 'PREP';
  spinBtn.disabled = !isPrep || state.gold < state.spinCost;
  battleBtn.disabled = !isPrep || state.units.length === 0;
  mergeBtn.disabled = !isPrep || !canMergeAny();
}

function spawnUnit(symId, level = 1) {
  const base = SYMBOLS.find(s => s.id === symId);
  if (!base || base.id === 'coin') return;
  const scale = Math.pow(1.85, level - 1);
  state.units.push({
    type: symId,
    icon: base.icon,
    level,
    x: 45 + Math.random() * 65,
    y: 70 + Math.random() * Math.max(80, state.height - 140),
    hp: Math.round(base.hp * scale * state.hpMult),
    maxHp: Math.round(base.hp * scale * state.hpMult),
    dmg: Math.round(base.dmg * scale * state.dmgMult),
    range: base.range,
    speed: base.speed,
    color: base.color,
    cooldown: 0
  });
}

function canMergeAny() {
  const counts = {};
  for (const u of state.units) {
    const key = `${u.type}_${u.level}`;
    counts[key] = (counts[key] || 0) + 1;
    if (counts[key] >= 2 && u.level < 4) return true;
  }
  return false;
}

mergeBtn.addEventListener('click', () => {
  if (state.phase !== 'PREP') return;
  let merged = false;
  for (let lvl = 1; lvl < 4; lvl++) {
    for (const sym of SYMBOLS) {
      const group = state.units.filter(u => u.type === sym.id && u.level === lvl);
      while (group.length >= 2) {
        const u1 = group.pop();
        const u2 = group.pop();
        state.units = state.units.filter(u => u !== u1 && u !== u2);
        spawnUnit(sym.id, lvl + 1);
        merged = true;
      }
    }
  }
  if (merged) {
    SoundFX.mergeUp();
    spawnParticles(90, state.height / 2, '#ffd700', 18);
    addFloatingText(90, state.height / 2 - 20, 'UNITS EVOLVED!', '#ffd700');
    updateHUD();
  }
});

spinBtn.addEventListener('click', () => {
  if (state.phase === 'GAMEOVER') {
    resetGame();
    return;
  }
  if (state.phase !== 'PREP' || state.gold < state.spinCost) return;
  SoundFX.init();
  state.gold -= state.spinCost;
  updateHUD();

  const cells = document.querySelectorAll('.slot-cell');
  cells.forEach(c => c.classList.add('spinning'));

  let ticks = 0;
  const interval = setInterval(() => {
    SoundFX.spinTick();
    state.grid = state.grid.map(() => SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)].id);
    renderSlots();
    ticks++;
    if (ticks >= 8) {
      clearInterval(interval);
      evaluateSpin();
    }
  }, 65);
});

function evaluateSpin() {
  const lines = [
    [0,1,2], [3,4,5], [6,7,8],
    [0,3,6], [1,4,7], [2,5,8],
    [0,4,8], [2,4,6]
  ];
  let matched = new Set();
  let wins = [];

  for (const line of lines) {
    const [a, b, c] = line;
    if (state.grid[a] === state.grid[b] && state.grid[b] === state.grid[c]) {
      line.forEach(i => matched.add(i));
      wins.push(state.grid[a]);
    }
  }

  if (wins.length === 0 && state.wave === 1 && state.units.length === 0) {
    state.grid[3] = state.grid[4] = state.grid[5] = 'sword';
    [3,4,5].forEach(i => matched.add(i));
    wins.push('sword');
  }

  renderSlots([...matched]);

  if (wins.length > 0) {
    SoundFX.matchWin();
    wins.forEach(symId => {
      if (symId === 'coin') {
        state.gold += 12;
        addFloatingText(state.width / 2, state.height / 2, '+12 GOLD!', '#ffd700');
      } else {
        spawnUnit(symId, 1);
      }
    });
  }
  updateHUD();
}
