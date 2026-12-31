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
