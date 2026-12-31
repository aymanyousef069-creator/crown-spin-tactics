const canvas = document.getElementById('battle-canvas');
const ctx = canvas.getContext('2d');

const SYMBOLS = [
  { id: 'knight', icon: '⚔️', label: 'KNIGHT',  hp: 95,  dmg: 22, range: 32,  speed: 60, color: '#3182ce' },
  { id: 'archer', icon: '🏹', label: 'ARCHER',  hp: 58,  dmg: 18, range: 165, speed: 48, color: '#38a169' },
  { id: 'guard',  icon: '🛡️', label: 'PALADIN', hp: 175, dmg: 14, range: 30,  speed: 42, color: '#dd6b20' },
  { id: 'coin',   icon: '🪙', label: 'GOLD',    hp: 0,   dmg: 0,  range: 0,   speed: 0,  color: '#ffd700' }
];

const UPGRADES = [
  { name: '⚔️ Royal Greatsword', desc: '+30% Hero & Army Attack Damage', apply: s => { s.dmgMult += 0.30; s.hero.dmg = Math.round(s.hero.dmg * 1.3); } },
  { name: '🛡️ Golden Plate',     desc: '+35% Hero & Army Max Health',    apply: s => { s.hpMult += 0.35; s.hero.maxHp += 80; s.hero.hp = s.hero.maxHp; } },
  { name: '☄️ Dragon Fury',      desc: 'Fire Strike charges 45% faster', apply: s => s.meteorRate += 0.45 },
  { name: '🪙 Royal Treasury',   desc: '+12 Bonus Gold after every stage', apply: s => s.bonusGold += 12 },
  { name: '🏰 Fortress Masons',  desc: 'Restore +40 Castle Health now',  apply: s => s.castleHp = Math.min(100, s.castleHp + 40) }
];

const state = {
  screen: 'TITLE',
  castleHp: 100,
  gold: 45,
  spinCost: 5,
  stage: 1,
  maxStages: 30,
  spinning: false,
  grid: ['knight', 'archer', 'knight', 'guard', 'coin', 'archer', 'knight', 'guard', 'coin'],
  hero: { x: 115, y: 180, tx: 115, ty: 180, hp: 240, maxHp: 240, dmg: 34, range: 38, cd: 0 },
  units: [],
  enemies: [],
  projectiles: [],
  particles: [],
  texts: [],
  clouds: [{ x: 40, y: 24, s: 1 }, { x: 190, y: 16, s: 0.75 }, { x: 310, y: 30, s: 0.9 }],
  dmgMult: 1,
  hpMult: 1,
  bonusGold: 0,
  meteorCharge: 100,
  meteorRate: 1,
  spawnTimer: 1.4,
  enemiesLeft: 6,
  shake: 0,
  lastTime: 0,
  width: 360,
  height: 300,
  dragging: false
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

function handlePointer(e) {
  const rect = canvas.getBoundingClientRect();
  const clientX = e.touches ? e.touches[0].clientX : e.clientX;
  const clientY = e.touches ? e.touches[0].clientY : e.clientY;
  const px = clientX - rect.left;
  const py = clientY - rect.top;

  if (state.screen === 'TITLE') {
    SoundFX.init();
    startCampaign();
    return;
  }
  if (state.screen !== 'PLAYING') return;

  state.hero.tx = Math.max(48, Math.min(state.width - 20, px));
  state.hero.ty = Math.max(state.height * 0.36, Math.min(state.height - 16, py));
}

canvas.addEventListener('mousedown', e => { state.dragging = true; handlePointer(e); });
canvas.addEventListener('mousemove', e => { if (state.dragging) handlePointer(e); });
window.addEventListener('mouseup', () => { state.dragging = false; });
canvas.addEventListener('touchstart', e => { e.preventDefault(); state.dragging = true; handlePointer(e); }, { passive: false });
canvas.addEventListener('touchmove', e => { e.preventDefault(); if (state.dragging) handlePointer(e); }, { passive: false });
window.addEventListener('touchend', () => { state.dragging = false; });

const slotGrid = document.getElementById('slot-grid');
const spinBtn = document.getElementById('spin-btn');
const meteorBtn = document.getElementById('meteor-btn');
const soundBtn = document.getElementById('sound-btn');

soundBtn.addEventListener('click', () => {
  SoundFX.muted = !SoundFX.muted;
  soundBtn.textContent = SoundFX.muted ? '🔇' : '🔊';
});

function addText(x, y, text, color = '#fff') {
  state.texts.push({ x, y, text, color, life: 1.05 });
}

function addParticles(x, y, color, count = 8) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 40 + Math.random() * 95;
    state.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, color, life: 0.42 });
  }
}

