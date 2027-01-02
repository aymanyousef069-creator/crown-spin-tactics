const canvas = document.getElementById('battle-canvas');
const ctx = canvas.getContext('2d');

const SYMBOLS = [
  { id: 'knight', label: 'KNIGHT',   imgSrc: 'knight.png', hp: 110, dmg: 22, range: 42, speed: 24, color: '#63b3ed' },
  { id: 'spear',  label: 'SPEARMAN', imgSrc: 'spear.png',  hp: 95,  dmg: 26, range: 55, speed: 22, color: '#68d391' },
  { id: 'shield', label: 'GUARDIAN', imgSrc: 'shield.png', hp: 190, dmg: 15, range: 38, speed: 20, color: '#f6ad55' },
  { id: 'coin',   label: 'TREASURY', imgSrc: 'Coin.png',   hp: 0,   dmg: 0,  range: 0,  speed: 0,  color: '#ffd700' }
];

const MAGIC_CORES = [
  { id: 'ruby',    name: '🔴 Ruby of Valor',     cost: 15, desc: 'Boosts KNIGHT slot odds +35%',         apply: s => s.weights.knight += 3 },
  { id: 'emerald', name: '🟢 Emerald of Reach',  cost: 15, desc: 'Boosts SPEARMAN slot odds +35%',       apply: s => s.weights.spear += 3 },
  { id: 'amber',   name: '🟠 Amber of Aegis',    cost: 15, desc: 'Boosts GUARDIAN slot odds +35%',       apply: s => s.weights.shield += 3 },
  { id: 'topaz',   name: '🟡 Topaz of Fortune',  cost: 18, desc: 'Boosts TREASURY Gold odds & +5g payout',apply: s => { s.weights.coin += 3; s.coinBonus += 5; } },
  { id: 'prism',   name: '🟣 Prism Overdrive',   cost: 25, desc: 'All summoned units start at +1 Level!', apply: s => s.spawnLevelBonus += 1 }
];

const RELICS = [
  { name: '⚔️ Tempered Blades', desc: '+25% Army Attack Damage',       apply: s => s.dmgMult += 0.25 },
  { name: '🛡️ Royal Plate',     desc: '+30% Army Max Health',          apply: s => s.hpMult += 0.30 },
  { name: '🪙 Royal Caravan',   desc: '+10 Bonus Gold after each wave', apply: s => s.bonusGold += 10 },
  { name: '🎰 Master Lever',    desc: 'Reduce Spin Cost by 1 Gold',    apply: s => s.spinCost = Math.max(2, s.spinCost - 1) },
  { name: '🏰 Fortress Masons', desc: 'Restore +30 Castle Health now', apply: s => s.castleHp = Math.min(100, s.castleHp + 30) }
];

const IMAGES = {};
const SLOT_ICONS = {};
const ALL_FILES = ['bg.png', 'knight.png', 'spear.png', 'shield.png', 'enemy.png', 'enemy2.png', 'enemy3.png', 'Coin.png'];

ALL_FILES.forEach(file => {
  const img = new Image();
  img.onload = () => {
    if (['knight.png', 'spear.png', 'shield.png'].includes(file)) {
      const frames = Math.max(1, Math.round(img.naturalWidth / img.naturalHeight));
      const fw = img.naturalWidth / frames;
      const fh = img.naturalHeight;
      const off = document.createElement('canvas');
      off.width = 64;
      off.height = 64;
      const octx = off.getContext('2d');
      octx.imageSmoothingEnabled = false;
      octx.drawImage(img, fw * 0.2, fh * 0.25, fw * 0.6, fh * 0.72, 4, 2, 56, 60);
      SLOT_ICONS[file] = off.toDataURL();
      renderSlots();
    }
  };
  img.src = file;
  IMAGES[file] = img;
});

