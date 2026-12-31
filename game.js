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
    cell.textContent = sym ? sym.icon : '⚔️';
    slotGrid.appendChild(cell);
  });
}

function updateHUD() {
  document.getElementById('castle-hp').textContent = Math.max(0, Math.floor(state.castleHp));
  document.getElementById('wave-num').textContent = state.wave;
  document.getElementById('gold-count').textContent = state.gold;
  document.getElementById('spin-cost').textContent = state.spinCost;

  const isPrep = state.phase === 'PREP';
  spinBtn.disabled = !isPrep || state.gold < state.spinCost;
  battleBtn.disabled = !isPrep || state.units.length === 0;
  mergeBtn.disabled = !isPrep || !canMergeAny();
}

function spawnUnit(symId, level = 1) {
  const base = SYMBOLS.find(s => s.id === symId);
  if (!base || base.id === 'coin') return;
  const scale = Math.pow(1.85, level - 1);
  state.units.push({
    type: symId,
    icon: base.icon,
    level,
    x: 45 + Math.random() * 65,
    y: 70 + Math.random() * Math.max(80, state.height - 140),
    hp: Math.round(base.hp * scale * state.hpMult),
    maxHp: Math.round(base.hp * scale * state.hpMult),
    dmg: Math.round(base.dmg * scale * state.dmgMult),
    range: base.range,
    speed: base.speed,
    color: base.color,
    cooldown: 0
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
  if (state.phase !== 'PREP') return;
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
    spawnParticles(90, state.height / 2, '#ffd700', 18);
    addFloatingText(90, state.height / 2 - 20, 'UNITS EVOLVED!', '#ffd700');
    updateHUD();
  }
});

spinBtn.addEventListener('click', () => {
  if (state.phase === 'GAMEOVER') {
    resetGame();
    return;
  }
  if (state.phase !== 'PREP' || state.gold < state.spinCost) return;
  SoundFX.init();
  state.gold -= state.spinCost;
  updateHUD();

  const cells = document.querySelectorAll('.slot-cell');
  cells.forEach(c => c.classList.add('spinning'));

  let ticks = 0;
  const interval = setInterval(() => {
    SoundFX.spinTick();
    state.grid = state.grid.map(() => SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)].id);
    renderSlots();
    ticks++;
    if (ticks >= 8) {
      clearInterval(interval);
      evaluateSpin();
    }
  }, 65);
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
        state.gold += 12;
        addFloatingText(state.width / 2, state.height / 2, '+12 GOLD!', '#ffd700');
      } else {
        spawnUnit(symId, 1);
      }
    });
  }
  updateHUD();
}
battleBtn.addEventListener('click', () => {
  if (state.phase !== 'PREP' || state.units.length === 0) return;
  SoundFX.init();
  state.phase = 'BATTLE';
  spawnWaveEnemies(state.wave);
  updateHUD();
});

function spawnWaveEnemies(wave) {
  const count = 3 + Math.floor(wave * 1.4);
  const isBossWave = wave % 5 === 0;

  for (let i = 0; i < count; i++) {
    const isBoss = isBossWave && i === count - 1;
    const mult = Math.pow(1.22, wave - 1);
    state.enemies.push({
      icon: isBoss ? '👹' : (i % 3 === 0 ? '🐺' : '👺'),
      isBoss,
      x: state.width + 25 + i * 38,
      y: 65 + Math.random() * Math.max(80, state.height - 130),
      hp: Math.round((isBoss ? 240 : 42) * mult),
      maxHp: Math.round((isBoss ? 240 : 42) * mult),
      dmg: Math.round((isBoss ? 22 : 9) * mult),
      range: isBoss ? 36 : 26,
      speed: isBoss ? 24 : 38 + Math.min(20, wave),
      cooldown: 0
    });
  }
}

function showRewardModal() {
  const modal = document.getElementById('reward-modal');
  const container = document.getElementById('reward-choices');
  container.innerHTML = '';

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
  state.gold = 30;
  state.spinCost = 5;
  state.wave = 1;
  state.phase = 'PREP';
  state.units = [];
  state.enemies = [];
  state.particles = [];
  state.floatingTexts = [];
  state.relics = [];
  state.dmgMult = 1;
  state.hpMult = 1;
  state.bonusGold = 0;
  renderRelics();
  renderSlots();
  updateHUD();
}

function getGuideHint() {
  if (state.phase === 'GAMEOVER') return 'CASTLE FALLEN! Tap SPIN to Play Again';
  if (state.phase === 'BATTLE') return `WAVE ${state.wave} IN PROGRESS — DEFEND THE CASTLE!`;
  if (canMergeAny()) return 'TIP: Tap MERGE ALL to evolve matching units!';
  if (state.gold >= state.spinCost) return 'STEP 1: Tap SPIN to summon knights & gold!';
  return 'STEP 2: Tap FIGHT! to begin the battle!';
}

