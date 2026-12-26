import { clamp } from './core/rng';

/** Bütün sesler WebAudio ile anlık üretilir; ses dosyası yoktur. */
export class Sound {
  private c: AudioContext | null = null; private out!: GainNode; private noise!: AudioBuffer; private wet!: ConvolverNode;
  private vol = 0.8; private amb: { o: OscillatorNode[]; g: GainNode; f: BiquadFilterNode; ng: GainNode } | null = null; private motor: { g: GainNode; o: OscillatorNode } | null = null;
  private combo = 0; private lastPick = 0; private mTimer = 0;
  start() {
    if (this.c) { void this.c.resume(); return; }
    try {
      const c = (this.c = new AudioContext()); this.out = c.createGain(); this.out.gain.value = this.vol;
      const comp = c.createDynamicsCompressor(); this.out.connect(comp).connect(c.destination);
      this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const ir = c.createBuffer(2, c.sampleRate * 1.8, c.sampleRate); for (let k = 0; k < 2; k++) { const a = ir.getChannelData(k); for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / a.length, 3.2); }
      this.wet = c.createConvolver(); this.wet.buffer = ir; const wg = c.createGain(); wg.gain.value = 0.35; this.wet.connect(wg).connect(this.out);
      const g = c.createGain(), f = c.createBiquadFilter(), ng = c.createGain(); g.gain.value = 0; f.type = 'lowpass'; f.frequency.value = 300; ng.gain.value = 0.05;
      const o = [55, 82.5, 110.4].map((q) => { const x = c.createOscillator(); x.type = 'triangle'; x.frequency.value = q; x.connect(f); x.start(); return x; });
      const n = c.createBufferSource(); n.buffer = this.noise; n.loop = true; n.connect(ng).connect(f); n.start(); f.connect(g).connect(this.out); this.amb = { o, g, f, ng };
      const mg = c.createGain(), mo = c.createOscillator(), mf = c.createBiquadFilter(); mg.gain.value = 0; mo.type = 'sawtooth'; mo.frequency.value = 96; mf.type = 'lowpass'; mf.frequency.value = 900; mo.connect(mf).connect(mg).connect(this.out); mo.start(); this.motor = { g: mg, o: mo };
    } catch { this.c = null; }
  }
  volume(v: number) { this.vol = v; if (this.c) this.out.gain.setTargetAtTime(v, this.c.currentTime, 0.03); }
  suspend(on: boolean) { if (this.c) void (on ? this.c.suspend() : this.c.resume()); }
  private burst(type: BiquadFilterType, f0: number, f1: number, q: number, dur: number, gain: number, pan = 0, when = 0, wet = false) {
    const c = this.c; if (!c) return; const t = c.currentTime + when;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner();
    s.buffer = this.noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); p.pan.value = pan;
    s.connect(f).connect(g).connect(p).connect(this.out); if (wet) p.connect(this.wet); s.start(t, Math.random() * 1.5, dur + 0.05);
  }
  private tone(type: OscillatorType, f0: number, f1: number, dur: number, gain: number, when = 0, pan = 0, wet = false, att = 0.004) {
    const c = this.c; if (!c) return; const t = c.currentTime + when;
    const o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); p.pan.value = pan;
    o.connect(g).connect(p).connect(this.out); if (wet) p.connect(this.wet); o.start(t); o.stop(t + dur + 0.05);
  }
  swing() { this.burst('bandpass', 700, 1500, 1.2, 0.09, 0.05); }
  /** Her katmanın kazma sesi ayrıdır: sünger boğuk, elyaf çıtır, saman kuru. */
  dig(layer: number, bite: number) {
    const r = 0.88 + Math.random() * 0.26, g = clamp(0.35 + bite, 0.35, 0.9), pan = Math.random() * 0.3 - 0.15;
    if (layer === 0) { this.tone('sine', 150 * r, 58, 0.13, 0.42 * g); this.burst('lowpass', 1500 * r, 260, 0.8, 0.17, 0.55 * g, pan); this.burst('bandpass', 2600 * r, 1500, 2, 0.05, 0.12 * g, pan, 0.02); }
    else if (layer === 1) { this.tone('triangle', 210 * r, 90, 0.09, 0.3 * g); this.burst('bandpass', 1900 * r, 700, 1.4, 0.13, 0.5 * g, pan); for (let i = 0; i < 3; i++) this.burst('highpass', 3800, 3000, 3, 0.02, 0.14 * g, pan, 0.03 + Math.random() * 0.09); }
    else { this.tone('triangle', 120 * r, 70, 0.11, 0.4 * g); this.burst('bandpass', 900 * r, 420, 1.1, 0.12, 0.45 * g, pan); for (let i = 0; i < 6; i++) this.burst('highpass', 2400 + Math.random() * 2600, 2000, 5, 0.014, 0.2 * g, pan, Math.random() * 0.14); }
  }
  clang(wall: boolean) { if (wall) { this.burst('lowpass', 500, 120, 1, 0.12, 0.4); return; } for (const f of [1320, 2140, 3170]) this.tone('square', f * (0.97 + Math.random() * 0.06), f, 0.14, 0.03, 0, 0, true); this.burst('highpass', 3000, 2000, 1, 0.03, 0.2); }
  pop() { this.tone('sine', 260, 720, 0.09, 0.25); }
  /** Art arda toplamak ezgiyi yükseltir. */
  collect(value: number) {
    const now = performance.now(); this.combo = now - this.lastPick < 2600 ? Math.min(9, this.combo + 1) : 0; this.lastPick = now;
    const f = 523.25 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16, 19, 21][this.combo] / 12);
    this.tone('triangle', f, f, 0.22, 0.2, 0, 0, true); this.tone('sine', f * 2, f * 2, 0.3, 0.1, 0.05, 0, true); if (value >= 40) this.tone('sine', f * 3, f * 3, 0.5, 0.09, 0.12, 0, true);
  }
  /** Baskın habercisi: duvarın içinde hızlanan tıkırtı. */
  bugWarn() { for (let i = 0; i < 16; i++) { const w = 1.9 * Math.sqrt(i / 16) + Math.random() * 0.03; this.burst('bandpass', 1500 + Math.random() * 1500, 900, 7, 0.028, 0.3, Math.sin(i * 0.9) * 0.8, w, true); } this.tone('sine', 62, 48, 1.8, 0.22, 0.1); }
  bugOut(pan: number) { this.burst('bandpass', 900, 2600, 1.5, 0.3, 0.4, pan); for (let i = 0; i < 5; i++) this.burst('highpass', 3000, 2400, 5, 0.02, 0.25, pan, i * 0.05); }
  bugLeap(pan: number) { this.tone('sawtooth', 320, 980, 0.2, 0.09, 0, pan); this.burst('highpass', 2600, 5200, 1, 0.2, 0.14, pan); }
  bugHit(k: number) { this.burst('lowpass', 1700, 300, 1.2, 0.12, 0.6); this.tone('square', 260 - k * 50, 110, 0.09, 0.12); this.tone('sine', 130, 60, 0.12, 0.45); }
  bugKill(k: number) { this.burst('lowpass', 2600, 160, 2.2, 0.26, 0.75, 0, 0, true); this.tone('sawtooth', 520 - k * 110, 70, 0.26, 0.16); this.tone('sine', 150, 45, 0.2, 0.5); this.coins(k); }
  bite() { this.burst('bandpass', 2100, 700, 3, 0.09, 0.6); this.tone('square', 170, 62, 0.22, 0.2); this.tone('sine', 90, 40, 0.28, 0.6); }
  spring(v: number) { for (let i = 0; i < 4; i++) this.tone('triangle', 150 + v * 9 + i * 46, 300 + v * 16 + i * 60, 0.3 - i * 0.04, 0.17 / (i + 1), i * 0.05, 0, true); }
  deny() { this.tone('square', 190, 150, 0.12, 0.06); this.tone('square', 150, 120, 0.14, 0.06, 0.12); }
  click() { this.burst('bandpass', 2600, 1800, 3, 0.03, 0.25); this.tone('sine', 700, 520, 0.05, 0.08); }
  coins(n: number) { for (let i = 0; i < Math.min(14, 3 + n); i++) { const f = 1500 + Math.random() * 1700; this.tone('triangle', f, f, 0.09, 0.08, i * 0.055, Math.random() - 0.5, true); this.burst('bandpass', 4200, 3600, 6, 0.02, 0.12, 0, i * 0.055); } }
  upgrade() { [0, 4, 7, 12].forEach((s, i) => this.tone('triangle', 392 * 2 ** (s / 12), 392 * 2 ** (s / 12), 0.35, 0.16, i * 0.08, 0, true)); this.burst('highpass', 4000, 8000, 1, 0.35, 0.06, 0, 0.2); }
  step(l: number) { this.burst('lowpass', l === 0 ? 380 : l === 1 ? 700 : 1300, 160, 0.7, 0.1, 0.13, Math.random() * 0.3 - 0.15); }
  climb() { this.burst('bandpass', 1200, 500, 1.3, 0.16, 0.14); }
  land(v: number) { this.tone('sine', 110, 38, 0.2, clamp(v * 0.03, 0.05, 0.6)); this.burst('lowpass', 700, 120, 0.8, 0.26, clamp(v * 0.03, 0.05, 0.6)); }
  rope() { this.burst('bandpass', 400, 2600, 2, 0.55, 0.3); this.tone('triangle', 180, 620, 0.5, 0.12); }
  warn() { this.tone('sine', 880, 880, 0.12, 0.12); this.tone('sine', 660, 660, 0.18, 0.12, 0.16); }
  gulp() { this.tone('sine', 190, 34, 0.9, 0.7); this.burst('lowpass', 1100, 70, 2.4, 1.1, 0.8, 0, 0, true); this.tone('sine', 70, 160, 0.16, 0.5, 0.95); this.tone('sine', 240, 60, 0.22, 0.5, 1.1, 0, true); }
  /** Tünelde düşüş: dönen rüzgâr ve alçalan uğultu. */
  fall(sec: number) { for (let i = 0; i < sec / 0.45; i++) this.burst('bandpass', 380 + (i % 2) * 420, 900 - (i % 2) * 460, 1.6, 0.8, 0.3, Math.sin(i * 1.3) * 0.8, i * 0.45, true); this.tone('sine', 210, 44, sec, 0.2, 0, 0, true, 0.4); }
  private film: GainNode[] = [];
  /** Yaylı zemin: ayarı hafif kaymış testereler, yavaş açılan süzgeç. semis, La 440'a göre. */
  pad(semis: number[], dur: number, gain: number, bright: number) {
    const c = this.c; if (!c) return; const t = c.currentTime, g = c.createGain(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.4; f.frequency.setValueAtTime(bright * 0.45, t); f.frequency.linearRampToValueAtTime(bright, t + dur * 0.55); f.frequency.linearRampToValueAtTime(bright * 0.4, t + dur + 1);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.055 * gain, t + Math.min(1.8, dur * 0.4)); g.gain.setValueAtTime(0.055 * gain, t + dur - 0.6); g.gain.linearRampToValueAtTime(0, t + dur + 1.2); f.connect(g); g.connect(this.out); g.connect(this.wet); this.film.push(g);
    for (const s of semis) for (const d of [-7, 0, 6]) { const o = c.createOscillator(), p = c.createStereoPanner(); o.type = 'sawtooth'; o.frequency.value = 440 * 2 ** (s / 12); o.detune.value = d; p.pan.value = d / 12; o.connect(p).connect(f); o.start(t); o.stop(t + dur + 1.3); }
  }
  /** Süren film seslerini kısa sürede söndürür. */
  hush() { if (!this.c) return; const t = this.c.currentTime; for (const g of this.film.splice(0)) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, 0.15); } }
  clock(tick: boolean) { this.burst('bandpass', tick ? 2300 : 1750, 1500, 9, 0.035, 0.22, 0.35, 0, true); this.tone('sine', tick ? 420 : 340, 220, 0.04, 0.05, 0, 0.35, true); }
  stroke() { this.burst('bandpass', 1500, 2600, 0.7, 0.9, 0.05, -0.1); this.burst('bandpass', 2500, 1300, 0.7, 0.8, 0.04, 0.15, 0.85); }
  shimmer(dur: number) { [2637, 3136, 3951, 4699].forEach((f, i) => this.tone('sine', f, f * 0.985, dur, 0.018, i * 0.12, (i - 1.5) * 0.3, true, dur * 0.5)); this.burst('bandpass', 900, 260, 1.2, dur, 0.09, 0, 0, true); }
  /** Bakırın kumaşta yuvarlanışı: yavaşlayan hafif tınılar. */
  ringRoll(dur: number) { for (let i = 0; i < 15; i++) { const w = dur * (1 - Math.sqrt(1 - i / 15)); this.tone('sine', 2637 + (i % 3) * 60, 2600, 0.09, 0.022 * (1 - i / 20), w, 0.4 - i * 0.03, true); this.burst('bandpass', 700, 500, 1.5, 0.07, 0.06, 0.4 - i * 0.03, w); } }
  thud() { this.tone('sine', 78, 30, 1.6, 0.6, 0, 0, true); this.burst('lowpass', 260, 50, 0.8, 0.7, 0.4, 0, 0, true); }
  creak() { for (let i = 0; i < 9; i++) this.burst('bandpass', 260 + i * 28 + Math.random() * 60, 230, 14, 0.07, 0.5, -0.2, i * 0.07 + Math.random() * 0.03, true); this.tone('sawtooth', 74, 96, 0.7, 0.03, 0, 0, true, 0.2); }
  rumble(dur: number) { this.tone('sine', 34, 46, dur, 0.5, 0, 0, false, dur * 0.5); this.burst('lowpass', 90, 200, 1, dur, 0.5); }
  riser(dur: number) { const c = this.c; if (!c) return; const t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; f.type = 'bandpass'; f.Q.value = 2; f.frequency.setValueAtTime(180, t); f.frequency.exponentialRampToValueAtTime(2600, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.28, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + 0.08); s.connect(f).connect(g); g.connect(this.out); g.connect(this.wet); s.start(t); s.stop(t + dur + 0.1); this.film.push(g); this.pad([-36, -35, -24], dur, 1.2, 1400); }
  titleChord() { this.pad([-36, -24, -17, -12, -9, 0], 5, 1.5, 1500); this.thud(); [0, 3, 7, 8, 7, 3, 0].forEach((n, i) => this.box(n - 7, 0.5 + i * 0.55, 0.16)); }
  ringTick(k = 1) { for (const f of [2637, 3951, 5274]) this.tone('sine', f, f, 0.4, 0.09 * k, 0, 0, true); }
  /** Katman geçişinde ayarı kayan radyo. */
  radio() { this.burst('bandpass', 700, 3600, 6, 0.5, 0.35, -0.2, 0, true); this.burst('bandpass', 3200, 900, 8, 0.5, 0.35, 0.2, 0.45, true); this.tone('sine', 420, 1900, 0.35, 0.05, 0.1); this.tone('sine', 1500, 330, 0.5, 0.05, 0.45); [0, 3, 7].forEach((s, i) => this.box(s - 12, 1 + i * 0.28)); }
  box(semi: number, when = 0, gain = 0.2, pan = 0) { const f = 659.25 * 2 ** (semi / 12); this.tone('sine', f, f, 1.5, gain, when, pan, true); this.tone('sine', f * 3.01, f * 3.01, 0.45, gain * 0.28, when, pan, true); this.tone('sine', f * 5.4, f * 5.4, 0.12, gain * 0.16, when, pan); }
  memory() { [0, 3, 7, 10, 12].forEach((s, i) => this.box(s - 5, i * 0.17)); }
  /** Yakındaki anı, müzik kutusu gibi çalar; yaklaştıkça sıklaşır, yönü sesten bellidir. */
  hum(dt: number, near: { d: number; pan: number } | null) {
    if (!near) { this.mTimer = 0.3; return; }
    this.mTimer -= dt; if (this.mTimer > 0) return;
    const k = clamp(1 - near.d / 11, 0, 1); this.mTimer = 2.2 - k * 1.75; this.box([0, 3, 7, 5][(Math.random() * 4) | 0] - 5, 0, 0.03 + k * k * 0.14, near.pan);
  }
  ambience(layer: number, depth: number, on: boolean) {
    if (!this.c || !this.amb) return; const t = this.c.currentTime, b = [55, 49, 41.2][layer] * (depth > -1 ? 1.335 : 1);
    this.amb.o.forEach((o, i) => o.frequency.setTargetAtTime(b * [1, 1.5, [2.01, 1.19 * 2, 2.67][layer]][i], t, 1.2)); this.amb.g.gain.setTargetAtTime(on ? 0.13 : 0, t, 0.6); this.amb.f.frequency.setTargetAtTime([420, 330, 260][layer], t, 1);
  }
  mixer(on: boolean, load: number) { if (!this.c || !this.motor) return; const t = this.c.currentTime; this.motor.g.gain.setTargetAtTime(on ? 0.1 : 0, t, on ? 0.03 : 0.12); this.motor.o.frequency.setTargetAtTime(on ? 112 - load * 22 : 60, t, 0.06); }
  /** Final için yazılmış kısa vals. */
  waltz() {
    const mel: [number, number][] = [[0, 0], [3, 1], [7, 2], [8, 3], [7, 5], [3, 6], [5, 7], [3, 8], [2, 9], [0, 11], [-2, 12], [2, 13], [5, 14], [7, 15], [5, 17], [3, 18], [2, 19], [-1, 20], [0, 21], [12, 24], [10, 25], [8, 26], [7, 27], [8, 29], [7, 30], [5, 31], [3, 32], [5, 33], [7, 35], [3, 36], [2, 37], [-1, 38], [0, 39]];
    const bass = [-24, -16, -19, -17, -22, -19, -17, -24, -16, -19, -17, -24], T = 0.5;
    for (const [s, b] of mel) this.box(s - 7, b * T + 0.3, 0.16);
    bass.forEach((s, i) => { this.box(s, i * 3 * T + 0.3, 0.12); this.box(s + 7, (i * 3 + 1) * T + 0.3, 0.05); this.box(s + 12, (i * 3 + 2) * T + 0.3, 0.05); });
  }
}
