const ART = {
  knight: `<svg viewBox="0 0 64 64"><defs><linearGradient id="g1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#63b3ed"/><stop offset="100%" stop-color="#2b6cb0"/></linearGradient></defs><path d="M18 14h28l4 18-18 18-18-18z" fill="url(#g1)" stroke="#ffd700" stroke-width="3"/><path d="M32 10v42M22 26h20" stroke="#edf2f7" stroke-width="4" stroke-linecap="round"/></svg>`,
  archer: `<svg viewBox="0 0 64 64"><path d="M18 10c22 10 22 34 0 44" fill="none" stroke="#d69e2e" stroke-width="4" stroke-linecap="round"/><line x1="18" y1="10" x2="18" y2="54" stroke="#edf2f7" stroke-width="2"/><line x1="12" y1="32" x2="52" y2="32" stroke="#68d391" stroke-width="3.5"/><polygon points="54,32 44,26 44,38" fill="#ffd700"/></svg>`,
  guard: `<svg viewBox="0 0 64 64"><path d="M14 12h36v20c0 14-18 22-18 22S14 46 14 32z" fill="#dd6b20" stroke="#ffd700" stroke-width="3"/><path d="M32 18v26M22 28h20" stroke="#fefcbf" stroke-width="3.5"/></svg>`,
  mage: `<svg viewBox="0 0 64 64"><circle cx="32" cy="24" r="14" fill="#9f7aea" stroke="#fbd38d" stroke-width="3"/><circle cx="32" cy="24" r="6" fill="#fff"/><path d="M26 38h12l4 18H22z" fill="#553c9a" stroke="#d69e2e" stroke-width="2"/></svg>`,
  coin: `<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="22" fill="#ecc94b" stroke="#fff" stroke-width="3"/><circle cx="32" cy="32" r="15" fill="none" stroke="#975a16" stroke-width="2.5"/><path d="M32 22v20M27 26h10M27 38h10" stroke="#744210" stroke-width="3" stroke-linecap="round"/></svg>`,
  goblin: `<svg viewBox="0 0 64 64"><polygon points="10,22 22,28 18,36" fill="#48bb78"/><polygon points="54,22 42,28 46,36" fill="#48bb78"/><circle cx="32" cy="34" r="18" fill="#2f855a" stroke="#9ae6b4" stroke-width="2.5"/><circle cx="25" cy="31" r="3.5" fill="#f56565"/><circle cx="39" cy="31" r="3.5" fill="#f56565"/><path d="M23 43l5-4 4 4 4-4 5 4" fill="none" stroke="#fff" stroke-width="2.5"/></svg>`,
  skeleton: `<svg viewBox="0 0 64 64"><path d="M18 28a14 14 0 1 1 28 0v10H18z" fill="#e2e8f0" stroke="#718096" stroke-width="2.5"/><rect x="22" y="38" width="20" height="12" rx="3" fill="#cbd5e0"/><circle cx="26" cy="28" r="4" fill="#1a202c"/><circle cx="38" cy="28" r="4" fill="#1a202c"/><line x1="26" y1="42" x2="26" y2="48" stroke="#1a202c" stroke-width="2"/><line x1="32" y1="42" x2="32" y2="48" stroke="#1a202c" stroke-width="2"/><line x1="38" y1="42" x2="38" y2="48" stroke="#1a202c" stroke-width="2"/></svg>`,
  boss: `<svg viewBox="0 0 64 64"><path d="M12 12l10 14M52 12L42 26" stroke="#ffd700" stroke-width="5" stroke-linecap="round"/><circle cx="32" cy="35" r="20" fill="#742a2a" stroke="#f56565" stroke-width="3"/><polygon points="22,31 29,34 23,36" fill="#ffd700"/><polygon points="42,31 35,34 41,36" fill="#ffd700"/><path d="M22 45h20" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/></svg>`
};

const UNIT_DEFS = {
  knight: { name: 'Royal Knight',  art: ART.knight, hp: 44, dmg: 15 },
  archer: { name: 'Shadow Archer', art: ART.archer, hp: 30, dmg: 19 },
  guard:  { name: 'Iron Paladin',  art: ART.guard,  hp: 74, dmg: 10 },
  mage:   { name: 'Flame Warlock', art: ART.mage,   hp: 28, dmg: 23 }
};

