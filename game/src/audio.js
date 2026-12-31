// Synthesised sound: stone rumble, broom swish, granite clack, score chime.
// Everything is generated with WebAudio — no audio files, nothing to load.

export class RinkAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.rumbleGain = null;
    this.sweepGain = null;
  }

  // Browsers only allow audio after a user gesture; call this on any input.
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(this.ctx.destination);
    this.rumbleGain = this.loopNoise(240, 'lowpass');
    this.sweepGain = this.loopNoise(2600, 'bandpass');
  }

  loopNoise(freq, type) {
    const ctx = this.ctx;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      // Pinkish noise: integrate white noise a little for a softer hiss.
      last = last * 0.94 + (Math.random() * 2 - 1) * 0.06;
      data[i] = last * 3.2;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(this.master);
    source.start();
    return gain;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.9;
  }

  // Stone speed 0..545 px/s drives the rumble; sweeping adds the swish.
  updateSlide(speed, sweeping) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rumble = Math.min(0.34, speed / 1500);
    this.rumbleGain.gain.setTargetAtTime(rumble, t, 0.08);
    this.sweepGain.gain.setTargetAtTime(sweeping && speed > 20 ? 0.16 : 0, t, 0.05);
  }

  clack(strength) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const volume = Math.min(0.7, 0.12 + strength / 420);
    // Granite click: a short filtered noise burst plus a high partial.
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 0.09, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.012));
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1900;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(this.master);
    source.start(t);
    const osc = ctx.createOscillator();
    osc.frequency.value = 3150;
    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(volume * 0.35, t);
    oscGain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(oscGain).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  release() {
    this.tone(196, 0.12, 0.12, 'sine');
  }

  click() {
    this.tone(660, 0.05, 0.08, 'triangle');
  }

  scoreChime(points) {
    if (!this.ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    for (let i = 0; i < Math.min(notes.length, 1 + points); i++) {
      setTimeout(() => this.tone(notes[i], 0.34, 0.14, 'sine'), i * 110);
    }
  }

  tone(freq, seconds, volume, type) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  }
}
