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
spinBtn.addEventListener('click', () => {
  if (state.phase !== 'PREP' || state.spinning || state.gold < state.spinCost) return;
  SoundFX.init();
  state.spinning = true;
  state.gold -= state.spinCost;
  updateHUD();

  let ticks = 0;
  const interval = setInterval(() => {
    SoundFX.spinTick();
    state.grid = state.grid.map((val, idx) =>
      state.locked[idx] ? val : SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)].id
    );
    renderSlots();
    document.querySelectorAll('.slot-cell').forEach((c, idx) => {
      if (!state.locked[idx]) c.classList.add('spinning');
    });
    ticks++;
    if (ticks >= 7) {
      clearInterval(interval);
      state.spinning = false;
      state.locked.fill(false);
      evaluateSpin();
    }
  }, 60);
});

function evaluateSpin() {
  const lines = [
    [0,1,2], [3,4,5], [6,7,8],
    [0,3,6], [1,4,7], [2,5,8],
    [0,4,8], [2,4,6]
  ];
  let matched = new Set();
  let wins = [];

  for (const line of lines) {
    const [a, b, c] = line;
    if (state.grid[a] === state.grid[b] && state.grid[b] === state.grid[c]) {
      line.forEach(i => matched.add(i));
      wins.push(state.grid[a]);
    }
  }

  if (wins.length === 0 && state.wave === 1 && state.units.length === 0) {
    state.grid[3] = state.grid[4] = state.grid[5] = 'sword';
    [3,4,5].forEach(i => matched.add(i));
    wins.push('sword');
  }

  renderSlots([...matched]);

  if (wins.length > 0) {
    SoundFX.matchWin();
    wins.forEach(symId => {
      if (symId === 'coin') {
        state.gold += 14;
        addFloatingText(state.width / 2, state.height / 2, '+14 GOLD!', '#ffd700');
      } else {
        spawnUnit(symId, 1);
      }
    });
  }
  updateHUD();
}

battleBtn.addEventListener('click', () => {
  if (state.phase !== 'PREP' || state.spinning || state.units.length === 0) return;
  SoundFX.init();
  state.phase = 'BATTLE';
  state.waveSettled = false;
  spawnWaveEnemies(state.wave);
  updateHUD();
});

function spawnWaveEnemies(wave) {
  const count = 3 + Math.floor(wave * 1.3);
  const isBossWave = wave % 5 === 0;

  for (let i = 0; i < count; i++) {
    const isBoss = isBossWave && i === count - 1;
    const mult = Math.pow(1.20, wave - 1);
    state.enemies.push({
      kind: isBoss ? 'boss' : (i % 3 === 0 ? 'wolf' : 'goblin'),
      isBoss,
      x: state.width + 25 + i * 42,
      y: 55 + Math.random() * Math.max(90, state.height - 110),
      hp: Math.round((isBoss ? 250 : 40) * mult),
      maxHp: Math.round((isBoss ? 250 : 40) * mult),
      dmg: Math.round((isBoss ? 20 : 8) * mult),
      range: isBoss ? 36 : 26,
      speed: isBoss ? 24 : 36 + Math.min(18, wave),
      cooldown: 0
    });
  }
}

function showEndModal(isVictory, reward = 0) {
  const modal = document.getElementById('reward-modal');
  const title = document.getElementById('modal-title');
  const desc = document.getElementById('modal-desc');
  const container = document.getElementById('reward-choices');
  container.innerHTML = '';

  if (!isVictory) {
    title.textContent = 'CASTLE FALLEN';
    desc.textContent = `You defended the realm until Wave ${state.wave}!`;
    const btn = document.createElement('div');
    btn.className = 'choice-card';
    btn.style.textAlign = 'center';
    btn.innerHTML = `<strong style="color:#ffd700;font-size:1.1rem;">🔄 PLAY AGAIN</strong>`;
    btn.onclick = () => {
      modal.classList.add('hidden');
      resetGame();
    };
    container.appendChild(btn);
    modal.classList.remove('hidden');
    return;
  }

  title.textContent = `VICTORY! +${reward} GOLD`;
  desc.textContent = 'Choose one ancient tactical blessing:';
  const shuffled = [...RELIC_POOL].sort(() => 0.5 - Math.random()).slice(0, 3);
  shuffled.forEach(relic => {
    const card = document.createElement('div');
    card.className = 'choice-card';
    card.innerHTML = `<strong style="color:#ffd700">${relic.name}</strong><br><small style="color:#d6c7b2">${relic.desc}</small>`;
    card.onclick = () => {
      relic.apply(state);
      state.relics.push(relic);
      renderRelics();
      modal.classList.add('hidden');
      state.phase = 'PREP';
      updateHUD();
    };
    container.appendChild(card);
  });
  modal.classList.remove('hidden');
}