function update(dt) {
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 25);

  state.particles.forEach(p => {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  });
  state.particles = state.particles.filter(p => p.life > 0);

  state.floatingTexts.forEach(t => {
    t.y -= 28 * dt;
    t.life -= dt;
  });
  state.floatingTexts = state.floatingTexts.filter(t => t.life > 0);

  if (state.phase !== 'BATTLE') return;

  for (const u of state.units) {
    u.cooldown = Math.max(0, u.cooldown - dt);
    let target = null;
    let minDist = Infinity;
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
        spawnParticles(target.x, target.y, u.color, 5);
        addFloatingText(target.x, target.y - 16, `-${u.dmg}`, u.color);
      }
    }
  }

  for (const e of state.enemies) {
    e.cooldown = Math.max(0, e.cooldown - dt);
    let target = null;
    let minDist = Infinity;
    for (const u of state.units) {
      const d = Math.hypot(u.x - e.x, u.y - e.y);
      if (d < minDist) { minDist = d; target = u; }
    }
    if (target && minDist <= e.range + 40) {
      if (minDist > e.range) {
        const ang = Math.atan2(target.y - e.y, target.x - e.x);
        e.x += Math.cos(ang) * e.speed * dt;
        e.y += Math.sin(ang) * e.speed * dt;
      } else if (e.cooldown <= 0) {
        e.cooldown = 1.0;
        target.hp -= e.dmg;
        spawnParticles(target.x, target.y, '#fc8181', 4);
      }
    } else {
      e.x -= e.speed * dt;
      if (e.x <= 24) {
        state.castleHp -= e.dmg;
        state.shake = 8;
        SoundFX.castleHit();
        addFloatingText(35, e.y, `-${e.dmg} CASTLE`, '#ff4d4d');
        e.hp = 0;
      }
    }
  }

  state.units = state.units.filter(u => u.hp > 0);
  state.enemies = state.enemies.filter(e => e.hp > 0);

  if (state.castleHp <= 0) {
    state.castleHp = 0;
    state.phase = 'GAMEOVER';
    spinBtn.disabled = false;
    return;
  }

  if (state.enemies.length === 0) {
    SoundFX.waveWin();
    const reward = 14 + state.wave * 2 + state.bonusGold;
    state.gold += reward;
    state.wave++;
    state.units.forEach((u, idx) => {
      u.x = 45 + (idx % 3) * 28;
      u.hp = Math.min(u.maxHp, u.hp + Math.round(u.maxHp * 0.35));
    });
    addFloatingText(state.width / 2, state.height / 2, `VICTORY! +${reward} GOLD`, '#ffd700');
    showRewardModal();
  }
}

function draw() {
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }

  ctx.fillStyle = '#1f261b';
  ctx.fillRect(0, 0, state.width, state.height);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.lineWidth = 1;
  for (let x = 0; x < state.width; x += 40) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, state.height); ctx.stroke();
  }
  for (let y = 0; y < state.height; y += 40) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(state.width, y); ctx.stroke();
  }

  ctx.fillStyle = '#3b332b';
  ctx.fillRect(0, 0, 26, state.height);
  ctx.fillStyle = '#5c5044';
  for (let y = 10; y < state.height; y += 32) {
    ctx.fillRect(4, y, 18, 20);
  }

  for (const u of state.units) {
    const radius = 14 + u.level * 3;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(u.x, u.y + radius, radius, 5, 0, 0, Math.PI * 2); ctx.fill();

    ctx.font = `${18 + u.level * 4}px serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(u.icon, u.x, u.y);

    ctx.fillStyle = '#ffd700';
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText('★'.repeat(u.level), u.x, u.y - radius - 8);

    ctx.fillStyle = '#111';
    ctx.fillRect(u.x - 14, u.y - radius - 4, 28, 4);
    ctx.fillStyle = '#48bb78';
    ctx.fillRect(u.x - 14, u.y - radius - 4, 28 * (u.hp / u.maxHp), 4);
  }

  for (const e of state.enemies) {
    const radius = e.isBoss ? 24 : 15;
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath(); ctx.ellipse(e.x, e.y + radius, radius, 6, 0, 0, Math.PI * 2); ctx.fill();

    ctx.font = `${e.isBoss ? 34 : 22}px serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(e.icon, e.x, e.y);

    ctx.fillStyle = '#111';
    ctx.fillRect(e.x - 16, e.y - radius - 6, 32, 4);
    ctx.fillStyle = '#f56565';
    ctx.fillRect(e.x - 16, e.y - radius - 6, 32 * (e.hp / e.maxHp), 4);
  }

  for (const p of state.particles) {
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Math.max(0, p.life * 2);
    ctx.fillRect(p.x, p.y, 4, 4);
  }
  ctx.globalAlpha = 1;

  for (const t of state.floatingTexts) {
    ctx.fillStyle = t.color;
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(t.text, t.x, t.y);
  }

  ctx.fillStyle = 'rgba(15, 11, 7, 0.78)';
  ctx.fillRect(26, 0, state.width - 26, 28);
  ctx.fillStyle = '#f6e05e';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(getGuideHint(), (state.width + 26) / 2, 18);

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
