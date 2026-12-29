// Synthesised sound: granite on pebbled ice, the clack of a take-out, brush
// swish while sweeping, and small musical cues for the scoreboard. No audio
// files — everything is WebAudio, created on the first user gesture.

export class CurlingAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.slideGain = null;
    this.sweepGain = null;
  }

  ensure() {
    if (this.ctx || typeof AudioContext === 'undefined') return;
    const ctx = new AudioContext();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0.55;
    this.master.connect(ctx.destination);
    this.slideGain = this.noiseLoop(420, 0.7);
    this.sweepGain = this.noiseLoop(2400, 1.6);
  }

  noiseLoop(filterFreq, q) {
    const ctx = this.ctx;
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = last * 3.2;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(this.master);
    source.start();
    return gain;
  }

  // Called every frame with the delivered stone's speed and sweep intensity.
  setSlide(speed, sweeping) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const slide = this.muted ? 0 : Math.min(0.16, speed * 0.028);
    this.slideGain.gain.setTargetAtTime(slide, t, 0.08);
    const swish = this.muted ? 0 : sweeping * 0.11;
    this.sweepGain.gain.setTargetAtTime(swish, t, 0.05);
  }

  clack(power) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1900 + Math.random() * 500, t);
    osc.frequency.exponentialRampToValueAtTime(620, t + 0.07);
    const gain = ctx.createGain();
    const level = Math.min(0.5, 0.1 + power * 0.16);
    gain.gain.setValueAtTime(level, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  release() {
    this.tone(320, 0.09, 'sine', 0.12);
  }

  score(points) {
    const base = points > 0 ? [523, 659, 784] : [392, 330];
    base.forEach((freq, i) => setTimeout(() => this.tone(freq, 0.22, 'sine', 0.14), i * 110));
  }

  win() {
    [523, 659, 784, 1047].forEach((freq, i) =>
      setTimeout(() => this.tone(freq, 0.34, 'triangle', 0.16), i * 150));
  }

  ui() {
    this.tone(660, 0.05, 'sine', 0.06);
  }

  tone(freq, seconds, type, level) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(level, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) this.setSlide(0, 0);
    return this.muted;
  }
}
