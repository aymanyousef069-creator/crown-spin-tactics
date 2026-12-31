const canvas = document.getElementById('battle-canvas');
const ctx = canvas.getContext('2d');

const SYMBOLS = [
  { id: 'sword',  icon: '⚔️', label: 'SWORDSMAN', hp: 85,  dmg: 18, range: 30,  speed: 56, color: '#3182ce' },
  { id: 'bow',    icon: '🏹', label: 'ARCHER',    hp: 52,  dmg: 16, range: 155, speed: 46, color: '#38a169' },
  { id: 'shield', icon: '🛡️', label: 'GUARDIAN',  hp: 160, dmg: 11, range: 28,  speed: 38, color: '#dd6b20' },
  { id: 'coin',   icon: '🪙', label: 'GOLD',      hp: 0,   dmg: 0,  range: 0,   speed: 0,  color: '#ffd700' }
];

const RELICS = [
  { name: '⚔️ Forged Steel',   desc: '+25% Army Attack Damage',       apply: s => s.dmgMult += 0.25 },
  { name: '🛡️ Plate Armor',    desc: '+30% Army Max Health',          apply: s => s.hpMult += 0.30 },
  { name: '🪙 Royal Tax',      desc: '+10 Bonus Gold after each wave', apply: s => s.bonusGold += 10 },
  { name: '🎰 Golden Lever',   desc: 'Reduce Spin Cost by 1 Gold',    apply: s => s.spinCost = Math.max(2, s.spinCost - 1) },
  { name: '🏰 Stone Repair',   desc: 'Restore +30 Castle Health now', apply: s => s.castleHp = Math.min(100, s.castleHp + 30) }
];

const state = {
  castleHp: 100,
  gold: 30,
  spinCost: 5,
  wave: 1,
  status: 'PLAYING',
  spinning: false,
  grid: ['sword', 'bow', 'sword', 'shield', 'coin', 'bow', 'sword', 'shield', 'coin'],
  units: [],
  enemies: [],
  projectiles: [],
  particles: [],
  texts: [],
  dragUnit: null,
  dmgMult: 1,
  hpMult: 1,
  bonusGold: 0,
  spawnTimer: 1.2,
  enemiesLeft: 5,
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

// Pre-rendered High-Detail Pixel/Sprite Art Generator (Real Medieval Characters, no plain boxes)
const SPRITES = {};
function buildSprites() {
  const specs = {
    sword:  { helm: '#cbd5e0', plume: '#e53e3e', armor: '#2b6cb0', weapon: 'sword' },
    bow:    { helm: '#2f855a', plume: '#f6e05e', armor: '#276749', weapon: 'bow' },
    shield: { helm: '#d69e2e', plume: '#fff',    armor: '#c05621', weapon: 'shield' },
    champion:{ helm: '#ffd700', plume: '#e53e3e', armor: '#553c9a', weapon: 'greatsword' },
    goblin: { helm: '#22543d', plume: null,      armor: '#744210', weapon: 'club', enemy: true },
    boss:   { helm: '#742a2a', plume: '#ffd700', armor: '#1a202c', weapon: 'axe', enemy: true }
  };

  for (const [key, cfg] of Object.entries(specs)) {
    const off = document.createElement('canvas');
    off.width = 64;
    off.height = 64;
    const c = off.getContext('2d');

    // Cape
    c.fillStyle = cfg.enemy ? '#2d3748' : '#9b2c2c';
    c.beginPath();
    c.moveTo(26, 26); c.lineTo(cfg.enemy ? 48 : 14, 52); c.lineTo(34, 52);
    c.fill();

    // Boots & Legs
    c.fillStyle = '#1a202c';
    c.fillRect(24, 46, 6, 12);
    c.fillRect(34, 46, 6, 12);

    // Torso Armor with shading
    c.fillStyle = cfg.armor;
    c.beginPath();
    c.roundRect(22, 26, 20, 22, 5);
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.35)';
    c.lineWidth = 1.5;
    c.stroke();

    // Head & Face
    c.fillStyle = cfg.enemy ? '#48bb78' : '#fbd38d';
    c.beginPath();
    c.arc(32, 18, 8, 0, Math.PI * 2);
    c.fill();

    // Helmet & Visor
    c.fillStyle = cfg.helm;
    c.beginPath();
    c.arc(32, 16, 9, Math.PI, 0);
    c.fill();
    c.fillRect(23, 15, 18, 4);

    // Eyes
    c.fillStyle = cfg.enemy ? '#ff0000' : '#1a202c';
    c.fillRect(cfg.enemy ? 26 : 34, 18, 3, 3);

    // Plume / Horns
    if (cfg.plume) {
      c.fillStyle = cfg.plume;
      c.beginPath();
      c.ellipse(32, 7, 6, 3, 0, 0, Math.PI * 2);
      c.fill();
    }

    // Weapons
    if (cfg.weapon === 'sword' || cfg.weapon === 'greatsword') {
      c.fillStyle = '#edf2f7';
      c.beginPath();
      c.moveTo(44, 34); c.lineTo(58, 12); c.lineTo(60, 15); c.lineTo(46, 37);
      c.fill();
      c.fillStyle = '#ffd700';
      c.fillRect(41, 32, 8, 3);
    } else if (cfg.weapon === 'bow') {
      c.strokeStyle = '#d69e2e';
      c.lineWidth = 3;
      c.beginPath();
      c.arc(42, 32, 12, -1.2, 1.2);
      c.stroke();
    } else if (cfg.weapon === 'shield') {
      c.fillStyle = '#ecc94b';
      c.beginPath();
      c.roundRect(36, 26, 12, 18, 4);
      c.fill();
      c.strokeStyle = '#744210';
      c.lineWidth = 2;
      c.stroke();
    } else if (cfg.weapon === 'club' || cfg.weapon === 'axe') {
      c.strokeStyle = '#cbd5e0';
      c.lineWidth = 3.5;
      c.beginPath();
      c.moveTo(20, 36); c.lineTo(8, 16);
      c.stroke();
    }

    SPRITES[key] = off;
  }
}
buildSprites();

