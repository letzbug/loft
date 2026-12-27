/* Spotify in der Claude-Fassung: über den Spotify-Connector dessen, der die Seite öffnet.
   Er kann nachsehen, suchen und die Spotify-App fernsteuern. Der Ton kommt immer aus der App, nie aus dieser Seite. */
const SERVER = 'Spotify', LAEUFT = 'get_currently_playing', STAND = 'get_playback_state', SUCHE = 'search', KEINS = 'Spotify ist gerade auf keinem Gerät offen. Öffne die App, zum Beispiel über den Pfeil neben der Platte, und tipp dann noch einmal.';
const ZU = ['not_granted', 'capability_disabled', 'capability_removed', 'held_export', 'user_changed'], NEIN = ['needs_reauth', 'server_not_connected', 'server_not_found', 'selection_required', 'not_in_manifest', 'blocked_by_policy', 'approval_required', 'consent_required', 'self_only'];
export const FEHLER = { needs_reauth: 'Spotify möchte neu verbunden werden. Das geht in Claude unter Einstellungen, Connectors.', server_not_connected: 'Spotify ist in deinem Claude-Konto nicht verbunden. Das geht unter Einstellungen, Connectors.', server_not_found: 'Spotify ist in deinem Claude-Konto nicht verbunden. Das geht unter Einstellungen, Connectors.', selection_required: 'Du hast mehrere Spotify-Verbindungen. Wähl eine aus, wenn Claude fragt.', consent_required: 'Dafür muss Claude auf dieser Seite Spotify benutzen dürfen. Tipp noch einmal und erlaub es.', approval_required: 'Dafür muss Claude auf dieser Seite Spotify benutzen dürfen. Tipp noch einmal und erlaub es.', not_in_manifest: 'Spotify ist für diese Seite ausgeschaltet. Du kannst es in Claude für diese Seite wieder erlauben.', blocked_by_policy: 'Spotify ist hier gerade nicht verfügbar.', rate_limited: 'Das war etwas viel auf einmal. Versuch es gleich noch einmal.',
  erlaubnis: 'Ohne deine Erlaubnis steuert die Jukebox Spotify nicht. Tipp noch einmal und erlaub es, wenn Claude fragt.', kein_geraet: KEINS, NO_ACTIVE_DEVICE: KEINS, wahl: 'Wo soll die Platte laufen? Such dir in der Plattenwahl ein Gerät aus.', nicht_spielbar: 'Diese Platte gibt Spotify hier nicht frei.', PREMIUM_REQUIRED: 'Dafür verlangt Spotify ein Premium-Konto.', COMMAND_NOT_ALLOWED: 'Das lässt Spotify gerade nicht zu.', COMMAND_NOT_SUPPORTED: 'Das kann dieses Gerät nicht.', COMMAND_OUTCOME_UNKNOWN: 'Spotify hat nicht bestätigt, ob es geklappt hat. Schau kurz in die App.', INVALID_ARGUMENT: 'Das kann dieses Gerät nicht.', NOT_FOUND: 'Spotify findet das gerade nicht.' };
