/* Das Tablet als Fenster in den Raum: Wohin du es hältst, dahin schaust du. */
import * as THREE from 'three';
const V3 = THREE.Vector3, Qn = THREE.Quaternion, X = new V3(1, 0, 0), Y = new V3(0, 1, 0), Z = new V3(0, 0, 1), GRAD = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const RUECKEN = new Qn(-Math.SQRT1_2, 0, 0, Math.SQRT1_2);   // geschaut wird durch die Rückseite des Geräts
const E = new THREE.Euler(), A = new Qn(), B = new Qn(), d = new V3();
const gier = v => Math.atan2(-v.x, -v.z), nick = v => Math.asin(clamp(v.y, -1, 1));

/* Lage des Geräts (alpha, beta, gamma in Grad, Drehung der Anzeige in Grad) als Blickrichtung im Raum */
export function lage(al, be, ga, anzeige, aus = new Qn()) { E.set(be * GRAD, al * GRAD, -ga * GRAD, 'YXZ'); return aus.setFromEuler(E).multiply(RUECKEN).multiply(A.setFromAxisAngle(Z, -anzeige * GRAD)); }
export const anzeige = () => window.orientation ?? screen.orientation?.angle ?? 0;

export class Fenster {
  constructor(loft) { this.loft = loft; this.an = false; this.neu = true; this.roh = new Qn(); this.q = new Qn(); this.blick = new Qn(); this.gier = 0; this.nick = 0; this.weit = 3; this.winkel = null; this.zuletzt = 0; this.hoer = e => this.hoere(e); this.wach = null; document.addEventListener('visibilitychange', () => { if (this.an && !document.hidden) { this.neu = this.sprung = true; this.wachbleiben(); } }); }

  /* Muss direkt aus einem Tippen kommen, sonst fragt Safari nicht nach der Erlaubnis. */
  async start() {
    const frage = window.DeviceOrientationEvent?.requestPermission ? DeviceOrientationEvent.requestPermission() : null; this.wachbleiben();
    if (frage && await frage !== 'granted') throw new DOMException('abgelehnt', 'NotAllowedError');
    this.zuletzt = 0; addEventListener('deviceorientation', this.hoer);
    for (let i = 0; i < 30 && !this.zuletzt; i++) await new Promise(r => setTimeout(r, 50));
    if (!this.zuletzt) { this.stopp(); throw new DOMException('still', 'NotSupportedError'); }
    this.neu = this.sprung = true; this.an = true;
  }
  stopp() { this.an = false; removeEventListener('deviceorientation', this.hoer); this.wach?.release?.().catch(() => { }); this.wach = null; }
  async wachbleiben() { try { this.wach = await navigator.wakeLock?.request('screen'); } catch { this.wach = null; } }   // beim Schwenken tippt niemand, der Bildschirm soll trotzdem anbleiben

  hoere(e) {
    if (e.alpha == null || e.beta == null || e.gamma == null) return; const o = anzeige(); if (o !== this.winkel) { this.winkel = o; this.sprung = true; }
    lage(e.alpha, e.beta, e.gamma, o, this.roh); this.zuletzt = performance.now(); if (this.sprung) { this.q.copy(this.roh); this.sprung = false; }
  }

  /* So wie du das Gerät gerade hältst, zeigt es das Bild, das schon zu sehen war. */
  ausrichten(V) {
    this.q.copy(this.roh); d.copy(V.t).sub(V.p); this.weit = clamp(d.length(), .8, 5); d.normalize(); const g = gier(d), n = nick(d); this.nick = 0;
    for (let i = 0; i < 6; i++) { d.set(0, 0, -1).applyQuaternion(A.copy(this.q).multiply(B.setFromAxisAngle(X, this.nick))); this.nick = clamp(this.nick + n - nick(d), -1.9, 1.9); }
    d.set(0, 0, -1).applyQuaternion(A.copy(this.q).multiply(B.setFromAxisAngle(X, this.nick))); this.gier = g - gier(d); this.neu = false;
  }
  /* Einmal je Bild: Blick und Zielpunkt aus der Lage des Geräts */
  bild(dt, V) {
    if (this.neu) this.ausrichten(V); this.q.slerp(this.roh, 1 - Math.exp(-dt * 24)); this.blick.setFromAxisAngle(Y, this.gier).multiply(this.q).multiply(B.setFromAxisAngle(X, this.nick));
    d.set(0, 0, -1).applyQuaternion(this.blick); V.t.copy(V.p).addScaledVector(d, this.weit); return this.blick;
  }
  /* Finger: ziehen dreht weiter, zwei Finger auseinander gehen vorwärts */
  dreh(dx, dy) { this.gier += dx * .0026; this.nick = clamp(this.nick + dy * .0022, -1.9, 1.9); }
  geh(k) { const V = this.loft.view, m = clamp(-Math.log(k) * 1.7, -.3, .3); d.set(0, 0, -1).applyQuaternion(this.blick).setY(0); if (d.lengthSq() < .01) return; V.p.addScaledVector(d.normalize(), m); this.loft.keep(); }
}
