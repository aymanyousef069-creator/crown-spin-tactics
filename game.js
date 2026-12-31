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
    if (ticks >= 6) {
      clearInterval(timer);
      state.spinning = false;
      resolveSpin();
    }
  }, 55);
});

function resolveSpin() {
  const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  const matched = new Set();
  const wins = [];

  for (const l of lines) {
    if (state.grid[l[0]] === state.grid[l[1]] && state.grid[l[1]] === state.grid[l[2]]) {
      l.forEach(i => matched.add(i));
      wins.push(state.grid[l[0]]);
    }
  }

  // Always reward the center tile even if no 3-in-a-row match so every spin feels rewarding!
  if (wins.length === 0) {
    const center = state.grid[4];
    matched.add(4);
    if (center === 'coin') {
      state.gold += 7;
      addText(state.width * 0.5, state.height * 0.5, '+7 GOLD', '#ffd700');
    } else {
      summonUnit(center, 1);
    }
  } else {
    SoundFX.matchWin();
    wins.forEach(sym => {
      if (sym === 'coin') {
        state.gold += 18;
        addText(state.width * 0.5, state.height * 0.45, 'JACKPOT +18 GOLD!', '#ffd700');
      } else {
        summonUnit(sym, 2);
      }
    });
  }

  renderSlots([...matched]);
  updateHUD();
}

meteorBtn.addEventListener('click', () => {
  if (state.status !== 'PLAYING' || state.meteorCharge < 100) return;
  SoundFX.init();
  state.meteorCharge = 0;
  state.shake = 10;
  SoundFX.castleHit();
  const targetX = state.enemies.length ? state.enemies[0].x : state.width * 0.65;
  addParticles(targetX, state.height * 0.6, '#ff6b35', 30);
  addText(targetX, state.height * 0.45, '☄️ ROYAL FIRE STRIKE!', '#ff9f1c');

  for (const e of state.enemies) {
    if (Math.abs(e.x - targetX) < 110) e.hp -= 95 * state.dmgMult;
  }
  updateHUD();
});

function spawnEnemy() {
  const isBoss = state.enemiesLeftToSpawn === 1 && state.stage % 2 === 0;
  const mult = Math.pow(1.24, state.stage - 1);
  state.enemies.push({
    isBoss,
    x: state.width + 25,
    y: state.height * 0.42 + Math.random() * (state.height * 0.46),
    hp: Math.round((isBoss ? 220 : 48) * mult),
    maxHp: Math.round((isBoss ? 220 : 48) * mult),
    dmg: Math.round((isBoss ? 22 : 9) * mult),
    range: isBoss ? 34 : 25,
    speed: isBoss ? 24 : 36 + state.stage * 2,
    cd: 0
  });
}

function openModal(win) {
  const modal = document.getElementById('reward-modal');
  const title = document.getElementById('modal-title');
  const desc = document.getElementById('modal-desc');
  const box = document.getElementById('reward-choices');
  box.innerHTML = '';

  if (!win) {
    title.textContent = 'CASTLE BREACHED';
    desc.textContent = `You reached Stage ${state.stage} of ${state.maxStages}`;
    const btn = document.createElement('div');
    btn.className = 'choice-card';
    btn.style.textAlign = 'center';
    btn.innerHTML = `<strong style="color:#ffd700;font-size:1.1rem;">⚔️ PLAY AGAIN</strong>`;
    btn.onclick = () => { modal.classList.add('hidden'); resetGame(); };
    box.appendChild(btn);
    modal.classList.remove('hidden');
    return;
  }

  if (state.stage >= state.maxStages) {
    title.textContent = '👑 REALM SAVED!';
    desc.textContent = 'You conquered all 10 stages of the Dark Horde!';
    const btn = document.createElement('div');
    btn.className = 'choice-card';
    btn.style.textAlign = 'center';
    btn.innerHTML = `<strong style="color:#ffd700;font-size:1.1rem;">🏆 NEW CAMPAIGN</strong>`;
    btn.onclick = () => { modal.classList.add('hidden'); resetGame(); };
    box.appendChild(btn);
    modal.classList.remove('hidden');
    return;
  }

  title.textContent = `STAGE ${state.stage} CLEARED!`;
  desc.textContent = 'Select a royal blessing for your army:';
  [...UPGRADES].sort(() => 0.5 - Math.random()).slice(0, 3).forEach(upg => {
    const c = document.createElement('div');
    c.className = 'choice-card';
    c.innerHTML = `<strong style="color:#ffd700">${upg.name}</strong><br><small style="color:#e2d5c1">${upg.desc}</small>`;
    c.onclick = () => {
      upg.apply(state);
      state.stage++;
      state.gold += 15;
      state.enemiesLeftToSpawn = 4 + state.stage * 2;
      state.spawnTimer = 1.0;
      state.status = 'PLAYING';
      modal.classList.add('hidden');
      updateHUD();
    };
    box.appendChild(c);
  });
  modal.classList.remove('hidden');
}