function drawCharacter(img, x, y, drawSize, flipX, frameIndex, attackAnim, tintFilter = 'none') {
  if (!img || !img.complete || img.naturalWidth === 0) return;
  const frames = img.naturalWidth > img.naturalHeight * 1.5
    ? Math.max(1, Math.round(img.naturalWidth / img.naturalHeight))
    : 1;
  const fw = img.naturalWidth / frames;
  const fh = img.naturalHeight;
  const col = frameIndex % frames;

  const lungeX = attackAnim > 0 ? (flipX ? -8 * attackAnim : 8 * attackAnim) : 0;

  ctx.save();
  ctx.translate(x + lungeX, y);
  if (flipX) ctx.scale(-1, 1);
  if (tintFilter !== 'none') ctx.filter = tintFilter;
  ctx.drawImage(img, col * fw, 0, fw, fh, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
  ctx.restore();
}

const state = {
  castleHp: 100,
  gold: 30,
  spinCost: 5,
  wave: 1,
  maxWaves: 20,
  phase: 'PREP',
  spinning: false,
  grid: ['knight', 'spear', 'knight', 'shield', 'coin', 'spear', 'knight', 'shield', 'coin'],
  weights: { knight: 3, spear: 3, shield: 3, coin: 3 },
  ownedCores: {},
  coinBonus: 0,
  spawnLevelBonus: 0,
  units: [],
  enemies: [],
  slashes: [],
  particles: [],
  texts: [],
  dragUnit: null,
  dmgMult: 1,
  hpMult: 1,
  bonusGold: 0,
  spawnTimer: 1.6,
  enemiesLeft: 3,
  shake: 0,
  lastTime: 0,
  animClock: 0,
  width: 360,
  height: 260
};

function rollWeightedSymbol() {
  const pool = [];
  for (const [id, w] of Object.entries(state.weights)) {
    for (let i = 0; i < w; i++) pool.push(id);
  }
  return pool[Math.floor(Math.random() * pool.length)];
}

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
    dragged.y = Math.max(state.height * 0.48, Math.min(state.height * 0.68, dragged.y));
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
const slotGrid = document.getElementById('slot-grid');
const spinBtn = document.getElementById('spin-btn');
const mergeBtn = document.getElementById('merge-btn');
const coresBtn = document.getElementById('cores-btn');
const fightBtn = document.getElementById('fight-btn');
const soundBtn = document.getElementById('sound-btn');
const coresModal = document.getElementById('cores-modal');

soundBtn.addEventListener('click', () => {
  SoundFX.muted = !SoundFX.muted;
  soundBtn.textContent = SoundFX.muted ? '🔇' : '🔊';
});

coresBtn.addEventListener('click', () => {
  if (state.phase === 'MODAL' || state.spinning) return;
  SoundFX.init();
  renderCoresShop();
  coresModal.classList.remove('hidden');
});

document.getElementById('close-cores-btn').addEventListener('click', () => {
  coresModal.classList.add('hidden');
  updateHUD();
});

function renderCoresShop() {
  const list = document.getElementById('cores-list');
  list.innerHTML = '';
  MAGIC_CORES.forEach(core => {
    const owned = state.ownedCores[core.id] || 0;
    const price = core.cost + owned * 5;
    const canBuy = state.gold >= price;

    const card = document.createElement('div');
    card.className = 'choice-card';
    card.style.display = 'flex';
    card.style.justifyContent = 'space-between';
    card.style.alignItems = 'center';
    card.style.opacity = canBuy ? '1' : '0.6';

    card.innerHTML = `<div style="text-align:left;">
      <strong style="color:#ffd700;font-size:0.9rem;">${core.name} <span style="color:#90cdf4;">(Lv.${owned})</span></strong><br>
      <small style="color:#e2d5c1;font-size:0.75rem;">${core.desc}</small>
    </div>
    <div style="background:${canBuy ? '#6b46c1' : '#4a5568'};padding:6px 10px;border-radius:8px;font-weight:900;color:#fff;font-size:0.8rem;white-space:nowrap;">
      🪙 ${price}g
    </div>`;

    if (canBuy) {
      card.onclick = () => {
        state.gold -= price;
        state.ownedCores[core.id] = owned + 1;
        core.apply(state);
        SoundFX.matchWin();
        updateHUD();
        renderCoresShop();
      };
    }
    list.appendChild(card);
  });
}

function addText(x, y, text, color = '#fff') {
  state.texts.push({ x, y, text, color, life: 1.0 });
}

function addSlash(x, y, color) {
  state.slashes.push({ x, y, color, life: 0.22 });
}

function addParticles(x, y, color, count = 8) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 40 + Math.random() * 90;
    state.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, color, life: 0.42 });
  }
}