const WHEEL_SYMBOLS = [
  { id: 'knight', art: ART.knight, label: 'KNIGHT' },
  { id: 'archer', art: ART.archer, label: 'ARCHER' },
  { id: 'guard',  art: ART.guard,  label: 'PALADIN' },
  { id: 'mage',   art: ART.mage,   label: 'WARLOCK' },
  { id: 'coin',   art: ART.coin,   label: '+14 GOLD' }
];

const RELICS = [
  { name: '⚔️ Crimson Greatsword', desc: '+30% Attack Damage for all vanguard units', apply: s => s.dmgMult += 0.30 },
  { name: '🛡️ Aegis Crest',        desc: '+35% Max Health for all vanguard units',    apply: s => s.hpMult += 0.35 },
  { name: '🪙 Royal Treasury',     desc: '+10 Bonus Gold earned after every floor',   apply: s => s.bonusGold += 10 },
  { name: '🎰 Master Spindle',     desc: 'Reduce Wheel Spin cost by 1 Gold',          apply: s => s.spinCost = Math.max(2, s.spinCost - 1) },
  { name: '❤️ Sovereign Elixir',   desc: 'Restore +35 Commander Health immediately',  apply: s => s.heroHp = Math.min(100, s.heroHp + 35) }
];

const state = {
  heroHp: 100,
  gold: 30,
  spinCost: 5,
  floor: 1,
  maxFloors: 25,
  busy: false,
  grid: ['knight', 'archer', 'knight', 'guard', 'coin', 'mage', 'archer', 'knight', 'guard'],
  allies: [null, null, null],
  enemies: [null, null, null],
  dmgMult: 1,
  hpMult: 1,
  bonusGold: 0
};

const enemyRow = document.getElementById('enemy-row');
const allyRow = document.getElementById('ally-row');
const slotGrid = document.getElementById('slot-grid');
const turnBanner = document.getElementById('turn-banner');
const spinBtn = document.getElementById('spin-btn');
const attackBtn = document.getElementById('attack-btn');
const soundBtn = document.getElementById('sound-btn');
const titleScreen = document.getElementById('title-screen');

document.getElementById('start-btn').addEventListener('click', () => {
  SoundFX.init();
  titleScreen.classList.add('hidden');
});

document.getElementById('help-btn').addEventListener('click', () => {
  titleScreen.classList.remove('hidden');
});

soundBtn.addEventListener('click', () => {
  SoundFX.muted = !SoundFX.muted;
  soundBtn.textContent = SoundFX.muted ? '🔇' : '🔊';
});

function setBanner(msg, color = '#f6e05e') {
  turnBanner.textContent = msg;
  turnBanner.style.color = color;
}

function renderSlots(matched = []) {
  slotGrid.innerHTML = '';
  state.grid.forEach((id, idx) => {
    const sym = WHEEL_SYMBOLS.find(s => s.id === id);
    const cell = document.createElement('div');
    cell.className = 'slot-cell' + (matched.includes(idx) ? ' matched' : '');
    cell.innerHTML = `${sym.art}<span style="font-size:0.54rem;color:#e2d5c1;font-weight:800;margin-top:2px;">${sym.label}</span>`;
    slotGrid.appendChild(cell);
  });
}