function renderRelics() {
  const bar = document.getElementById('relics-bar');
  bar.innerHTML = state.relics.map(r => `<span class="relic-badge">${r.name}</span>`).join('');
}

function resetGame() {
  state.castleHp = 100;
  state.gold = 35;
  state.spinCost = 5;
  state.wave = 1;
  state.phase = 'PREP';
  state.spinning = false;
  state.waveSettled = false;
  state.locked.fill(false);
  state.units = [];
  state.enemies = [];
  state.projectiles = [];
  state.particles = [];
  state.floatingTexts = [];
  state.relics = [];
  state.dmgMult = 1;
  state.hpMult = 1;
  state.bonusGold = 0;
  state.shake = 0;
  renderRelics();
  renderSlots();
  updateHUD();
}

function getGuideHint() {
  if (state.phase === 'BATTLE') return `WAVE ${state.wave} IN PROGRESS — DEFEND THE CASTLE!`;
  if (canMergeAny()) return 'TIP: Tap MERGE ALL to evolve matching units!';
  if (state.gold >= state.spinCost) return 'STEP 1: Tap SPIN (or tap a tile to LOCK it for 2g)';
  return 'STEP 2: Tap FIGHT! to deploy your army!';
}

function update(dt) {
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);

  state.particles.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; });
  state.particles = state.particles.filter(p => p.life > 0);

  state.floatingTexts.forEach(t => { t.y -= 28 * dt; t.life -= dt; });
  state.floatingTexts = state.floatingTexts.filter(t => t.life > 0);

  state.projectiles.forEach(pr => {
    const ang = Math.atan2(pr.ty - pr.y, pr.tx - pr.x);
    pr.x += Math.cos(ang) * 320 * dt;
    pr.y += Math.sin(ang) * 320 * dt;
    if (Math.hypot(pr.tx - pr.x, pr.ty - pr.y) < 12) pr.done = true;
  });
  state.projectiles = state.projectiles.filter(pr => !pr.done);

  if (state.phase !== 'BATTLE' || state.waveSettled) return;

  for (const u of state.units) {
    u.cooldown = Math.max(0, u.cooldown - dt);
    let target = null, minDist = Infinity;
    for (const e of state.enemies) {
      const d = Math.hypot(e.x - u.x, e.y - u.y);
      if (d < minDist) { minDist = d; target = e; }
    }
    if (target) {
      if (minDist > u.range) {
        const ang = Math.atan2(target.y - u.y, target.x - u.x);
        u.x += Math.cos(ang) * u.speed * dt;
        u.y += Math.sin(ang) * u.speed * dt;
      } else if (u.cooldown <= 0) {
        u.cooldown = 0.85;
        target.hp -= u.dmg;
        SoundFX.swordHit();
        if (u.range > 50) {
          state.projectiles.push({ x: u.x, y: u.y, tx: target.x, ty: target.y, color: u.color });
        }
        spawnParticles(target.x, target.y, u.color, 6);
        addFloatingText(target.x, target.y - 16, `-${u.dmg}`, u.color);
      }
    }
  }

  for (const e of state.enemies) {
    e.cooldown = Math.max(0, e.cooldown - dt);
    let target = null, minDist = Infinity;
    for (const u of state.units) {
      const d = Math.hypot(u.x - e.x, u.y - e.y);
      if (d < minDist) { minDist = d; target = u; }
    }
    if (target && minDist <= e.range + 45) {
      if (minDist > e.range) {
        const ang = Math.atan2(target.y - e.y, target.x - e.x);
        e.x += Math.cos(ang) * e.speed * dt;
        e.y += Math.sin(ang) * e.speed * dt;
      } else if (e.cooldown <= 0) {
        e.cooldown = 1.0;
        target.hp -= e.dmg;
        spawnParticles(target.x, target.y, '#fc8181', 5);
      }
    } else {
      e.x -= e.speed * dt;
      if (e.x <= 28) {
        state.castleHp -= e.dmg;
        state.shake = 6;
        SoundFX.castleHit();
        addFloatingText(45, e.y, `-${e.dmg} WALL`, '#ff4d4d');
        e.hp = 0;
      }
    }
  }

  state.units = state.units.filter(u => u.hp > 0);
  state.enemies = state.enemies.filter(e => e.hp > 0);

  if (state.castleHp <= 0) {
    state.castleHp = 0;
    state.waveSettled = true;
    state.phase = 'GAMEOVER';
    state.shake = 0;
    updateHUD();
    showEndModal(false);
    return;
  }

  if (state.enemies.length === 0) {
    state.waveSettled = true;
    state.phase = 'REWARD';
    SoundFX.waveWin();
    const reward = 15 + state.wave * 2 + state.bonusGold;
    state.gold += reward;
    state.wave++;
    state.units.forEach((u, idx) => {
      u.x = 48 + (idx % 3) * 26;
      u.hp = Math.min(u.maxHp, u.hp + Math.round(u.maxHp * 0.4));
    });
    updateHUD();
    showEndModal(true, reward);
  }
}

