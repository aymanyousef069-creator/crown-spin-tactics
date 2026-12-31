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
const slotGrid = document.getElementById('slot-grid');
const spinBtn = document.getElementById('spin-btn');
const soundBtn = document.getElementById('sound-btn');

soundBtn.addEventListener('click', () => {
  SoundFX.muted = !SoundFX.muted;
  soundBtn.textContent = SoundFX.muted ? '🔇' : '🔊';
});

function addText(x, y, text, color = '#fff') {
  state.texts.push({ x, y, text, color, life: 1.0 });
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
    cell.innerHTML = `<div style="display:flex;flex-direction:column;align-items:center;line-height:1;">
      <span>${sym.icon}</span>
      <span style="font-size:0.55rem;color:#e2d5c1;font-weight:800;margin-top:2px;">${sym.label}</span>
    </div>`;
    slotGrid.appendChild(cell);
  });
}

function updateHUD() {
  document.getElementById('castle-hp').textContent = Math.max(0, Math.floor(state.castleHp));
  document.getElementById('wave-num').textContent = state.wave;
  document.getElementById('gold-count').textContent = state.gold;
  document.getElementById('spin-cost').textContent = state.spinCost;
  spinBtn.disabled = state.status !== 'PLAYING' || state.spinning || state.gold < state.spinCost;
}

function summonUnit(type, level = 1) {
  const base = SYMBOLS.find(s => s.id === type);
  if (!base || base.id === 'coin') return;
  const mult = Math.pow(1.85, level - 1);
  state.units.push({
    type,
    level,
    isChampion: level >= 2,
    x: 52 + Math.random() * 26,
    y: state.height * 0.36 + Math.random() * (state.height * 0.50),
    hp: Math.round(base.hp * mult * state.hpMult),
    maxHp: Math.round(base.hp * mult * state.hpMult),
    dmg: Math.round(base.dmg * mult * state.dmgMult),
    range: base.range,
    speed: base.speed,
    color: base.color,
    cd: 0
  });
  addText(66, state.height * 0.45, `+1 ${base.label}`, '#90cdf4');
}

spinBtn.addEventListener('click', () => {
  if (state.status !== 'PLAYING' || state.spinning || state.gold < state.spinCost) return;
  SoundFX.init();
  state.spinning = true;
  state.gold -= state.spinCost;
  updateHUD();

  let ticks = 0;
  const timer = setInterval(() => {
    SoundFX.spinTick();
    state.grid = state.grid.map(() => SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)].id);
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
        state.gold += 14;
        addText(state.width * 0.5, state.height * 0.45, '3x COINS! +14 GOLD', '#ffd700');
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
        state.gold += 6;
        addText(state.width * 0.5, state.height * 0.5, 'PAIR COINS! +6 GOLD', '#ffd700');
      } else {
        summonUnit(pair, 1);
      }
    } else {
      matched.add(4);
      state.gold += 3;
      addText(state.width * 0.5, state.height * 0.5, '+3 GOLD', '#fbd38d');
    }
  }

  renderSlots([...matched]);
  updateHUD();
}