function renderArena() {
  enemyRow.innerHTML = '';
  state.enemies.forEach((e, idx) => {
    const card = document.createElement('div');
    if (!e) {
      card.className = 'battle-card empty-slot';
      card.textContent = 'SLAIN';
    } else {
      card.className = 'battle-card enemy' + (e.isBoss ? ' boss-card' : '');
      card.id = `enemy-card-${idx}`;
      card.innerHTML = `
        <div class="card-stars">${e.isBoss ? '👑 BOSS' : 'ENEMY'}</div>
        <div class="card-art">${e.art}</div>
        <div class="card-name">${e.name}</div>
        <div class="card-stats">
          <span style="color:#feb2b2;">⚔️${e.dmg}</span>
          <span style="color:#68d391;">❤️${Math.max(0, e.hp)}</span>
        </div>`;
    }
    enemyRow.appendChild(card);
  });

  allyRow.innerHTML = '';
  state.allies.forEach((a, idx) => {
    const card = document.createElement('div');
    if (!a) {
      card.className = 'battle-card empty-slot';
      card.textContent = 'SUMMON SLOT';
    } else {
      card.className = 'battle-card ally';
      card.id = `ally-card-${idx}`;
      card.innerHTML = `
        <div class="card-stars">${'★'.repeat(a.level)}</div>
        <div class="card-art">${a.art}</div>
        <div class="card-name">${a.name}</div>
        <div class="card-stats">
          <span style="color:#90cdf4;">⚔️${a.dmg}</span>
          <span style="color:#68d391;">❤️${Math.max(0, a.hp)}</span>
        </div>`;
    }
    allyRow.appendChild(card);
  });
}

function updateHUD() {
  document.getElementById('hero-hp').textContent = Math.max(0, Math.floor(state.heroHp));
  document.getElementById('stage-num').textContent = state.floor;
  document.getElementById('gold-count').textContent = state.gold;
  document.getElementById('spin-cost').textContent = state.spinCost;

  spinBtn.disabled = state.busy || state.gold < state.spinCost;
  const hasAllies = state.allies.some(a => a !== null);
  attackBtn.disabled = state.busy || !hasAllies;

  if (!spinBtn.disabled && state.floor === 1 && state.gold === 30) {
    spinBtn.classList.add('pulse-guide');
    attackBtn.classList.remove('pulse-guide');
  } else if (!attackBtn.disabled) {
    spinBtn.classList.remove('pulse-guide');
    attackBtn.classList.add('pulse-guide');
  } else {
    spinBtn.classList.remove('pulse-guide');
    attackBtn.classList.remove('pulse-guide');
  }
}
const sleep = ms => new Promise(res => setTimeout(res, ms));

function addAllyUnit(type, level = 1) {
  const def = UNIT_DEFS[type];
  if (!def) return;

  const existingIdx = state.allies.findIndex(a => a && a.type === type && a.level === level && level < 3);
  if (existingIdx !== -1) {
    state.allies[existingIdx] = null;
    SoundFX.mergeUp();
    setBanner(`★ ${def.name.toUpperCase()} EVOLVED TO TIER ${level + 1}!`, '#ffd700');
    addAllyUnit(type, level + 1);
    return;
  }

  const emptyIdx = state.allies.findIndex(a => a === null);
  const mult = Math.pow(1.9, level - 1);
  const newUnit = {
    type,
    name: def.name,
    art: def.art,
    level,
    hp: Math.round(def.hp * mult * state.hpMult),
    maxHp: Math.round(def.hp * mult * state.hpMult),
    dmg: Math.round(def.dmg * mult * state.dmgMult)
  };

  if (emptyIdx !== -1) {
    state.allies[emptyIdx] = newUnit;
  } else {
    let weakestIdx = 0;
    for (let i = 1; i < 3; i++) {
      if (state.allies[i].hp < state.allies[weakestIdx].hp) weakestIdx = i;
    }
    state.allies[weakestIdx] = newUnit;
  }
}

spinBtn.addEventListener('click', () => {
  if (state.busy || state.gold < state.spinCost) return;
  SoundFX.init();
  state.busy = true;
  state.gold -= state.spinCost;
  updateHUD();

  let ticks = 0;
  const timer = setInterval(() => {
    SoundFX.spinTick();
    state.grid = state.grid.map(() => WHEEL_SYMBOLS[Math.floor(Math.random() * WHEEL_SYMBOLS.length)].id);
    renderSlots();
    document.querySelectorAll('.slot-cell').forEach(c => c.classList.add('spinning'));
    ticks++;
    if (ticks >= 7) {
      clearInterval(timer);
      evaluateWheel();
    }
  }, 60);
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
        setBanner('JACKPOT! +14 ROYAL GOLD!', '#ffd700');
      } else {
        addAllyUnit(sym, 2);
        setBanner(`3x LINE! SUMMONED TIER-2 ${UNIT_DEFS[sym].name.toUpperCase()}!`, '#63b3ed');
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
        setBanner('PAIR OF COINS! +6 GOLD', '#ffd700');
      } else {
        addAllyUnit(pair, 1);
        setBanner(`PAIR MATCH! SUMMONED ${UNIT_DEFS[pair].name.toUpperCase()}`, '#90cdf4');
      }
    } else {
      matched.add(4);
      state.gold += 3;
      setBanner('NO LINE — +3 CONSOLATION GOLD', '#fbd38d');
    }
  }

  renderSlots([...matched]);
  renderArena();
  state.busy = false;
  updateHUD();
}

