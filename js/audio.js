// Procedural Web Audio API sound engine — zero external assets required.
// Synthesizes: ambient cosmic harmonic bed, final-10s crystalline ticks,
// grand midnight cathedral chime chord, firework launch whooshes, booms & crackles.

export class CelebrationAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noiseBuffer = null;
    this.padGain = null;
    this.padNodes = [];
    this.enabled = false;
  }

  _ensureContext() {
    if (this.ctx) return true;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;

    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.0001;

    // Gentle compressor so overlapping firework bursts stay lush, never clipping.
    const compressor = this.ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 18;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.18;

    this.master.connect(compressor);
    compressor.connect(this.ctx.destination);

    // Pre-generate 2 seconds of white noise for booms, whooshes, and shimmer crackles.
    const sr = this.ctx.sampleRate;
    this.noiseBuffer = this.ctx.createBuffer(1, sr * 2, sr);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    this._initAmbientPad();
    return true;
  }

  _initAmbientPad() {
    const now = this.ctx.currentTime;
    this.padGain = this.ctx.createGain();
    this.padGain.gain.value = 0.055;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 540;
    filter.Q.value = 0.7;

    this.padGain.connect(filter);
    filter.connect(this.master);

    // Warm suspended major-9th celestial chord (F2, C3, G3, A3, E4).
    const freqs = [87.31, 130.81, 196.0, 220.0, 329.63];
    for (const f of freqs) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);

      const detuneLfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      detuneLfo.frequency.value = 0.06 + Math.random() * 0.05;
      lfoGain.gain.value = 4.5;
      detuneLfo.connect(lfoGain);
      lfoGain.connect(osc.detune);

      const oscGain = this.ctx.createGain();
      oscGain.gain.value = f < 150 ? 0.34 : 0.16;

      osc.connect(oscGain);
      oscGain.connect(this.padGain);

      osc.start(now);
      detuneLfo.start(now);
      this.padNodes.push(osc, detuneLfo);
    }
  }

  async toggle() {
    if (!this._ensureContext()) return false;
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }

    this.enabled = !this.enabled;
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(this.enabled ? 0.65 : 0.0001, now, 0.18);
    return this.enabled;
  }

  playTick(secondsLeft = 10) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const urgency = 1 - Math.min(10, Math.max(0, secondsLeft)) / 10;

    // Crystalline bell tick rising subtly toward midnight
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    const baseFreq = 660 + urgency * 280;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.6, now + 0.11);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.14 + urgency * 0.1, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);

    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.26);

    // Deep subtle heartbeat pulse on final 5 seconds
    if (secondsLeft <= 5) {
      const sub = this.ctx.createOscillator();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(92, now);
      sub.frequency.exponentialRampToValueAtTime(42, now + 0.28);

      const subGain = this.ctx.createGain();
      subGain.gain.setValueAtTime(0.0001, now);
      subGain.gain.linearRampToValueAtTime(0.28, now + 0.012);
      subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);

      sub.connect(subGain);
      subGain.connect(this.master);
      sub.start(now);
      sub.stop(now + 0.36);
    }
  }

  playMidnightChime() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Subterranean shockwave boom
    this.playBurst(1.3, 0);

    // Majestic cathedral harmonic bell chord (C major 9 + shimmer overtones)
    const notes = [130.81, 196.0, 261.63, 329.63, 392.0, 493.88, 587.33, 783.99];
    notes.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.045);

      const overtone = this.ctx.createOscillator();
      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(freq * 2.003, now + idx * 0.045);

      const gain = this.ctx.createGain();
      const peak = 0.14 / (1 + idx * 0.16);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.045);
      gain.gain.linearRampToValueAtTime(peak, now + idx * 0.045 + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.045 + 4.4);

      const og = this.ctx.createGain();
      og.gain.value = 0.28;

      osc.connect(gain);
      overtone.connect(og);
      og.connect(gain);
      gain.connect(this.master);

      osc.start(now + idx * 0.045);
      overtone.start(now + idx * 0.045);
      osc.stop(now + idx * 0.045 + 4.5);
      overtone.stop(now + idx * 0.045 + 4.5);
    });
  }

  playLaunch(pan = 0) {
    if (!this.enabled || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(600, now);
    filter.frequency.exponentialRampToValueAtTime(2100 + Math.random() * 500, now + 0.45);
    filter.Q.value = 3.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.045, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);

    const panner = this._createPanner(pan);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(panner);
    panner.connect(this.master);

    src.start(now, Math.random() * 0.5, 0.6);
  }

  playBurst(intensity = 1, pan = 0) {
    if (!this.enabled || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const panner = this._createPanner(pan);
    panner.connect(this.master);

    // Muffled low firework thump
    const thump = this.ctx.createOscillator();
    thump.type = 'sine';
    const startHz = 115 + Math.random() * 25;
    thump.frequency.setValueAtTime(startHz, now);
    thump.frequency.exponentialRampToValueAtTime(28, now + 0.38);

    const thumpGain = this.ctx.createGain();
    thumpGain.gain.setValueAtTime(0.0001, now);
    thumpGain.gain.linearRampToValueAtTime(0.22 * intensity, now + 0.008);
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);

    thump.connect(thumpGain);
    thumpGain.connect(panner);
    thump.start(now);
    thump.stop(now + 0.48);

    // Filtered noise burst tail
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1600 * intensity, now);
    lp.frequency.exponentialRampToValueAtTime(260, now + 0.95);

    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.0001, now);
    ng.gain.linearRampToValueAtTime(0.18 * intensity, now + 0.015);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 1.05);

    noise.connect(lp);
    lp.connect(ng);
    ng.connect(panner);
    noise.start(now, Math.random() * 0.6, 1.1);

    // Delicate golden sparkle crackles
    const crackleCount = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < crackleCount; i++) {
      const delay = 0.08 + Math.random() * 0.42;
      const cSrc = this.ctx.createBufferSource();
      cSrc.buffer = this.noiseBuffer;

      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 3400 + Math.random() * 2400;

      const cg = this.ctx.createGain();
      cg.gain.setValueAtTime(0.0001, now + delay);
      cg.gain.linearRampToValueAtTime(0.045 * intensity, now + delay + 0.003);
      cg.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.055);

      cSrc.connect(hp);
      hp.connect(cg);
      cg.connect(panner);
      cSrc.start(now + delay, Math.random() * 1.2, 0.07);
    }
  }

  _createPanner(pan) {
    if (this.ctx.createStereoPanner) {
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      return p;
    }
    return this.ctx.createGain();
  }

  dispose() {
    for (const node of this.padNodes) {
      try {
        node.stop();
      } catch {
        // Already stopped
      }
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
    }
  }
}
