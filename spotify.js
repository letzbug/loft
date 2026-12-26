/* Spotify: Anmeldung (PKCE, das Passwort bleibt bei Spotify), eigener Lautsprecher „Loft-Jukebox“ im Browser, Playlists und Suche. */
const API = 'https://api.spotify.com/v1', AN = 'https://accounts.spotify.com', K = 'loft.spotify', RECHTE = 'streaming user-read-email user-read-private user-modify-playback-state user-read-playback-state playlist-read-private playlist-read-collaborative';
const lies = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, merk = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* kein Speicher */ } };
/* Versteht Links aus der Spotify-App und spotify:-Adressen */
export function zerleg(l) { l = (l || '').trim(); let m = l.match(/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(?:embed\/)?(?:user\/[^/]+\/)?(playlist|album|track|artist|episode|show)\/([A-Za-z0-9]+)/) || l.match(/^spotify:(playlist|album|track|artist|episode|show):([A-Za-z0-9]+)$/); return m ? { art: m[1], id: m[2], uri: `spotify:${m[1]}:${m[2]}`, url: `https://open.spotify.com/${m[1]}/${m[2]}` } : null; }
export const ARTEN = { playlist: 'Playlist', album: 'Album', track: 'Song', artist: 'Künstler', episode: 'Folge', show: 'Podcast' };
const skript = (u, ruf) => new Promise((ok, no) => { if (ruf) window[ruf] = x => ok(x); const s = document.createElement('script'); s.src = u; s.async = true; s.onload = () => { if (!ruf) ok(); }; s.onerror = () => no(new Error('netz')); document.head.append(s); setTimeout(() => no(new Error('netz')), 15000); });