attackBtn.addEventListener('click', async () => {
  if (state.busy || !state.allies.some(a => a !== null)) return;
  SoundFX.init();
  state.busy = true;
  updateHUD();

  // 1. Allies strike enemy line
  for (let i = 0; i < 3; i++) {
    const ally = state.allies[i];
    if (!ally) continue;
    const targetIdx = state.enemies.findIndex(e => e !== null);
    if (targetIdx === -1) break;

    const cardEl = document.getElementById(`ally-card-${i}`);
    const targetEl = document.getElementById(`enemy-card-${targetIdx}`);
    if (cardEl) cardEl.classList.add('lunging');
    if (targetEl) targetEl.classList.add('hit-flash');
    SoundFX.swordHit();

    if (ally.type === 'mage') {
      setBanner(`${ally.name} blasts ALL foes for ${ally.dmg} DMG!`, '#d6bcfa');
      state.enemies.forEach(e => { if (e) e.hp -= ally.dmg; });
    } else if (ally.type === 'guard') {
      const target = state.enemies[targetIdx];
      target.hp -= ally.dmg;
      state.allies.forEach(a => { if (a) a.hp = Math.min(a.maxHp, a.hp + 5 * ally.level); });
      setBanner(`${ally.name} strikes & bolsters vanguard HP!`, '#fbd38d');
    } else {
      const target = state.enemies[targetIdx];
      target.hp -= ally.dmg;
      setBanner(`${ally.name} strikes ${target.name} for ${ally.dmg} DMG!`, '#63b3ed');
    }

    await sleep(420);
    if (cardEl) cardEl.classList.remove('lunging');
    state.enemies = state.enemies.map(e => (e && e.hp <= 0 ? null : e));
    renderArena();
    await sleep(180);
  }

  if (state.enemies.every(e => e === null)) {
    SoundFX.waveWin();
    const reward = 14 + state.floor * 2 + state.bonusGold;
    state.gold += reward;
    updateHUD();
    showModal(true, reward);
    return;
  }

  // 2. Enemies retaliate
  for (let i = 0; i < 3; i++) {
    const enemy = state.enemies[i];
    if (!enemy) continue;

    const cardEl = document.getElementById(`enemy-card-${i}`);
    if (cardEl) cardEl.classList.add('lunging');
    SoundFX.castleHit();

    const frontAllyIdx = state.allies.findIndex(a => a !== null);
    if (frontAllyIdx !== -1) {
      const victim = state.allies[frontAllyIdx];
      const victimEl = document.getElementById(`ally-card-${frontAllyIdx}`);
      if (victimEl) victimEl.classList.add('hit-flash');
      victim.hp -= enemy.dmg;
      setBanner(`${enemy.name} hits ${victim.name} for ${enemy.dmg} DMG!`, '#feb2b2');
    } else {
      state.heroHp -= enemy.dmg;
      setBanner(`${enemy.name} strikes COMMANDER for ${enemy.dmg} DMG!`, '#fc8181');
    }

    await sleep(420);
    if (cardEl) cardEl.classList.remove('lunging');
    state.allies = state.allies.map(a => (a && a.hp <= 0 ? null : a));
    renderArena();
    updateHUD();
    await sleep(180);

    if (state.heroHp <= 0) {
      state.heroHp = 0;
      updateHUD();
      showModal(false);
      return;
    }
  }

  setBanner('YOUR TURN — SPIN WHEEL OR END TURN!', '#f6e05e');
  state.busy = false;
  updateHUD();
});

