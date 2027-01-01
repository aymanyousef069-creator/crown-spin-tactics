const canvas = document.getElementById('battle-canvas');
const ctx = canvas.getContext('2d');

const SYMBOLS = [
  { id: 'knight', label: 'KNIGHT',   imgSrc: 'knight.png', hp: 90,  dmg: 19, range: 34, speed: 56, color: '#63b3ed' },
  { id: 'spear',  label: 'SPEARMAN', imgSrc: 'spear.png',  hp: 75,  dmg: 23, range: 46, speed: 52, color: '#68d391' },
  { id: 'shield', label: 'GUARDIAN', imgSrc: 'shield.png', hp: 165, dmg: 12, range: 30, speed: 40, color: '#f6ad55' },
  { id: 'coin',   label: 'TREASURY', imgSrc: 'Coin.png',   hp: 0,   dmg: 0,  range: 0,  speed: 0,  color: '#ffd700' }
];

const RELICS = [
  { name: '⚔️ Tempered Blades',  desc: '+25% Army Attack Damage',       apply: s => s.dmgMult += 0.25 },
  { name: '🛡️ Royal Plate',      desc: '+30% Army Max Health',          apply: s => s.hpMult += 0.30 },
  { name: '🪙 Royal Caravan',    desc: '+10 Bonus Gold after each wave', apply: s => s.bonusGold += 10 },
  { name: '🎰 Master Lever',     desc: 'Reduce Spin Cost by 1 Gold',    apply: s => s.spinCost = Math.max(2, s.spinCost - 1) },
  { name: '🏰 Fortress Masons',  desc: 'Restore +30 Castle Health now', apply: s => s.castleHp = Math.min(100, s.castleHp + 30) }
];

// Load Real CraftPix PNG Assets
const IMAGES = {};
['bg.png', 'knight.png', 'spear.png', 'shield.png', 'enemy.png', 'Coin.png'].forEach(file => {
  const img = new Image();
  img.src = file;
  IMAGES[file] = img;
});

// Helper to draw either a single PNG icon or the first frame of a horizontal Sprite Sheet
function drawSpriteFrame(img, x, y, drawSize, flipX = false, frameIndex = 0) {
  if (!img || !img.complete || img.naturalWidth === 0) return;
  const frames = img.naturalWidth > img.naturalHeight * 1.5
    ? Math.max(1, Math.round(img.naturalWidth / img.naturalHeight))
    : 1;
  const fw = img.naturalWidth / frames;
  const fh = img.naturalHeight;
  const col = frameIndex % frames;

  ctx.save();
  ctx.translate(x, y);
  if (flipX) ctx.scale(-1, 1);
  ctx.drawImage(img, col * fw, 0, fw, fh, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
  ctx.restore();
}

const state = {
  castleHp: 100,
  gold: 30,
  spinCost: 5,
  wave: 1,
  status: 'PLAYING',
  spinning: false,
  grid: ['knight', 'spear', 'knight', 'shield', 'coin', 'spear', 'knight', 'shield', 'coin'],
  units: [],
  enemies: [],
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
  animClock: 0,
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

const titleScreen = document.getElementById('title-screen');
document.getElementById('start-btn').addEventListener('click', () => {
  SoundFX.init();
  titleScreen.classList.add('hidden');
});
document.getElementById('help-btn').addEventListener('click', () => {
  titleScreen.classList.remove('hidden');
});

// Drag & Drop Absorption Mechanic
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
    if (Math.hypot(pos.x - u.x, pos.y - u.y) < 34) {
      state.dragUnit = u;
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

  const target = state.units.find(u => u !== dragged && Math.hypot(u.x - dragged.x, u.y - dragged.y) < 38);
  if (target) {
    state.units = state.units.filter(u => u !== dragged);
    target.level++;
    target.maxHp += Math.round(dragged.maxHp * 0.85);
    target.hp = target.maxHp;
    target.dmg += Math.round(dragged.dmg * 0.85);
    SoundFX.mergeUp();
    addParticles(target.x, target.y, '#ffd700', 22);
    addText(target.x, target.y - 32, `★ ABSORBED! LV.${target.level}`, '#ffd700');
  } else {
    dragged.x = Math.max(48, Math.min(state.width - 24, dragged.x));
    dragged.y = Math.max(state.height * 0.45, Math.min(state.height - 20, dragged.y));
  }
}

canvas.addEventListener('mousedown', onDown);
canvas.addEventListener('mousemove', onMove);
window.addEventListener('mouseup', onUp);
canvas.addEventListener('touchstart', onDown, { passive: false });
canvas.addEventListener('touchmove', onMove, { passive: false });
window.addEventListener('touchend', onUp);
