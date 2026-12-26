/* Ton im Loft: Jukebox im Raum, Fernseher, Kaminknistern, Wetter vor dem Fenster, Plattenwechsler. */
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), rnd = (a, b) => a + Math.random() * (b - a);
const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let framed = true; try { framed = self !== top; } catch { /* fremder Rahmen */ }
export class Ton {
  constructor() { this.v = { juke: .8, schirm: .8, natur: .6 }; this.zu = { feuer: 0, wind: 0, regen: 0, voegel: 0, grillen: 0 }; this.nah = { juke: .7, tv: .7, monitor: .7, feuer: .4, aussen: .1, seite: 0 }; this.q = new Map(); }
  /* muss aus einem Klick heraus laufen */
  open() {
    if (this.ctx) return this.wake(); const C = window.AudioContext || window.webkitAudioContext, c = this.ctx = new C();
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* hier nicht erlaubt */ }   // iPhone im Stummmodus: als Musikspieler anmelden
    const g = v => { const n = c.createGain(); n.gain.value = v; return n; }, f = (type, freq, gain = 0, q = .7) => { const n = c.createBiquadFilter(); n.type = type; n.frequency.value = freq; n.gain.value = gain; n.Q.value = q; return n; }; this.g = g; this.f = f;
    this.out = g(1); const lim = c.createDynamicsCompressor(); lim.threshold.value = -4; lim.ratio.value = 12; lim.attack.value = .002; lim.release.value = .18; this.out.connect(lim);
    if (isIOS && (framed || !navigator.audioSession)) { const d = c.createMediaStreamDestination(), a = this.box = new Audio(); lim.connect(d); a.srcObject = d.stream; a.playsInline = true; a.play().catch(() => lim.connect(c.destination)); } else lim.connect(c.destination);
    /* Raum: Backstein, Beton, viel Glas */
    const sr = c.sampleRate, L = Math.floor(sr * 1.9), b = c.createBuffer(2, L, sr); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let lp = 0; for (let i = 0; i < L; i++) { const t = i / sr, k = Math.min(.9, .12 + t * .8), w = (Math.random() * 2 - 1) * Math.exp(-t * 6.9 / 1.35) * Math.min(1, t / .02); lp = lp * k + w * (1 - k); d[i] = lp * .5; } for (const [ms, a] of [[11, .3], [17, .26], [23.5, .24], [31, .2], [42, .16], [57, .12]]) d[Math.floor((ms + rnd(-1, 1)) * sr / 1000)] += a * (Math.random() < .4 ? -1 : 1); }
    this.hall = c.createConvolver(); this.hall.buffer = b; const hp = f('highpass', 160), hg = g(.55); this.sende = hp; hp.connect(this.hall); this.hall.connect(hg); hg.connect(this.out);
    const nb = this.rausch = c.createBuffer(1, 4 * sr, sr), nd = nb.getChannelData(0); let p = 0; for (let i = 0; i < nd.length; i++) { const w = Math.random() * 2 - 1; p = .97 * p + .03 * w; nd[i] = w * .5 + p * 3; }
    const zug = () => { const i = g(1), d = g(.8), s = g(.2), pa = c.createStereoPanner ? c.createStereoPanner() : g(1); i.connect(d); d.connect(pa); pa.connect(this.out); i.connect(s); s.connect(this.sende); return { i, d, s, pa }; };
    this.zuege = { juke: zug(), tv: zug(), monitor: zug() }; const j = this.boxEin = f('lowshelf', 120, 3.5), j2 = f('peaking', 2600, 2, .8), j3 = f('highshelf', 9000, -2.5); j.connect(j2); j2.connect(j3); j3.connect(this.zuege.juke.i);
    this.fx = g(.9); this.fx.connect(this.zuege.juke.i); this.natur = g(1); this.natur.connect(this.out);
    this.platte = new Audio(); this.platte.preload = 'auto'; this.platte.crossOrigin = 'anonymous'; this.haengAn(this.platte, 'juke'); this.wetter(); this.wake();
  }
  wake() { if (this.ctx && this.ctx.state !== 'running') this.ctx.resume(); if (this.box && this.box.paused) this.box.play().catch(() => { }); }
  /* Audio- oder Videoelement in den Raum stellen */
  haengAn(el, zug) { if (!this.ctx) return; let s = this.q.get(el); if (!s) { s = this.ctx.createMediaElementSource(el); this.q.set(el, s); } try { s.disconnect(); } catch { /* neu */ } s.connect(zug === 'juke' ? this.boxEin : this.zuege[zug].i); }
  wetter() {
    const c = this.ctx, mk = (type, freq, q, zu) => { const s = c.createBufferSource(), b = this.f(type, freq, 0, q), v = this.g(0); s.buffer = this.rausch; s.loop = true; s.connect(b); b.connect(v); v.connect(zu || this.natur); s.start(0, Math.random() * 3); return { b, v }; };
    this.w = { wind: mk('bandpass', 320, .7), pfeif: mk('bandpass', 760, 5), regen: mk('highpass', 1400, .5), glut: mk('lowpass', 210, .6), zisch: mk('bandpass', 1500, .5) };
    const tick = () => { if (c.state === 'running') { const t = c.currentTime, n = this.v.natur, F = this.zu.feuer * this.nah.feuer * n, dr = this.nah.aussen; const s = (x, v, k = 1.2) => x.setTargetAtTime(v, t, k);
      s(this.w.wind.v.gain, this.zu.wind * n * (.05 + .45 * dr) * rnd(.5, 1.2)); s(this.w.wind.b.frequency, rnd(220, 520), 2); s(this.w.pfeif.v.gain, this.zu.wind * n * (.01 + .05 * dr) * rnd(0, 1)); s(this.w.pfeif.b.frequency, rnd(560, 980), 2); s(this.w.regen.v.gain, this.zu.regen * n * (.035 + .22 * dr)); s(this.w.glut.v.gain, F * .34 * rnd(.7, 1.2), .4); s(this.w.zisch.v.gain, F * .035 * rnd(.4, 1.2), .3); } }; setInterval(tick, 420);
    const knack = () => { setTimeout(knack, rnd(25, 330)); if (c.state !== 'running') return; const F = this.zu.feuer * this.nah.feuer * this.v.natur; if (F < .02) return; const t = c.currentTime + .01, s = c.createBufferSource(), b = this.f('bandpass', rnd(900, 5200), 0, rnd(1.5, 7)), v = this.g(0), a = F * Math.random() ** 3 * 1.9 + F * .05, l = rnd(.004, .03); s.buffer = this.rausch; v.gain.setValueAtTime(a, t); v.gain.exponentialRampToValueAtTime(.0001, t + l); s.connect(b); b.connect(v); v.connect(this.natur); v.connect(this.sende); s.start(t, Math.random() * 3, l + .02); }; knack();
    /* Vögel: kurze Rufe aus wenigen Tönen; Grillen in Sommernächten */
    const ruf = () => { setTimeout(ruf, rnd(1200, 7000)); if (c.state !== 'running') return; const a = this.zu.voegel * this.v.natur * (.012 + .10 * this.nah.aussen); if (a < .002) return; const t0 = c.currentTime + .05, f0 = rnd(2300, 4600), n = 2 + Math.floor(rnd(0, 5)), pa = c.createStereoPanner ? c.createStereoPanner() : this.g(1); if (pa.pan) pa.pan.value = rnd(-.8, .8); pa.connect(this.natur); pa.connect(this.sende); for (let i = 0; i < n; i++) { const o = c.createOscillator(), v = this.g(0), t = t0 + i * rnd(.09, .2), l = rnd(.05, .12), q = f0 * rnd(.82, 1.25); o.frequency.setValueAtTime(q, t); o.frequency.exponentialRampToValueAtTime(q * rnd(.75, 1.35), t + l); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(a * rnd(.4, 1), t + .012); v.gain.exponentialRampToValueAtTime(.0001, t + l); o.connect(v); v.connect(pa); o.start(t); o.stop(t + l + .02); } }; ruf();
    const zirp = () => { setTimeout(zirp, rnd(420, 900)); if (c.state !== 'running') return; const a = this.zu.grillen * this.v.natur * (.006 + .05 * this.nah.aussen); if (a < .001) return; const t0 = c.currentTime + .02, o = c.createOscillator(), v = this.g(0); o.frequency.value = rnd(4150, 4350); for (let i = 0; i < 3; i++) { const t = t0 + i * .055; v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(a, t + .012); v.gain.linearRampToValueAtTime(0, t + .042); } o.connect(v); v.connect(this.natur); o.start(t0); o.stop(t0 + .2); }; zirp();
  }
  /* Entfernungen aus der Kamera: 0 = weit weg, 1 = direkt davor */
  hoer(n) {
    Object.assign(this.nah, n); if (!this.ctx) return; const t = this.ctx.currentTime, s = (x, v) => x.setTargetAtTime(v, t, .18);
    for (const [z, v, k] of [['juke', this.v.juke * (this.duck || 1), n.juke], ['tv', this.v.schirm, n.tv], ['monitor', this.v.schirm, n.monitor]]) { const q = this.zuege[z]; s(q.d.gain, v * (.22 + .78 * k)); s(q.s.gain, v * (.30 - .16 * k)); if (q.pa.pan) s(q.pa.pan, clamp(n['s_' + z] || 0, -.75, .75) * (.35 + .5 * k)); }
  }
  get jukeLaut() { return this.v.juke * (this.duck || 1) * (.30 + .70 * this.nah.juke); }
  schirmLaut(z) { return this.v.schirm * (.30 + .70 * this.nah[z]); }
  puls(freq, l, a, type = 'bandpass', q = 1.2, zu = this.fx, wann = 0) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime + .01 + wann, s = c.createBufferSource(), b = this.f(type, freq, 0, q), v = this.g(0); s.buffer = this.rausch; v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(a, t + .002); v.gain.exponentialRampToValueAtTime(.0001, t + l); s.connect(b); b.connect(v); v.connect(zu); s.start(t, Math.random() * 3, l + .03); }
  knopf() { this.puls(2400, .03, .5); this.puls(180, .06, .9, 'lowpass', 1); }
  schalter() { this.puls(3200, .018, .5, 'bandpass', 2, this.natur); }
  /* Plattenwechsel: Greifer, Wagen, Ablegen, Nadel */
  wechsler() { if (!this.ctx) return; this.puls(420, .09, 1.1, 'lowpass', 1.5, this.fx, .05); this.puls(1700, .04, .35, 'bandpass', 2, this.fx, .09); const c = this.ctx, t = c.currentTime, o = c.createOscillator(), v = this.g(0), b = this.f('lowpass', 520); o.type = 'sawtooth'; o.frequency.setValueAtTime(58, t); o.frequency.linearRampToValueAtTime(92, t + .5); o.frequency.setValueAtTime(92, t + 2.3); o.frequency.linearRampToValueAtTime(52, t + 2.8); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(.045, t + .3); v.gain.setValueAtTime(.045, t + 2.4); v.gain.linearRampToValueAtTime(0, t + 2.8); o.connect(b); b.connect(v); v.connect(this.fx); o.start(t); o.stop(t + 3); this.puls(380, .08, 1, 'lowpass', 1.5, this.fx, 1.0); this.puls(1500, .05, .4, 'bandpass', 2, this.fx, 1.05); this.puls(300, .11, 1.2, 'lowpass', 1.4, this.fx, 2.7); this.puls(130, .12, 1.3, 'lowpass', 1, this.fx, 3.15); for (let i = 0; i < 9; i++) this.puls(rnd(1500, 4000), .008, rnd(.05, .3), 'bandpass', 3, this.fx, 3.2 + i * rnd(.05, .09)); }
}
