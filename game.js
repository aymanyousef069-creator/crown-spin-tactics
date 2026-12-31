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
