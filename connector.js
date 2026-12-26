/* Spotify in der Claude-Fassung: über den Spotify-Connector dessen, der die Seite öffnet.
   Der Connector kann nachsehen, was gerade läuft, und suchen. Abspielen kann er nicht, das macht die Spotify-App. */
const SERVER = 'Spotify', LAEUFT = 'get_currently_playing', SUCHE = 'search';
const ZU = ['not_granted', 'capability_disabled', 'capability_removed', 'held_export', 'user_changed'], NEIN = ['needs_reauth', 'server_not_connected', 'server_not_found', 'selection_required', 'not_in_manifest', 'blocked_by_policy', 'approval_required', 'consent_required', 'self_only'];
export const FEHLER = { needs_reauth: 'Spotify möchte neu verbunden werden. Das geht in Claude unter Einstellungen, Connectors.', server_not_connected: 'Spotify ist in deinem Claude-Konto nicht verbunden. Das geht unter Einstellungen, Connectors.', server_not_found: 'Spotify ist in deinem Claude-Konto nicht verbunden. Das geht unter Einstellungen, Connectors.', selection_required: 'Du hast mehrere Spotify-Verbindungen. Wähl eine aus, wenn Claude fragt.', consent_required: 'Dafür muss Claude auf dieser Seite Spotify benutzen dürfen. Tipp noch einmal und erlaub es.', approval_required: 'Dafür muss Claude auf dieser Seite Spotify benutzen dürfen. Tipp noch einmal und erlaub es.', not_in_manifest: 'Spotify ist für diese Seite ausgeschaltet. Du kannst es in Claude für diese Seite wieder erlauben.', blocked_by_policy: 'Spotify ist hier gerade nicht verfügbar.', rate_limited: 'Das war etwas viel auf einmal. Versuch es gleich noch einmal.' };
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
  async jetzt() { return lied(await this.ruf(LAEUFT, {}, { refresh: true })); }
  async such(t, wieviele = 12, alt = 0) { const p = await this.ruf(SUCHE, { prompt: t.slice(0, 300), language: 'de-DE', limit: wieviele }, alt ? { staleTime: alt, gcTime: alt } : null); return (Array.isArray(p?.entities) ? p.entities : []).map(eintrag).filter(e => e?.link); }
  async verbinde() { const l = await this.jetzt(); this.an = true; this.weg ||= this.mcp.watchTool(SERVER, LAEUFT, {}, ev => { if (ev.type === 'data') this.onLied?.(lied(ev.result.payload)); else { this.pruef(ev.error); if (!this.an) this.onAus?.(ev.error); } }, { refetchInterval: 30000 }); return l; }
  aus() { this.weg?.(); this.weg = null; this.an = false; }
}
