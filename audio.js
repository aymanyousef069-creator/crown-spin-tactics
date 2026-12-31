const SoundFX = {
  ctx: null,
  muted: false,

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  },

  playTone(freq, type, duration, vol = 0.12, slideTo = null) {
    if (this.muted) return;
    this.init();
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, this.ctx.currentTime + duration);
    }
    gain.gain.setValueAtTime(vol, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + duration);
  },

  spinTick() {
    this.playTone(320, 'triangle', 0.05, 0.08, 180);
  },

  matchWin() {
    this.playTone(523.25, 'sine', 0.15, 0.15);
    setTimeout(() => this.playTone(659.25, 'sine', 0.15, 0.15), 80);
    setTimeout(() => this.playTone(783.99, 'triangle', 0.25, 0.18), 160);
  },

  swordHit() {
    this.playTone(160, 'sawtooth', 0.09, 0.09, 55);
  },

  mergeUp() {
    this.playTone(300, 'sine', 0.3, 0.16, 900);
  },

  waveWin() {
    [440, 554, 659, 880].forEach((f, i) => {
      setTimeout(() => this.playTone(f, 'triangle', 0.22, 0.15), i * 110);
    });
  },

  castleHit() {
    this.playTone(95, 'square', 0.22, 0.16, 40);
  }
};