const SPOT = ['NO_ACTIVE_DEVICE', 'PREMIUM_REQUIRED', 'COMMAND_NOT_ALLOWED', 'COMMAND_NOT_SUPPORTED', 'COMMAND_OUTCOME_UNKNOWN', 'INVALID_ARGUMENT', 'NOT_FOUND'], spotCode = o => { let t = ''; try { t = JSON.stringify(o) || ''; } catch { } return SPOT.find(c => t.includes(c)); };
export const fehlertext = e => FEHLER[e?.code] || 'Spotify antwortet gerade nicht. Versuch es gleich noch einmal.';
const url = u => typeof u === 'string' && /^https:\/\/open\.spotify\.com\//.test(u) ? u : null, namen = L => Array.isArray(L) ? L.map(c => typeof c === 'string' ? c : c?.name).filter(n => typeof n === 'string').join(', ') : '';
const text = t => typeof t === 'string' ? t.slice(0, 160) : '';
/* Ein Eintrag aus der Suche: { uri, name, creators:[{name}], url, display:{type_label} } */
export function eintrag(e) { if (!e || typeof e !== 'object' || !text(e.name)) return null; const art = text(e.display?.type_label), wer = namen(e.creators) || namen(e.artists); return { titel: text(e.name), notiz: [art, wer].filter(Boolean).join(', ') || 'Spotify', wer: wer || 'Spotify', uri: text(e.uri), link: url(e.url) || url(e.external_urls?.spotify) }; }
/* Was gerade läuft. Leeres Objekt heißt: nichts. Sonst den ersten Eintrag suchen, der ein Lied oder eine Folge ist. */
export function lied(p) {
  let pause = false; const suche = (o, t) => { if (!o || typeof o !== 'object' || t > 5) return null; if (o.is_playing === false || o.isPlaying === false || /^paused$/i.test(o.playback_state ?? o.state ?? '')) pause = true; if (/^spotify:(track|episode|chapter):/.test(o.uri ?? '') && text(o.name)) return o; for (const k of Object.keys(o)) { const f = suche(o[k], t + 1); if (f) return f; } return null; };
  const e = eintrag(suche(p, 0)); return e && { ...e, spielt: !pause };
}
export class Verbindung {
  constructor() { this.da = null; this.an = false; }
  async bereit() { if (this.da === null) { try { this.mcp = await window.claude?.use?.('mcp') || null; } catch { this.mcp = null; } this.da = !!this.mcp; } return this.da; }
  async ruf(werkzeug, eingabe, cache) { try { return (await this.mcp.callTool(SERVER, werkzeug, eingabe, cache ? { cache } : undefined)).payload; } catch (e) { this.pruef(e); throw e; } }
  pruef(e) { if (ZU.includes(e?.code)) this.da = false; if (ZU.includes(e?.code) || NEIN.includes(e?.code)) this.aus(); }
  async jetzt() { return this.deute(await this.ruf(STAND, {}, { refresh: true })); }
  /* Stand der Wiedergabe: PLAYING, PAUSED oder NONE. Fehlen dem laufenden Lied Name oder Künstler, hilft die zweite Abfrage. */
  async deute(p) {
    const s = p?.playback_status; if (!s || s === 'NONE') return null; let l = lied(p), roh = p; if (!l || l.wer === 'Spotify') try { const q = await this.ruf(LAEUFT, {}, { refresh: true }), m = lied(q); if (m) { l = m; roh = [p, q]; } } catch (e) { if (!this.an) throw e; }
    if (!l) return this.letztes && s === 'PAUSED' ? { ...this.letztes, spielt: false } : null; const zahl = k => { let w = NaN; const geh = (o, t) => { if (!o || typeof o !== 'object' || t > 5 || w === w) return; for (const [a, b] of Object.entries(o)) { if (a === k && w !== w) w = Number(b); else geh(b, t + 1); } }; geh(roh, 0); return w; };
    const g = p.playback_state?.device; return this.letztes = { ...l, geraet: typeof g?.id === 'string' ? { id: g.id, name: text(g.name) || 'Gerät', an: true, laut: Number.isFinite(g.volume_percent) ? g.volume_percent : null } : null, spielt: s === 'PLAYING', pos: zahl('progress_ms'), dauer: zahl('duration_ms'), t: performance.now() };
  }
  async such(t, wieviele = 12, alt = 0) { const p = await this.ruf(SUCHE, { prompt: t.slice(0, 300), language: 'de-DE', limit: wieviele }, alt ? { staleTime: alt, gcTime: alt } : null); return (Array.isArray(p?.entities) ? p.entities : []).map(eintrag).filter(e => e?.link); }
  async verbinde() { const l = await this.jetzt(); this.an = true; this.weg ||= this.mcp.watchTool(SERVER, STAND, {}, ev => { if (ev.type === 'data') this.deute(ev.result.payload).then(l => { if (this.an) this.onLied?.(l); }).catch(() => { }); else { this.pruef(ev.error); if (!this.an) this.onAus?.(ev.error); } }, { refetchInterval: 30000 }); return l; }
  /* ---- Fernsteuern: nur auf einen Tipp hin, nie von selbst und nie doppelt ---- */
  async steuer(werkzeug, eingabe = {}) {
    let a; try { a = (await this.mcp.callTool(SERVER, werkzeug, eingabe, { cache: false })).payload; } catch (e) { const c = spotCode([e?.message, e?.result]); if (c) throw { code: c }; if (['approval_required', 'consent_required', 'not_in_manifest', 'blocked_by_policy'].includes(e?.code)) throw { code: 'erlaubnis' }; this.pruef(e); throw ['server_unavailable', 'upstream_error'].includes(e?.code) ? { code: 'COMMAND_OUTCOME_UNKNOWN' } : e; }
    if (a?.status !== 'ACCEPTED') throw { code: spotCode(a) || 'COMMAND_OUTCOME_UNKNOWN' };
  }
  async geraete() { const p = await this.ruf('get_devices', {}, { refresh: true }); return (Array.isArray(p?.devices) ? p.devices : []).filter(g => typeof g?.id === 'string').map(g => ({ id: g.id, name: text(g.name) || 'Gerät', an: g.is_active === true, laut: Number.isFinite(g.volume_percent) ? g.volume_percent : null })); }
  /* Die Abspieladresse holt sich die Jukebox jedes Mal frisch, alte verfallen */
  async spiel(uri, geraet) {
    if (!geraet) { const G = await this.geraete(); if (!G.length) throw { code: 'kein_geraet' }; if (!G.some(g => g.an)) { if (G.length > 1) throw { code: 'wahl', geraete: G }; geraet = G[0].id; } }
    const p = (await this.mcp.callTool(SERVER, 'get_entity', { uris: [uri], language: 'de-DE' }, { cache: false }).catch(e => { this.pruef(e); throw e; })).payload, w = p?.entities?.find(e => e?.uri === uri)?.playback; if (!w?.play_uri || w.status !== 'PLAYABLE') throw { code: 'nicht_spielbar' };
    await this.steuer('start_playback', { play_uri: w.play_uri, ...(geraet ? { target_device_id: geraet } : {}) });
  }
  aus() { this.weg?.(); this.weg = null; this.an = false; }
}