function renderSlots(matched = []) {
  slotGrid.innerHTML = '';
  state.grid.forEach((id, idx) => {
    const sym = SYMBOLS.find(s => s.id === id);
    const cell = document.createElement('div');
    cell.className = 'slot-cell' + (matched.includes(idx) ? ' matched' : '');

    const iconSrc = SLOT_ICONS[sym.imgSrc] || sym.imgSrc;
    cell.innerHTML = `<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;width:100%;height:100%;">
      <img src="${iconSrc}" alt="${sym.label}" style="width:36px;height:36px;object-fit:contain;image-rendering:pixelated;" />
      <span style="font-size:0.52rem;color:#f6e05e;font-weight:800;margin-top:2px;">${sym.label}</span>
    </div>`;
    slotGrid.appendChild(cell);
  });
}

function updateHUD() {
  document.getElementById('castle-hp').textContent = Math.max(0, Math.floor(state.castleHp));
  document.getElementById('wave-num').textContent = state.wave;
  document.getElementById('gold-count').textContent = state.gold;
  document.getElementById('spin-cost').textContent = state.spinCost;

  const isPrep = state.phase === 'PREP';
  spinBtn.disabled = state.phase === 'MODAL' || state.spinning || state.gold < state.spinCost;
  mergeBtn.disabled = state.phase === 'MODAL' || state.spinning || state.units.length < 2;
  coresBtn.disabled = state.phase === 'MODAL' || state.spinning;
  fightBtn.disabled = !isPrep || state.spinning || state.units.length === 0;
}

function summonUnit(type, baseLevel = 1) {
  const base = SYMBOLS.find(s => s.id === type);
  if (!base || base.id === 'coin') return;
  const level = baseLevel + state.spawnLevelBonus;
  const mult = Math.pow(1.85, level - 1);
  const laneY = state.height * (0.49 + ((state.units.length % 3) * 0.05));
  state.units.push({
    type,
    imgSrc: base.imgSrc,
    level,
    x: 52 + (state.units.length % 3) * 18,
    y: Math.min(state.height * 0.65, laneY),
    hp: Math.round(base.hp * mult * state.hpMult),
    maxHp: Math.round(base.hp * mult * state.hpMult),
    dmg: Math.round(base.dmg * mult * state.dmgMult),
    range: base.range,
    speed: base.speed,
    color: base.color,
    cd: 0,
    atkAnim: 0
  });
  addText(68, state.height * 0.42, `+1 ${base.label}`, '#90cdf4');
}

mergeBtn.addEventListener('click', () => {
  if (state.phase === 'MODAL' || state.spinning || state.units.length < 2) return;
  SoundFX.init();
  state.units.sort((a, b) => b.level - a.level);
  while (state.units.length >= 2) {
    const weaker = state.units.pop();
    fuseUnits(state.units[0], weaker);
  }
  updateHUD();
});

fightBtn.addEventListener('click', () => {
  if (state.phase !== 'PREP' || state.spinning || state.units.length === 0) return;
  SoundFX.init();
  state.phase = 'BATTLE';
  const totalEnemies = state.wave === 1 ? 3 : 2 + state.wave * 2;
  state.enemiesLeft = totalEnemies - 2;
  spawnEnemy(0);
  spawnEnemy(1);
  state.spawnTimer = 1.4;
  addText(state.width * 0.5, state.height * 0.36, `WAVE ${state.wave} — CHARGE!`, '#ffd700');
  updateHUD();
});

spinBtn.addEventListener('click', () => {
  if (state.phase === 'MODAL' || state.spinning || state.gold < state.spinCost) return;
  SoundFX.init();
  state.spinning = true;
  state.gold -= state.spinCost;
  updateHUD();

  let ticks = 0;
  const timer = setInterval(() => {
    SoundFX.spinTick();
    state.grid = state.grid.map(() => rollWeightedSymbol());
    renderSlots();
    document.querySelectorAll('.slot-cell').forEach(c => c.classList.add('spinning'));
    ticks++;
    if (ticks >= 7) {
      clearInterval(timer);
      state.spinning = false;
      evaluateWheel();
    }
  }, 55);
});