function renderSlots(matched = []) {
  slotGrid.innerHTML = '';
  state.grid.forEach((id, idx) => {
    const sym = SYMBOLS.find(s => s.id === id);
    const cell = document.createElement('div');
    cell.className = 'slot-cell' + (matched.includes(idx) ? ' matched' : '');
    cell.innerHTML = `<div style="display:flex;flex-direction:column;align-items:center;line-height:1.1;">
      <span>${sym ? sym.icon : '⚔️'}</span>
      <span style="font-size:0.56rem;color:#d6c7b2;font-weight:700;margin-top:2px;">${sym ? sym.label : ''}</span>
    </div>`;
    slotGrid.appendChild(cell);
  });
}

function updateHUD() {
  document.getElementById('castle-hp').textContent = Math.max(0, Math.floor(state.castleHp));
  document.getElementById('wave-num').textContent = state.stage;
  document.getElementById('gold-count').textContent = state.gold;
  document.getElementById('spin-cost').textContent = state.spinCost;

  const active = state.screen === 'PLAYING';
  spinBtn.disabled = !active || state.spinning || state.gold < state.spinCost;
  const ready = state.meteorCharge >= 100;
  meteorBtn.disabled = !active || !ready;
  document.getElementById('meteor-sub').textContent = ready ? 'READY! TAP NOW' : `${Math.floor(state.meteorCharge)}%`;
}

function summonUnit(type, level = 1) {
  const base = SYMBOLS.find(s => s.id === type);
  if (!base || base.id === 'coin') return;

  const same = state.units.find(u => u.type === type && u.level === level && level < 3);
  if (same) {
    state.units = state.units.filter(u => u !== same);
    SoundFX.mergeUp();
    addParticles(same.x, same.y, '#ffd700', 18);
    addText(same.x, same.y - 26, '★ CHAMPION EVOLVED!', '#ffd700');
    summonUnit(type, level + 1);
    return;
  }

  const mult = Math.pow(1.9, level - 1);
  state.units.push({
    type, level,
    x: 52 + Math.random() * 25,
    y: state.height * 0.42 + Math.random() * (state.height * 0.45),
    hp: Math.round(base.hp * mult * state.hpMult),
    maxHp: Math.round(base.hp * mult * state.hpMult),
    dmg: Math.round(base.dmg * mult * state.dmgMult),
    range: base.range,
    speed: base.speed,
    color: base.color,
    cd: 0
  });
  addText(68, state.height * 0.48, `+1 ${base.label}`, '#90cdf4');
}
spinBtn.addEventListener('click', () => {
  if (state.screen !== 'PLAYING' || state.spinning || state.gold < state.spinCost) return;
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

  if (wins.length > 0) {
    SoundFX.matchWin();
    wins.forEach(sym => {
      if (sym === 'coin') {
        state.gold += 15;
        addText(state.width * 0.5, state.height * 0.45, '3x COINS! +15 GOLD', '#ffd700');
      } else {
        summonUnit(sym, 2);
      }
    });
  } else {
    // 2-of-a-kind or center bonus so every spin gives clear, fair value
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
      addText(state.width * 0.5, state.height * 0.5, '+3 CONSOLATION GOLD', '#fbd38d');
    }
  }

  renderSlots([...matched]);
  updateHUD();
}

meteorBtn.addEventListener('click', () => {
  if (state.screen !== 'PLAYING' || state.meteorCharge < 100) return;
  SoundFX.init();
  state.meteorCharge = 0;
  state.shake = 10;
  SoundFX.castleHit();
  const targetX = state.enemies.length ? state.enemies[0].x : state.hero.x + 80;
  addParticles(targetX, state.height * 0.6, '#ff6b35', 32);
  addText(targetX, state.height * 0.45, '☄️ ROYAL FIRE STRIKE!', '#ff9f1c');

  for (const e of state.enemies) {
    if (Math.abs(e.x - targetX) < 120) e.hp -= 105 * state.dmgMult;
  }
  updateHUD();
});

