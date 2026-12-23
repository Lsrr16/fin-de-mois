// Fin de Mois — réseau (agent UI).
// Room = logique de l'hôte (autoritaire, indépendante du transport).
// HostNet = Room + PeerJS (écoute). ClientNet = connexion PeerJS vers un hôte.
// LocalSession = Room sans réseau (?local=1) : hot-seat + bots.
import * as Engine from './engine.js';
import * as Bot from './bot.js';
import { RULES_CONST } from './data.js';

export const PROTO = 1;
export const PEER_PREFIX = 'fdm26-';
const CODE_ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const MAX_CHAT = 300;
const LS_ROOM = (code) => 'fdm26-room-' + code;

export function newCode() { let s = ''; for (let i = 0; i < 5; i++) s += CODE_ALPHA[(Math.random() * CODE_ALPHA.length) | 0]; return s; }
export function cleanCode(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/[O]/g, '0').slice(0, 5); }
export function validCode(s) { return /^[A-Z0-9]{5}$/.test(s); }
const rid = (n = 8) => { const a = new Uint8Array(n); crypto.getRandomValues(a); return Array.from(a, (b) => CODE_ALPHA[b % CODE_ALPHA.length]).join('').toLowerCase(); };
export function getToken() {
  let t = localStorage.getItem('fdm26-token');
  if (!t || t.length < 16) { t = rid(24); localStorage.setItem('fdm26-token', t); }
  return t;
}
export function cleanName(s) {
  return String(s || '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16) || 'Joueur';
}
export function savedRoom(code) {
  try { const r = JSON.parse(localStorage.getItem(LS_ROOM(code)) || 'null'); return r && r.v === PROTO ? r : null; } catch { return null; }
}
export function forgetRoom(code) { localStorage.removeItem(LS_ROOM(code)); }

export const TURN_SEC = 120;
export const TURN_CHOICES = [0, 60, 90, 120, 180];
/** Vitesse de partie, choisie par l'hôte : multiplicateur de toutes les durées d'animation. */
export const PACES = { calm: { k: 1.5, label: '🐢 Tranquille' }, normal: { k: 1, label: '🙂 Normal' }, fast: { k: 0.55, label: '⚡ Rapide' } };
const paceOf = (x) => (Object.hasOwn(PACES, x) ? x : 'normal');
const TIMER_GRACE = 180000; // on attend au plus 3 min qu'un joueur ait fini de lire avant de lancer son chrono
const BOT_GRACE = 90000;    // et 90 s avant qu'un bot joue si un écran reste à la traîne
const AUCTION_QUIET = 8000; // un bot vendeur laisse ce délai après chaque offre avant d'adjuger
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MAX_MISSES = 3;
/** Action « par défaut » quand le temps est écoulé : la plus prudente (on ne dépense rien d'optionnel). */
export function defaultAction(state, pid) {
  const L = Engine.legal(state, pid); const pd = state.pending;
  const A = (type, extra = {}) => ({ type, player: pid, ...extra });
  if (!pd) return null;
  if (L.includes('roll')) return A('roll');
  if (L.includes('pass')) return A('pass');
  if (L.includes('dropInsurance')) return A('dropInsurance');
  if (L.includes('sellNone')) return A('sellNone');
  if (L.includes('lotteryPass')) return A('lotteryPass');
  if (L.includes('lotteryDraw')) return A('lotteryDraw');
  if (L.includes('auctionClose') && pd.best) return A('auctionClose');
  if (L.includes('auctionCancel')) return A('auctionCancel');
  if (L.includes('paydayDone')) return A('paydayDone');
  return null;
}
const BOT_NAMES = ['Kévin', 'Jessy', 'Mamie Lou', 'Crypto Bro', 'Nadia', 'Tonton Gégé', 'Zoé', 'Wesh Wesh'];
const botFn = Bot.botAction || Bot.botDecide || Bot.decide || Bot.chooseAction || Bot.default;

/* ═════════════════════════ Room (hôte) ═════════════════════════ */
export class Room {
  constructor({ code, months = 2, saved = null, persist = true, local = false }) {
    this.code = code;
    this.local = local;
    this.persist = persist;
    this.links = new Set();        // {pid, send(msg), trusted, close()}
    this.tokens = {};              // token -> pid
    this.bots = [];                // pids joués par des bots
    this.auto = {};                // pid -> true : bot remplace un humain (absent / auto)
    this.chat = [];
    this.hostPid = null;
    this.seq = 0;
    this.seqAt = 0;                // date de la dernière diffusion
    this.timeScale = () => 1;      // hook : accélération des tests (FX.speed)
    this.botDelay = 1800;          // réflexion d'un bot, une fois les écrans à jour
    this.botRun = false;
    this.pace = 'normal';
    // minuteur de tour (comme monopoly-game.io) : 0 = désactivé
    this.turnSec = TURN_SEC; this.misses = {}; this.tTimer = 0; this.tWait = 0; this.tDeadline = 0; this.tKey = ''; this.tPaused = false;
    if (saved) {
      this.state = saved.state; this.tokens = saved.tokens || {}; this.bots = saved.bots || [];
      this.chat = saved.chat || []; this.hostPid = saved.hostPid; this.auto = saved.auto || {};
      this.pace = paceOf(saved.pace);
      if (typeof saved.turnSec === 'number') this.turnSec = saved.turnSec;
    } else {
      this.state = Engine.createGame({ months });
    }
  }
  rng() { return Math.random(); }
  save() {
    if (!this.persist) return;
    try {
      localStorage.setItem(LS_ROOM(this.code), JSON.stringify({ v: PROTO, code: this.code, state: this.state, tokens: this.tokens, bots: this.bots, auto: this.auto, turnSec: this.turnSec, pace: this.pace, chat: this.chat.slice(-80), hostPid: this.hostPid, savedAt: Date.now() }));
      localStorage.setItem('fdm26-lastroom', this.code);
    } catch (e) { console.warn('sauvegarde impossible', e); }
  }
  online() {
    const o = {};
    for (const l of this.links) if (l.pid) o[l.pid] = true;
    for (const b of this.bots) o[b] = true;
    if (this.local) for (const p of this.state.players) o[p.id] = true;
    return o;
  }
  meta() {
    const timer = { sec: this.turnSec, paused: this.tPaused, wait: !!this.tWait, left: this.tDeadline ? Math.max(0, this.tDeadline - Date.now()) : 0, key: this.tKey, misses: this.misses };
    return { code: this.code, hostPid: this.hostPid, bots: this.bots, auto: this.auto, online: this.online(), local: this.local, pace: this.pace, timer };
  }
  send(link, msg) { try { link.send(msg); } catch (e) { console.warn(e); } }
  broadcast(events = []) {
    this.seq++; this.seqAt = Date.now();
    this.armTimer();
    const msg = { t: 'state', seq: this.seq, state: this.state, events, meta: this.meta() };
    for (const l of this.links) if (l.pid || l.trusted) this.send(l, msg);
    this.save();
    this.scheduleBots();
  }
  /* — gestion des liens — */
  attach(link) { this.links.add(link); }
  detach(link) {
    this.links.delete(link);
    if (link.pid) { this.broadcastMeta(); this.scheduleBots(); }
  }
  broadcastMeta() {
    const msg = { t: 'meta', meta: this.meta() };
    for (const l of this.links) if (l.pid || l.trusted) this.send(l, msg);
  }
  hello(link, { token, name }) {
    name = cleanName(name);
    if (typeof token !== 'string' || token.length < 16 || token.length > 64) return this.send(link, { t: 'reject', reason: 'token' });
    let pid = this.tokens[token];
    if (pid && !this.state.players.some((p) => p.id === pid)) { delete this.tokens[token]; pid = null; }
    if (!pid) {
      if (this.state.phase !== 'lobby') return this.send(link, { t: 'reject', reason: 'started' });
      if (this.state.players.length >= RULES_CONST.MAX_PLAYERS) return this.send(link, { t: 'reject', reason: 'full' });
      pid = 'p' + rid(6);
      const used = new Set(this.state.players.map((p) => p.name.toLowerCase()));
      let n = name, k = 2; while (used.has(n.toLowerCase())) n = name.slice(0, 13) + ' ' + k++;
      this.state = Engine.addPlayer(this.state, { id: pid, name: n });
      this.tokens[token] = pid;
    }
    // un seul lien par joueur : l'ancien est fermé
    for (const l of this.links) if (l !== link && l.pid === pid) { this.send(l, { t: 'reject', reason: 'elsewhere' }); l.pid = null; try { l.close(); } catch { } this.links.delete(l); }
    link.pid = pid;
    if (this.auto[pid] && !this.local) delete this.auto[pid]; // il revient : le bot lui rend la main
    if (!this.hostPid && link.trusted) this.hostPid = pid;
    this.send(link, { t: 'welcome', pid, code: this.code, hostPid: this.hostPid, proto: PROTO });
    this.send(link, { t: 'chatHistory', msgs: this.chat.slice(-80) });
    this.broadcast([]);
    return pid;
  }
  message(link, msg) {
    if (!msg || typeof msg !== 'object') return;
    switch (msg.t) {
      case 'hello': return this.hello(link, msg);
      case 'ping': return this.send(link, { t: 'pong', ts: msg.ts });
      case 'action': return this.onAction(link, msg.action);
      case 'ready': if (Number.isInteger(msg.seq)) link.ready = Math.min(msg.seq, this.seq); return; // son écran est à jour
      case 'chat': return this.onChat(link, msg.text);
      case 'lobby': if (link.trusted) return this.onLobby(link, msg); return;
      case 'takeBack': // un joueur reprend la main après des tours manqués
        if (link.pid && this.auto[link.pid] && !this.local) { delete this.auto[link.pid]; this.misses[link.pid] = 0; this.broadcast([]); }
        return;
    }
  }
  onAction(link, action) {
    if (!link.pid || !action || typeof action !== 'object' || typeof action.type !== 'string') return;
    const a = { ...action };
    if (!(this.local && link.trusted && this.state.players.some((p) => p.id === a.player && !this.bots.includes(a.player)))) a.player = link.pid;
    if (this.apply(a, link)) this.misses[a.player] = 0;
  }
  apply(a, link = null) {
    let res;
    try { res = Engine.applyAction(this.state, a, () => this.rng()); }
    catch (e) { console.error(e); res = { error: 'Erreur moteur : ' + e.message }; }
    if (!res || res.error) { if (link) this.send(link, { t: 'error', text: (res && res.error) || 'Action refusée' }); return false; }
    this.state = res.state;
    this.broadcast(res.events || []);
    return true;
  }
  onChat(link, text) {
    if (!link.pid) return;
    text = String(text || '').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim().slice(0, MAX_CHAT);
    if (!text) return;
    const now = Date.now();
    if (link.lastChat && now - link.lastChat < 350) return;
    link.lastChat = now;
    const p = this.state.players.find((x) => x.id === link.pid);
    const m = { id: rid(6), pid: link.pid, name: p ? p.name : '?', text, ts: now };
    this.chat.push(m); if (this.chat.length > 200) this.chat.splice(0, this.chat.length - 200);
    for (const l of this.links) if (l.pid || l.trusted) this.send(l, { t: 'chat', msg: m });
    this.save();
  }
  onLobby(link, msg) {
    const s = this.state;
    if (msg.op === 'months' && s.phase === 'lobby') {
      const m = Math.max(1, Math.min(6, msg.months | 0));
      this.state = { ...s, months: m }; this.broadcast([]);
    } else if (msg.op === 'addBot' && s.phase === 'lobby' && s.players.length < RULES_CONST.MAX_PLAYERS) {
      const pid = 'b' + rid(5);
      const used = new Set(s.players.map((p) => p.name));
      const ini = new Set(s.players.map((p) => p.name.charAt(0).toUpperCase()));
      const name = BOT_NAMES.find((n) => !used.has(n) && !ini.has(n.charAt(0))) || BOT_NAMES.find((n) => !used.has(n)) || 'Bot ' + (s.players.length + 1);
      this.state = Engine.addPlayer(s, { id: pid, name });
      this.bots.push(pid); this.broadcast([]);
    } else if (msg.op === 'addLocal' && this.local && s.phase === 'lobby' && s.players.length < RULES_CONST.MAX_PLAYERS) {
      const pid = 'p' + rid(6);
      this.state = Engine.addPlayer(s, { id: pid, name: cleanName(msg.name) }); this.broadcast([]);
    } else if (msg.op === 'kick' && s.phase === 'lobby' && msg.pid !== this.hostPid) {
      this.state = Engine.removePlayer(s, msg.pid);
      this.bots = this.bots.filter((b) => b !== msg.pid);
      for (const [t, p] of Object.entries(this.tokens)) if (p === msg.pid) delete this.tokens[t];
      for (const l of this.links) if (l.pid === msg.pid) { this.send(l, { t: 'reject', reason: 'kicked' }); l.pid = null; }
      this.broadcast([]);
    } else if (msg.op === 'start' && s.phase === 'lobby' && s.players.length >= 2) {
      const res = Engine.startGame(s, () => this.rng());
      this.state = res.state; this.broadcast(res.events || []);
    } else if (msg.op === 'timer') {
      if ('sec' in msg) this.turnSec = TURN_CHOICES.includes(msg.sec | 0) ? msg.sec | 0 : TURN_SEC;
      if ('paused' in msg) this.tPaused = !!msg.paused;
      this.tKey = ''; this.broadcast([]);
    } else if (msg.op === 'pace') {
      this.pace = paceOf(msg.pace); this.broadcastMeta(); this.save();
    } else if (msg.op === 'auto') {
      if (msg.on) this.auto[msg.pid] = true; else delete this.auto[msg.pid];
      this.broadcastMeta(); this.save(); this.scheduleBots();
    }
  }
  /* — minuteur de tour — */
  // joueurs humains dont on attend une décision (les bots / joueurs en auto jouent seuls)
  timedWaiting() {
    if (this.state.phase !== 'playing') return [];
    const auto = new Set(this.actors());
    return Engine.waitingFor(this.state).filter((pid) => !auto.has(pid));
  }
  /** Tous les écrans (ou ceux des joueurs `pids`) ont-ils fini d'afficher la diffusion n° seq ? */
  caughtUp(seq = this.seq, pids = null) {
    for (const l of this.links) {
      if (!l.pid || l.ready === undefined || (pids && !pids.includes(l.pid))) continue;
      if (l.ready < seq) return false;
    }
    return true;
  }
  stopTimer() { clearTimeout(this.tTimer); clearInterval(this.tWait); this.tTimer = 0; this.tWait = 0; this.tDeadline = 0; }
  // Le chrono ne part que lorsque les joueurs attendus ont fini de voir (et de lire) ce qui précède.
  armTimer() {
    const w = this.timedWaiting();
    const pd = this.state.pending;
    const key = w.length && pd ? `${pd.kind}:${w.join(',')}:${this.state.round}:${this.state.turn}:${(this.state.log || []).length}` : '';
    if (!this.turnSec || this.tPaused || this.local || !key) { this.stopTimer(); this.tKey = key; return; }
    if (key === this.tKey && (this.tTimer || this.tWait)) return; // même attente : on ne relance pas le chrono
    this.stopTimer();
    this.tKey = key;
    const seq = this.seq, t0 = Date.now();
    this.tWait = setInterval(() => {
      if (!this.caughtUp(seq, w) && Date.now() - t0 < TIMER_GRACE) return;
      this.stopTimer();
      this.tDeadline = Date.now() + this.turnSec * 1000;
      this.tTimer = setTimeout(() => this.onTimeout(key), this.turnSec * 1000 + 300);
      this.broadcastMeta();
    }, 200);
  }
  onTimeout(key) {
    this.tTimer = 0; this.tDeadline = 0;
    if (key !== this.tKey) return;
    const w = this.timedWaiting();
    let acted = false;
    for (const pid of w) {
      const a = defaultAction(this.state, pid);
      if (!a) continue;
      const p = this.state.players.find((x) => x.id === pid);
      this.misses[pid] = (this.misses[pid] || 0) + 1;
      let note = `⏱️ Temps écoulé pour ${p ? p.name : '?'} : le jeu joue à sa place.`;
      if (this.misses[pid] >= MAX_MISSES) { this.auto[pid] = true; note = `🤖 ${p ? p.name : '?'} a laissé filer ${MAX_MISSES} tours : un bot joue pour lui jusqu’à ce qu’il reprenne la main.`; }
      this.systemChat(note);
      this.tKey = '';
      if (this.apply(a)) acted = true; // (loterie : chacun des retardataires passe)
    }
    if (!acted) { this.tKey = ''; this.broadcast([]); }
  }
  systemChat(text) {
    const m = { id: rid(6), pid: null, name: 'Arbitre', sys: true, text, ts: Date.now() };
    this.chat.push(m); if (this.chat.length > 200) this.chat.splice(0, this.chat.length - 200);
    for (const l of this.links) if (l.pid || l.trusted) this.send(l, { t: 'chat', msg: m });
  }
  /* — bots — */
  actors() {
    return [...this.bots, ...Object.keys(this.auto).filter((p) => this.auto[p])];
  }
  scheduleBots() {
    if (this.botRun || !botFn) return;
    this.botRun = true;
    this.runBots().catch((e) => { this.botRun = false; console.error('bots', e); });
  }
  async runBots() { // rend la main (botRun = false) de façon synchrone : aucune diffusion n'est manquée
    const active = () => this.state.phase === 'playing' && this.actors().length > 0;
    const k = () => PACES[this.pace].k * this.timeScale();
    let quietSeq = -1, quietAt = 0;
    while (active()) {
      // 1. les écrans ont fini leurs animations  2. le bot « réfléchit »  3. rien n'a bougé entre-temps
      const seq = this.seq;
      if (!this.caughtUp() && Date.now() - this.seqAt < BOT_GRACE) { await sleep(50); continue; }
      if (quietSeq !== seq) { quietSeq = seq; quietAt = Date.now(); }
      await sleep(this.botDelay * k());
      if (seq !== this.seq) continue;
      if (!active()) break;
      let played = false, again = false;
      for (const pid of this.actors()) {
        let a = null;
        try { a = botFn(this.state, pid, () => this.rng()); } catch (e) { console.error('bot', e); }
        if (!a) continue;
        if (a.type === 'auctionClose' && Date.now() - quietAt < AUCTION_QUIET * k()) { again = true; continue; }
        if (this.apply({ ...a, player: pid })) { played = true; break; }
        console.warn('bot refusé', a);
      }
      if (!played && !again) break; // rien à jouer : prochaine diffusion
    }
    this.botRun = false;
  }
}

/* ═════════════════════════ liens / sessions ═════════════════════════ */
// Session côté UI : { pid, isHost, send(action), chat(text), lobby(op, data), on(handler) }
class Emitter {
  constructor() { this.h = {}; }
  on(ev, fn) { (this.h[ev] ||= []).push(fn); return this; }
  emit(ev, ...a) { for (const f of this.h[ev] || []) try { f(...a); } catch (e) { console.error(e); } }
}

/** Lien en mémoire entre l'UI de l'hôte et sa Room. */
function memoryLink(room, session) {
  const link = { pid: null, trusted: true, send: (msg) => queueMicrotask(() => session.receive(msg)), close() { } };
  room.attach(link);
  return link;
}

export class LocalSession extends Emitter {
  constructor({ name, saved = null, months = 2 }) {
    super();
    this.isHost = true; this.local = true;
    this.room = new Room({ code: 'LOCAL', months, saved, persist: true, local: true });
    this.link = memoryLink(this.room, this);
    this.name = name; this.code = 'LOCAL';
  }
  start() { this.emit('status', 'online'); this.room.message(this.link, { t: 'hello', token: getToken(), name: this.name }); }
  receive(msg) { handleIncoming(this, msg); }
  send(action) { this.room.message(this.link, { t: 'action', action }); }
  chat(text) { this.room.message(this.link, { t: 'chat', text }); }
  lobby(op, data = {}) { this.room.message(this.link, { t: 'lobby', op, ...data }); }
  takeBack() { this.room.message(this.link, { t: 'takeBack' }); }
  ready(seq) { this.room.message(this.link, { t: 'ready', seq }); }
  shareUrl() { return location.href; }
}

function handleIncoming(sess, msg) {
  if (!msg || typeof msg !== 'object') return;
  switch (msg.t) {
    case 'welcome': sess.pid = msg.pid; sess.code = msg.code; sess.emit('welcome', msg); break;
    case 'state': if (msg.seq <= (sess.lastSeq || 0) && !sess.isHost) return; sess.lastSeq = msg.seq; sess.emit('state', msg.state, msg.events || [], msg.meta || {}, msg.seq); break;
    case 'meta': sess.emit('meta', msg.meta || {}); break;
    case 'chat': sess.emit('chat', msg.msg); break;
    case 'chatHistory': sess.emit('chatHistory', msg.msgs || []); break;
    case 'error': sess.emit('error', String(msg.text || 'Erreur')); break;
    case 'reject': sess.emit('reject', msg.reason); break;
    case 'pong': sess.lastPong = Date.now(); break;
  }
}

/* ═════════════════════════ PeerJS ═════════════════════════ */
const PEER_SRC = [
  'https://unpkg.com/peerjs@1.5.5/dist/peerjs.min.js',
  'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js',
  './assets/vendor/peerjs.min.js',
];
let peerLib = null;
export function loadPeer() {
  if (window.Peer) return Promise.resolve(window.Peer);
  if (peerLib) return peerLib;
  peerLib = (async () => {
    for (const src of PEER_SRC) {
      try {
        await new Promise((res, rej) => {
          const s = document.createElement('script'); s.src = src; s.async = true; s.crossOrigin = 'anonymous';
          s.onload = res; s.onerror = rej; document.head.appendChild(s);
          setTimeout(() => rej(new Error('timeout')), 8000);
        });
        if (window.Peer) return window.Peer;
      } catch { /* source suivante */ }
    }
    peerLib = null;
    throw new Error('Impossible de charger PeerJS (réseau ?)');
  })();
  return peerLib;
}

/** Hôte : Room + écoute PeerJS sur fdm26-CODE. */
export class HostSession extends Emitter {
  constructor({ code, name, months = 2, saved = null }) {
    super();
    this.isHost = true; this.local = false;
    this.code = code; this.name = name;
    this.room = new Room({ code, months, saved, persist: true });
    this.link = memoryLink(this.room, this);
    this.resuming = !!saved;
    this.peer = null; this.idTries = 0; this.destroyed = false;
  }
  shareUrl() { return location.origin + location.pathname + '#' + this.code; }
  async start() {
    // l'hôte peut jouer tout de suite (même si PeerJS tarde)
    this.room.message(this.link, { t: 'hello', token: getToken(), name: this.name });
    this.emit('status', 'connecting');
    // en quittant/rechargeant : libère l'id tout de suite et prévient les clients
    addEventListener('pagehide', () => { try { this.peer && this.peer.destroy(); } catch { } });
    let Peer;
    try { Peer = await loadPeer(); } catch (e) { this.emit('status', 'nopeer', e.message); return; }
    this.open(Peer);
  }
  open(Peer) {
    if (this.destroyed) return;
    const peer = new Peer(PEER_PREFIX + this.code, { debug: 1 });
    this.peer = peer;
    peer.on('open', () => { this.idTries = 0; this.emit('status', 'online'); });
    peer.on('connection', (conn) => this.accept(conn));
    peer.on('disconnected', () => {
      if (this.destroyed || peer.destroyed) return;
      this.emit('status', 'reconnecting');
      setTimeout(() => { try { if (!peer.destroyed) peer.reconnect(); } catch { } }, 1500);
    });
    peer.on('error', (err) => {
      console.warn('peer host', err.type, err);
      if (err.type === 'unavailable-id') {
        try { peer.destroy(); } catch { }
        // après un rechargement, le serveur garde l'ancien id quelques secondes
        if (++this.idTries <= 8) { this.emit('status', 'idwait'); setTimeout(() => this.open(Peer), 2500); }
        else this.emit('status', 'idtaken');
      } else if (err.type === 'network' || err.type === 'server-error' || err.type === 'socket-error' || err.type === 'socket-closed') {
        this.emit('status', 'reconnecting');
        setTimeout(() => { if (peer.destroyed) this.open(Peer); else try { peer.reconnect(); } catch { } }, 3000);
      } else if (err.type === 'browser-incompatible') this.emit('status', 'nopeer', 'Navigateur incompatible WebRTC');
    });
  }
  accept(conn) {
    const room = this.room;
    const link = { pid: null, trusted: false, conn, last: Date.now(), send: (m) => { if (conn.open) conn.send(m); }, close: () => conn.close() };
    room.attach(link); // tout de suite : un « hello » peut arriver avant l'évènement open
    conn.on('open', () => {
      link.timer = setInterval(() => {
        if (Date.now() - link.last > 16000) { try { conn.close(); } catch { } cleanup(); }
      }, 4000);
    });
    const cleanup = () => { clearInterval(link.timer); if (room.links.has(link)) room.detach(link); };
    conn.on('data', (msg) => {
      link.last = Date.now();
      if (typeof msg === 'string') { try { msg = JSON.parse(msg); } catch { return; } }
      if (!link.pid && msg && msg.t !== 'hello' && msg.t !== 'ping') return;
      if (msg && msg.t === 'lobby') return; // réservé à l'hôte
      room.message(link, msg);
    });
    conn.on('close', cleanup);
    conn.on('error', cleanup);
  }
  receive(msg) { handleIncoming(this, msg); }
  send(action) { this.room.message(this.link, { t: 'action', action }); }
  chat(text) { this.room.message(this.link, { t: 'chat', text }); }
  lobby(op, data = {}) { this.room.message(this.link, { t: 'lobby', op, ...data }); }
  takeBack() { this.room.message(this.link, { t: 'takeBack' }); }
  ready(seq) { this.room.message(this.link, { t: 'ready', seq }); }
  destroy() { this.destroyed = true; try { this.peer && this.peer.destroy(); } catch { } }
}

/** Client : se connecte à fdm26-CODE, reconnexion auto avec backoff. */
export class ClientSession extends Emitter {
  constructor({ code, name }) {
    super();
    this.isHost = false; this.local = false;
    this.code = code; this.name = name;
    this.peer = null; this.conn = null; this.everConnected = false; this.attempt = 0;
    this.rejected = false; this.destroyed = false; this.lastSeq = 0;
  }
  shareUrl() { return location.origin + location.pathname + '#' + this.code; }
  async start() {
    this.emit('status', 'connecting');
    let Peer;
    try { Peer = await loadPeer(); } catch (e) { this.emit('status', 'nopeer', e.message); return; }
    this.Peer = Peer;
    this.makePeer();
  }
  makePeer() {
    if (this.destroyed) return;
    try { if (this.peer) this.peer.destroy(); } catch { }
    const peer = new this.Peer({ debug: 1 });
    this.peer = peer;
    peer.on('open', () => this.connect());
    peer.on('disconnected', () => { if (!peer.destroyed && !this.destroyed) setTimeout(() => { try { peer.reconnect(); } catch { } }, 1500); });
    peer.on('error', (err) => {
      console.warn('peer client', err.type, err);
      if (err.type === 'peer-unavailable') {
        if (!this.everConnected && this.attempt === 0) { this.emit('status', 'notfound'); this.retry(true); }
        else this.retry();
      } else if (['network', 'server-error', 'socket-error', 'socket-closed', 'disconnected'].includes(err.type)) {
        this.retry(false, true);
      } else if (err.type === 'browser-incompatible') this.emit('status', 'nopeer', 'Navigateur incompatible WebRTC');
    });
  }
  connect() {
    if (this.destroyed || this.rejected) return;
    clearTimeout(this.openTimer);
    const conn = this.peer.connect(PEER_PREFIX + this.code, { reliable: true, serialization: 'json' });
    this.conn = conn;
    this.openTimer = setTimeout(() => { if (!conn.open) { try { conn.close(); } catch { } this.retry(); } }, 10000);
    conn.on('open', () => {
      clearTimeout(this.openTimer);
      this.attempt = 0;
      this.lastRx = Date.now();
      conn.send({ t: 'hello', token: getToken(), name: this.name, proto: PROTO });
      clearInterval(this.ping);
      this.ping = setInterval(() => {
        if (!conn.open) return;
        conn.send({ t: 'ping', ts: Date.now() });
        if (Date.now() - this.lastRx > 13000) { try { conn.close(); } catch { } this.lost(); }
      }, 4000);
    });
    conn.on('data', (msg) => {
      this.lastRx = Date.now();
      if (typeof msg === 'string') { try { msg = JSON.parse(msg); } catch { return; } }
      if (msg && msg.t === 'welcome') { this.everConnected = true; this.emit('status', 'online'); }
      if (msg && msg.t === 'reject') { this.rejected = true; }
      handleIncoming(this, msg);
    });
    conn.on('close', () => this.lost());
    conn.on('error', () => this.lost());
  }
  lost() {
    clearInterval(this.ping);
    if (this.destroyed || this.rejected) return;
    if (this.conn && this.conn._lostHandled) return;
    if (this.conn) this.conn._lostHandled = true;
    this.retry();
  }
  retry(notFound = false, remakePeer = false) {
    if (this.destroyed || this.rejected) return;
    clearTimeout(this.retryTimer);
    const delays = [1000, 2000, 4000, 8000, 15000];
    const d = delays[Math.min(this.attempt, delays.length - 1)];
    this.attempt++;
    if (!notFound) this.emit('status', this.everConnected ? 'lost' : 'connecting', Math.round(d / 1000));
    this.retryTimer = setTimeout(() => {
      if (remakePeer || !this.peer || this.peer.destroyed) this.makePeer();
      else if (this.peer.disconnected) { try { this.peer.reconnect(); } catch { this.makePeer(); } }
      else this.connect();
    }, d);
  }
  retryNow() { this.attempt = 0; this.retry(false, true); }
  sendRaw(m) { if (this.conn && this.conn.open) { this.conn.send(m); return true; } this.emit('error', 'Pas connecté à l’hôte — réessaie dans un instant'); return false; }
  send(action) { this.sendRaw({ t: 'action', action }); }
  chat(text) { this.sendRaw({ t: 'chat', text: String(text).slice(0, MAX_CHAT) }); }
  lobby() { }
  takeBack() { this.sendRaw({ t: 'takeBack' }); }
  ready(seq) { if (this.conn && this.conn.open) this.conn.send({ t: 'ready', seq }); }
  destroy() { this.destroyed = true; clearInterval(this.ping); try { this.peer && this.peer.destroy(); } catch { } }
}