export class Spotify {
  constructor(id) { this.id = id; this.t = lies(K, null); this.stand = null; this.geraet = null; }
  get an() { return !!this.t; }
  static get rueck() { return location.origin + location.pathname.replace(/index\.html$/, ''); }
  async login() {
    const z = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789', w = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => z[b % z.length]).join(''), pr = w(64), st = w(16), h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(pr))), ch = btoa(String.fromCharCode(...h)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    merk(K + '.pr', { pr, st, id: this.id }); location.href = `${AN}/authorize?` + new URLSearchParams({ response_type: 'code', client_id: this.id, scope: RECHTE, code_challenge_method: 'S256', code_challenge: ch, redirect_uri: Spotify.rueck, state: st });
  }
  /* zurück von der Spotify-Seite */
  async heimkehr() {
    const q = new URLSearchParams(location.search), code = q.get('code'), st = q.get('state'); if (!code && !q.get('error')) return null; const m = lies(K + '.pr', null); merk(K + '.pr', null); history.replaceState(null, '', Spotify.rueck + location.hash);
    if (q.get('error')) return 'abgelehnt'; if (!m || m.st !== st) return 'fehler'; this.id = m.id; const r = await this.hol({ grant_type: 'authorization_code', code, redirect_uri: Spotify.rueck, code_verifier: m.pr }); return r ? 'an' : 'fehler';
  }
  async hol(p) { try { const r = await fetch(`${AN}/api/token`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: this.id, ...p }) }); if (!r.ok) { if (r.status === 400) this.raus(); return null; } const j = await r.json(); this.t = { a: j.access_token, r: j.refresh_token || this.t?.r, bis: Date.now() + (j.expires_in - 60) * 1000, id: this.id }; merk(K, this.t); return this.t.a; } catch { return null; } }
  async token() { if (!this.t) return null; if (this.t.id) this.id = this.t.id; if (Date.now() < this.t.bis) return this.t.a; return this.frisch ||= this.hol({ grant_type: 'refresh_token', refresh_token: this.t.r }).finally(() => { this.frisch = null; }); }
  raus() { this.t = null; merk(K, null); this.pl?.disconnect(); this.pl = null; this.geraet = null; this.start_ = null; }
  async api(weg, o = {}) { const t = await this.token(); if (!t) throw new Error('anmeldung'); const r = await fetch(API + weg, { ...o, headers: { Authorization: 'Bearer ' + t, ...(o.body ? { 'Content-Type': 'application/json' } : {}) } }); if (r.status === 204 || r.status === 202) return null; if (!r.ok) { const e = new Error(r.status === 401 ? 'anmeldung' : r.status === 403 ? 'verboten' : r.status === 404 ? 'weg' : r.status === 429 ? 'zuviel' : 'fehler'); e.status = r.status; throw e; } const x = await r.text(); try { return JSON.parse(x); } catch { return null; } }
  /* Lautsprecher anmelden; muss aus einem Klick heraus laufen */
  start() {
    return this.start_ ||= (async () => {
      if (!window.Spotify) await skript('https://sdk.scdn.co/spotify-player.js', 'onSpotifyWebPlaybackSDKReady'); const p = this.pl = new window.Spotify.Player({ name: 'Loft-Jukebox', getOAuthToken: cb => this.token().then(t => t && cb(t)), volume: .7 });
      const da = new Promise((ok, no) => { p.addListener('ready', e => { this.geraet = e.device_id; ok(); }); p.addListener('initialization_error', () => no(new Error('browser'))); p.addListener('authentication_error', () => { this.raus(); no(new Error('anmeldung')); }); p.addListener('account_error', () => no(new Error('premium'))); setTimeout(() => no(new Error('netz')), 20000); }); p.addListener('not_ready', () => { this.geraet = null; }); p.addListener('autoplay_failed', () => this.onFehler?.('klick')); p.addListener('player_state_changed', s => { this.stand = s && { t: performance.now(), pos: s.position, dauer: s.duration, spielt: !s.paused, song: s.track_window?.current_track, naechste: s.track_window?.next_tracks || [], kontext: s.context?.uri }; this.onStand?.(this.stand); });
      p.activateElement?.(); p.connect(); await da;
    })().catch(e => { this.start_ = null; throw e; });
  }
  async spiel(z, ab) { this.pl?.activateElement?.(); await this.start(); const b = z.art === 'track' || z.art === 'episode' ? { uris: [z.uri] } : { context_uri: z.uri, ...(ab != null && z.art !== 'artist' ? { offset: { position: ab } } : {}) }, los = () => this.api(`/me/player/play?device_id=${this.geraet}`, { method: 'PUT', body: JSON.stringify(b) }); try { await los(); } catch (e) { if (e.message !== 'weg') throw e; await new Promise(r => setTimeout(r, 1200)); await los(); } }
  async playlists() { const j = await this.api('/me/playlists?limit=50'); return (j?.items || []).filter(Boolean).map(p => ({ titel: p.name, notiz: p.owner?.display_name ? `von ${p.owner.display_name}` : '', link: `https://open.spotify.com/playlist/${p.id}`, bild: p.images?.at(-1)?.url })); }
  async such(q) { const j = await this.api('/search?' + new URLSearchParams({ q, type: 'track,album,playlist', limit: 8 })), n = a => (a || []).map(x => x.name).join(', '); return [...(j?.tracks?.items || []).map(t => ({ titel: t.name, notiz: `${n(t.artists)}`, link: `https://open.spotify.com/track/${t.id}`, bild: t.album?.images?.at(-1)?.url })), ...(j?.albums?.items || []).slice(0, 4).filter(Boolean).map(t => ({ titel: t.name, notiz: `Album, ${n(t.artists)}`, link: `https://open.spotify.com/album/${t.id}`, bild: t.images?.at(-1)?.url })), ...(j?.playlists?.items || []).filter(Boolean).slice(0, 4).map(t => ({ titel: t.name, notiz: 'Playlist', link: `https://open.spotify.com/playlist/${t.id}`, bild: t.images?.at(-1)?.url }))]; }
  async name(z) { if (this.an) try { const j = await this.api(`/${z.art}s/${z.id}`); return { titel: j.name, notiz: z.art === 'playlist' ? (j.owner?.display_name ? `von ${j.owner.display_name}` : '') : (j.artists || []).map(a => a.name).join(', ') }; } catch { /* dann ohne */ } try { const r = await fetch('https://open.spotify.com/oembed?url=' + encodeURIComponent(z.url)); if (r.ok) return { titel: (await r.json()).title, notiz: ARTEN[z.art] }; } catch { /* dann ohne */ } return null; }
}
/* Ohne Anmeldung der Seite: Spotifys eigener Einbett-Spieler, dort drückt man selbst auf Play */
export class Einbett {
  constructor(el) { this.el = el; }
  async lad(z) { this.api ||= await skript('https://open.spotify.com/embed/iframe-api/v1', 'onSpotifyIframeApiReady'); if (this.c) { this.c.loadUri(z.uri); return; } const h = document.createElement('div'); this.el.replaceChildren(h); await new Promise(ok => this.api.createController(h, { uri: z.uri, width: '100%', height: 80 }, c => { this.c = c; c.addListener('playback_update', e => { const d = e.data; this.onStand?.({ t: performance.now(), pos: d.position, dauer: d.duration, spielt: !d.isPaused }); }); ok(); })); }
  weg() { try { this.c?.destroy(); } catch { /* egal */ } this.c = null; this.el.replaceChildren(); }
  schalt() { this.c?.togglePlay(); }
}