function spawnEnemy() {
  const isBoss = state.enemiesLeft === 1 && state.wave % 3 === 0;
  const mult = Math.pow(1.22, state.wave - 1);
  state.enemies.push({
    isBoss,
    x: state.width + 25,
    y: state.height * 0.36 + Math.random() * (state.height * 0.50),
    hp: Math.round((isBoss ? 280 : 54) * mult),
    maxHp: Math.round((isBoss ? 280 : 54) * mult),
    dmg: Math.round((isBoss ? 22 : 10) * mult),
    range: isBoss ? 36 : 28,
    speed: isBoss ? 24 : 36 + Math.min(18, state.wave * 2),
    cd: 0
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
    desc.textContent = `Your vanguard held until Wave ${state.wave}!`;
    const btn = document.createElement('div');
    btn.className = 'choice-card';
    btn.style.textAlign = 'center';
    btn.innerHTML = `<strong style="color:#ffd700;font-size:1.1rem;">⚔️ PLAY AGAIN</strong>`;
    btn.onclick = () => { modal.classList.add('hidden'); resetCampaign(); };
    box.appendChild(btn);
    modal.classList.remove('hidden');
    return;
  }

  title.textContent = `WAVE ${state.wave} VICTORY! (+${waveReward}g)`;
  desc.textContent = 'Select a relic to start the next wave:';
  [...RELICS].sort(() => 0.5 - Math.random()).slice(0, 3).forEach(rel => {
    const c = document.createElement('div');
    c.className = 'choice-card';
    c.innerHTML = `<strong style="color:#ffd700">${rel.name}</strong><br><small style="color:#e2d5c1">${rel.desc}</small>`;
    c.onclick = () => {
      rel.apply(state);
      state.wave++;
      state.enemiesLeft = 5 + state.wave * 2;
      state.spawnTimer = 1.2;
      // Regroup surviving units neatly near castle for the new wave
      state.units.forEach((u, idx) => {
        u.x = 54 + (idx % 3) * 24;
        u.hp = Math.min(u.maxHp, u.hp + Math.round(u.maxHp * 0.4));
      });
      state.status = 'PLAYING';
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
  state.status = 'PLAYING';
  state.spinning = false;
  state.units = [];
  state.enemies = [];
  state.projectiles = [];
  state.particles = [];
  state.texts = [];
  state.dmgMult = 1;
  state.hpMult = 1;
  state.bonusGold = 0;
  state.enemiesLeft = 5;
  state.spawnTimer = 1.0;
  state.shake = 0;
  summonUnit('sword', 1);
  summonUnit('bow', 1);
  renderSlots();
  updateHUD();
}

function update(dt) {
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);
  state.particles.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; });
  state.particles = state.particles.filter(p => p.life > 0);
  state.texts.forEach(t => { t.y -= 26 * dt; t.life -= dt; });
  state.texts = state.texts.filter(t => t.life > 0);

  state.projectiles.forEach(pr => {
    const a = Math.atan2(pr.ty - pr.y, pr.tx - pr.x);
    pr.x += Math.cos(a) * 350 * dt;
    pr.y += Math.sin(a) * 350 * dt;
    if (Math.hypot(pr.tx - pr.x, pr.ty - pr.y) < 12) pr.done = true;
  });
  state.projectiles = state.projectiles.filter(pr => !pr.done);

  if (state.status !== 'PLAYING') return;

  if (state.enemiesLeft > 0) {
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnEnemy();
      state.enemiesLeft--;
      state.spawnTimer = Math.max(1.0, 2.4 - state.wave * 0.1);
    }
  }

  for (const u of state.units) {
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
        target.hp -= u.dmg;
        SoundFX.swordHit();
        if (u.type === 'bow') state.projectiles.push({ x: u.x, y: u.y - 6, tx: target.x, ty: target.y - 6 });
        addParticles(target.x, target.y - 8, u.color, 6);
        addText(target.x, target.y - 26, `-${u.dmg}`, '#fff');
      }
    }
  }

  for (const e of state.enemies) {
    e.cd = Math.max(0, e.cd - dt);
    let target = null, dist = Infinity;
    for (const u of state.units) {
      if (u === state.dragUnit) continue;
      const d = Math.hypot(u.x - e.x, u.y - e.y);
      if (d < dist) { dist = d; target = u; }
    }
    if (target && dist <= e.range + 45) {
      if (dist > e.range) {
        const a = Math.atan2(target.y - e.y, target.x - e.x);
        e.x += Math.cos(a) * e.speed * dt;
        e.y += Math.sin(a) * e.speed * dt;
      } else if (e.cd <= 0) {
        e.cd = 1.0;
        target.hp -= e.dmg;
        addParticles(target.x, target.y - 8, '#fc8181', 5);
      }
    } else {
      e.x -= e.speed * dt;
      if (e.x <= 44) {
        state.castleHp -= e.dmg;
        state.shake = 6;
        SoundFX.castleHit();
        addText(54, e.y - 15, `-${e.dmg} WALL`, '#ff4d4d');
        e.hp = 0;
        updateHUD();
      }
    }
  }

  state.units = state.units.filter(u => u.hp > 0);
  state.enemies = state.enemies.filter(e => e.hp > 0);

  if (state.castleHp <= 0) {
    state.castleHp = 0;
    state.status = 'MODAL';
    state.shake = 0;
    updateHUD();
    openStageModal(false);
  } else if (state.enemiesLeft === 0 && state.enemies.length === 0) {
    state.status = 'MODAL';
    SoundFX.waveWin();
    const reward = 14 + state.wave * 2 + state.bonusGold;
    state.gold += reward;
    updateHUD();
    openStageModal(true, reward);
  }
}

