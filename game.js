const UNIT_DEFS = {
  knight: { name: 'Royal Knight',  icon: '⚔️', hp: 42, dmg: 14, skill: 'Strikes front foe' },
  archer: { name: 'Shadow Archer', icon: '🏹', hp: 28, dmg: 18, skill: 'Pierces back row' },
  guard:  { name: 'Iron Paladin',  icon: '🛡️', hp: 70, dmg: 9,  skill: 'Shields allies +4' },
  mage:   { name: 'Flame Warlock', icon: '🔮', hp: 26, dmg: 22, skill: 'Burns all enemies' }
};

const WHEEL_SYMBOLS = [
  { id: 'knight', icon: '⚔️', label: 'KNIGHT' },
  { id: 'archer', icon: '🏹', label: 'ARCHER' },
  { id: 'guard',  icon: '🛡️', label: 'PALADIN' },
  { id: 'mage',   icon: '🔮', label: 'WARLOCK' },
  { id: 'coin',   icon: '🪙', label: '+12 GOLD' }
];

const RELICS = [
  { name: '⚔️ Crimson Blade',  desc: '+30% Attack Damage for all units',  apply: s => s.dmgMult += 0.30 },
  { name: '🛡️ Aegis Crest',    desc: '+35% Max Health for all units',     apply: s => s.hpMult += 0.35 },
  { name: '🪙 Golden Crown',   desc: '+10 Gold bonus after every floor',  apply: s => s.bonusGold += 10 },
  { name: '🎰 Lucky Spindle',  desc: 'Reduce Wheel Spin cost by 1 Gold',  apply: s => s.spinCost = Math.max(2, s.spinCost - 1) },
  { name: '❤️ Royal Elixir',   desc: 'Restore +35 Commander Health now',  apply: s => s.heroHp = Math.min(100, s.heroHp + 35) }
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
    cell.innerHTML = `<div style="display:flex;flex-direction:column;align-items:center;line-height:1;">
      <span>${sym.icon}</span>
      <span style="font-size:0.55rem;color:#d6c7b2;font-weight:800;margin-top:3px;">${sym.label}</span>
    </div>`;
    slotGrid.appendChild(cell);
  });
}

function renderArena() {
  enemyRow.innerHTML = '';
  state.enemies.forEach((e, idx) => {
    const card = document.createElement('div');
    if (!e) {
      card.className = 'battle-card empty-slot';
      card.textContent = 'DEFEATED';
    } else {
      card.className = 'battle-card enemy';
      card.id = `enemy-card-${idx}`;
      card.innerHTML = `
        <div class="card-stars">${e.isBoss ? '👑 BOSS' : 'FOE'}</div>
        <div class="card-art">${e.icon}</div>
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
      card.textContent = 'EMPTY SLOT';
    } else {
      card.className = 'battle-card ally';
      card.id = `ally-card-${idx}`;
      card.innerHTML = `
        <div class="card-stars">${'★'.repeat(a.level)}</div>
        <div class="card-art">${a.icon}</div>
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
}
const sleep = ms => new Promise(res => setTimeout(res, ms));

function addAllyUnit(type, level = 1) {
  const def = UNIT_DEFS[type];
  if (!def) return;

  // Auto-merge if matching unit & level exists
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
    icon: def.icon,
    level,
    hp: Math.round(def.hp * mult * state.hpMult),
    maxHp: Math.round(def.hp * mult * state.hpMult),
    dmg: Math.round(def.dmg * mult * state.dmgMult)
  };

  if (emptyIdx !== -1) {
    state.allies[emptyIdx] = newUnit;
  } else {
    // Replace weakest unit if board is full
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
        setBanner(`3x MATCH! SUMMONED TIER-2 ${UNIT_DEFS[sym].name.toUpperCase()}!`, '#63b3ed');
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

  // 1. Allies attack phase
  for (let i = 0; i < 3; i++) {
    const ally = state.allies[i];
    if (!ally) continue;
    const targetIdx = state.enemies.findIndex(e => e !== null);
    if (targetIdx === -1) break;

    const cardEl = document.getElementById(`ally-card-${i}`);
    if (cardEl) cardEl.classList.add('lunging');
    SoundFX.swordHit();

    if (ally.type === 'mage') {
      setBanner(`${ally.name} blasts ALL enemies for ${ally.dmg} DMG!`, '#d6bcfa');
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

  // Check Floor Victory
  if (state.enemies.every(e => e === null)) {
    SoundFX.waveWin();
    const reward = 14 + state.floor * 2 + state.bonusGold;
    state.gold += reward;
    updateHUD();
    showModal(true, reward);
    return;
  }

  // 2. Enemies counter-attack phase
  for (let i = 0; i < 3; i++) {
    const enemy = state.enemies[i];
    if (!enemy) continue;

    const cardEl = document.getElementById(`enemy-card-${i}`);
    if (cardEl) cardEl.classList.add('lunging');
    SoundFX.castleHit();

    const frontAllyIdx = state.allies.findIndex(a => a !== null);
    if (frontAllyIdx !== -1) {
      const victim = state.allies[frontAllyIdx];
      victim.hp -= enemy.dmg;
      setBanner(`${enemy.name} hits ${victim.name} for ${enemy.dmg} DMG!`, '#feb2b2');
    } else {
      state.heroHp -= enemy.dmg;
      setBanner(`${enemy.name} strikes YOU directly for ${enemy.dmg} DMG!`, '#fc8181');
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
      { name: 'Dark Guard', icon: '💀', hp: Math.round(35 * mult), dmg: Math.round(8 * mult), isBoss: false },
      { name: 'Dread Lord', icon: '👹', hp: Math.round(115 * mult), dmg: Math.round(16 * mult), isBoss: true },
      { name: 'Dark Guard', icon: '💀', hp: Math.round(35 * mult), dmg: Math.round(8 * mult), isBoss: false }
    ];
  } else {
    const pool = [
      { name: 'Goblin Raider', icon: '👺', hp: 28, dmg: 7 },
      { name: 'Dire Wolf',     icon: '🐺', hp: 24, dmg: 9 },
      { name: 'Bone Warrior',  icon: '💀', hp: 36, dmg: 8 }
    ];
    const count = floor === 1 ? 2 : 3;
    state.enemies = [null, null, null];
    for (let i = 0; i < count; i++) {
      const pick = pool[Math.floor(Math.random() * pool.length)];
      state.enemies[i] = {
        name: pick.name,
        icon: pick.icon,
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
    desc.textContent = `You fought bravely up to Floor ${state.floor} of ${state.maxFloors}`;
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
  desc.textContent = 'Choose one ancient relic to empower your run:';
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
  setBanner('SPIN TO SUMMON • END TURN TO ATTACK!', '#f6e05e');
  updateHUD();
}

initGame();