function spawnEnemy() {
  const isBoss = state.enemiesLeft === 1 && state.stage % 5 === 0;
  const isElite = !isBoss && state.enemiesLeft === 1 && state.stage % 2 === 0;
  const mult = Math.pow(1.16, state.stage - 1);
  state.enemies.push({
    isBoss,
    isElite,
    x: state.width + 25,
    y: state.height * 0.40 + Math.random() * (state.height * 0.48),
    hp: Math.round((isBoss ? 360 : (isElite ? 140 : 52)) * mult),
    maxHp: Math.round((isBoss ? 360 : (isElite ? 140 : 52)) * mult),
    dmg: Math.round((isBoss ? 25 : (isElite ? 14 : 9)) * mult),
    range: isBoss ? 38 : 26,
    speed: isBoss ? 22 : 34 + Math.min(20, state.stage),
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
    desc.textContent = `You defended the realm until Stage ${state.stage} of ${state.maxStages}`;
    const btn = document.createElement('div');
    btn.className = 'choice-card';
    btn.style.textAlign = 'center';
    btn.innerHTML = `<strong style="color:#ffd700;font-size:1.1rem;">⚔️ PLAY AGAIN</strong>`;
    btn.onclick = () => { modal.classList.add('hidden'); startCampaign(); };
    box.appendChild(btn);
    modal.classList.remove('hidden');
    return;
  }

  if (state.stage >= state.maxStages) {
    title.textContent = '👑 REALM CONQUERED!';
    desc.textContent = 'You defeated all 30 stages of the Dark Horde!';
    const btn = document.createElement('div');
    btn.className = 'choice-card';
    btn.style.textAlign = 'center';
    btn.innerHTML = `<strong style="color:#ffd700;font-size:1.1rem;">🏆 NEW CAMPAIGN</strong>`;
    btn.onclick = () => { modal.classList.add('hidden'); startCampaign(); };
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
      state.gold += 14 + state.bonusGold;
      state.enemiesLeft = 5 + Math.floor(state.stage * 1.4);
      state.spawnTimer = 1.1;
      state.screen = 'PLAYING';
      modal.classList.add('hidden');
      updateHUD();
    };
    box.appendChild(c);
  });
  modal.classList.remove('hidden');
}

function startCampaign() {
  state.castleHp = 100;
  state.gold = 45;
  state.stage = 1;
  state.screen = 'PLAYING';
  state.spinning = false;
  state.hero = { x: 115, y: state.height * 0.62, tx: 115, ty: state.height * 0.62, hp: 240, maxHp: 240, dmg: 34, range: 38, cd: 0 };
  state.units = [];
  state.enemies = [];
  state.projectiles = [];
  state.particles = [];
  state.texts = [];
  state.dmgMult = 1;
  state.hpMult = 1;
  state.bonusGold = 0;
  state.meteorCharge = 100;
  state.meteorRate = 1;
  state.enemiesLeft = 6;
  state.spawnTimer = 1.2;
  state.shake = 0;
  summonUnit('knight', 1);
  summonUnit('archer', 1);
  renderSlots();
  updateHUD();
}