function evaluateWheel() {
  const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  const matched = new Set();
  const wins = [];

  for (const l of lines) {
    if (state.grid[l[0]] === state.grid[l[1]] && state.grid[l[1]] === state.grid[l[2]]) {
      l.forEach(i => matched.add(i));
      wins.push(state.grid[l[0]]);
    }
  }

  if (wins.length > 0) {
    SoundFX.matchWin();
    wins.forEach(sym => {
      if (sym === 'coin') {
        const gain = 14 + state.coinBonus;
        state.gold += gain;
        addText(state.width * 0.5, state.height * 0.42, `TREASURY JACKPOT! +${gain}g`, '#ffd700');
      } else {
        summonUnit(sym, 2);
      }
    });
  } else {
    const counts = {};
    state.grid.forEach(id => counts[id] = (counts[id] || 0) + 1);
    const pair = Object.keys(counts).find(k => counts[k] >= 2);
    if (pair) {
      state.grid.forEach((id, i) => { if (id === pair) matched.add(i); });
      if (pair === 'coin') {
        const gain = 6 + Math.floor(state.coinBonus / 2);
        state.gold += gain;
        addText(state.width * 0.5, state.height * 0.44, `CARAVAN PAIR! +${gain}g`, '#ffd700');
      } else {
        summonUnit(pair, 1);
      }
    } else {
      matched.add(4);
      state.gold += 3;
      addText(state.width * 0.5, state.height * 0.44, '+3 GOLD', '#fbd38d');
    }
  }

  renderSlots([...matched]);
  updateHUD();
}

function spawnEnemy(forcedIndex = null) {
  const isBoss = state.enemiesLeft === 1 && state.wave % 5 === 0;
  const mult = Math.pow(1.20, state.wave - 1);
  const offset = state.enemies.length;
  const laneY = state.height * (0.48 + ((offset % 3) * 0.055));

  const variants = [
    { spr: 'enemy.png',  scale: 0.92, tint: 'hue-rotate(85deg) saturate(1.4)',  hp: 55,  dmg: 9,  range: 36, speed: 44 },
    { spr: 'enemy2.png', scale: 1.15, tint: 'none',                            hp: 80,  dmg: 11, range: 48, speed: 36 },
    { spr: 'enemy3.png', scale: 1.38, tint: 'hue-rotate(-35deg) saturate(1.6)', hp: 115, dmg: 14, range: 65, speed: 30 }
  ];

  const idx = forcedIndex !== null ? forcedIndex : (state.enemiesLeft + offset);
  const v = variants[idx % variants.length];

  state.enemies.push({
    isBoss,
    spr: isBoss ? 'enemy2.png' : v.spr,
    scaleMult: isBoss ? 1.65 : v.scale,
    tintFilter: isBoss ? 'hue-rotate(-45deg) saturate(2)' : v.tint,
    x: state.width * 0.60,
    y: Math.min(state.height * 0.65, laneY),
    hp: Math.round((isBoss ? 300 : v.hp) * mult),
    maxHp: Math.round((isBoss ? 300 : v.hp) * mult),
    dmg: Math.round((isBoss ? 20 : v.dmg) * mult),
    range: isBoss ? 44 : v.range,
    speed: isBoss ? 26 : v.speed,
    cd: 0,
    atkAnim: 0
  });
}

