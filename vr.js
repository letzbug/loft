/* Das Loft in der VR-Brille (WebXR, etwa Meta Quest). Kein Umweg über die Nachbearbeitung: jede Oberfläche rechnet ihr Bild selbst fertig. */
import * as THREE from 'three';
import { U } from './loft.js';
import { PLAN } from './laufplan.js';
const V3 = THREE.Vector3, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), EX = { value: 1.6 }, AUF = new V3(0, 1, 0);
const TON = /* glsl */`uniform float uEx;
vec3 cv_(vec3 x){ vec3 a=x*x,b=a*a; return 15.5*b*a-40.14*b*x+31.96*b-6.868*a*x+.4298*a+.1191*x-.00232; }
vec3 ton_(vec3 v){ v*=uEx; v=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104)*v; v=clamp((log2(max(v,1e-6))+12.47393)/16.5,0.,1.); v=cv_(v); v=pow(max(v,0.),vec3(1.28)); float l=dot(v,vec3(.2126,.7152,.0722)); v=l+(v-l)*1.04; v=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116)*v; v=clamp(v,0.,1.); return mix(v,v*v*(3.-2.*v),.18); }`;
/* Leuchtendes, das sich addiert (Flammen, Glühfäden, Staub), braucht eine steilere Kurve, sonst wird aus Schimmer Nebel */
const huelle = (f, addiert) => `${f.replace(/void\s+main\s*\(\s*(void)?\s*\)\s*\{(?![\s\S]*void\s+main)/, 'void szene_(){')}\n${TON}\nvoid main(){ szene_(); vec3 c_=ton_(max(gl_FragColor.rgb,vec3(0.))); gl_FragColor.rgb=${addiert ? 'c_*smoothstep(0.,.55,max(c_.r,max(c_.g,c_.b)))' : 'c_'}; }`;

const PLAETZE = { jukebox: ['Jukebox', 1.98, -2.35, 0], sofa: ['Sofa', 2.12, 1.45, -Math.PI / 2, 1.16], kamin: ['Kamin', 3.6, -2.0, -Math.PI / 2], schreibtisch: ['Schreibtisch', -4.86, .75, Math.PI / 2, 1.17], balkon: ['Balkon', 0, -5.2, 0], galerie: ['Galerie', -.4, 2.75, 0, 0, 1], mitte: ['Raummitte', -.4, .4, -.25] };
const bits = b => { const s = atob(b); return i => s.charCodeAt(i >> 3) >> (7 - (i & 7)) & 1; }, voll = [bits(PLAN.unten), bits(PLAN.oben)];
export const frei = (x, z, oben = 0) => { const i = Math.floor((x - PLAN.x0) / .1), j = Math.floor((z - PLAN.z0) / .1); return i >= 0 && j >= 0 && i < PLAN.nx && j < PLAN.nz && !voll[oben ? 1 : 0](j * PLAN.nx + i); };

/* Zeigt man knapp auf ein Möbel, gilt die nächste freie Stelle daneben */
const platzNahe = (x, z, oben) => { if (frei(x, z, oben)) return [x, z]; for (let r = .1; r < .75; r += .1) for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, u = x + Math.cos(a) * r, v = z + Math.sin(a) * r; if (frei(u, v, oben)) return [u, v]; } return null; };

export async function vrGeht() { try { return !!(await navigator.xr?.isSessionSupported('immersive-vr')); } catch { return false; } }

export class Vr {
  constructor(loft, tat) { this.loft = loft; this.tat = tat; this.an = false; this.kopf = new V3(); this.oben = 0; this.menuAuf = false; }