function resetGame() {
  state.castleHp = 100;
  state.gold = 40;
  state.stage = 1;
  state.status = 'PLAYING';
  state.spinning = false;
  state.units = [];
  state.enemies = [];
  state.projectiles = [];
  state.particles = [];
  state.texts = [];
  state.dmgMult = 1;
  state.hpMult = 1;
  state.meteorCharge = 100;
  state.meteorRate = 1;
  state.enemiesLeftToSpawn = 5;
  state.spawnTimer = 1.2;
  state.shake = 0;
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
    pr.x += Math.cos(a) * 340 * dt;
    pr.y += Math.sin(a) * 340 * dt;
    if (Math.hypot(pr.tx - pr.x, pr.ty - pr.y) < 12) pr.done = true;
  });
  state.projectiles = state.projectiles.filter(pr => !pr.done);

  if (state.status !== 'PLAYING') return;

  if (state.meteorCharge < 100) {
    state.meteorCharge = Math.min(100, state.meteorCharge + dt * 7 * state.meteorRate);
    updateHUD();
  }

  if (state.enemiesLeftToSpawn > 0) {
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnEnemy();
      state.enemiesLeftToSpawn--;
      state.spawnTimer = Math.max(0.8, 2.2 - state.stage * 0.12);
    }
  }

  for (const u of state.units) {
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
        if (u.type === 'archer') state.projectiles.push({ x: u.x, y: u.y - 6, tx: target.x, ty: target.y - 6 });
        addParticles(target.x, target.y - 8, u.color, 5);
        addText(target.x, target.y - 24, `-${u.dmg}`, '#fff');
      }
    }
  }

  for (const e of state.enemies) {
    e.cd = Math.max(0, e.cd - dt);
    let target = null, dist = Infinity;
    for (const u of state.units) {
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
        addParticles(target.x, target.y - 8, '#fc8181', 4);
      }
    } else {
      e.x -= e.speed * dt;
      if (e.x <= 42) {
        state.castleHp -= e.dmg;
        state.shake = 6;
        SoundFX.castleHit();
        addText(52, e.y - 15, `-${e.dmg} WALL`, '#ff4d4d');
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
    openModal(false);
  } else if (state.enemiesLeftToSpawn === 0 && state.enemies.length === 0) {
    state.status = 'MODAL';
    SoundFX.waveWin();
    openModal(true);
  }
}

