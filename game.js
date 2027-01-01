const canvas = document.getElementById('battle-canvas');
const ctx = canvas.getContext('2d');

const SYMBOLS = [
  { id: 'knight', label: 'KNIGHT',   imgSrc: 'knight.png', hp: 95,  dmg: 20, range: 36, speed: 58, color: '#63b3ed' },
  { id: 'spear',  label: 'SPEARMAN', imgSrc: 'spear.png',  hp: 80,  dmg: 24, range: 48, speed: 54, color: '#68d391' },
  { id: 'shield', label: 'GUARDIAN', imgSrc: 'shield.png', hp: 170, dmg: 13, range: 32, speed: 42, color: '#f6ad55' },
  { id: 'coin',   label: 'TREASURY', imgSrc: 'Coin.png',   hp: 0,   dmg: 0,  range: 0,  speed: 0,  color: '#ffd700' }
];

const RELICS = [
  { name: '⚔️ Tempered Blades', desc: '+25% Army Attack Damage',       apply: s => s.dmgMult += 0.25 },
  { name: '🛡️ Royal Plate',     desc: '+30% Army Max Health',          apply: s => s.hpMult += 0.30 },
  { name: '🪙 Royal Caravan',   desc: '+10 Bonus Gold after each wave', apply: s => s.bonusGold += 10 },
  { name: '🎰 Master Lever',    desc: 'Reduce Spin Cost by 1 Gold',    apply: s => s.spinCost = Math.max(2, s.spinCost - 1) },
  { name: '🏰 Fortress Masons', desc: 'Restore +30 Castle Health now', apply: s => s.castleHp = Math.min(100, s.castleHp + 30) }
];

const IMAGES = {};
['bg.png', 'knight.png', 'spear.png', 'shield.png', 'enemy.png', 'Coin.png'].forEach(file => {
  const img = new Image();
  img.src = file;
  IMAGES[file] = img;
});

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
  // Zoom slightly into the character frame to crop transparent padding
  ctx.drawImage(img, col * fw + fw * 0.15, fh * 0.15, fw * 0.7, fh * 0.85, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
  ctx.restore();
}

const state = {
  castleHp: 100,
  gold: 30,
  spinCost: 5,
  wave: 1,
  maxWaves: 20,
  phase: 'PREP', // PREP | BATTLE | MODAL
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
  spawnTimer: 0.8,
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

function getPointerPos(e) {
  const rect = canvas.getBoundingClientRect();
  const cx = e.touches ? e.touches[0].clientX : e.clientX;
  const cy = e.touches ? e.touches[0].clientY : e.clientY;
  return { x: cx - rect.left, y: cy - rect.top };
}

function onDown(e) {
  if (state.phase === 'MODAL') return;
  const pos = getPointerPos(e);
  for (let i = state.units.length - 1; i >= 0; i--) {
    const u = state.units[i];
    if (Math.hypot(pos.x - u.x, pos.y - u.y) < 36) {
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

  const target = state.units.find(u => u !== dragged && Math.hypot(u.x - dragged.x, u.y - dragged.y) < 40);
  if (target) {
    fuseUnits(target, dragged);
    updateHUD();
  } else {
    dragged.x = Math.max(48, Math.min(state.width - 24, dragged.x));
    dragged.y = Math.max(state.height * 0.45, Math.min(state.height - 20, dragged.y));
  }
}

function fuseUnits(keeper, absorbed) {
  state.units = state.units.filter(u => u !== absorbed);
  keeper.level++;
  keeper.maxHp += Math.round(absorbed.maxHp * 0.85);
  keeper.hp = keeper.maxHp;
  keeper.dmg += Math.round(absorbed.dmg * 0.85);
  SoundFX.mergeUp();
  addParticles(keeper.x, keeper.y, '#ffd700', 22);
  addText(keeper.x, keeper.y - 34, `★ FUSED! LV.${keeper.level}`, '#ffd700');
}

canvas.addEventListener('mousedown', onDown);
canvas.addEventListener('mousemove', onMove);
window.addEventListener('mouseup', onUp);
canvas.addEventListener('touchstart', onDown, { passive: false });
canvas.addEventListener('touchmove', onMove, { passive: false });
window.addEventListener('touchend', onUp);