function drawFighter(x, y, radius, bodyColor, trimColor, isEnemy) {
  const bob = Math.sin(performance.now() * 0.008 + x) * 2;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath(); ctx.ellipse(x, y + radius, radius, 5, 0, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = bodyColor;
  ctx.beginPath(); ctx.arc(x, y + bob, radius, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = trimColor;
  ctx.stroke();

  ctx.fillStyle = isEnemy ? '#ff3b30' : '#edf2f7';
  if (isEnemy) {
    ctx.fillRect(x - radius * 0.5, y - 3 + bob, 4, 4);
    ctx.fillRect(x + radius * 0.1, y - 3 + bob, 4, 4);
  } else {
    ctx.fillRect(x - 2, y - 4 + bob, radius * 0.75, 4);
    ctx.strokeStyle = '#ffd700';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x + radius * 0.6, y + 4 + bob);
    ctx.lineTo(x + radius * 1.35, y - 8 + bob);
    ctx.stroke();
  }
}

function draw() {
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }

  ctx.fillStyle = '#1b2217';
  ctx.fillRect(0, 0, state.width, state.height);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.lineWidth = 1;
  for (let x = 0; x < state.width; x += 36) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, state.height); ctx.stroke();
  }
  for (let y = 0; y < state.height; y += 36) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(state.width, y); ctx.stroke();
  }

  ctx.fillStyle = '#3a3129';
  ctx.fillRect(0, 0, 28, state.height);
  ctx.fillStyle = '#5c4e41';
  for (let y = 8; y < state.height; y += 30) ctx.fillRect(4, y, 20, 18);

  for (const u of state.units) {
    const r = 11 + u.level * 2.5;
    drawFighter(u.x, u.y, r, u.color, '#ffd700', false);
    ctx.fillStyle = '#ffd700';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('★'.repeat(u.level), u.x, u.y - r - 9);
    ctx.fillStyle = '#111';
    ctx.fillRect(u.x - 14, u.y - r - 5, 28, 4);
    ctx.fillStyle = '#48bb78';
    ctx.fillRect(u.x - 14, u.y - r - 5, 28 * (u.hp / u.maxHp), 4);
  }

  for (const e of state.enemies) {
    const r = e.isBoss ? 22 : 13;
    drawFighter(e.x, e.y, r, e.isBoss ? '#742a2a' : '#2d3748', e.isBoss ? '#f56565' : '#a0aec0', true);
    ctx.fillStyle = '#111';
    ctx.fillRect(e.x - 16, e.y - r - 6, 32, 4);
    ctx.fillStyle = '#f56565';
    ctx.fillRect(e.x - 16, e.y - r - 6, 32 * (e.hp / e.maxHp), 4);
  }

  for (const pr of state.projectiles) {
    ctx.fillStyle = pr.color;
    ctx.beginPath(); ctx.arc(pr.x, pr.y, 4, 0, Math.PI * 2); ctx.fill();
  }

  for (const p of state.particles) {
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Math.max(0, p.life * 2);
    ctx.fillRect(p.x, p.y, 4, 4);
  }
  ctx.globalAlpha = 1;

  for (const t of state.floatingTexts) {
    ctx.fillStyle = t.color;
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(t.text, t.x, t.y);
  }

  ctx.fillStyle = 'rgba(15, 11, 7, 0.82)';
  ctx.fillRect(28, 0, state.width - 28, 28);
  ctx.fillStyle = '#f6e05e';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(getGuideHint(), (state.width + 28) / 2, 18);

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
