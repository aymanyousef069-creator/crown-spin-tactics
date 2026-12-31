const canvas = document.getElementById('battle-canvas');
const ctx = canvas.getContext('2d');

const SYMBOLS = [
  { id: 'sword',  icon: '⚔️', name: 'Knight',   hp: 65,  dmg: 16, range: 28,  speed: 55, color: '#4fd1c5' },
  { id: 'bow',    icon: '🏹', name: 'Ranger',   hp: 40,  dmg: 14, range: 145, speed: 44, color: '#68d391' },
  { id: 'shield', icon: '🛡️', name: 'Paladin',  hp: 130, dmg: 10, range: 26,  speed: 38, color: '#f6ad55' },
  { id: 'mage',   icon: '🔮', name: 'Warlock',  hp: 36,  dmg: 25, range: 130, speed: 40, color: '#b794f4' },
  { id: 'coin',   icon: '🪙', name: 'Treasury', hp: 0,   dmg: 0,  range: 0,   speed: 0,  color: '#ffd700' }
];

const RELIC_POOL = [
  { id: 'sharpen',  name: '⚔️ Tempered Steel', desc: '+25% All Unit Attack Damage',   apply: s => s.dmgMult += 0.25 },
  { id: 'armor',    name: '🛡️ Mithril Plate',  desc: '+30% All Unit Max Health',      apply: s => s.hpMult += 0.30 },
  { id: 'greed',    name: '🪙 Royal Tribute',  desc: '+8 Gold bonus after each wave', apply: s => s.bonusGold += 8 },
  { id: 'discount', name: '🎰 Master Gear',    desc: 'Reduce Spin Cost by 1 Gold',    apply: s => s.spinCost = Math.max(2, s.spinCost - 1) },
  { id: 'mend',     name: '🏰 Stone Masons',   desc: 'Repair +30 Castle Health now',  apply: s => s.castleHp = Math.min(100, s.castleHp + 30) }
];

const state = {
  castleHp: 100,
  gold: 35,
  spinCost: 5,
  wave: 1,
  phase: 'PREP',
  spinning: false,
  waveSettled: false,
  grid: ['sword', 'bow', 'sword', 'shield', 'coin', 'mage', 'bow', 'sword', 'shield'],
  locked: Array(9).fill(false),
  units: [],
  enemies: [],
  projectiles: [],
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
  state.floatingTexts.push({ x, y, text, color, life: 0.95 });
}

function spawnParticles(x, y, color, count = 8) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const spd = 35 + Math.random() * 85;
    state.particles.push({
      x, y,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd,
      color,
      life: 0.35 + Math.random() * 0.25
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
    if (state.locked[idx]) {
      cell.style.borderColor = '#63b3ed';
      cell.style.boxShadow = 'inset 0 0 10px rgba(99,179,237,0.6)';
    }
    cell.innerHTML = `<span>${sym ? sym.icon : '⚔️'}</span>` +
      (state.locked[idx] ? `<small style="font-size:0.65rem;color:#63b3ed;font-weight:bold;">LOCKED</small>` : '');
    cell.onclick = () => toggleLock(idx);
    slotGrid.appendChild(cell);
  });
}

function toggleLock(idx) {
  if (state.phase !== 'PREP' || state.spinning) return;
  if (!state.locked[idx]) {
    if (state.gold < 2) {
      addFloatingText(state.width / 2, state.height - 20, 'Need 2 Gold to Lock!', '#fc8181');
      return;
    }
    state.gold -= 2;
    state.locked[idx] = true;
    SoundFX.spinTick();
  } else {
    state.gold += 2;
    state.locked[idx] = false;
  }
  renderSlots();
  updateHUD();
}

function updateHUD() {
  document.getElementById('castle-hp').textContent = Math.max(0, Math.floor(state.castleHp));
  document.getElementById('wave-num').textContent = state.wave;
  document.getElementById('gold-count').textContent = state.gold;
  document.getElementById('spin-cost').textContent = state.spinCost;

  const isPrep = state.phase === 'PREP' && !state.spinning;
  spinBtn.disabled = !isPrep || state.gold < state.spinCost;
  battleBtn.disabled = !isPrep || state.units.length === 0;
  mergeBtn.disabled = !isPrep || !canMergeAny();
}

function spawnUnit(symId, level = 1) {
  const base = SYMBOLS.find(s => s.id === symId);
  if (!base || base.id === 'coin') return;
  const scale = Math.pow(1.9, level - 1);
  state.units.push({
    type: symId,
    level,
    x: 48 + Math.random() * 75,
    y: 55 + Math.random() * Math.max(90, state.height - 110),
    hp: Math.round(base.hp * scale * state.hpMult),
    maxHp: Math.round(base.hp * scale * state.hpMult),
    dmg: Math.round(base.dmg * scale * state.dmgMult),
    range: base.range,
    speed: base.speed,
    color: base.color,
    cooldown: 0,
    animOffset: Math.random() * 6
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
  if (state.phase !== 'PREP' || state.spinning) return;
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
    spawnParticles(95, state.height / 2, '#ffd700', 22);
    addFloatingText(95, state.height / 2 - 20, 'ARMY EVOLVED!', '#ffd700');
    updateHUD();
  }
});
