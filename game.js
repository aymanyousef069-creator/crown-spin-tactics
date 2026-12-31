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