function update(dt) {
  state.clouds.forEach(c => {
    c.x += 8 * c.s * dt;
    if (c.x > state.width + 40) c.x = -40;
  });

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

  if (state.screen !== 'PLAYING') return;

  // Move Player-Controlled Royal Hero smoothly toward finger/cursor
  const h = state.hero;
  const hDist = Math.hypot(h.tx - h.x, h.ty - h.y);
  if (hDist > 3) {
    const ang = Math.atan2(h.ty - h.y, h.tx - h.x);
    h.x += Math.cos(ang) * Math.min(hDist, 165 * dt);
    h.y += Math.sin(ang) * Math.min(hDist, 165 * dt);
  }
  h.cd = Math.max(0, h.cd - dt);
  if (h.hp < h.maxHp) h.hp = Math.min(h.maxHp, h.hp + 4 * dt);

  // Hero auto-slashes nearby enemies
  for (const e of state.enemies) {
    if (Math.hypot(e.x - h.x, e.y - h.y) <= h.range && h.cd <= 0) {
      h.cd = 0.65;
      e.hp -= h.dmg;
      SoundFX.swordHit();
      addParticles(e.x, e.y - 10, '#ffd700', 8);
      addText(e.x, e.y - 26, `-${h.dmg}`, '#ffd700');
      break;
    }
  }

  if (state.meteorCharge < 100) {
    state.meteorCharge = Math.min(100, state.meteorCharge + dt * 7 * state.meteorRate);
    updateHUD();
  }

  if (state.enemiesLeft > 0) {
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnEnemy();
      state.enemiesLeft--;
      state.spawnTimer = Math.max(0.85, 2.3 - state.stage * 0.05);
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
    // Check Hero first, then Units
    let target = null, dist = Math.hypot(h.x - e.x, h.y - e.y);
    if (dist <= e.range + 45) target = h;
    for (const u of state.units) {
      const d = Math.hypot(u.x - e.x, u.y - e.y);
      if (d < dist && d <= e.range + 45) { dist = d; target = u; }
    }
    if (target) {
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
  if (h.hp <= 0) { h.hp = h.maxHp; h.x = 70; h.tx = 70; addText(70, h.y - 20, 'HERO RESPAWNED!', '#63b3ed'); }

  if (state.castleHp <= 0) {
    state.castleHp = 0;
    state.screen = 'MODAL';
    state.shake = 0;
    updateHUD();
    openModal(false);
  } else if (state.enemiesLeft === 0 && state.enemies.length === 0) {
    state.screen = 'MODAL';
    SoundFX.waveWin();
    openModal(true);
  }
}

function drawKnightSprite(x, y, scale, tunicColor, isEnemy, isHero = false, type = 'knight') {
  const bob = Math.sin(performance.now() * 0.01 + x * 0.2) * 2;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Hero Golden Aura Ring under feet so player always sees their character
  if (isHero) {
    ctx.strokeStyle = 'rgba(255, 215, 0, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 7, 16, 6, 0, 0, Math.PI * 2); ctx.stroke();
  }

  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.beginPath(); ctx.ellipse(0, 7, 12, 4.5, 0, 0, Math.PI * 2); ctx.fill();

  // Flowing Cape
  ctx.fillStyle = isHero ? '#c53030' : (isEnemy ? '#1a202c' : '#2b6cb0');
  ctx.beginPath();
  ctx.moveTo(-4, -14 + bob * 0.3);
  ctx.lineTo(isEnemy ? 11 : -12, 3 + bob * 0.5);
  ctx.lineTo(isEnemy ? 4 : -4, 3);
  ctx.fill();

  // Legs
  ctx.strokeStyle = '#1a202c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-3, 0); ctx.lineTo(-4, 7 + bob * 0.4);
  ctx.moveTo(3, 0);  ctx.lineTo(4, 7 - bob * 0.4);
  ctx.stroke();

  // Armored Body
  ctx.fillStyle = tunicColor;
  ctx.fillRect(-7, -15 + bob * 0.3, 14, 16);

  // Head & Detailed Helmet with Plume
  ctx.fillStyle = isEnemy ? '#68d391' : '#fbd38d';
  ctx.beginPath(); ctx.arc(0, -20 + bob * 0.3, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = isHero ? '#ecc94b' : (isEnemy ? '#2d3748' : '#cbd5e0');
  ctx.fillRect(-6, -26 + bob * 0.3, 12, 6);
  if (!isEnemy) {
    ctx.fillStyle = isHero ? '#e53e3e' : '#3182ce';
    ctx.fillRect(-3, -30 + bob * 0.3, 6, 4);
  }

  // Weapon
  if (isEnemy) {
    ctx.strokeStyle = '#cbd5e0';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-8, -8); ctx.lineTo(-18, -19); ctx.stroke();
  } else if (type === 'archer') {
    ctx.strokeStyle = '#d69e2e';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(8, -9, 9, -1.2, 1.2); ctx.stroke();
  } else {
    ctx.fillStyle = '#ecc94b';
    ctx.beginPath(); ctx.arc(-6, -8, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2.8;
    ctx.beginPath(); ctx.moveTo(8, -6); ctx.lineTo(19, -20); ctx.stroke();
  }
  ctx.restore();
}

function draw() {
  ctx.save();
  if (state.shake > 0) ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);

  const horizon = state.height * 0.34;
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, '#1a365d');
  sky.addColorStop(1, '#63b3ed');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, state.width, horizon);

  // Moving Clouds & Distant Mountains
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  state.clouds.forEach(c => {
    ctx.beginPath(); ctx.arc(c.x, c.y, 12 * c.s, 0, Math.PI * 2); ctx.arc(c.x + 12 * c.s, c.y, 10 * c.s, 0, Math.PI * 2); ctx.fill();
  });
  ctx.fillStyle = '#2c5282';
  ctx.beginPath(); ctx.moveTo(60, horizon); ctx.lineTo(130, horizon - 38); ctx.lineTo(200, horizon); ctx.fill();
  ctx.beginPath(); ctx.moveTo(180, horizon); ctx.lineTo(260, horizon - 46); ctx.lineTo(340, horizon); ctx.fill();

  // Grass & Stone Road
  ctx.fillStyle = '#276749';
  ctx.fillRect(0, horizon, state.width, state.height - horizon);
  ctx.fillStyle = '#5c4938';
  ctx.fillRect(38, state.height * 0.42, state.width - 38, state.height * 0.48);

  // Stone Castle
  ctx.fillStyle = '#718096';
  ctx.fillRect(0, horizon - 32, 44, state.height - horizon + 32);
  ctx.fillStyle = '#4a5568';
  for (let bx = 2; bx < 40; bx += 13) ctx.fillRect(bx, horizon - 40, 8, 8);
  ctx.fillStyle = '#e53e3e';
  ctx.fillRect(16, horizon - 58, 16, 11);
  ctx.fillStyle = '#edf2f7';
  ctx.fillRect(14, horizon - 60, 2, 22);

  // Actors sorted by Y
  const actors = [
    { ...state.hero, isEnemy: false, isHero: true, level: 2, type: 'knight' },
    ...state.units.map(u => ({ ...u, isEnemy: false, isHero: false })),
    ...state.enemies.map(e => ({ ...e, isEnemy: true, isHero: false }))
  ].sort((a, b) => a.y - b.y);

  for (const a of actors) {
    const sc = a.isHero ? 1.25 : (a.isEnemy ? (a.isBoss ? 1.65 : (a.isElite ? 1.3 : 1)) : (1 + (a.level - 1) * 0.22));
    drawKnightSprite(a.x, a.y, sc, a.isHero ? '#d69e2e' : (a.isEnemy ? (a.isBoss ? '#742a2a' : '#2d3748') : a.color), a.isEnemy, a.isHero, a.type);

    const barY = a.y - 34 * sc;
    ctx.fillStyle = '#1a202c';
    ctx.fillRect(a.x - 15, barY, 30, 4);
    ctx.fillStyle = a.isHero ? '#ffd700' : (a.isEnemy ? '#f56565' : '#48bb78');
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

  // Clear Visual Title & How-To-Play Overlay on Start
  if (state.screen === 'TITLE') {
    ctx.fillStyle = 'rgba(12, 9, 6, 0.84)';
    ctx.fillRect(14, 14, state.width - 28, state.height - 28);
    ctx.strokeStyle = '#ecc94b';
    ctx.lineWidth = 2;
    ctx.strokeRect(14, 14, state.width - 28, state.height - 28);

    ctx.fillStyle = '#ffd700';
    ctx.font = '900 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CROWN SPIN TACTICS', state.width / 2, 48);

    ctx.fillStyle = '#f7fafc';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('👆 DRAG ON FIELD: Move Your Golden Hero', state.width / 2, 82);
    ctx.fillText('🎰 SPIN ARMY: Match 3 Icons for Knights & Gold', state.width / 2, 106);
    ctx.fillText('☄️ FIRE STRIKE: Blast Enemy Waves', state.width / 2, 130);

    ctx.fillStyle = '#48bb78';
    ctx.fillRect(state.width / 2 - 75, state.height - 62, 150, 36);
    ctx.fillStyle = '#fff';
    ctx.font = '900 15px sans-serif';
    ctx.fillText('▶ TAP TO PLAY', state.width / 2, state.height - 39);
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

renderSlots();
updateHUD();
requestAnimationFrame(loop);