// Drag & Drop Absorption Mechanic (Like Slotbound!)
function getPointerPos(e) {
  const rect = canvas.getBoundingClientRect();
  const cx = e.touches ? e.touches[0].clientX : e.clientX;
  const cy = e.touches ? e.touches[0].clientY : e.clientY;
  return { x: cx - rect.left, y: cy - rect.top };
}

function onDown(e) {
  if (state.status !== 'PLAYING') return;
  const pos = getPointerPos(e);
  for (let i = state.units.length - 1; i >= 0; i--) {
    const u = state.units[i];
    if (Math.hypot(pos.x - u.x, pos.y - u.y) < 28) {
      state.dragUnit = u;
      u.origX = u.x;
      u.origY = u.y;
      break;
    }
  }
}

function onMove(e) {
  if (!state.dragUnit) return;
  e.preventDefault();
  const pos = getPointerPos(e);
  state.dragUnit.x = pos.x;
  state.dragUnit.y = pos.y;
}

function onUp() {
  if (!state.dragUnit) return;
  const dragged = state.dragUnit;
  state.dragUnit = null;

  // Check if dropped onto another unit to ABSORB & EVOLVE
  const target = state.units.find(u => u !== dragged && Math.hypot(u.x - dragged.x, u.y - dragged.y) < 34);
  if (target) {
    state.units = state.units.filter(u => u !== dragged);
    target.level++;
    target.isChampion = true;
    target.maxHp += Math.round(dragged.maxHp * 0.85);
    target.hp = target.maxHp;
    target.dmg += Math.round(dragged.dmg * 0.85);
    SoundFX.mergeUp();
    addParticles(target.x, target.y, '#ffd700', 22);
    addText(target.x, target.y - 28, `★ ABSORBED! LV.${target.level}`, '#ffd700');
  } else {
    dragged.x = Math.max(48, Math.min(state.width - 24, dragged.x));
    dragged.y = Math.max(state.height * 0.34, Math.min(state.height - 20, dragged.y));
  }
}

canvas.addEventListener('mousedown', onDown);
canvas.addEventListener('mousemove', onMove);
window.addEventListener('mouseup', onUp);
canvas.addEventListener('touchstart', onDown, { passive: false });
canvas.addEventListener('touchmove', onMove, { passive: false });
window.addEventListener('touchend', onUp);