  /* ---- An und aus ---- */
  async start() {
    if (this.an || this.warte) return; this.warte = true; const L = this.loft, R = L.R; let s;
    try { s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor'] }); } finally { this.warte = false; }
    this.bauen(); this.an = true; const eigen = /OculusBrowser|Quest/i.test(navigator.userAgent); R.xr.enabled = true; R.xr.setReferenceSpaceType('local-floor'); R.xr.setFramebufferScaleFactor(eigen ? .95 : 1.15);
    this.alt = { near: L.cam.near, far: L.cam.far, film: L.film }; L.film = false; L.goal = null; L.seat = null; L.bank = false; L.bl = null; L.fade.value = 1; this.oberflaechen(true); L.scene.add(this.rig); this.rig.add(L.cam); L.cam.near = .05; this.rig.position.set(0, 0, 0); this.rig.rotation.set(0, 0, 0); this.neu = 'mitte'; this.erst = 0;
    s.addEventListener('end', () => this.ende(), { once: true }); try { await R.xr.setSession(s); } catch (e) { s.end().catch(() => { }); throw e; } R.xr.setFoveation(1); this.last = 0; R.setAnimationLoop(t => this.bild(t)); this.tat.stand?.(true);
  }
  aus() { this.loft.R.xr.getSession()?.end().catch(() => { }); }
  ende() { if (!this.an) return; this.an = false; const L = this.loft, R = L.R, c = L.cam; R.setAnimationLoop(null); R.xr.enabled = false; this.rig.remove(c); L.scene.remove(this.rig); this.oberflaechen(false); Object.assign(c, { near: this.alt.near, far: this.alt.far }); c.scale.set(1, 1, 1); c.quaternion.identity(); c.matrixAutoUpdate = true; R.setRenderTarget(null); L.W = L.H = 0; L.resize(); L.cut('loft', .5); this.tat.stand?.(false); }

  /* ---- Oberflächen auf direkte Ausgabe umstellen und zurück ---- */
  oberflaechen(an) {
    const S = this.um ||= new Map(); this.loft.scene.traverse(o => {
      const m = o.material; if (!m || m.userData.roh || Array.isArray(m)) return; let a = S.get(m);
      if (!a) { a = { f: m.fragmentShader, c: m.onBeforeCompile, k: m.customProgramCacheKey }; S.set(m, a); }
      if (m.isShaderMaterial) { if (an) { a.neu ||= huelle(a.f, m.blending === THREE.AdditiveBlending); m.uniforms.uEx = EX; } m.fragmentShader = an ? a.neu : a.f; }
      else if (an) { m.onBeforeCompile = (s, r) => { a.c.call(m, s, r); s.uniforms.uEx = EX; s.fragmentShader = huelle(s.fragmentShader, false); }; m.customProgramCacheKey = () => a.k.call(m) + 'vr'; } else { m.onBeforeCompile = a.c; m.customProgramCacheKey = a.k; }
      m.needsUpdate = true;
    });
  }

  /* ---- Hände, Zeiger, Tafel ---- */
  bauen() {
    if (this.rig) return; const R = this.loft.R, roh = m => { m.userData.roh = true; return m; }, einf = (farbe, a = 1, o = {}) => roh(new THREE.MeshBasicMaterial({ color: new THREE.Color().setHex(farbe, THREE.LinearSRGBColorSpace), transparent: a < 1, opacity: a, toneMapped: false, ...o }));
    this.rig = new THREE.Group(); this.haende = [0, 1].map(i => {
      const g = R.xr.getController(i), h = { g, i, da: false, ziel: null, alt: {}, m: new THREE.Matrix4() }, strahl = h.strahl = new THREE.Mesh(new THREE.CylinderGeometry(.0012, .0028, 1, 8).translate(0, .5, 0).rotateX(-Math.PI / 2), einf(0xffcf8a, .55, { depthWrite: false })); strahl.renderOrder = 18;
      const griff = h.griff = new THREE.Group(), k = new THREE.Mesh(new THREE.CapsuleGeometry(.014, .075, 6, 16).rotateX(Math.PI / 2 - .35), einf(0x2a2c2e)), ring = new THREE.Mesh(new THREE.TorusGeometry(.017, .0035, 8, 28), einf(0xd8432c)); k.position.set(0, -.012, .045); griff.add(k, ring); g.add(strahl, griff); this.rig.add(g);
      g.addEventListener('connected', e => { h.da = true; h.q = e.data; h.seite = e.data.handedness; griff.visible = !e.data.hand && !/hand/.test(e.data.profiles?.[0] || ''); }); g.addEventListener('disconnected', () => { h.da = false; h.q = null; g.visible = false; });
      g.addEventListener('selectstart', () => { ziele(h); this.druck(h); }); g.addEventListener('selectend', () => { if (h.geht) { h.geht = false; if (h.ziel?.art === 'boden') this.hin(h.ziel.p); } }); return h;
    }); const ziele = h => { h.ziel = this.ziel(h); };
    this.fleck = new THREE.Group(); const ri = new THREE.Mesh(new THREE.RingGeometry(.17, .21, 48).rotateX(-Math.PI / 2), einf(0xffcf8a, .9, { depthWrite: false })), sch = new THREE.Mesh(new THREE.CircleGeometry(.05, 24).rotateX(-Math.PI / 2), einf(0xd8432c, .9, { depthWrite: false })); this.fleck.add(ri, sch); for (const o of [ri, sch]) o.renderOrder = 17; this.fleck.visible = false; this.loft.scene.add(this.fleck);
    const tafel = (w, h, mw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(mw, mw * h / w), roh(new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }))); m.renderOrder = 19; m.visible = false; m.frustumCulled = false; this.loft.scene.add(m); return { c, x: c.getContext('2d'), t, m, w, h, mw }; };
    this.menu = tafel(1200, 860, 1.05); this.schild = tafel(768, 96, .46); this.zuruf = tafel(1024, 200, .82); this.zuruf.m.renderOrder = 21; this.schild.m.renderOrder = 20; this.felder = [];
  }
  /* Alles, was auf der Tafel steht. Gemalt wird nur, wenn sich etwas ändert. */
  malMenu(heiss = -1) {
    const q = this.menu, x = q.x, W = q.w, H = q.h, s = this.tat.zustand(), F = this.felder = []; x.clearRect(0, 0, W, H); x.fillStyle = 'rgba(18,21,22,.94)'; x.beginPath(); x.roundRect(0, 0, W, H, 34); x.fill(); x.textBaseline = 'middle'; const SCHR = '"Barlow Condensed","Arial Narrow",sans-serif';
    const kopf = (t, y) => { x.fillStyle = '#a9c9c4'; x.font = `600 34px ${SCHR}`; x.textAlign = 'left'; x.fillText(t, 48, y); }, feld = (t, a, b, w, tu, an) => { const i = F.length, h = 84; x.fillStyle = i === heiss ? '#d8432c' : an ? '#2f6f6b' : '#2c3133'; x.beginPath(); x.roundRect(a, b, w, h, 14); x.fill(); x.fillStyle = '#fff6df'; x.textAlign = 'center'; let z = 40; do { x.font = `600 ${z}px ${SCHR}`; z -= 2; } while (x.measureText(t).width > w - 24 && z > 20); x.fillText(t, a + w / 2, b + h / 2 + 2); F.push({ n: t, r: [a / W, b / H, w / W, h / H], tu }); }, reihe = (L, y) => { const w = (W - 96 - (L.length - 1) * 14) / L.length; L.forEach((l, i) => feld(l[0], 48 + i * (w + 14), y, w, l[1], l[2])); };
    x.fillStyle = '#f3e8cf'; x.fillRect(48, 40, W - 96, 100); x.fillStyle = '#d8432c'; x.fillRect(48, 40, W - 96, 8); x.fillRect(48, 132, W - 96, 8); x.fillStyle = '#2a1713'; x.textAlign = 'left'; const pass = (t, y, z, f) => { do { x.font = `${f} ${z}px "Courier Prime",monospace`; z -= 2; } while (x.measureText(t).width > W - 150 && z > 18); x.fillText(t, 74, y); }; pass(s.titel, 76, 40, 700); pass(s.sub, 113, 28, 400);
    reihe([[s.spielt ? 'Pause' : 'Abspielen', () => this.tat.spiel()], ['Nächste Platte', () => this.tat.weiter()], ...(s.film ? [[s.filmLaeuft ? 'Film anhalten' : 'Film ab', () => this.tat.film()]] : [])], 160);
    kopf('Hingehen', 286); const P = Object.entries(PLAETZE).map(([k, v]) => [v[0], () => { this.platz(k); this.zu(); }]); reihe(P.slice(0, 4), 316); reihe(P.slice(4), 414);
    kopf('Stimmung', 540); reihe([[s.jahr, () => this.tat.jahr()], [s.uhr, () => this.tat.uhr()], [s.wetter, () => this.tat.wetter()], ['Kamin', () => this.tat.kamin(), s.feuer], ['Lampen', () => this.tat.lampen(), s.lampen]], 570);
    feld('Tafel schließen', 48, 736, 700, () => this.zu()); feld('Brille verlassen', W - 48 - 300, 736, 300, () => this.aus()); q.t.needsUpdate = true; this.stand = JSON.stringify(s); this.heiss = heiss;
  }
  text(q, t, z = 50, bg = 'rgba(18,21,22,.92)') { if (q.txt === t) return; q.txt = t; const x = q.x; x.clearRect(0, 0, q.w, q.h); let g = z, L; const um = () => { L = []; let l = ''; for (const w of t.split(' ')) { if (l && x.measureText(l + ' ' + w).width > q.w - 60) { L.push(l); l = w; } else l = l ? l + ' ' + w : w; } L.push(l); }; do { x.font = `600 ${g}px "Barlow Condensed","Arial Narrow",sans-serif`; um(); g -= 2; } while (L.length * g * 1.2 > q.h - 16 && g > 18); const b = Math.max(...L.map(l => x.measureText(l).width)) + 56, h = Math.min(q.h, L.length * g * 1.22 + 30); x.fillStyle = bg; x.beginPath(); x.roundRect((q.w - b) / 2, (q.h - h) / 2, b, h, 20); x.fill(); x.fillStyle = '#fff6df'; x.textAlign = 'center'; x.textBaseline = 'middle'; L.forEach((l, i) => x.fillText(l, q.w / 2, q.h / 2 + (i - (L.length - 1) / 2) * g * 1.2 + 2)); q.t.needsUpdate = true; }
  sag(t, ms = 3600) { if (!this.zuruf) return; this.text(this.zuruf, t, 54); this.rufBis = performance.now() + ms; }
  vor(m, d, dy) { const v = new V3(0, 0, -1).applyQuaternion(this.blickq); v.y = 0; v.normalize(); m.position.copy(this.kopf).addScaledVector(v, d); m.position.y += dy; m.lookAt(this.kopf); }
  auf() { this.menuAuf = true; this.seit = performance.now(); this.malMenu(); this.vor(this.menu.m, 1.15, -.12); this.menu.m.visible = true; }
  zu() { this.menuAuf = false; this.menu.m.visible = false; }

  /* ---- Gehen ---- */
  platz(k) { const [, x, z, dreh, hoch, oben] = PLAETZE[k]; this.oben = oben ? 1 : 0; const y = oben ? PLAN.yg : 0; this.rig.position.y = hoch ? clamp(hoch - this.lokal.y, -.7, .35) : y; const soll = dreh, ist = Math.atan2(-this.blick.x, -this.blick.z); this.drehe(soll - ist); this.versetz(x, z); }
  hin(p) { this.rig.position.y = p.y; this.oben = p.y > 1 ? 1 : 0; this.versetz(p.x, p.z); this.tick(); }
  versetz(x, z) { this.kopfNeu(); this.rig.position.x += x - this.kopf.x; this.rig.position.z += z - this.kopf.z; this.kopfNeu(); }
  drehe(w) { const k = this.kopf.clone(); this.rig.rotation.y += w; this.kopfNeu(); this.rig.position.x += k.x - this.kopf.x; this.rig.position.z += k.z - this.kopf.z; this.kopfNeu(); }
  kopfNeu() { const c = this.loft.cam; this.rig.updateMatrix(); this.rig.updateMatrixWorld(true); this.lokal ||= new V3(); this.lokal.copy(c.position); this.kopf.copy(c.position).applyMatrix4(this.rig.matrixWorld); this.blickq ||= new THREE.Quaternion(); this.blickq.copy(this.rig.quaternion).multiply(c.quaternion); this.blick ||= new V3(); this.blick.set(0, 0, -1).applyQuaternion(this.blickq); }
  tick(h) { for (const x of h ? [h] : this.haende) x.q?.gamepad?.hapticActuators?.[0]?.pulse?.(.35, 18); }

  /* ---- Worauf zeigt die Hand? ---- */
  ziel(h) {
    if (!h.da) return null; h.g.updateWorldMatrix(true, false); const o = new V3().setFromMatrixPosition(h.g.matrixWorld), d = new V3(0, 0, -1).transformDirection(h.g.matrixWorld), r = this.r ||= new THREE.Raycaster(); r.ray.origin.copy(o); r.ray.direction.copy(d); r.far = 30; h.o = o; h.d = d;
    if (this.menuAuf) { const t = r.intersectObject(this.menu.m, false)[0]; if (t) { const u = t.uv.x, v = 1 - t.uv.y, i = this.felder.findIndex(({ r: q }) => u > q[0] && u < q[0] + q[2] && v > q[1] && v < q[1] + q[3]); return { art: 'tafel', i, p: t.point, l: t.distance }; } }
    let best = null, bl = 12; const p = new V3(), tips = this.tat.tipps(); for (const x of this.loft.hot) if (tips[x.k] && !x.b.containsPoint(o) && r.ray.intersectBox(x.b, p)) { const l = p.distanceTo(o); if (l < bl) { bl = l; best = { art: 'ding', k: x.k, p: p.clone(), l, tip: tips[x.k] }; } }
    let boden = null; if (d.y < -.02) for (const [y, ob] of [[PLAN.yg, 1], [0, 0]]) { const l = (y - o.y) / d.y; if (l <= 0 || l > 11) continue; p.copy(o).addScaledVector(d, l); const q = platzNahe(p.x, p.z, ob); if (q) { p.x = q[0]; p.z = q[1]; boden = { art: 'boden', p: p.clone(), l }; break; } if (ob && p.x < 1.5 && p.z > 2.05) break; }
    return best && (!boden || best.l < boden.l) ? best : boden || (d.y < -.12 ? { art: 'nichts', p: o.clone().addScaledVector(d, 2), l: 2 } : null);
  }
  druck(h) { const z = h.ziel; if (!z) { this.menuAuf ? this.zu() : this.auf(); this.tick(h); return; } if (z.art === 'nichts' || (z.art === 'tafel' && performance.now() - this.seit < 450)) return; if (z.art === 'tafel') { const f = this.felder[z.i]; if (f) { this.tick(h); f.tu(); if (this.menuAuf) this.malMenu(z.i); } return; } if (z.art === 'ding') { this.tick(h); this.tat.ding(z.k); return; } h.geht = true; }

  /* ---- ein Bild ---- */
  bild(t) {
    if (!this.an) return; const L = this.loft, R = L.R, dt = this.last ? Math.min(.05, (t - this.last) / 1000) : .011; this.last = t; const now = performance.now(); this.kopfNeu(); if (this.neu && ++this.erst > 3) { this.platz(this.neu); this.neu = null; this.sag('Zeigen und drücken: hingehen. In die Luft drücken: Tafel mit allem.', 9000); }
    this.tat.takt(now, dt); L.uebrig(dt, this.tat.S); EX.value = L.expo; const cx = R.xr.getCamera(), v = cx.cameras?.[0]; if (v?.viewport) { const px = v.projectionMatrix.elements[5] * v.viewport.w / 2.414; for (const u of [L.uPx, L.lichtM.uniforms.uPx, L.nu.uPx, L.du.uPx]) u.value = px; }
    this.steuer(dt); this.fleck.visible = false; this.schild.m.visible = false; let heiss = -1;
    for (const h of this.haende) {
      const z = h.ziel = this.ziel(h); h.strahl.scale.z = z ? z.l : 1.2; h.strahl.visible = h.da; if (!z) continue;
      if (z.art === 'boden') { this.fleck.visible = true; this.fleck.position.copy(z.p); this.fleck.position.y += .012; this.fleck.scale.setScalar(h.geht ? 1.15 : 1); } else if (z.art === 'tafel') heiss = z.i; else if (z.art === 'ding') { this.text(this.schild, z.tip, 56); const m = this.schild.m; m.visible = true; m.position.copy(z.p).addScaledVector(h.d, -.12); m.position.y += .09; const w = m.position.distanceTo(this.kopf); m.scale.setScalar(clamp(w / 1.6, .7, 3.4)); m.lookAt(this.kopf); }
    }
    if (this.menuAuf && (heiss !== this.heiss || now - (this.pruef || 0) > 500)) { this.pruef = now; if (heiss !== this.heiss || JSON.stringify(this.tat.zustand()) !== this.stand) this.malMenu(heiss); }
    const m = this.zuruf.m; m.visible = now < (this.rufBis || 0); if (m.visible) { const ziel = new V3(0, -.26, -1.25).applyQuaternion(this.blickq).add(this.kopf); m.position.lerp(ziel, m.position.distanceTo(ziel) > 1.5 ? 1 : 1 - Math.exp(-dt * 5)); m.lookAt(this.kopf); }
    R.setClearColor(0, 1); R.clear(); R.render(L.scene, L.cam);
  }
  steuer(dt) {
    for (const h of this.haende) {
      const p = h.q?.gamepad; if (!p) continue; const A = h.alt, ax = p.axes[2] ?? p.axes[0] ?? 0, ay = p.axes[3] ?? p.axes[1] ?? 0, k = !!(p.buttons[4]?.pressed || p.buttons[5]?.pressed); if (k && !A.k) { this.menuAuf ? this.zu() : this.auf(); this.tick(h); } A.k = k;
      if (h.seite === 'left') { const l = Math.hypot(ax, ay); if (l > .18) { const f = this.blick.clone(); f.y = 0; f.normalize(); const s = f.clone().cross(AUF), v = f.multiplyScalar(-ay).addScaledVector(s, ax).multiplyScalar(1.5 * dt), x = this.kopf.x, z = this.kopf.z, imWeg = !frei(x, z, this.oben); if (imWeg || frei(x + v.x, z + v.z, this.oben)) { this.rig.position.x += v.x; this.rig.position.z += v.z; } else if (frei(x + v.x, z, this.oben)) this.rig.position.x += v.x; else if (frei(x, z + v.z, this.oben)) this.rig.position.z += v.z; if (this.rig.position.y !== (this.oben ? PLAN.yg : 0)) this.rig.position.y = this.oben ? PLAN.yg : 0; this.kopfNeu(); } }
      else { const w = Math.abs(ax) > .65 ? Math.sign(ax) : 0; if (w && !A.w) { this.drehe(-w * Math.PI / 6); this.tick(h); } A.w = w; const vor = ay < -.65; if (!vor && A.vor && Math.abs(ax) < .6) { const z = this.ziel(h); if (z?.art === 'boden') this.hin(z.p); } A.vor = vor; if (vor) h.geht = true; else if (!p.buttons[0]?.pressed) h.geht = false; }
    }
  }
}