function openStageModal(isVictory, waveReward = 0) {
  const modal = document.getElementById('reward-modal');
  const title = document.getElementById('modal-title');
  const desc = document.getElementById('modal-desc');
  const box = document.getElementById('reward-choices');
  box.innerHTML = '';

  if (!isVictory) {
    title.textContent = 'CASTLE FALLEN';
    desc.textContent = `Your vanguard defended the realm up to Wave ${state.wave} of ${state.maxWaves}!`;
    const btn = document.createElement('div');
    btn.className = 'choice-card';
    btn.style.textAlign = 'center';
    btn.innerHTML = `<strong style="color:#ffd700;font-size:1.1rem;">⚔️ PLAY AGAIN</strong>`;
    btn.onclick = () => { modal.classList.add('hidden'); resetCampaign(); };
    box.appendChild(btn);
    modal.classList.remove('hidden');
    return;
  }

  if (state.wave >= state.maxWaves) {
    title.textContent = '👑 REALM CONQUERED!';
    desc.textContent = 'You defeated all 20 waves and saved the kingdom!';
    const btn = document.createElement('div');
    btn.className = 'choice-card';
    btn.style.textAlign = 'center';
    btn.innerHTML = `<strong style="color:#ffd700;font-size:1.1rem;">🏆 NEW CAMPAIGN</strong>`;
    btn.onclick = () => { modal.classList.add('hidden'); resetCampaign(); };
    box.appendChild(btn);
    modal.classList.remove('hidden');
    return;
  }

  title.textContent = `WAVE ${state.wave} VICTORY! (+${waveReward}g)`;
  desc.textContent = 'Choose a royal relic before preparing for the next wave:';
  [...RELICS].sort(() => 0.5 - Math.random()).slice(0, 3).forEach(rel => {
    const c = document.createElement('div');
    c.className = 'choice-card';
    c.innerHTML = `<strong style="color:#ffd700">${rel.name}</strong><br><small style="color:#e2d5c1">${rel.desc}</small>`;
    c.onclick = () => {
      rel.apply(state);
      state.wave++;
      state.phase = 'PREP';
      state.units.forEach((u, idx) => {
        u.x = 52 + (idx % 3) * 18;
        u.y = Math.min(state.height * 0.65, state.height * (0.49 + ((idx % 3) * 0.05)));
        u.hp = Math.min(u.maxHp, u.hp + Math.round(u.maxHp * 0.45));
      });
      modal.classList.add('hidden');
      updateHUD();
    };
    box.appendChild(c);
  });
  modal.classList.remove('hidden');
}

function resetCampaign() {
  state.castleHp = 100;
  state.gold = 30;
  state.spinCost = 5;
  state.wave = 1;
  state.phase = 'PREP';
  state.spinning = false;
  state.weights = { knight: 3, spear: 3, shield: 3, coin: 3 };
  state.ownedCores = {};
  state.coinBonus = 0;
  state.spawnLevelBonus = 0;
  state.units = [];
  state.enemies = [];
  state.slashes = [];
  state.particles = [];
  state.texts = [];
  state.dmgMult = 1;
  state.hpMult = 1;
  state.bonusGold = 0;
  state.shake = 0;
  summonUnit('knight', 1);
  summonUnit('spear', 1);
  renderSlots();
  updateHUD();
}

function update(dt) {
  state.animClock += dt * 7;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);
  state.slashes.forEach(s => s.life -= dt);
  state.slashes = state.slashes.filter(s => s.life > 0);
  state.particles.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; });
  state.particles = state.particles.filter(p => p.life > 0);
  state.texts.forEach(t => { t.y -= 26 * dt; t.life -= dt; });
  state.texts = state.texts.filter(t => t.life > 0);

  if (state.phase !== 'BATTLE') return;

  if (state.enemiesLeft > 0) {
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnEnemy(2);
      state.enemiesLeft--;
      state.spawnTimer = Math.max(1.0, 1.6 - state.wave * 0.05);
    }
  }

  for (const u of state.units) {
    u.atkAnim = Math.max(0, u.atkAnim - dt * 4);
    if (u === state.dragUnit) continue;
    u.cd = Math.max(0, u.cd - dt);
    let target = null, dist = Infinity;
    for (const e of state.enemies) {
      const d = Math.hypot(e.x - u.x, e.y - u.y);
      if (d < dist) { dist = d; target = e; }
    }
    if (target) {
      if (dist > u.range) {
        const a = Math.atan2(target.y - u.y, target.x - u.x);
        u.x += Math.cos(a) * u.speed * dt;
        u.y += Math.sin(a) * u.speed * dt;
      } else if (u.cd <= 0) {
        u.cd = 0.85;
        u.atkAnim = 1.0;
        target.hp -= u.dmg;
        SoundFX.swordHit();
        addSlash(target.x - 10, target.y, u.color);
        addParticles(target.x, target.y - 6, u.color, 7);
        addText(target.x, target.y - 30, `-${u.dmg}`, '#fff');
      }
    }
  }

  for (const e of state.enemies) {
    e.atkAnim = Math.max(0, e.atkAnim - dt * 4);
    e.cd = Math.max(0, e.cd - dt);
    let target = null, dist = Infinity;
    for (const u of state.units) {
      if (u === state.dragUnit) continue;
      const d = Math.hypot(u.x - e.x, u.y - e.y);
      if (d < dist) { dist = d; target = u; }
    }
    if (target && dist <= e.range + 50) {
      if (dist > e.range) {
        const a = Math.atan2(target.y - e.y, target.x - e.x);
        e.x += Math.cos(a) * e.speed * dt;
        e.y += Math.sin(a) * e.speed * dt;
      } else if (e.cd <= 0) {
        e.cd = 1.0;
        e.atkAnim = 1.0;
        target.hp -= e.dmg;
        addSlash(target.x + 10, target.y, '#fc8181');
        addParticles(target.x, target.y - 6, '#fc8181', 5);
      }
    } else {
      e.x -= e.speed * dt;
      if (e.x <= 24) {
        state.castleHp -= e.dmg;
        state.shake = 6;
        SoundFX.castleHit();
        addText(44, e.y - 15, `-${e.dmg} CASTLE`, '#ff4d4d');
        e.hp = 0;
        updateHUD();
      }
    }
  }

  state.units = state.units.filter(u => u.hp > 0);
  state.enemies = state.enemies.filter(e => e.hp > 0);

  if (state.castleHp <= 0) {
    state.castleHp = 0;
    state.phase = 'MODAL';
    state.shake = 0;
    updateHUD();
    openStageModal(false);
  } else if (state.enemiesLeft === 0 && state.enemies.length === 0) {
    state.phase = 'MODAL';
    SoundFX.waveWin();
    const reward = 15 + state.wave * 2 + state.bonusGold;
    state.gold += reward;
    updateHUD();
    openStageModal(true, reward);
  }
}