function drawCharacter(x, y, scale, tunicColor, isEnemy, type = 'knight') {
  const step = Math.sin(performance.now() * 0.01 + x * 0.2) * 2.5;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 6, 11, 4, 0, 0, Math.PI * 2); ctx.fill();

  // Legs
  ctx.strokeStyle = '#1a202c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-3, 0); ctx.lineTo(-4, 6 + step * 0.4);
  ctx.moveTo(3, 0);  ctx.lineTo(4, 6 - step * 0.4);
  ctx.stroke();

  // Armored Torso
  ctx.fillStyle = tunicColor;
  ctx.fillRect(-7, -14 + step * 0.3, 14, 15);

  // Head & Helmet
  ctx.fillStyle = isEnemy ? '#48bb78' : '#fbd38d';
  ctx.beginPath(); ctx.arc(0, -19 + step * 0.3, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = isEnemy ? '#2d3748' : '#cbd5e0';
  ctx.fillRect(-6, -25 + step * 0.3, 12, 5);

  // Weapon / Shield
  if (isEnemy) {
    ctx.strokeStyle = '#a0aec0';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-8, -8); ctx.lineTo(-16, -18); ctx.stroke();
  } else if (type === 'archer') {
    ctx.strokeStyle = '#d69e2e';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(7, -8, 8, -1.2, 1.2); ctx.stroke();
  } else {
    // Shield + Sword
    ctx.fillStyle = '#ecc94b';
    ctx.beginPath(); ctx.arc(-6, -7, 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#edf2f7';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(8, -6); ctx.lineTo(17, -18); ctx.stroke();
  }
  ctx.restore();
}

function draw() {
  ctx.save();
  if (state.shake > 0) ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);

  const horizon = state.height * 0.34;
  // Sky & Distant Hills
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, '#2c5282');
  sky.addColorStop(1, '#63b3ed');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, state.width, horizon);

  // Grass Battlefield & Dirt Road
  ctx.fillStyle = '#2f5e2e';
  ctx.fillRect(0, horizon, state.width, state.height - horizon);
  ctx.fillStyle = '#5c4938';
  ctx.fillRect(35, state.height * 0.44, state.width - 35, state.height * 0.44);

  // Medieval Stone Castle on Left
  ctx.fillStyle = '#718096';
  ctx.fillRect(0, horizon - 28, 42, state.height - horizon + 28);
  ctx.fillStyle = '#4a5568';
  for (let bx = 2; bx < 38; bx += 12) ctx.fillRect(bx, horizon - 36, 8, 8);
  // Red Royal Banner
  ctx.fillStyle = '#e53e3e';
  ctx.fillRect(16, horizon - 54, 14, 10);
  ctx.fillStyle = '#cbd5e0';
  ctx.fillRect(14, horizon - 56, 2, 20);

  // Draw Units & Enemies sorted by Y for true 2.5D depth
  const actors = [
    ...state.units.map(u => ({ ...u, isEnemy: false })),
    ...state.enemies.map(e => ({ ...e, isEnemy: true }))
  ].sort((a, b) => a.y - b.y);

  for (const a of actors) {
    const sc = a.isEnemy ? (a.isBoss ? 1.55 : 1) : (1 + (a.level - 1) * 0.25);
    drawCharacter(a.x, a.y, sc, a.isEnemy ? (a.isBoss ? '#742a2a' : '#2d3748') : a.color, a.isEnemy, a.type);

    const barY = a.y - 30 * sc;
    ctx.fillStyle = '#1a202c';
    ctx.fillRect(a.x - 14, barY, 28, 4);
    ctx.fillStyle = a.isEnemy ? '#f56565' : '#48bb78';
    ctx.fillRect(a.x - 14, barY, 28 * Math.max(0, a.hp / a.maxHp), 4);
  }

  // Arrows & Particles
  ctx.strokeStyle = '#fefcbf';
  ctx.lineWidth = 2;
  for (const pr of state.projectiles) {
    ctx.beginPath(); ctx.moveTo(pr.x, pr.y); ctx.lineTo(pr.x - 8, pr.y); ctx.stroke();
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

// Start with 2 knights ready on the field so action begins immediately!
summonUnit('knight', 1);
summonUnit('archer', 1);
renderSlots();
updateHUD();
requestAnimationFrame(loop);