function draw() {
  ctx.save();
  if (state.shake > 0) ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);

  const horizon = state.height * 0.28;
  // Scenic Sky & Distant Mountains
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, '#1a365d');
  sky.addColorStop(1, '#63b3ed');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, state.width, horizon);

  ctx.fillStyle = '#2c5282';
  ctx.beginPath(); ctx.moveTo(50, horizon); ctx.lineTo(130, horizon - 35); ctx.lineTo(210, horizon); ctx.fill();
  ctx.beginPath(); ctx.moveTo(180, horizon); ctx.lineTo(270, horizon - 42); ctx.lineTo(360, horizon); ctx.fill();

  // Lush Grass Battlefield
  ctx.fillStyle = '#276749';
  ctx.fillRect(0, horizon, state.width, state.height - horizon);
  ctx.fillStyle = '#2f855a';
  for (let gx = 48; gx < state.width; gx += 48) {
    ctx.fillRect(gx, horizon + 12, 22, 6);
    ctx.fillRect(gx + 16, horizon + 65, 24, 6);
  }

  // Detailed Stone Fortress on Left
  ctx.fillStyle = '#718096';
  ctx.fillRect(0, horizon - 28, 44, state.height - horizon + 28);
  ctx.fillStyle = '#4a5568';
  for (let bx = 2; bx < 40; bx += 13) ctx.fillRect(bx, horizon - 36, 8, 8);
  ctx.fillStyle = '#2d3748';
  ctx.fillRect(10, state.height * 0.52, 24, 34); // Wooden Fortress Gate
  ctx.fillStyle = '#e53e3e';
  ctx.fillRect(16, horizon - 54, 16, 11);
  ctx.fillStyle = '#edf2f7';
  ctx.fillRect(14, horizon - 56, 2, 22);

  // Sort all sprites by Y for natural depth
  const actors = [
    ...state.units.map(u => ({ ...u, isEnemy: false })),
    ...state.enemies.map(e => ({ ...e, isEnemy: true }))
  ].sort((a, b) => a.y - b.y);

  for (const a of actors) {
    const bob = Math.sin(performance.now() * 0.012 + a.x * 0.15) * 2;
    const sc = a.isEnemy ? (a.isBoss ? 1.45 : 0.95) : (0.95 + (a.level - 1) * 0.18);
    const sz = 52 * sc;

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.beginPath(); ctx.ellipse(a.x, a.y + sz * 0.36, sz * 0.26, 5, 0, 0, Math.PI * 2); ctx.fill();

    // Highlight ring when dragging or hovering merge target
    if (!a.isEnemy && state.dragUnit && state.dragUnit !== a && Math.hypot(a.x - state.dragUnit.x, a.y - state.dragUnit.y) < 34) {
      ctx.strokeStyle = '#ffd700';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(a.x, a.y, sz * 0.45, 0, Math.PI * 2); ctx.stroke();
    }

    const sprKey = a.isEnemy ? (a.isBoss ? 'boss' : 'goblin') : (a.isChampion ? 'champion' : a.type);
    const img = SPRITES[sprKey] || SPRITES.sword;
    ctx.drawImage(img, a.x - sz / 2, a.y - sz / 2 + bob, sz, sz);

    // Level & HP Bar
    const barY = a.y - sz * 0.48;
    if (!a.isEnemy && a.level > 1) {
      ctx.fillStyle = '#ffd700';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`LV.${a.level}`, a.x, barY - 4);
    }
    ctx.fillStyle = '#1a202c';
    ctx.fillRect(a.x - 15, barY, 30, 4);
    ctx.fillStyle = a.isEnemy ? '#f56565' : '#48bb78';
    ctx.fillRect(a.x - 15, barY, 30 * Math.max(0, a.hp / a.maxHp), 4);
  }

  ctx.strokeStyle = '#fefcbf';
  ctx.lineWidth = 2;
  for (const pr of state.projectiles) {
    ctx.beginPath(); ctx.moveTo(pr.x, pr.y); ctx.lineTo(pr.x - 9, pr.y); ctx.stroke();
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