function spawnFloorEnemies(floor) {
  const isBossFloor = floor % 5 === 0;
  const mult = Math.pow(1.18, floor - 1);

  if (isBossFloor) {
    state.enemies = [
      { name: 'Bone Guard', art: ART.skeleton, hp: Math.round(36 * mult), dmg: Math.round(8 * mult), isBoss: false },
      { name: 'Dread Lord', art: ART.boss,     hp: Math.round(120 * mult), dmg: Math.round(16 * mult), isBoss: true },
      { name: 'Bone Guard', art: ART.skeleton, hp: Math.round(36 * mult), dmg: Math.round(8 * mult), isBoss: false }
    ];
  } else {
    const pool = [
      { name: 'Goblin Raider', art: ART.goblin,   hp: 28, dmg: 7 },
      { name: 'Bone Warrior',  art: ART.skeleton, hp: 36, dmg: 8 }
    ];
    const count = floor === 1 ? 2 : 3;
    state.enemies = [null, null, null];
    for (let i = 0; i < count; i++) {
      const pick = pool[Math.floor(Math.random() * pool.length)];
      state.enemies[i] = {
        name: pick.name,
        art: pick.art,
        hp: Math.round(pick.hp * mult),
        dmg: Math.round(pick.dmg * mult),
        isBoss: false
      };
    }
  }
}

function showModal(win, reward = 0) {
  const modal = document.getElementById('reward-modal');
  const title = document.getElementById('modal-title');
  const desc = document.getElementById('modal-desc');
  const box = document.getElementById('reward-choices');
  box.innerHTML = '';

  if (!win) {
    title.textContent = 'VANGUARD FALLEN';
    desc.textContent = `You conquered up to Floor ${state.floor} of ${state.maxFloors}`;
    const btn = document.createElement('div');
    btn.className = 'choice-card';
    btn.style.textAlign = 'center';
    btn.innerHTML = `<strong style="color:#ffd700;font-size:1.1rem;">⚔️ START NEW RUN</strong>`;
    btn.onclick = () => { modal.classList.add('hidden'); initGame(); };
    box.appendChild(btn);
    modal.classList.remove('hidden');
    return;
  }

  if (state.floor >= state.maxFloors) {
    title.textContent = '👑 GRAND CHAMPION!';
    desc.textContent = 'You conquered all 25 floors of Crown Spin Tactics!';
    const btn = document.createElement('div');
    btn.className = 'choice-card';
    btn.style.textAlign = 'center';
    btn.innerHTML = `<strong style="color:#ffd700;font-size:1.1rem;">🏆 PLAY AGAIN</strong>`;
    btn.onclick = () => { modal.classList.add('hidden'); initGame(); };
    box.appendChild(btn);
    modal.classList.remove('hidden');
    return;
  }

  title.textContent = `FLOOR ${state.floor} CLEARED! (+${reward}g)`;
  desc.textContent = 'Select a royal relic to empower your campaign:';
  [...RELICS].sort(() => 0.5 - Math.random()).slice(0, 3).forEach(rel => {
    const c = document.createElement('div');
    c.className = 'choice-card';
    c.innerHTML = `<strong style="color:#ffd700">${rel.name}</strong><br><small style="color:#e2d5c1">${rel.desc}</small>`;
    c.onclick = () => {
      rel.apply(state);
      state.floor++;
      spawnFloorEnemies(state.floor);
      renderArena();
      setBanner(`FLOOR ${state.floor} — PLAN YOUR SPIN!`, '#f6e05e');
      modal.classList.add('hidden');
      state.busy = false;
      updateHUD();
    };
    box.appendChild(c);
  });
  modal.classList.remove('hidden');
}

function initGame() {
  state.heroHp = 100;
  state.gold = 30;
  state.spinCost = 5;
  state.floor = 1;
  state.busy = false;
  state.dmgMult = 1;
  state.hpMult = 1;
  state.bonusGold = 0;
  state.allies = [null, null, null];
  addAllyUnit('knight', 1);
  spawnFloorEnemies(1);
  renderSlots();
  renderArena();
  setBanner('STEP 1: TAP SPIN WHEEL TO SUMMON HEROES', '#f6e05e');
  updateHUD();
}

initGame();