function draw() {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (state.shake > 0) ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);

  const bg = IMAGES['bg.png'];
  if (bg && bg.complete && bg.naturalWidth > 0) {
    ctx.drawImage(bg, 0, 0, state.width, state.height);
  } else {
    ctx.fillStyle = '#1b2218';
    ctx.fillRect(0, 0, state.width, state.height);
  }

  const actors = [
    ...state.units.map(u => ({ ...u, isEnemy: false })),
    ...state.enemies.map(e => ({ ...e, isEnemy: true }))
  ].sort((a, b) => a.y - b.y);

  const frameIdx = Math.floor(state.animClock);

  for (const a of actors) {
    const sc = a.isEnemy ? (a.scaleMult || 1.15) : (1.15 + (a.level - 1) * 0.16);
    const drawSize = 84 * sc;

    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath(); ctx.ellipse(a.x, a.y + drawSize * 0.34, drawSize * 0.24, 5, 0, 0, Math.PI * 2); ctx.fill();

    if (!a.isEnemy && state.dragUnit && state.dragUnit !== a && Math.hypot(a.x - state.dragUnit.x, a.y - state.dragUnit.y) < 40) {
      ctx.strokeStyle = '#ffd700';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(a.x, a.y, drawSize * 0.38, 0, Math.PI * 2); ctx.stroke();
    }

    const spr = a.isEnemy ? IMAGES[a.spr || 'enemy.png'] : IMAGES[a.imgSrc];
    drawCharacter(spr, a.x, a.y - drawSize * 0.1, drawSize, a.isEnemy, frameIdx, a.atkAnim, a.tintFilter || 'none');

    const barY = a.y - drawSize * 0.44;
    if (!a.isEnemy && a.level > 1) {
      ctx.fillStyle = '#ffd700';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`LV.${a.level}`, a.x, barY - 4);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillRect(a.x - 16, barY, 32, 4);
    ctx.fillStyle = a.isEnemy ? '#f56565' : '#48bb78';
    ctx.fillRect(a.x - 16, barY, 32 * Math.max(0, a.hp / a.maxHp), 4);
  }

  for (const s of state.slashes) {
    ctx.save();
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 3;
    ctx.globalAlpha = s.life * 4;
    ctx.beginPath();
    ctx.arc(s.x, s.y - 8, 18, -0.8, 0.8);
    ctx.stroke();
    ctx.restore();
  }

  for (const p of state.particles) {
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Math.max(0, p.life * 2.2);
    ctx.fillRect(p.x, p.y, 4, 4);
  }
  ctx.globalAlpha = 1;

  for (const t of state.texts) {
    ctx.fillStyle = t.color;
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(t.text, t.x, t.y);
  }

  ctx.restore();
}

function loop(ts) {
  const dt = Math.min(0.05, (ts - state.lastTime) / 1000 || 0.016);
  state.lastTime = ts;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

resetCampaign();
requestAnimationFrame(loop);
