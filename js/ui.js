// Fin de Mois — interface (agent UI) : plateau, panneaux, décisions, chat, file d'animations.
import { BOARD, DAYS, dayName, RULES_CONST as R, PAYDAY_POS } from './data.js';
import { cellArt } from './art.js';
import { legal, cardById, billsPreview, capitalOf, waitingFor } from './engine.js';
import { RULES, RULES_ORDER, QUICK } from './rules.js';
import * as fx from './fx.js';
import { MAX_CHAT, PACES, TURN_CHOICES, TURN_SEC } from './net.js';

const { euro, signed } = fx;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/** createElement + textContent (jamais d'innerHTML pour des données réseau). */
export function h(tag, props = null, ...kids) {
  const el = document.createElement(tag);
  if (props) for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k === 'trustedHtml') el.innerHTML = v; // contenu statique de l'équipe uniquement
    else if (k === 'style') el.style.cssText = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(Infinity)) if (c != null && c !== false) el.append(c instanceof Node ? c : String(c));
  return el;
}

/* ═════════════════════ icônes (SVG statiques) ═════════════════════ */
const SV = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
export const ICONS = {
  depart: SV('<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>'),
  notifs: SV('<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M11 18h2"/><circle cx="17" cy="5" r="3" fill="currentColor"/>'),
  acquisition: SV('<path d="M3 7h18l-2 13H5z"/><path d="M8 7a4 4 0 0 1 8 0"/>'),
  vendez: SV('<path d="M20 12l-8 8-9-9V3h8z"/><circle cx="7.5" cy="7.5" r="1.5"/>'),
  news: SV('<path d="M3 11v2a1 1 0 0 0 1 1h3l6 5V5L7 10H4a1 1 0 0 0-1 1z"/><path d="M17 8a5 5 0 0 1 0 8"/><path d="M20 5a9 9 0 0 1 0 14"/>'),
  loterie: SV('<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8" cy="8" r="1.3" fill="currentColor"/><circle cx="16" cy="16" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/>'),
  anniversaire: SV('<path d="M4 21h16v-8H4z"/><path d="M4 16c2 1.5 4 1.5 5.3 0 1.4 1.5 4 1.5 5.4 0 1.3 1.5 3.3 1.5 5.3 0"/><path d="M12 13V9"/><path d="M12 6c-1-1 0-3 0-3s1 2 0 3z"/>'),
  caisse: SV('<path d="M4 11h16v10H4z"/><path d="M9 11V4h6v7"/><path d="M9 15h6"/>'),
  dimanche: SV('<path d="M4 18v-5a2 2 0 0 1 4 0v1h8v-1a2 2 0 0 1 4 0v5z"/><path d="M6 11V8a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v3"/><path d="M6 18v2M18 18v2"/>'),
  heure: SV('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2"/><path d="M3 5l3-2M3 5l2 3"/>'),
  paye: SV('<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M6 10v4M18 10v4"/>'),
  rule: SV('<path d="M4 19V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M19 19v2H6"/>'),
  bank: SV('<path d="M3 10l9-6 9 6"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8"/><path d="M3 21h18"/>'),
  jar: SV('<path d="M8 3h8v3H8z"/><path d="M7 6h10l1 3v10a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V9z"/><path d="M10 14h4M12 12v4"/>'),
};
const TYPE_RULE = { depart: 'tour', notifs: 'notifs', acquisition: 'acquisition', vendez: 'vendez', news: 'news', loterie: 'loterie', anniversaire: 'anniversaire', caisse: 'caisse', dimanche: 'dimanche', heure: 'heure', paye: 'paye' };
const PENDING_RULE = { roll: 'tour', acquisition: 'acquisition', insurance: 'assurance', sell: 'vendez', lottery: 'loterie', payday: 'paye', auction: 'encheres' };
const KIND_RULE = { post: 'notifs', facture: 'factures', medecin: 'factures', garage: 'factures', vacances: 'factures', assurance_sante: 'assurance', assurance_auto: 'assurance', besoin: 'besoin' };
const KIND_LABEL = { post: 'Post', facture: 'Facture', medecin: 'Honoraires médicaux', garage: 'Garagiste', vacances: 'Vacances', assurance_sante: 'Assurance santé', assurance_auto: 'Assurance auto', besoin: "Besoin d'argent ?" };
const LOAN_COST = R.LOAN_TRANCHE * R.LOAN_INTEREST;
const BILL_KINDS = new Set(['facture', 'medecin', 'garage', 'vacances']);

/* ═════════════════════ état UI ═════════════════════ */
const U = {
  sess: null, state: null, meta: {}, me: null,
  queue: [], busy: false, moves: [], dockAt: -1e9, actAt: -1e9,
  view: null, chat: [], feedFilter: 'all', unread: 0, mtab: 'me',
  dockMin: false, boardBuilt: false, logSeen: 0, hotseatAuto: true, lastMoney: [],
  onLeave: null, gameOverShown: false, ruleOpen: null,
};
export const UIState = U;

const P = (st, id) => (st && st.players.find((p) => p.id === id)) || null;
const nameOf = (id) => (P(U.state, id) || {}).name || '?';
const colorOf = (id) => (P(U.state, id) || {}).color || '#888';
const card = (x) => (x && typeof x === 'object' ? x : cardById(x));
const isBot = (id) => (U.meta.bots || []).includes(id);
const isAuto = (id) => !!(U.meta.auto || {})[id];
const isLocal = () => !!(U.sess && U.sess.local);

/** Ce joueur est-il tenu par la personne devant CET écran ? (en local : tout joueur humain) */
const isMine = (pid) => !isAuto(pid) && (isLocal() ? !isBot(pid) : pid === U.me);

/* ═════════════════════ branchement session ═════════════════════ */
export function attach(sess, { onLeave } = {}) {
  U.sess = sess; U.onLeave = onLeave;
  if (sess.room) sess.room.timeScale = () => fx.FX.speed;
  sess.on('welcome', (m) => { if (!U.me || !isLocal()) U.me = m.pid; });
  sess.on('state', (state, events, meta, seq) => { setTimer(meta && meta.timer); setPace(meta && meta.pace); U.queue.push({ state, events, meta, seq }); fx.FX.backlog = U.queue.length >= BACKLOG; pump(); });
  sess.on('meta', (meta) => { setTimer(meta && meta.timer); setPace(meta && meta.pace); U.meta = meta; if (U.state) { if (U.state.phase === 'lobby') renderLobby(); else renderPlayers(); } });
  sess.on('chat', (m) => { addChat(m); });
  sess.on('chatHistory', (msgs) => { U.chat = []; $('#feed-list') && $$('#feed-list .chat').forEach((e) => e.remove()); msgs.forEach((m) => addChat(m, true)); });
  sess.on('error', (t) => { fx.toast(t, { kind: 'error', icon: '⛔' }); fx.sfx('fail'); });
  sess.on('reject', (reason) => fatal(reason));
  sess.on('status', (st, extra) => connStatus(st, extra));
  initChrome();
}

const BACKLOG = 4; // à partir de 4 actions en attente, on presse le pas (×0,6)
function setPace(id) {
  if (!PACES[id]) return;
  U.pace = id; fx.FX.pace = PACES[id].k;
  const b = $('#btn-pace'); if (!b) return;
  const ids = Object.keys(PACES), next = ids[(ids.indexOf(id) + 1) % ids.length];
  b.hidden = !(U.sess && U.sess.isHost);
  b.textContent = PACES[id].label.split(' ')[0];
  b.title = `Vitesse du jeu : ${PACES[id].label.replace(/^\S+ /, '')} (cliquer pour changer, pour tout le monde)`;
  b.setAttribute('aria-label', b.title);
  b.onclick = () => { U.sess.lobby('pace', { pace: next }); fx.toast(`Vitesse du jeu : ${PACES[next].label}`); };
}

function fatal(reason) {
  const txt = {
    full: 'Salle pleine : 6 joueurs maximum.',
    started: 'La partie a déjà commencé. Seuls les joueurs inscrits peuvent revenir (avec le même navigateur).',
    elsewhere: 'Tu as ouvert la partie dans un autre onglet ou appareil.',
    kicked: "L'hôte t'a retiré de la partie.",
    token: 'Identité invalide.',
  }[reason] || 'Connexion refusée.';
  if (U.onLeave) U.onLeave(txt);
}

/* ═════════════════════ bandeau connexion ═════════════════════ */
function connStatus(st, extra) {
  const b = $('#conn'); if (!b) return;
  const msgs = {
    connecting: '⏳ Connexion à la salle…',
    lost: `📡 Connexion perdue — on réessaie${extra ? ' dans ' + extra + ' s' : ''}…`,
    notfound: '🔎 Salle introuvable : vérifie le code (ou attends que l’hôte soit en ligne). On réessaie…',
    reconnecting: '📡 Serveur de connexion perdu, on se reconnecte…',
    idwait: '♻️ Récupération de ta salle (quelques secondes)…',
    idtaken: '⚠️ Ce code de salle est déjà utilisé ailleurs. Crée une nouvelle partie.',
    nopeer: '⚠️ Réseau indisponible : ' + (extra || '') + ' — essaie le mode local (?local=1).',
  };
  if (st === 'online') { b.classList.remove('show'); b.replaceChildren(); return; }
  b.replaceChildren(h('span', { text: msgs[st] || st }));
  if (st === 'lost' && U.sess.retryNow) b.append(h('button', { class: 'btn tiny', text: 'Réessayer', onclick: () => U.sess.retryNow() }));
  if (st === 'idtaken' || st === 'nopeer') b.append(h('button', { class: 'btn tiny', text: 'Accueil', onclick: () => U.onLeave && U.onLeave('') }));
  b.classList.add('show');
}

/* ═════════════════════ chrome (barre, règles, onglets) ═════════════════════ */
function initChrome() {
  const mute = $('#btn-mute');
  const sync = () => { mute.textContent = fx.FX.muted ? '🔇' : '🔊'; mute.title = fx.FX.muted ? 'Activer le son' : 'Couper le son'; };
  mute.onclick = () => { fx.setMuted(!fx.FX.muted); sync(); if (!fx.FX.muted) fx.sfx('coin'); };
  sync();
  $('#btn-rules').onclick = () => openRule(null);
  $('#rules-close').onclick = closeRule;
  $('#rules').addEventListener('click', (e) => { if (e.target.id === 'rules') closeRule(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') closeRule(); });
  $$('#mtabs button').forEach((b) => b.onclick = () => setMTab(b.dataset.tab));
  $$('#feed-tabs button').forEach((b) => b.onclick = () => { U.feedFilter = b.dataset.f; $$('#feed-tabs button').forEach((x) => x.classList.toggle('on', x === b)); applyFeedFilter(); });
  const form = $('#chat-form'), inp = $('#chat-input');
  inp.maxLength = MAX_CHAT;
  form.onsubmit = (e) => { e.preventDefault(); const t = inp.value.trim(); if (!t) return; U.sess.chat(t.slice(0, MAX_CHAT)); inp.value = ''; };
  const lf = $('#lobby-chat-form'), li = $('#lobby-chat-input');
  if (lf) { li.maxLength = MAX_CHAT; lf.onsubmit = (e) => { e.preventDefault(); const t = li.value.trim(); if (!t) return; U.sess.chat(t.slice(0, MAX_CHAT)); li.value = ''; }; }
  $('#btn-share').onclick = () => shareLink();
  $('#lastmove').onclick = () => { U.movesOpen = !U.movesOpen; renderMoves(); };
  addEventListener('click', (e) => { if (U.movesOpen && !e.target.closest('#lastmove-row')) { U.movesOpen = false; renderMoves(); } });
  // double-tap : ni la décision qui vient d'apparaître sous le doigt, ni ce qui se trouve derrière
  // le panneau qui vient de se fermer (banque, règles, cases…) ne doivent partir par erreur
  addEventListener('click', (e) => {
    const now = performance.now(), k = Math.min(1, fx.FX.speed);
    const inDock = e.target.closest('#dock-body');
    const block = inDock ? $('#dock').classList.contains('waiting') || now - U.dockAt < 450 * k || now - U.actAt < 600 * k
      : now - U.actAt < 900 * k && e.target.closest('#me, #hotseat, #mtabs, .cell, .rule-btn, #lastmove-row');
    if (block) { e.stopPropagation(); e.preventDefault(); return; }
    const b = inDock && e.target.closest('button');
    if (b && !b.classList.contains('rule-btn')) U.actAt = now;
  }, true);
  new ResizeObserver(() => dockSpace()).observe($('#dock'));
  $('#dock-min').onclick = () => { U.dockMin = !U.dockMin; renderDock(); };
  new ResizeObserver(() => layoutPawns()).observe($('#board'));
  addEventListener('resize', () => layoutPawns());
}
function setMTab(t) {
  U.mtab = t;
  $('#game').dataset.mtab = t;
  $$('#mtabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === t));
  if (t === 'feed') { U.unread = 0; badgeUnread(); const l = $('#feed-list'); l.scrollTop = l.scrollHeight; }
}
function badgeUnread() { const b = $('#mtab-unread'); if (b) { b.textContent = U.unread ? String(U.unread) : ''; b.hidden = !U.unread; } }

export async function shareLink() {
  const url = U.sess.shareUrl();
  if (isLocal()) { fx.toast('Mode local : pas de lien à partager', { icon: 'ℹ️' }); return; }
  try {
    if (navigator.share && matchMedia('(pointer:coarse)').matches) { await navigator.share({ title: 'Fin de Mois — viens jouer', text: 'Rejoins ma partie de Fin de Mois 💸', url }); return; }
  } catch { /* annulé */ }
  try { await navigator.clipboard.writeText(url); fx.toast('Lien copié ! Envoie-le à tes potes', { icon: '🔗', kind: 'ok' }); }
  catch { prompt('Copie ce lien :', url); }
}

/* ═════════════════════ minuteur de tour ═════════════════════ */
// L'hôte envoie le temps restant (ms) : on le convertit en échéance locale (horloges différentes).
function setTimer(t) {
  if (!t) return;
  U.timer = { sec: t.sec || 0, paused: !!t.paused, wait: !!t.wait, key: t.key, deadline: t.left > 0 ? Date.now() + t.left : 0 };
  if (!U.timerIv) U.timerIv = setInterval(tickTimer, 250);
  tickTimer();
}
function tickTimer() {
  const box = $('#ttimer'); if (!box) return;
  const t = U.timer; const st = U.state;
  const pb = $('#btn-pause');
  const host = U.sess && U.sess.isHost && !isLocal();
  if (pb) {
    pb.hidden = !(host && st && st.phase === 'playing' && t && t.sec);
    pb.textContent = t && t.paused ? '▶️' : '⏸';
    pb.title = t && t.paused ? 'Relancer le chrono des tours' : 'Mettre le chrono des tours en pause';
    pb.onclick = () => U.sess.lobby('timer', { paused: !(U.timer && U.timer.paused) });
  }
  if (!t || !st || st.phase !== 'playing' || (!t.deadline && !t.paused && !t.wait) || U.busy) { box.hidden = true; return; }
  box.hidden = false;
  if (t.paused) { box.className = 'ttimer paused'; box.style.setProperty('--p', 1); box.querySelector('.tt-s').textContent = '⏸ pause'; return; }
  if (t.wait) { box.className = 'ttimer paused'; box.style.setProperty('--p', 1); box.querySelector('.tt-s').textContent = '📖 lecture…'; return; } // le chrono partira quand le joueur aura fini de lire
  const left = Math.max(0, t.deadline - Date.now());
  const s = Math.ceil(left / 1000);
  const mine = waitingFor(st).includes(U.me);
  box.style.setProperty('--p', Math.max(0, Math.min(1, left / (t.sec * 1000))));
  box.className = 'ttimer' + (s <= 15 ? ' low' : '') + (mine ? ' mine' : '');
  box.querySelector('.tt-s').textContent = `⏱ ${s} s`;
  if (mine && s <= 5 && s > 0 && U.lastTick !== s) { U.lastTick = s; fx.sfx('tick'); }
}

/* ═════════════════════ règles ═════════════════════ */
export function openRule(id) {
  const box = $('#rules'); const nav = $('#rules-nav'); const body = $('#rules-body');
  if (!id || !RULES[id]) id = id && RULES[id] ? id : (U.ruleOpen || 'but');
  U.ruleOpen = id;
  nav.replaceChildren(...RULES_ORDER.filter((k) => RULES[k]).map((k) => h('button', { class: 'chip' + (k === id ? ' on' : ''), text: RULES[k].title, onclick: () => openRule(k) })));
  const r = RULES[id];
  body.replaceChildren(...[
    h('h2', { text: r.title }),
    QUICK && QUICK[id] ? h('p', { class: 'quick', text: QUICK[id] }) : null,
    h('div', { class: 'rule-html', trustedHtml: r.body }),
    h('p', { class: 'rule-src', text: 'Règle officielle (édition euros), reformulée pour Fin de Mois.' }),
  ].filter(Boolean));
  box.classList.add('show');
  const on = nav.querySelector('.on'); if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' });
  body.scrollTop = 0;
}
function closeRule() { $('#rules').classList.remove('show'); }
const ruleBtn = (id, label = '📖 Règle') => h('button', { class: 'btn tiny ghost rule-btn', text: label, title: (QUICK && QUICK[id]) || 'Lire la règle', onclick: (e) => { e.stopPropagation(); openRule(id); } });

/* ═════════════════════ file d'animations ═════════════════════ */
async function pump() {
  if (U.busy) return;
  let seq = 0;
  U.busy = true;
  document.body.classList.add('animating');
  try {
    while (U.queue.length) {
      const job = U.queue.shift();
      seq = job.seq ?? seq;
      // le rattrapage (onglet caché ou grosse file) est géré par fx.T()
      fx.FX.backlog = U.queue.length >= BACKLOG;
      try { await play(job); } catch (e) { console.error('anim', e); }
    }
  } finally {
    U.busy = false; fx.FX.backlog = false;
    document.body.classList.remove('animating');
    renderAll();
    if (seq && U.sess.ready) U.sess.ready(seq); // « mon écran est à jour » : bots et chrono peuvent partir
  }
}

function initView(st) {
  const v = { pos: {}, cash: {}, savings: {}, cagnotte: st.cagnotte };
  for (const p of st.players) { v.pos[p.id] = p.pos; v.cash[p.id] = p.cash; v.savings[p.id] = p.savings; }
  return v;
}

async function play({ state, events, meta }) {
  const prev = U.state;
  U.meta = meta || U.meta;
  if (state.phase === 'lobby') {
    U.state = state; U.view = initView(state);
    showScreen('lobby'); renderLobby();
    return;
  }
  const entering = !prev || prev.phase === 'lobby' || !U.boardBuilt;
  U.state = state;
  if (entering) {
    showScreen('game');
    buildBoard();
    if (prev && prev.phase === 'lobby') {
      // début de partie : on part de 0 € pour animer la mise de départ
      U.view = initView(state);
      for (const p of state.players) { U.view.cash[p.id] = 0; U.view.pos[p.id] = 0; U.view.savings[p.id] = 0; }
      U.view.cagnotte = 0;
    } else {
      U.view = initView(state);
      events = events.filter((e) => e.t === 'log');
    }
    renderPlayers(true); placePawns(); renderCagnotte(true); renderMe(); renderTicker();
  }
  // joueurs ajoutés en cours (ne devrait pas arriver) : sécurité
  for (const p of state.players) if (!(p.id in U.view.pos)) { U.view.pos[p.id] = p.pos; U.view.cash[p.id] = p.cash; U.view.savings[p.id] = p.savings; }
  U.pendingState = state;
  if (events.length) { $('#dock').classList.add('waiting'); }
  for (let i = 0; i < events.length; i++) {
    const e = events[i];
    try { noteMove(e, i); await animate(e, state, events, i); } catch (err) { console.error('event', e, err); }
  }
  U.view = initView(state);
}

/* ═════════════════════ animations par évènement ═════════════════════ */
function chipOf(pid) {
  return fx.pickVisible($(`#players [data-pid="${pid}"] .pl-cash`), $(`#pawns [data-pid="${pid}"]`), $(`#players [data-pid="${pid}"]`)) || $(`#pawns [data-pid="${pid}"]`);
}
const bankEl = () => fx.pickVisible($('#bank-spot'), $('#topbar .logo')) || $('#bank-spot');
const cagEl = () => fx.pickVisible($('#cag-amount'), $('#cagnotte')) || $('#cagnotte');
const anchorOf = (x) => (x === 'bank' ? bankEl() : x === 'cagnotte' ? cagEl() : chipOf(x));

async function animate(e, st, all, idx) {
  const isMe = (pid) => pid === U.me;
  switch (e.t) {
    case 'log': return addFeed({ kind: 'log', text: e.text });
    case 'turn': {
      renderPlayers();
      setTicker(e.p === U.me ? 'À toi de jouer !' : `Au tour de ${nameOf(e.p)}`, colorOf(e.p));
      const mine = isMine(e.p);
      const several = isLocal() && humans().length > 1; // plusieurs joueurs sur le même écran : on nomme
      const title = !mine ? `Au tour de ${nameOf(e.p)}` : several ? `À ${nameOf(e.p)} de jouer !` : 'À toi de jouer !';
      return fx.turnBanner(title, mine ? 'Lance le dé 🎲' : isBot(e.p) ? '🤖 il joue tout seul, regarde' : '', { color: colorOf(e.p), mine });
    }
    case 'roll': {
      if (e.why === 'commission' || e.why === 'lottery') return;
      const title = e.why === 'besoin' ? `${nameOf(e.p)} tente « Besoin d'argent ? »` : `${nameOf(e.p)} lance le dé`;
      const sub = e.why === 'besoin' ? (e.value >= 5 ? '5 ou 6 : la banque paie ×10 !' : 'Raté… la mise part dans la cagnotte') : (e.value === 6 ? `6 !${all[idx + 1] && all[idx + 1].from === 'cagnotte' ? ' La cagnotte est raflée 💰' : ' Avance de 6'}` : `Avance de ${e.value}`);
      setTicker(title, colorOf(e.p));
      return fx.diceOverlay([{ value: e.value, color: colorOf(e.p) }], { title, sub });
    }
    case 'move': { setTicker(e.back ? `${nameOf(e.p)} recule d’une case` : all[0] && all[0].t === 'roll' && all[0].p === e.p ? `${nameOf(e.p)} a fait ${all[0].value}` : `${nameOf(e.p)} avance`, colorOf(e.p)); await movePawn(e.p, e.steps || [e.to], !!e.back, e.from); return landMoment(e, all, idx); }
    case 'money': return moneyFx(e, all, idx);
    case 'jackpot': fx.flyCoins(cagEl(), chipOf(e.p), e.amount);
      return fx.banner('CAGNOTTE RAFLÉE !', `${nameOf(e.p)} empoche ${euro(e.amount)}`, { emoji: '💰', color: '#ffd23f' });
    case 'card': return cardFx(e, idx);
    case 'loan': fx.toast(`${nameOf(e.p)} emprunte ${euro(e.tranches * R.LOAN_TRANCHE)}${e.auto ? ' (prêt automatique, pas assez de cash)' : ''}`, { icon: '🏦', kind: 'warn' }); return fx.wait(600);
    case 'repay': fx.toast(`${nameOf(e.p)} rembourse ${e.tranches} tranche${e.tranches > 1 ? 's' : ''} de prêt`, { icon: '✅', kind: 'ok' }); return fx.wait(600);
    case 'savings': {
      U.view.cash[e.p] -= e.delta; U.view.savings[e.p] += e.delta;
      setPlayerCounters(e.p);
      fx.moneyPop(chipOf(e.p), -e.delta, e.delta > 0 ? '🐷 vers l’épargne' : '🐷 retrait épargne');
      fx.sfx('coin');
      addFeed({ kind: 'money', pid: e.p, delta: -e.delta, text: e.delta > 0 ? 'Dépôt sur le livret' : 'Retrait du livret' });
      return fx.wait(1200);
    }
    case 'payday': return paydayFx(e);
    case 'commission': {
      const rounds = {};
      for (const r of e.rolls) (rounds[r.round || 1] ||= []).push(r);
      const keys = Object.keys(rounds).sort((a, b) => a - b);
      for (const k of keys) {
        const rs = rounds[k]; const last = k === keys[keys.length - 1];
        await fx.diceOverlay(rs.map((r) => ({ value: r.value, label: nameOf(r.p), color: colorOf(r.p) })), {
          title: k > 1 ? `Égalité ! On relance (manche ${k})` : `Commission de ${euro(e.amount)} : tout le monde lance !`,
          winners: last ? rs.map((r, i) => (r.p === e.winner ? i : -1)).filter((i) => i >= 0) : [],
          sub: last ? `${nameOf(e.winner)} touche la commission` : 'Égalité au plus haut score…', hold: last ? 2600 : 1600,
        });
      }
      return;
    }
    case 'lottery': {
      if (e.cancelled) { fx.toast('Personne ne joue au loto : la banque reprend ses 1 000 €', { icon: '🎟️' }); return fx.wait(1800); }
      const owner = {}; for (const [pid, n] of Object.entries(e.entries || {})) owner[n] = pid;
      for (let i = 0; i < e.rolls.length; i++) {
        const v = e.rolls[i]; const last = i === e.rolls.length - 1;
        await fx.diceOverlay([{ value: v, color: owner[v] ? colorOf(owner[v]) : '#fff' }], {
          title: i ? 'Loto du groupe — on relance' : 'Loto du groupe 🎟️', sub: owner[v] ? `Le ${v} : ${nameOf(owner[v])} !` : `Le ${v} : personne… on relance`, hold: last ? 2200 : i < 2 ? 1500 : 900, // au-delà de 2 relances on abrège
          winners: last ? [0] : [],
        });
      }
      return fx.banner('LOTO GAGNÉ !', `${nameOf(e.winner)} rafle ${euro(e.amount)}`, { emoji: '🎟️', color: '#16c784' });
    }
    case 'finished': fx.toast(`${nameOf(e.p)} a terminé ses ${U.state.months} mois`, { icon: '🏁' }); markFinished(e.p); return fx.wait(1200);
    case 'gameOver': return fx.wait(300);
    case 'auction': {
      const c = card(e.info || e.card);
      if (!e.best) return fx.cellMoment('🔨', 'Enchères !', `${nameOf(e.seller)} vend « ${c.title} » (${c.value != null ? 'valeur ' + euro(c.value) : 'prime ' + euro(c.amount)}). Départ : 50 €`, { color: '#ff7a1a' });
      fx.toast(`${nameOf(e.best.player)} offre ${euro(e.best.amount)}`, { icon: '🔨', color: colorOf(e.best.player) }); fx.sfx('tick');
      return fx.wait(1000);
    }
    case 'auctionEnd': {
      const c = card(e.card);
      if (e.winner) return fx.banner('ADJUGÉ !', `« ${c.title} » part chez ${nameOf(e.winner)} pour ${euro(e.amount)}`, { emoji: '🔨', color: '#ff7a1a', confettis: false, hold: 3000 });
      fx.toast(`Pas d'acheteur pour « ${c.title} »`, { icon: '🔨' }); return fx.wait(1500);
    }
    case 'reshuffle': fx.toast('Pioche vide : on remélange le talon', { icon: '🔀' }); return;
    default: return;
  }
}

function setPlayerCounters(pid) {
  const row = $(`#players [data-pid="${pid}"]`); if (!row) return;
  fx.setCounter(row.querySelector('.pl-cash'), U.view.cash[pid]);
  fx.setCounter(row.querySelector('.pl-sav b'), U.view.savings[pid]);
  if (pid === U.me) { fx.setCounter($('#me-cash'), U.view.cash[pid]); fx.setCounter($('#me-sav'), U.view.savings[pid]); }
}

async function moneyFx(e, all, idx) {
  const pid = e.p;
  if (pid in U.view.cash) U.view.cash[pid] += e.delta;
  if (e.to === 'cagnotte' && e.delta < 0) U.view.cagnotte -= e.delta;
  if (e.from === 'cagnotte' && e.delta > 0) U.view.cagnotte -= e.delta;
  setPlayerCounters(pid);
  renderCagnotte();
  fx.moneyPop(chipOf(pid), e.delta, e.reason);
  const otherP = (x) => x !== 'bank' && x !== 'cagnotte';
  if (e.delta < 0) fx.flyCoins(chipOf(pid), anchorOf(e.to), -e.delta);
  else if (!otherP(e.from)) fx.flyCoins(anchorOf(e.from), chipOf(pid), e.delta);
  fx.sfx(e.delta > 0 ? (e.delta >= 1000 ? 'cash' : 'coin') : 'pay');
  if (e.delta <= -1000) fx.shake($('#board-wrap'), 7);
  if (e.delta <= -500 && pid === U.me) fx.shake(document.querySelector('#me'), 4);
  // un seul fil par transfert joueur → joueur
  if (!(e.delta < 0 && otherP(e.to))) {
    const src = e.delta > 0 && otherP(e.from) ? ` ← ${nameOf(e.from)}` : e.delta > 0 && e.from === 'cagnotte' ? ' ← cagnotte' : '';
    const dst = e.to === 'cagnotte' ? ' → cagnotte' : '';
    addFeed({ kind: 'money', pid, delta: e.delta, text: (e.reason || '') + src + dst });
    // même motif pour plusieurs joueurs (anniversaire, campagne, mise de départ) : un seul message
    const same = all.filter((x) => x.t === 'money' && x.reason === e.reason && Math.sign(x.delta) === Math.sign(e.delta));
    if (same.length < 2) fx.toast(`${nameOf(pid)} ${signed(e.delta)} · ${e.reason || ''}`, { kind: e.delta >= 0 ? 'gain' : 'loss', color: colorOf(pid) });
    else if (same[0] === e) {
      const sum = same.reduce((a, x) => a + x.delta, 0), one = same.every((x) => x.p === pid);
      fx.toast(one ? `${nameOf(pid)} ${signed(sum)} · ${e.reason}` : `${e.reason} : ${signed(e.delta)} chacun`, { kind: e.delta >= 0 ? 'gain' : 'loss', color: one ? colorOf(pid) : null });
    }
  }
  // rafale (ex. anniversaire, mise de départ) : on enchaîne plus vite
  const next = all[idx + 1];
  return fx.wait(next && next.t === 'money' ? 800 : 1400);
}

/** Temps de lecture d'une carte : 7 à 12 s selon la longueur du texte. */
const readMs = (c) => Math.min(12000, Math.max(7000, 3500 + 55 * ((c.title || '') + (c.text || '')).length));

async function cardFx(e, idx = -1) {
  const c = card(e.info || e.card); if (!c) return;
  const who = nameOf(e.p);
  if (e.action === 'draw') {
    fx.sfx(e.deck === 'courrier' ? 'notif' : 'flip');
    const ruleId = e.deck === 'courrier' ? (KIND_RULE[c.kind] || 'notifs') : e.deck === 'evenement' ? 'news' : 'acquisition';
    // Ma carte reste jusqu'à « J'ai lu » (45 s max) ; celle des autres, le temps de la lire (4 s mini).
    const mine = isMine(e.p);
    const k = Math.min(1.5, fx.FX.pace * (fx.FX.backlog ? 0.6 : 1));
    const hold = mine ? 45000 : Math.max(4000, readMs(c) * k);
    setTicker(`${who} lit ${e.deck === 'courrier' ? 'une notif' : e.deck === 'evenement' ? 'une breaking news' : 'un bon plan'}`, colorOf(e.p));
    return fx.flipCard(cardFace(c, e.deck, who, mine), { kind: e.deck, hold, mine, onRule: () => openRule(ruleId), backLabel: e.deck === 'courrier' ? '📱 NOTIF' : e.deck === 'evenement' ? '📣 BREAKING' : '🛍️ BON PLAN' });
  }
  const msg = {
    keep: c.kind && c.kind.startsWith('assurance') ? `${who} garde « ${c.title} » (assuré·e pour toute la partie)` : null,
    buy: `${who} achète « ${c.title} »`,
    sell: `${who} revend « ${c.title} »`,
    bank: `${who} vend « ${c.title} » à la banque (moitié prix)`,
    auction: `${who} remporte « ${c.title} »`,
  }[e.action];
  if (e.action === 'sell') {
    const gain = (c.value || 0) - (c.cost || 0);
    return fx.banner('VENTE JUTEUSE !', `${who} revend « ${c.title} » ${euro(c.value)} (acheté ${euro(c.cost)})`, { emoji: c.emoji || '🤑', color: '#ff7a1a', confettis: gain >= 500 });
  }
  if (e.action === 'buy') {
    fx.toast(msg, { icon: c.emoji || '🛍️', color: colorOf(e.p) });
    return fx.buyStamp(c.emoji, c.title, chipOf(e.p), { stamp: 'ACHETÉ !', price: `${who} · ${euro(c.cost)} → vaut ${euro(c.value)}` });
  }
  if (e.action === 'keep' && c.kind && c.kind.startsWith('assurance')) {
    fx.toast(msg, { icon: c.emoji || '🛡️', color: colorOf(e.p) });
    return fx.buyStamp(c.emoji || '🛡️', c.title, chipOf(e.p), { stamp: 'ASSURÉ ✓', color: '#2f7bff', price: `${who} · prime ${euro(c.amount)}` });
  }
  if (e.action === 'auction' || e.action === 'bank') {
    fx.toast(msg, { icon: c.emoji || '🔨', color: colorOf(e.p) });
    return fx.buyStamp(c.emoji || '🔨', c.title, e.action === 'bank' ? bankEl() : chipOf(e.p), { stamp: e.action === 'bank' ? 'VENDU ½' : 'ADJUGÉ', color: '#ff7a1a', price: who });
  }
  if (msg) { fx.toast(msg, { icon: c.emoji || '🃏', color: colorOf(e.p) }); return fx.wait(800); }
  // refus (1er évènement de l'action) ; les autres « discard » sont du ménage de fin de mois
  if (e.action === 'discard' && idx === 0 && (e.deck === 'acquisition' || (c.kind || '').startsWith('assurance'))) {
    fx.toast(`${who} ${e.deck === 'acquisition' ? 'laisse passer' : 'refuse'} « ${c.title} »`, { icon: '🙅', color: colorOf(e.p) });
    return fx.wait(900);
  }
}

/** Rendu d'une carte (courrier = notif téléphone ; news ; bon plan). */
export function cardFace(c, deck, who = '', mine = true) {
  if (deck === 'courrier' || (c.kind && KIND_LABEL[c.kind] && deck !== 'evenement' && deck !== 'acquisition')) {
    const amt = BILL_KINDS.has(c.kind) ? h('div', { class: 'cf-amt loss', text: `À payer au Jour de paye : ${euro(c.amount)}` })
      : c.kind && c.kind.startsWith('assurance') ? h('div', { class: 'cf-amt', text: `Prime : ${euro(c.amount)} (payée tout de suite si tu la gardes)` })
        : c.kind === 'besoin' ? h('div', { class: 'cf-amt gain', text: 'Garde-la : utilisable à tout moment' })
          : h('div', { class: 'cf-amt muted', text: 'Rien à payer 😌' });
    return h('div', { class: 'cf notif-card' },
      h('div', { class: 'cf-head' }, h('span', { class: 'cf-app-ic', text: c.emoji || '📱' }), h('b', { text: c.app || 'Notif' }), h('span', { class: 'cf-time', text: 'maintenant' })),
      h('div', { class: 'cf-kind', text: KIND_LABEL[c.kind] || '' }),
      h('div', { class: 'cf-title', text: c.title }),
      h('div', { class: 'cf-text', text: c.text }),
      amt,
      who ? h('div', { class: 'cf-who', text: `pour ${who}` }) : null);
  }
  if (deck === 'evenement') {
    const gain = c.kind === 'gardez';
    return h('div', { class: 'cf news-card ' + (gain ? 'gain' : 'loss') },
      h('div', { class: 'cf-live', text: gain ? '🟢 BONNE NOUVELLE' : '🔴 BREAKING NEWS' }),
      h('div', { class: 'cf-emoji', text: c.emoji || '📣' }),
      h('div', { class: 'cf-title', text: c.title }),
      h('div', { class: 'cf-text', text: c.text }),
      h('div', { class: 'cf-amt ' + (gain ? 'gain' : 'loss'), text: gain ? `La banque ${mine ? 'te verse' : 'verse'} ${euro(c.amount)}${mine ? '' : ' à ' + who}` : `${mine ? 'Tu verses' : who + ' verse'} ${euro(c.amount)} dans la cagnotte` }),
      who ? h('div', { class: 'cf-who', text: `pour ${who}` }) : null);
  }
  return h('div', { class: 'cf deal-card' },
    h('div', { class: 'cf-live', text: '🛍️ BON PLAN' }),
    h('div', { class: 'cf-emoji', text: c.emoji || '🛍️' }),
    h('div', { class: 'cf-title', text: c.title }),
    h('div', { class: 'cf-text', text: c.text }),
    h('div', { class: 'deal-nums' },
      h('div', null, h('small', { text: 'Prix' }), h('b', { text: euro(c.cost) })),
      h('div', null, h('small', { text: 'Valeur réelle' }), h('b', { class: 'gain', text: euro(c.value) })),
      h('div', null, h('small', { text: 'Commission' }), h('b', { text: euro(c.commission) }))),
    who ? h('div', { class: 'cf-who', text: `pour ${who}` }) : null);
}

async function paydayFx(e) {
  const ov = $('#payday-ov');
  const done = e.stage === 'done';
  const mine = isMine(e.p);
  const lines = e.lines || [];
  const total = lines.reduce((a, l) => a + l.delta, 0);
  const list = h('div', { class: 'pd-lines' });
  const box = h('div', { class: 'pd-receipt' },
    h('div', { class: 'pd-head' }, h('span', { text: done ? '🧾' : '💸' }), h('b', { text: done ? `Bilan du mois — ${nameOf(e.p)}` : `JOUR DE PAYE — ${nameOf(e.p)}` })),
    list,
    h('div', { class: 'pd-total' }, h('span', { text: done ? 'Total du Jour de paye' : 'Pour l’instant' }), h('b', { class: total >= 0 ? 'gain' : 'loss', text: signed(total) })),
    done ? h('div', { class: 'pd-now' }, h('span', { text: 'Cash maintenant' }), h('b', { text: euro(U.view.cash[e.p] ?? 0) })) : null);
  setTicker(done ? `Bilan du mois de ${nameOf(e.p)}` : `Jour de paye de ${nameOf(e.p)}`, colorOf(e.p));
  ov.onclick = null; ov.replaceChildren(box); ov.classList.add('show');
  // un clic pendant le défilé affiche d'un coup les lignes restantes
  let skip = false; const t0 = performance.now();
  ov.onclick = () => { if (performance.now() - t0 > fx.T(600)) skip = true; };
  if (!done) fx.sfx('cash');
  for (const l of lines) {
    const covered = /couvert/i.test(l.label) && l.delta === 0;
    list.append(h('div', { class: 'pd-line' + (covered ? ' covered' : '') }, h('span', { text: l.label }), h('b', { class: l.delta > 0 ? 'gain' : l.delta < 0 ? 'loss' : 'muted', text: covered ? 'assuré ✓' : signed(l.delta) })));
    fx.sfx('tick');
    if (!skip) await fx.holdFor(ov, 600);
  }
  if (!lines.length) list.append(h('div', { class: 'pd-line muted' }, h('span', { text: 'Rien de spécial ce mois-ci' })));
  ov.onclick = null;
  if (mine) {
    // mon bilan reste jusqu'à « Continuer » (30 s max, quelle que soit la vitesse)
    const ok = h('button', { class: 'btn primary pd-ok', text: 'Continuer ✓' });
    box.append(ok);
    const shown = performance.now();
    await new Promise((r) => {
      const t = setTimeout(r, 30000 * fx.FX.speed);
      ok.onclick = () => { if (performance.now() - shown > 500 * fx.FX.speed) { clearTimeout(t); r(); } };
    });
  } else await fx.holdFor(ov, done ? 5000 : 3500, 700);
  ov.onclick = null; ov.classList.remove('show'); ov.replaceChildren();
  await fx.wait(150);
}

/* ═════════════════════ plateau ═════════════════════ */
/** sous-titre court des cases où un montant compte (la phrase complète est dans l'infobulle et la règle) */
const CELL_SUB = { caisse: '−150 € chacun', anniversaire: '+150 € par joueur', loterie: 'Mise : 100 €', paye: 'STOP ! +1 500 €', heure: 'Une case en arrière' };
/** libellés courts pour téléphone */
const CELL_SHORT = { caisse: 'Campagne', heure: 'Heure −1', news: 'News', dimanche: 'Canapé', loterie: 'Loto', anniversaire: 'Anniv', paye: 'PAYE', acquisition: 'Bon plan', vendez: 'Revends' };
function buildBoard() {
  if (U.boardBuilt) return;
  const board = $('#board');
  board.replaceChildren();
  const cellFor = (i) => {
    const b = BOARD[i];
    const el = h('button', { class: `cell t-${b.type}`, 'data-pos': i, title: `${b.label} — ${b.sub}`, onclick: () => openRule(TYPE_RULE[b.type]) });
    if (i === 0) {
      el.append(h('span', { class: 'ic', trustedHtml: ICONS.depart }), h('b', { class: 'lbl', text: 'DÉPART' }), h('small', { class: 'sub', text: 'Nouveau mois · le 31 tu touches ta paye' }));
      return el;
    }
    el.append(
      h('span', { class: 'art', trustedHtml: cellArt(b, i) }),
      h('span', { class: 'date' }, h('span', { class: 'dow', text: dayName(i).slice(0, 3) }), h('span', { class: 'num', text: String(i) })),
      h('span', { class: 'cap' },
        h('span', { class: 'lbl' }, h('span', { class: 'lg', text: b.type === 'notifs' ? `${b.n} notif${b.n > 1 ? 's' : ''}` : b.label }), h('span', { class: 'sm', text: b.type === 'notifs' ? `${b.n} notif${b.n > 1 ? 's' : ''}` : CELL_SHORT[b.type] || b.label })),
        CELL_SUB[b.type] ? h('span', { class: 'sub', text: CELL_SUB[b.type] }) : null));
    if (i === 23) { el.append(h('span', { class: 'flag' })); el.title += ' · Épargne fermée à partir du 23'; }
    return el;
  };
  board.append(cellFor(0));
  DAYS.forEach((d, i) => board.append(h('div', { class: 'dow-head' + (i >= 5 ? ' we' : ''), text: d.slice(0, 3) })));
  for (let i = 1; i <= 31; i++) board.append(cellFor(i));
  const cag = h('div', { id: 'cagnotte', class: 'cagnotte' },
    h('div', { class: 'cag-top' }, h('span', { class: 'ic', trustedHtml: ICONS.jar }), h('b', { text: 'Cagnotte' }), ruleBtn('cagnotte', '📖')),
    h('div', { id: 'cag-amount', class: 'cag-amount', text: euro(0) }),
    h('div', { class: 'cag-hint', text: 'Fais un 6 pour tout rafler' }),
    h('div', { id: 'bank-spot', class: 'bank-spot' }, h('span', { class: 'ic', trustedHtml: ICONS.bank }), h('span', { text: 'Banque' })),
    h('div', { id: 'month-ind', class: 'month-ind' }));
  board.append(cag);
  board.append(h('div', { id: 'pawns' }));
  U.boardBuilt = true;
}

function cellRect(pos) {
  const board = $('#board'); const c = board.querySelector(`.cell[data-pos="${pos}"]`);
  if (!c) return { x: 0, y: 0, w: 0, h: 0 };
  const br = board.getBoundingClientRect(), r = c.getBoundingClientRect();
  return { x: r.left - br.left, y: r.top - br.top, w: r.width, h: r.height };
}
function pawnSize() { const r = cellRect(1); return Math.max(24, Math.min(30, Math.round(Math.min(r.w, r.h) * 0.3))); }
/** hauteur du bandeau titre : les pions se posent juste au-dessus */
function capH(pos) { const c = $(`#board .cell[data-pos="${pos}"] .cap`); return c ? c.offsetHeight : 0; }
function slotXY(pos, k, n) {
  const r = cellRect(pos), S = pawnSize();
  if (pos === 0) {
    const gap = S * 1.15; const startX = r.x + r.w - n * gap - 8;
    return { x: startX + k * gap, y: r.y + (r.h - S) / 2 };
  }
  const cols = Math.min(3, n), row = Math.floor(k / cols), col = k % cols;
  const gap = Math.min(S * 1.05, (r.w - 4) / cols);
  const x = r.x + (r.w - (cols - 1) * gap - S) / 2 + col * gap;
  const y = r.y + r.h - S - capH(pos) - 4 - (Math.ceil(n / cols) - 1 - row) * S * (n > 3 ? 0.55 : 0.75);
  return { x, y };
}
function occupants(pos, posMap) { return U.state.players.filter((p) => posMap[p.id] === pos).map((p) => p.id); }
function pawnTarget(pid, posMap) { const pos = posMap[pid]; const occ = occupants(pos, posMap); return slotXY(pos, Math.max(0, occ.indexOf(pid)), Math.max(1, occ.length)); }

function placePawns(rebuild = false) {
  const layer = $('#pawns'); if (!layer || !U.state) return;
  const S = pawnSize();
  layer.style.setProperty('--pawn', S + 'px');
  for (const p of U.state.players) {
    let el = layer.querySelector(`[data-pid="${p.id}"]`);
    if (!el) {
      el = h('div', { class: 'pawn', 'data-pid': p.id, title: p.name }, h('span', { text: (p.name || '?').trim().charAt(0).toUpperCase() }));
      el.style.setProperty('--pc', p.color);
      layer.append(el);
    }
    el.classList.toggle('me', p.id === U.me);
    el.classList.toggle('turn', U.state.phase === 'playing' && U.state.players[U.state.turn] && U.state.players[U.state.turn].id === p.id);
    const t = pawnTarget(p.id, U.view.pos);
    el.style.transform = `translate(${t.x}px,${t.y}px)`;
  }
  $$('.pawn', layer).forEach((el) => { if (!P(U.state, el.dataset.pid)) el.remove(); });
}
function layoutPawns() { if (U.state && U.state.phase !== 'lobby' && U.view) placePawns(); }

async function movePawn(pid, steps, back, from) {
  const el = $(`#pawns [data-pid="${pid}"]`); if (!el) return;
  const S = pawnSize();
  el.classList.add('moving');
  // les autres pions de la case de départ se resserrent
  let cur = U.view.pos[pid] ?? from;
  const center = (pos) => { const r = cellRect(pos); return pos === 0 ? { x: r.x + r.w - S - 10, y: r.y + (r.h - S) / 2 } : { x: r.x + (r.w - S) / 2, y: r.y + (r.h - S) / 2 }; };
  let a = pawnTarget(pid, U.view.pos);
  const jump = steps.length === 1 && Math.abs(steps[0] - cur) > 1;
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i]; const last = i === steps.length - 1;
    U.view.pos[pid] = s;
    const b = last ? pawnTarget(pid, U.view.pos) : center(s);
    fx.sfx('hop');
    await fx.hopTo(el, a, b, jump ? 850 : back ? 600 : 300, jump ? 90 : back ? 30 : 22);
    a = b; cur = s;
  }
  el.classList.remove('moving');
  placePawns();
  pulseCell(cur);
  await fx.wait(250);
}
const MOMENTS = {
  anniversaire: ['🎂', 'Bon anniversaire !', (n) => `Chaque joueur offre ${euro(R.BIRTHDAY || 150)} à ${n}`, '#ff8fb1'],
  caisse: ['🗳️', 'Campagne électorale', () => `Tout le monde verse ${euro(R.CAISSE || 150)} dans la cagnotte`, '#ff7a1a'],
  loterie: ['🎟️', 'Loto du groupe !', () => 'La banque met 1 000 € en jeu — misez 100 €', '#16c784'],
  heure: ['🕐', 'Changement d’heure', () => 'Tout le monde recule d’une case !', '#2f7bff'],
  dimanche: ['😴', 'Dimanche', (n) => `${n} se repose. Rien à faire.`, '#b9e3ff'],
  paye: ['💸', 'JOUR DE PAYE', (n) => `${n} s’arrête au 31 : salaire, intérêts, factures`, '#ffd23f'],
  vendez: ['🏷️', (p) => (p && p.acq.length ? 'Revends !' : 'Rien à revendre'), (n, p) => (p && p.acq.length ? `${n} peut revendre une acquisition` : `${n} n’a aucune acquisition : on passe`), '#ff7a1a'],
  notifs: ['📱', 'Notifs', (n, p, b) => `${n} pioche ${b.n} notif${b.n > 1 ? 's' : ''} : pub, facture ou assurance`, '#7db0ff'],
  news: ['📣', 'Breaking news', (n) => `${n} pioche un événement : à payer ou à encaisser`, '#ffd23f'],
  acquisition: ['🛍️', 'Bon plan', (n) => `${n} peut acheter un objet pour le revendre plus cher`, '#5fd9a2'],
};
function landMoment(e, all, idx) {
  const b = BOARD[e.to]; if (!b) return;
  // le recul du changement d'heure ne déclenche le « moment » que pour la case d'arrivée réellement jouée
  const m = MOMENTS[b.type]; if (!m) return;
  const nextMove = all.slice(idx + 1).find((x) => x.t === 'move' && x.p === e.p);
  if (nextMove && b.type === 'paye' && e.back) return; // recul depuis DÉPART : cadeau, pas un Jour de paye
  const p = P(U.state, e.p);
  return fx.cellMoment(m[0], typeof m[1] === 'function' ? m[1](p) : m[1], m[2](nameOf(e.p), p, b), { color: m[3] });
}
function pulseCell(pos) {
  const c = $(`#board .cell[data-pos="${pos}"]`); if (!c) return;
  c.classList.remove('pulse'); void c.offsetWidth; c.classList.add('pulse');
}
function markFinished(pid) { const r = $(`#players [data-pid="${pid}"]`); if (r) r.classList.add('finished'); }

function renderCagnotte(instant = false) {
  const el = $('#cag-amount'); if (!el || !U.view) return;
  if (instant) { el.dataset.v = U.view.cagnotte; el.textContent = euro(U.view.cagnotte); }
  else fx.setCounter(el, U.view.cagnotte);
  $('#cagnotte').classList.toggle('fat', U.view.cagnotte >= 1000);
  const mi = $('#month-ind');
  if (mi && U.state) {
    const me = P(U.state, U.me) || U.state.players[U.state.turn];
    mi.textContent = me ? (me.finished ? `${me.name} : terminé ✓` : `Mois ${Math.min(U.state.months, me.monthsDone + 1)} / ${U.state.months}`) : '';
  }
}

/* ═════════════════════ rendu complet ═════════════════════ */
function showScreen(name) {
  for (const s of ['home', 'lobby', 'game']) $('#' + s).hidden = s !== name;
  document.body.dataset.screen = name;
}
function renderAll() {
  if (!U.state) return;
  if (U.state.phase === 'lobby') { showScreen('lobby'); renderLobby(); return; }
  hotseatPick();
  if (!U.view) U.view = initView(U.state);
  renderPlayers(); placePawns(); renderCagnotte(); renderMe(); renderDock(); renderTicker(); renderMoves(); renderHotseat();
  if ($('#dock').classList.contains('waiting')) { $('#dock').classList.remove('waiting'); U.dockAt = performance.now(); }
  if (U.state.phase === 'ended' && !U.gameOverShown) showPodium();
}

/* — hot-seat (mode local) — */
function humans() { return U.state.players.filter((p) => !isBot(p.id)).map((p) => p.id); }
function hotseatPick() {
  if (!isLocal() || !U.hotseatAuto || U.state.phase !== 'playing') return;
  const w = waitingFor(U.state).filter((id) => !isBot(id) && !isAuto(id));
  if (w.length && !w.includes(U.me)) U.me = w[0];
  if (!U.me || isBot(U.me)) U.me = humans()[0] || U.me;
}
function renderHotseat() {
  const box = $('#hotseat');
  if (!isLocal()) { box.hidden = true; return; }
  const hs = humans();
  box.hidden = false;
  box.replaceChildren(h('span', { class: 'hs-l', text: 'Écran de :' }),
    ...hs.map((id) => h('button', { class: 'chip' + (id === U.me ? ' on' : ''), style: `--pc:${colorOf(id)}`, text: nameOf(id), onclick: () => { U.me = id; U.hotseatAuto = false; renderAll(); setTimeout(() => { U.hotseatAuto = true; }, 50); } })),
    h('button', { class: 'chip auto' + (isAuto(U.me) ? ' on' : ''), title: 'Le bot joue à la place de ce joueur', text: isAuto(U.me) ? '🤖 auto : ON' : '🤖 auto', onclick: () => U.sess.lobby('auto', { pid: U.me, on: !isAuto(U.me) }) }));
}

/* — joueurs — */
function renderPlayers(instant = false) {
  const box = $('#players'); if (!box || !U.state) return;
  const st = U.state; const cur = st.players[st.turn];
  const online = U.meta.online || {};
  for (const p of st.players) {
    let row = box.querySelector(`[data-pid="${p.id}"]`);
    if (!row) {
      row = h('div', { class: 'pl', 'data-pid': p.id },
        h('div', { class: 'pl-av' }, h('span', { class: 'pl-ini' }), h('i', { class: 'pl-dot' })),
        h('div', { class: 'pl-main' },
          h('div', { class: 'pl-name' }, h('b', { class: 'pl-n' }), h('span', { class: 'pl-badges' })),
          h('div', { class: 'pl-stats' },
            h('span', { class: 'pl-sav', title: 'Épargne' }, '🐷 ', h('b')),
            h('span', { class: 'pl-loan', title: 'Prêts' }),
            h('span', { class: 'pl-mail', title: 'Notifs en attente · factures à payer au Jour de paye' }),
            h('span', { class: 'pl-acq', title: 'Acquisitions' }),
            h('span', { class: 'pl-ins' }))),
        h('div', { class: 'pl-right' }, h('div', { class: 'pl-cash', text: euro(0) }), h('div', { class: 'pl-month' })));
      row.style.setProperty('--pc', p.color);
      box.append(row);
    }
    row.querySelector('.pl-ini').textContent = (p.name || '?').charAt(0).toUpperCase();
    row.querySelector('.pl-n').textContent = p.name + (p.id === U.me ? ' (toi)' : '');
    const badges = row.querySelector('.pl-badges'); badges.replaceChildren();
    if (p.id === U.meta.hostPid) badges.append(h('span', { class: 'bdg', title: 'Hôte', text: '👑' }));
    if (isBot(p.id)) badges.append(h('span', { class: 'bdg', title: 'Bot', text: '🤖' }));
    else if (isAuto(p.id)) badges.append(h('span', { class: 'bdg', title: 'Joué par un bot', text: '🤖' }));
    const on = isLocal() || isBot(p.id) || online[p.id];
    row.classList.toggle('offline', !on);
    row.querySelector('.pl-dot').title = on ? 'En ligne' : 'Hors ligne';
    row.classList.toggle('turn', st.phase === 'playing' && cur && cur.id === p.id);
    row.classList.toggle('me', p.id === U.me);
    row.classList.toggle('finished', !!p.finished);
    const cash = U.busy && U.view && p.id in U.view.cash ? U.view.cash[p.id] : p.cash;
    const sav = U.busy && U.view && p.id in U.view.savings ? U.view.savings[p.id] : p.savings;
    if (instant) { const c = row.querySelector('.pl-cash'); c.dataset.v = cash; c.textContent = euro(cash); }
    else fx.setCounter(row.querySelector('.pl-cash'), cash);
    fx.setCounter(row.querySelector('.pl-sav b'), sav, euro, { flash: false });
    row.querySelector('.pl-loan').textContent = p.loans ? `🏦 ${p.loans}×1 500` : '';
    const bills = billsPreview(st, p.id).filter((b) => !b.covered).reduce((a, b) => a + b.amount, 0);
    row.querySelector('.pl-mail').textContent = `🔔 ${p.mail.length}` + (bills ? ` · ${euro(bills)}` : '');
    row.querySelector('.pl-mail').classList.toggle('bad', bills > 0);
    row.querySelector('.pl-acq').textContent = p.acq.length ? `🛍️ ${p.acq.length}` : '';
    const ins = (p.ins || []).map((id) => card(id)).filter(Boolean);
    row.querySelector('.pl-ins').textContent = [ins.some((c) => c.kind === 'assurance_sante') ? '🩺 assuré santé' : '', ins.some((c) => c.kind === 'assurance_auto') ? '🚗 assuré auto' : ''].filter(Boolean).join(' ');
    row.querySelector('.pl-month').textContent = p.finished ? 'fini ✓' : `mois ${Math.min(st.months, p.monthsDone + 1)}/${st.months}`;
  }
  $$('.pl', box).forEach((r) => { if (!P(st, r.dataset.pid)) r.remove(); });
  // ordre = ordre du tour
  st.players.forEach((p, i) => { const el = box.querySelector(`[data-pid="${p.id}"]`); if (box.children[i] !== el) box.insertBefore(el, box.children[i] || null); });
  // mobile : la bande des joueurs suit le joueur actif
  if (cur && U.shownTurn !== cur.id && box.scrollWidth > box.clientWidth + 2) {
    const el = box.querySelector(`[data-pid="${cur.id}"]`);
    box.scrollTo({ left: el.offsetLeft - box.offsetLeft - (box.clientWidth - el.offsetWidth) / 2, behavior: 'smooth' });
  }
  if (cur) U.shownTurn = cur.id;
}

/* — ticker (ce que fait le joueur actif) — */
function setTicker(text, color) { const t = $('#ticker'); t.replaceChildren(h('i', { class: 'tk-dot' }), h('span', { text })); t.style.setProperty('--pc', color || '#111'); }
/* — récap « Dernier coup » : une ligne sous le bandeau, les 8 derniers coups au clic — */
function noteMove(e, idx) {
  if (e.t === 'roll' && e.why === 'move') { U.moves.unshift({ p: e.p, dice: e.value, bits: [], net: {} }); U.moves.length = Math.min(U.moves.length, 8); }
  const m = U.moves[0]; if (!m) return;
  const who = (pid) => (pid === m.p ? '' : nameOf(pid) + ' '); // sujet omis si c'est le joueur du coup
  const add = (t) => m.bits.push(t);
  const c = e.t === 'card' ? card(e.info || e.card) : null;
  const q = c ? (/[«»]/.test(c.title) ? c.title : `« ${c.title} »`) : '';
  if (e.t === 'move' && (e.back || e.steps.length > 1 || Math.abs(e.to - e.from) === 1)) { const b = BOARD[e.to]; add(`${who(e.p)}${e.back ? 'recule sur' : '→'} ${b.label}${e.to ? ` (${e.to})` : ''}`); }
  else if (c && e.action === 'draw') add(e.deck === 'courrier' ? `${q}${BILL_KINDS.has(c.kind) ? ` (${euro(c.amount)} à payer le 31)` : ''}` : q);
  else if (c && e.action === 'buy') add('acheté');
  else if (c && e.action === 'sell') add(`revend ${q}`);
  else if (c && e.action === 'keep') add('assurance gardée');
  else if (c && e.action === 'discard' && idx === 0) add('refusé');
  else if (e.t === 'jackpot') add('rafle la cagnotte');
  else if (e.t === 'loan') add(`${who(e.p)}emprunte ${euro(e.tranches * R.LOAN_TRANCHE)}`);
  else if (e.t === 'money') m.net[e.p] = (m.net[e.p] || 0) + e.delta;
  else return;
  renderMoves();
}
function moveEl(m) {
  const net = Object.entries(m.net).filter(([, d]) => d).sort(([a], [b]) => (b === m.p) - (a === m.p));
  return [h('i', { class: 'lm-dot', style: `background:${colorOf(m.p)}` }), h('b', { text: nameOf(m.p) }), h('span', { class: 'lm-die', text: `🎲 ${m.dice}` }),
    h('span', { class: 'lm-net' }, net.map(([pid, d]) => h('b', { class: d > 0 ? 'gain' : 'loss', text: (pid === m.p ? '' : nameOf(pid) + ' ') + signed(d) }))),
    h('span', { class: 'lm-txt', text: m.bits.join(' · ') })];
}
function renderMoves() {
  const row = $('#lastmove-row'); if (!row) return;
  if (!U.moves.length) { $('#lastmove').replaceChildren(h('small', { text: 'Dernier coup : rien pour l’instant' })); return; }
  $('#lastmove').replaceChildren(h('small', { text: 'Dernier coup' }), ...moveEl(U.moves[0]), h('span', { class: 'lm-more', text: U.movesOpen ? '▴' : '▾' }));
  $('#lastmove').setAttribute('aria-expanded', String(!!U.movesOpen));
  const list = $('#lastmove-list'); list.hidden = !U.movesOpen;
  if (U.movesOpen) list.replaceChildren(...U.moves.map((m) => h('div', { class: 'lm-item' }, moveEl(m))));
}
function describePending(st) {
  const pd = st.pending; if (!pd) return st.phase === 'ended' ? 'Partie terminée !' : '…';
  const n = (id) => (P(st, id) || {}).name || '?';
  switch (pd.kind) {
    case 'roll': return pd.player === U.me ? 'À toi : lance le dé' : `${n(pd.player)} va lancer le dé…`;
    case 'acquisition': { const c = card(pd.card); return `${n(pd.player)} hésite à acheter « ${c.title} » (${euro(c.cost)})`; }
    case 'insurance': { const c = card(pd.card); return `${n(pd.player)} réfléchit : garder « ${c.title} » (${euro(c.amount)}) ?`; }
    case 'sell': return `${n(pd.player)} choisit quoi revendre`;
    case 'lottery': return pd.waiting.length ? `Loto du groupe : on attend ${pd.waiting.map(n).join(', ')}` : `Loto : ${n(pd.lander)} va tirer le numéro`;
    case 'payday': return `${n(pd.player)} fait ses comptes du Jour de paye`;
    case 'auction': { const c = card(pd.card); return `Enchères : « ${c.title} » de ${n(pd.seller)} — ${pd.best ? `${n(pd.best.player)} offre ${euro(pd.best.amount)}` : 'aucune offre'}`; }
    default: return '…';
  }
}
function renderTicker() {
  const st = U.state; const pd = st.pending;
  const who = pd ? (pd.player || pd.lander || pd.seller) : null;
  setTicker(describePending(st), who ? colorOf(who) : '#111');
}

/* — mon téléphone : banque, besoin, notifs, acquisitions — */
function renderMe() {
  const box = $('#me'); const st = U.state; const p = P(st, U.me);
  if (!p) { box.replaceChildren(h('p', { class: 'muted', text: 'Spectateur' })); return; }
  const L = legal(st, p.id);
  const bills = billsPreview(st, p.id);
  const due = bills.filter((b) => !b.covered).reduce((a, b) => a + b.amount, 0);
  const canDep = L.includes('deposit');
  const depWhy = p.finished ? 'Tu as fini la partie.' : p.pos > R.SAVINGS_LAST_POS ? 'Épargne fermée à partir du 23 : attends le prochain mois (règle).' : p.cash <= 0 ? 'Pas de cash à déposer.' : '';
  const amtIn = (id, ph, max) => h('input', { id, type: 'number', inputmode: 'numeric', min: 10, step: 10, placeholder: ph, max: max || null });

  const bank = h('section', { class: 'card bank' },
    h('div', { class: 'sec-h' }, h('b', { text: '🏦 Ma banque' }), ruleBtn('epargne')),
    h('div', { class: 'bank-nums' },
      h('div', null, h('small', { text: 'Cash' }), h('b', { id: 'me-cash', text: euro(p.cash) })),
      h('div', null, h('small', { text: 'Épargne 🐷' }), h('b', { id: 'me-sav', text: euro(p.savings) })),
      h('div', null, h('small', { text: 'Prêts' }), h('b', { class: p.loans ? 'loss' : '', text: p.loans ? `${p.loans} × 1 500 €` : '0' }))),
    h('div', { class: 'bank-row' }, amtIn('dep-amt', 'Montant', p.cash),
      h('button', { class: 'btn small', disabled: !canDep, onclick: () => { const a = readAmt('#dep-amt'); if (a) act('deposit', { amount: a }); } , text: 'Déposer' }),
      sureBtn('Tout', 'btn small ghost all', !canDep, () => act('deposit', { amount: p.cash }))),
    h('p', { class: 'hint', text: `🐷 ${euro(R.SAVINGS_STEP)} placés = +${euro(R.SAVINGS_RATE_PER_STEP)} le 31` }),
    !canDep && depWhy ? h('p', { class: 'hint warn', text: '🔒 ' + depWhy }) : null,
    h('div', { class: 'bank-row' }, amtIn('wd-amt', 'Montant', p.savings),
      h('button', { class: 'btn small', disabled: !L.includes('withdraw'), onclick: () => { const a = readAmt('#wd-amt'); if (a) act('withdraw', { amount: a }); }, text: 'Retirer' }),
      h('span', { class: 'hint', text: `frais ${euro(R.WITHDRAW_FEE)}` })),
    h('div', { class: 'bank-row' },
      sureBtn('＋ Emprunter 1 500 €', 'btn small', !L.includes('loan'), () => act('loan', { tranches: 1 })),
      ruleBtn('prets', '📖 Prêts'),
      h('span', { class: 'hint', text: `${euro(LOAN_COST)} d’intérêts par mois et par prêt, dès le mois suivant` })));
  const capital = capitalOf(p);
  const sum = h('div', { class: 'me-sum' },
    h('span', { text: 'Capital ' }), h('b', { class: capital >= 0 ? 'gain' : 'loss', text: euro(capital) }),
    h('span', { text: ' · à payer le 31 : ' }), h('b', { class: due ? 'loss' : '', text: euro(due) }));

  const besoin = p.mail.map(card).filter((c) => c && c.kind === 'besoin');
  const bes = besoin.length ? h('section', { class: 'card besoin' },
    h('div', { class: 'sec-h' }, h('b', { text: `🎲 Besoin d'argent ? (${besoin.length})` }), ruleBtn('besoin')),
    h('p', { class: 'hint', text: 'Mise moins de 300 €, lance le dé : 5 ou 6 → la banque te verse 10× ta mise. Sinon, la mise part à la cagnotte.' }),
    h('div', { class: 'bank-row' },
      h('input', { id: 'bes-amt', type: 'number', inputmode: 'numeric', min: 1, max: Math.min(R.BESOIN_MAX_BET, p.cash), placeholder: '1 à 299 €' }),
      h('button', { class: 'btn small hot', disabled: !L.includes('useBesoin'), text: 'Tenter ma chance', onclick: () => { const b = readAmt('#bes-amt', 1); if (!b) return; if (b > R.BESOIN_MAX_BET) return fx.toast('Mise maximum : 299 €', { kind: 'error' }); act('useBesoin', { card: besoin[0].id, bet: b }); } }))) : null;

  const mails = p.mail.map(card).filter(Boolean);
  const notifs = h('section', { class: 'card notifs' },
    h('div', { class: 'sec-h' }, h('b', { text: `🔔 Mes notifs (${mails.length})` }), ruleBtn('notifs')),
    mails.length ? h('div', { class: 'notif-list' }, mails.map((c) => {
      const b = bills.find((x) => x.card === c.id);
      const tag = b ? (b.covered ? h('span', { class: 'tag ok', text: 'couvert par l’assurance ✓' }) : h('span', { class: 'tag bad', text: euro(c.amount) + ' le 31' }))
        : c.kind === 'besoin' ? h('span', { class: 'tag hot', text: 'joker' }) : h('span', { class: 'tag', text: 'rien à payer' });
      return h('div', { class: 'notif k-' + c.kind + (b && b.covered ? ' covered' : '') },
        h('span', { class: 'n-ic', text: c.emoji || '📱' }),
        h('div', { class: 'n-body' }, h('div', { class: 'n-app' }, h('b', { text: c.app || 'Notif' }), tag), h('div', { class: 'n-title', text: c.title })));
    })) : h('p', { class: 'muted', text: 'Aucune notif. Profites-en.' }));

  const ins = (p.ins || []).map(card).filter(Boolean);
  const insS = ins.length ? h('section', { class: 'card' },
    h('div', { class: 'sec-h' }, h('b', { text: '🛡️ Mes assurances' }), ruleBtn('assurance')),
    ins.map((c) => h('div', { class: 'acq' }, h('span', { class: 'n-ic', text: c.emoji || '🛡️' }), h('div', { class: 'n-body' }, h('div', { class: 'n-title', text: c.title }), h('small', { class: 'muted', text: c.kind === 'assurance_sante' ? 'Annule tes honoraires médicaux' : 'Annule tes factures de garagiste' }))))) : null;

  const acqs = p.acq.map(card).filter(Boolean);
  const acqS = h('section', { class: 'card' },
    h('div', { class: 'sec-h' }, h('b', { text: `🛍️ Mes acquisitions (${acqs.length})` }), ruleBtn('acquisition')),
    acqs.length ? acqs.map((c) => h('div', { class: 'acq' }, h('span', { class: 'n-ic', text: c.emoji || '🛍️' }),
      h('div', { class: 'n-body' }, h('div', { class: 'n-title', text: c.title }), h('small', { class: 'muted', text: `payé ${euro(c.cost)} · vaut ${euro(c.value)} · com. ${euro(c.commission)}` })))) : h('p', { class: 'muted', text: 'Rien pour l’instant. Les Bons plans se revendent sur les cases « Revends ! ».' }));

  const keepFocus = document.activeElement && box.contains(document.activeElement) && document.activeElement.tagName === 'INPUT' ? { id: document.activeElement.id, v: document.activeElement.value } : null;
  const afk = !isLocal() && isAuto(p.id) ? h('section', { class: 'card afk' },
    h('b', { text: '🤖 Un bot joue pour toi' }),
    h('p', { class: 'hint', text: 'Tu as laissé filer plusieurs tours (chrono écoulé). Reprends la main quand tu veux.' }),
    h('button', { class: 'btn primary', text: '✋ Je reprends la main', onclick: () => U.sess.takeBack && U.sess.takeBack() })) : null;
  box.replaceChildren(...[afk, sum, bank, bes, notifs, insS, acqS].filter(Boolean));
  if (keepFocus) { const i = document.getElementById(keepFocus.id); if (i) { i.value = keepFocus.v; i.focus(); } }
}
function readAmt(sel, min = 10) {
  const el = $(sel); const v = Math.floor(Number(el && el.value));
  if (!v || v < min) { fx.toast('Indique un montant', { kind: 'error' }); return 0; }
  return v;
}
/** Bouton à deux appuis : le premier demande confirmation (3 s), le second agit. */
function sureBtn(text, cls, disabled, fn) {
  let at = 0, t = 0;
  const b = h('button', { class: cls, disabled: disabled || null, text, onclick: () => {
    const now = performance.now();
    if (!at) { at = now; b.style.width = b.offsetWidth + 'px'; b.textContent = 'Confirmer ?'; b.classList.add('sure'); t = setTimeout(() => { at = 0; b.textContent = text; b.classList.remove('sure'); }, 3500); return; }
    if (now - at < 400 * Math.min(1, fx.FX.speed)) return; // double-tap ≠ confirmation
    clearTimeout(t); at = 0; b.textContent = text; b.classList.remove('sure'); fn();
  } });
  return b;
}
/** Place occupée par le panneau de décision en bas d'écran (mobile) : les messages se posent au-dessus. */
function dockSpace() {
  const d = $('#dock'); const sheet = !d.hidden && innerWidth < 900;
  document.body.style.setProperty('--dockh', (sheet ? d.offsetHeight : 0) + 'px');
  document.body.classList.toggle('dock-tall', sheet && d.offsetHeight > innerHeight * 0.45);
}
function act(type, payload = {}) {
  if (!U.me) return;
  U.sess.send({ type, player: U.me, ...payload });
}
async function actSeq(list) { for (const [t, p] of list) { act(t, p); await new Promise((r) => setTimeout(r, 60)); } }

/* — décision (dock) — */
function renderDock() {
  const dock = $('#dock'); const body = $('#dock-body'); const st = U.state;
  const pd = st.pending;
  if (!pd || st.phase !== 'playing') { dock.hidden = true; return; }
  const me = P(st, U.me);
  const L = me ? legal(st, me.id) : [];
  const ruleId = PENDING_RULE[pd.kind];
  const mine = me && ((pd.player === me.id) || (pd.kind === 'lottery' && (pd.waiting.includes(me.id) || pd.lander === me.id || me.id in pd.entries)) || pd.kind === 'auction');
  if (!mine) { dock.hidden = true; return; }
  const content = dockMine(pd, me, L);
  dock.hidden = false;
  dock.classList.toggle('mine', !!mine);
  dock.classList.toggle('min', U.dockMin);
  $('#dock-title').textContent = mine ? titleFor(pd, me) : describePending(st);
  $('#dock-cash').textContent = `Cash : ${euro(me.cash)}`;
  const rb = $('#dock-rule'); rb.replaceChildren(ruleBtn(ruleId));
  $('#dock-min').textContent = U.dockMin ? '▴' : '▾';
  body.replaceChildren(content);
  if (mine && pd.kind !== 'auction' && !U.dockMin) { const f = body.querySelector('.btn.primary'); if (f && matchMedia('(pointer:fine)').matches) f.focus({ preventScroll: true }); }
}
function titleFor(pd, me) {
  return { roll: 'Lance le dé !', acquisition: 'Bon plan : tu achètes ?', insurance: 'Assurance : tu la gardes ?', sell: 'Revends ! Une acquisition à vendre ?', lottery: 'Loto du groupe 🎟️', payday: 'Ton Jour de paye 💸', auction: 'Enchères 🔨' }[pd.kind] || 'Décision';
}
function dockSpectator(pd) {
  const st = U.state;
  if (pd.kind === 'acquisition' || pd.kind === 'insurance') {
    const c = card(pd.card);
    return h('div', { class: 'spect' }, h('span', { class: 'big-emoji', text: c.emoji || '🃏' }), h('div', null, h('b', { text: c.title }), h('small', { class: 'muted', text: pd.kind === 'acquisition' ? `prix ${euro(c.cost)} · valeur ${euro(c.value)}` : `prime ${euro(c.amount)}` })));
  }
  return h('p', { class: 'muted', text: 'Patience… tu peux discuter dans le chat 💬' });
}
function dockMine(pd, me, L) {
  const st = U.state;
  const B = (text, type, payload, cls = 'primary', dis = false) => h('button', { class: 'btn ' + cls, disabled: dis || null, text, onclick: () => act(type, payload) });
  switch (pd.kind) {
    case 'roll': {
      const sq = BOARD[me.pos];
      return h('div', { class: 'd-roll' },
        h('button', { class: 'btn primary xl', text: '🎲 Lancer le dé', onclick: () => act('roll') }),
        h('p', { class: 'hint', text: `Tu es sur ${me.pos === 0 ? 'DÉPART' : 'le ' + me.pos + ' (' + sq.label + ')'}. Un 6 = la cagnotte (${euro(st.cagnotte)}). Le 31 t’arrête toujours.` }));
    }
    case 'acquisition': {
      const c = card(pd.card);
      const need = c.cost - me.cash;
      const opts = [];
      if (need <= 0) opts.push(B(`Acheter ${euro(c.cost)}`, 'buy'));
      else {
        const wd = need + R.WITHDRAW_FEE;
        if (me.savings >= wd) opts.push(h('button', { class: 'btn primary', text: `Retirer ${euro(wd)} de l’épargne puis acheter`, onclick: () => actSeq([['withdraw', { amount: wd }], ['buy', {}]]) }));
        const tr = Math.ceil(need / R.LOAN_TRANCHE);
        opts.push(h('button', { class: 'btn ' + (opts.length ? 'ghost' : 'primary'), text: `Emprunter ${euro(tr * R.LOAN_TRANCHE)} puis acheter`, onclick: () => actSeq([['loan', { tranches: tr }], ['buy', {}]]) }));
      }
      opts.push(B('Laisser passer', 'pass', {}, 'ghost'));
      const VENDEZ = BOARD.map((b, i) => (b.type === 'vendez' ? i : 0)).filter(Boolean);
      const next = VENDEZ.find((i) => i > me.pos), last = me.monthsDone + 1 >= st.months;
      return h('div', null, miniDeal(c),
        h('div', { class: 'deal-info' },
          h('p', null, h('b', { class: 'gain', text: `Gain possible +${euro(c.value - c.cost)}` }), need <= 0 ? ` · il te restera ${euro(me.cash - c.cost)}` : ''),
          next || !last ? h('p', { text: `Prochaine case « Revends ! » : le ${next || VENDEZ[0] + ' du mois prochain'}` }) : null,
          last ? h('p', { class: 'warn', text: next ? '⚠️ Dernier mois : pas revendu avant le 31 = perdu.' : '⚠️ Dernier mois et plus de case « Revends ! » devant toi : tu ne pourras sans doute pas le revendre.' }) : null,
          h('p', { class: 'muted', text: `Commission : à la revente, tout le monde lance le dé et le plus haut gagne ${euro(c.commission)}, payés par la banque.` })),
        need > 0 ? h('p', { class: 'hint warn', text: `Il te manque ${euro(need)} en cash. Un prêt coûte ${euro(LOAN_COST)} d’intérêts par mois, dès le mois suivant.` }) : null,
        h('div', { class: 'btns' }, opts));
    }
    case 'insurance': {
      const c = card(pd.card);
      const has = (me.ins || []).some((id) => card(id).kind === c.kind);
      return h('div', null,
        h('div', { class: 'mini' }, h('span', { class: 'big-emoji', text: c.emoji || '🛡️' }), h('div', null, h('b', { text: c.title }), h('small', { text: c.kind === 'assurance_sante' ? 'Annule tous tes honoraires médicaux, pour toute la partie.' : 'Annule toutes tes factures de garagiste, pour toute la partie.' }))),
        has ? h('p', { class: 'hint warn', text: 'Tu as déjà ce type d’assurance : une deuxième ne sert à rien.' }) : null,
        me.cash < c.amount ? h('p', { class: 'hint warn', text: `Pas assez de cash : un prêt automatique sera pris.` }) : null,
        h('div', { class: 'btns' }, B(`Garder (payer ${euro(c.amount)} maintenant)`, 'keepInsurance', {}, has ? 'ghost' : 'primary'), B('Jeter', 'dropInsurance', {}, has ? 'primary' : 'ghost')));
    }
    case 'sell': {
      const acqs = me.acq.map(card);
      return h('div', null,
        acqs.length ? h('p', { class: 'hint', text: 'Vends UNE acquisition à sa valeur réelle. Ensuite tout le monde lance le dé pour la commission.' }) : h('p', { class: 'hint', text: 'Tu n’as rien à vendre.' }),
        h('div', { class: 'sell-list' }, acqs.map((c) => h('button', { class: 'sell-item', onclick: () => act('sell', { card: c.id }) },
          h('span', { class: 'big-emoji', text: c.emoji || '🛍️' }), h('span', { class: 'si-t', text: c.title }), h('b', { class: 'gain', text: '+' + euro(c.value) })))),
        h('div', { class: 'btns' }, B(acqs.length ? 'Ne rien vendre' : 'Continuer', 'sellNone', {}, acqs.length ? 'ghost' : 'primary')));
    }
    case 'lottery': {
      const taken = {}; for (const [pid, n] of Object.entries(pd.entries)) taken[n] = pid;
      const waitingMe = pd.waiting.includes(me.id);
      const grid = h('div', { class: 'lotto' }, [1, 2, 3, 4, 5, 6].map((n) => {
        const t = taken[n];
        return h('button', { class: 'lotto-n' + (t ? ' taken' : ''), style: t ? `--pc:${colorOf(t)}` : null, disabled: !waitingMe || !!t || null, onclick: () => act('lotteryJoin', { number: n }) },
          h('b', { text: String(n) }), h('small', { text: t ? nameOf(t) : waitingMe ? '100 €' : 'libre' }));
      }));
      const draw = L.includes('lotteryDraw');
      return h('div', null,
        h('p', { class: 'hint', text: `La banque met 1 000 € en jeu. Mise 100 € sur un chiffre libre. ${pd.waiting.length ? 'En attente : ' + pd.waiting.map(nameOf).join(', ') : 'Tout le monde a répondu.'}` }),
        grid,
        waitingMe && me.cash < R.LOTTERY_BET ? h('p', { class: 'hint warn', text: 'Il te faut 100 € de cash (retire ou emprunte d’abord).' }) : null,
        h('div', { class: 'btns' },
          waitingMe ? B('Je ne joue pas', 'lotteryPass', {}, 'ghost') : null,
          draw ? B('🎲 Tirer le numéro', 'lotteryDraw') : null,
          !waitingMe && !draw ? h('span', { class: 'muted', text: me.id in pd.entries ? `Tu as le ${pd.entries[me.id]} 🤞` : 'Tu as passé.' }) : null));
    }
    case 'payday': {
      const bills = pd.bills || billsPreview(st, me.id);
      const due = bills.filter((b) => !b.covered).reduce((a, b) => a + b.amount, 0);
      const sellables = [...me.acq, ...(me.ins || [])].map(card).filter(Boolean);
      const half = (c) => Math.floor((c.cost != null ? c.cost : c.amount) / 2);
      const billRow = (b) => h('div', { class: 'pd-line' + (b.covered ? ' covered' : '') }, h('span', { text: b.label }), h('b', { class: b.covered ? 'muted' : 'loss', text: b.covered ? 'assuré ✓' : '−' + euro(b.amount) }));
      const fold = bills.length > 4 ? 3 : 4; // au-delà de 4, le reste est replié
      const maxRepay = Math.min(me.loans, Math.floor(me.cash / R.LOAN_TRANCHE));
      const sel = h('select', { id: 'repay-n' }, Array.from({ length: maxRepay }, (_, i) => h('option', { value: i + 1, text: `${i + 1} × 1 500 €` })));
      return h('div', { class: 'payday' },
        h('div', { class: 'pd-mini' }, (pd.lines || []).map((l) => h('div', { class: 'pd-line' }, h('span', { text: l.label }), h('b', { class: l.delta >= 0 ? 'gain' : 'loss', text: signed(l.delta) })))),
        h('div', { class: 'sec-h' }, h('b', { text: `Factures du mois : ${euro(due)}` }), ruleBtn('factures', '📖')),
        h('div', { class: 'pd-bills' }, bills.length ? [bills.slice(0, fold).map(billRow), bills.length > fold ? h('details', null, h('summary', { text: `+ ${bills.length - fold} autres factures (${euro(bills.slice(fold).filter((b) => !b.covered).reduce((a, b) => a + b.amount, 0))})` }), bills.slice(fold).map(billRow)) : null] : h('small', { class: 'muted', text: 'Aucune facture 🎉' })),
        me.cash < due ? h('p', { class: 'hint warn', text: `Il te manque ${euro(due - me.cash)} : vends / mets aux enchères, ou un prêt automatique sera pris.` }) : null,
        L.includes('repay') ? h('div', { class: 'bank-row' }, h('span', { text: 'Rembourser' }), sel, h('button', { class: 'btn small', text: 'OK', onclick: () => act('repay', { tranches: Number(sel.value) }) }), ruleBtn('prets', '📖')) : null,
        sellables.length && !(L.includes('sellToBank') || L.includes('auctionStart')) ? h('p', { class: 'hint' }, 'Revente possible seulement si tu ne peux pas rembourser tes dettes. ', ruleBtn('encheres', '📖 Enchères')) : null,
        sellables.length && (L.includes('sellToBank') || L.includes('auctionStart')) ? h('details', { class: 'pd-sell', open: true }, h('summary', { text: `Vendre / enchères (${sellables.length})` }),
          sellables.map((c) => h('div', { class: 'pd-sell-row' }, h('span', { text: (c.emoji || '') + ' ' + c.title }),
            L.includes('auctionStart') ? h('button', { class: 'btn tiny', text: '🔨 Enchères', onclick: () => act('auctionStart', { card: c.id }) }) : null,
            h('button', { class: 'btn tiny ghost', text: `Banque ${euro(half(c))}`, onclick: () => act('sellToBank', { card: c.id }) }))), ruleBtn('encheres', '📖 Enchères')) : null,
        h('div', { class: 'btns' }, h('button', { class: 'btn primary', text: due ? `Payer ${euro(due)} et terminer mon mois` : 'Terminer mon mois ✓', onclick: () => act('paydayDone') })));
    }
    case 'auction': {
      const c = card(pd.card);
      const seller = pd.seller === me.id;
      const min = pd.best ? pd.best.amount + 50 : 50;
      const inp = h('input', { id: 'bid-amt', type: 'number', inputmode: 'numeric', min, step: 50, value: min });
      return h('div', null,
        h('div', { class: 'mini' }, h('span', { class: 'big-emoji', text: c.emoji || '🔨' }), h('div', null, h('b', { text: c.title }), h('small', { text: `Vendeur : ${nameOf(pd.seller)} · ${c.value != null ? 'valeur ' + euro(c.value) : 'prime ' + euro(c.amount)}` }))),
        h('div', { class: 'best' }, pd.best ? [h('small', { text: 'Meilleure offre' }), h('b', null, h('i', { class: 'lm-dot', style: `background:${colorOf(pd.best.player)};display:inline-block;margin-right:6px` }), `${euro(pd.best.amount)} — ${nameOf(pd.best.player)}`)] : h('small', { text: 'Aucune offre pour l’instant (départ 50 €)' })),
        !seller && isBot(pd.seller) ? h('p', { class: 'hint', text: 'Prends ton temps : le vendeur attend quelques secondes après chaque offre avant d’adjuger.' }) : null,
        seller ? h('div', { class: 'btns' },
          h('button', { class: 'btn primary', disabled: !pd.best || null, text: pd.best ? `Adjuger ${euro(pd.best.amount)}` : 'En attente d’offres…', onclick: () => act('auctionClose') }),
          B('Annuler', 'auctionCancel', {}, 'ghost'))
          : L.includes('bid') ? h('div', { class: 'bank-row' }, inp,
            h('button', { class: 'btn primary small', text: 'Enchérir', onclick: () => { const a = Math.floor(Number(inp.value)); act('bid', { amount: a }); } }),
            h('button', { class: 'btn small ghost', text: `Offrir ${euro(min)}`, onclick: () => act('bid', { amount: min }) }))
            : h('p', { class: 'muted', text: me.finished ? 'Tu as fini : tu ne peux plus enchérir.' : pd.best && pd.best.player === me.id ? 'Tu es le meilleur enchérisseur 😎' : 'Pas assez de cash pour enchérir.' }));
    }
  }
  return h('div');
}
function miniDeal(c) {
  return h('div', { class: 'mini' }, h('span', { class: 'big-emoji', text: c.emoji || '🛍️' }),
    h('div', null, h('b', { text: c.title }), h('small', { text: `Prix ${euro(c.cost)} · se revend ${euro(c.value)}` })));
}

/* ═════════════════════ fil : chat + journal + transactions ═════════════════════ */
function addFeed(item) {
  const list = $('#feed-list'); if (!list) return;
  let el;
  if (item.kind === 'log') el = h('div', { class: 'f log', text: item.text });
  else if (item.kind === 'money') {
    el = h('div', { class: 'f money ' + (item.delta >= 0 ? 'gain' : 'loss') },
      h('i', { class: 'dot', style: `background:${colorOf(item.pid)}` }),
      h('b', { text: nameOf(item.pid) }), h('span', { class: 'amt', text: signed(item.delta) }), h('span', { class: 'why', text: item.text }));
  }
  el.dataset.k = item.kind;
  appendFeed(el);
}
function addChat(m, history = false) {
  if (!m || typeof m.text !== 'string') return;
  U.chat.push(m);
  const mine = m.pid === U.me;
  if (m.sys) { const el = h('div', { class: 'f sys', text: m.text }); el.dataset.k = 'log'; appendFeed(el); if (!history) fx.toast(m.text, { icon: '⏱️', kind: 'warn' }); return; }
  const el = h('div', { class: 'f chat' + (mine ? ' mine' : '') },
    h('b', { class: 'who', style: `color:${colorOf(m.pid)}`, text: m.name }),
    h('span', { class: 'txt', text: m.text }));
  el.dataset.k = 'chat';
  appendFeed(el);
  if (!history && !mine) {
    fx.sfx('chat');
    if (U.mtab !== 'feed' && matchMedia('(max-width: 899px)').matches) { U.unread++; badgeUnread(); }
    if (document.body.dataset.screen === 'game' && !matchMedia('(min-width: 900px)').matches) fx.toast(`${m.name} : ${m.text.slice(0, 60)}`, { icon: '💬', color: colorOf(m.pid) });
  }
  const lc = $('#lobby-chat'); if (lc) { lc.append(el.cloneNode(true)); lc.scrollTop = lc.scrollHeight; }
}
function appendFeed(el) {
  const list = $('#feed-list');
  const atBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 60;
  list.append(el);
  while (list.children.length > 400) list.firstChild.remove();
  filterOne(el);
  if (atBottom) list.scrollTop = list.scrollHeight;
}
function filterOne(el) { const f = U.feedFilter; el.hidden = !(f === 'all' || el.dataset.k === f); }
function applyFeedFilter() { $$('#feed-list .f').forEach(filterOne); const l = $('#feed-list'); l.scrollTop = l.scrollHeight; }

/* ═════════════════════ lobby ═════════════════════ */
function renderLobby() {
  const st = U.state; const meta = U.meta;
  const host = U.sess.isHost;
  showScreen('lobby');
  $('#lobby-code').textContent = isLocal() ? 'LOCAL' : (meta.code || U.sess.code || '');
  $('#lobby-link').textContent = isLocal() ? 'Mode test local : tout le monde joue sur cet écran' : U.sess.shareUrl();
  $('#lobby-share').hidden = isLocal();
  $('#lobby-share').onclick = shareLink;
  const list = $('#lobby-players');
  list.replaceChildren(...st.players.map((p) => h('div', { class: 'lp', style: `--pc:${p.color}` },
    h('span', { class: 'lp-av', text: p.name.charAt(0).toUpperCase() }),
    h('b', { text: p.name + (p.id === U.me ? ' (toi)' : '') }),
    p.id === meta.hostPid ? h('span', { class: 'bdg', text: '👑 hôte' }) : null,
    (meta.bots || []).includes(p.id) ? h('span', { class: 'bdg', text: '🤖 bot' }) : null,
    !isLocal() && !(meta.online || {})[p.id] ? h('span', { class: 'bdg off', text: 'hors ligne' }) : null,
    host && p.id !== meta.hostPid ? h('button', { class: 'btn tiny ghost', text: '✕', title: 'Retirer', onclick: () => U.sess.lobby('kick', { pid: p.id }) }) : null)),
  ...Array.from({ length: Math.max(0, R.MAX_PLAYERS - st.players.length) }, () => h('div', { class: 'lp empty', text: 'place libre' })));
  const ctl = $('#lobby-ctl');
  if (host) {
    const months = h('div', { class: 'months' }, h('span', { text: 'Nombre de mois' }),
      ...[1, 2, 3, 4, 5, 6].map((m) => h('button', { class: 'chip' + (st.months === m ? ' on' : ''), text: String(m), onclick: () => U.sess.lobby('months', { months: m }) })));
    const nm = h('input', { id: 'local-name', placeholder: 'Prénom', maxlength: 16 });
    ctl.replaceChildren(...[months,
      h('p', { class: 'hint', text: `≈ ${st.months * 20} min de jeu à 4 (≈ 20 min par mois)` }),
      h('div', { class: 'months', id: 'lobby-pace' }, h('span', { text: 'Vitesse du jeu' }),
        ...Object.entries(PACES).map(([id, x]) => h('button', { class: 'chip' + ((meta.pace || 'normal') === id ? ' on' : ''), 'data-pace': id, text: x.label, onclick: () => U.sess.lobby('pace', { pace: id }) }))),
      isLocal() ? null : h('div', { class: 'months' }, h('span', { text: '⏱️ Temps par décision' }),
        ...TURN_CHOICES.map((v) => [v, !v ? 'Off' : v < 120 ? `${v} s` : `${v / 60} min`]).map(([v, l]) => h('button', { class: 'chip' + (((meta.timer || {}).sec ?? TURN_SEC) === v ? ' on' : ''), text: l, onclick: () => U.sess.lobby('timer', { sec: v }) }))),
      isLocal() ? null : h('p', { class: 'hint', text: 'Le chrono part une fois les animations finies et les cartes lues. Temps écoulé → le jeu joue l’action par défaut (lancer, passer, terminer). 3 fois de suite → un bot prend le relais jusqu’à son retour.' }),
      h('div', { class: 'btns' },
        h('button', { class: 'btn', disabled: st.players.length >= R.MAX_PLAYERS || null, text: '🤖 Ajouter un bot', onclick: () => U.sess.lobby('addBot') }),
        isLocal() ? h('span', { class: 'inline' }, nm, h('button', { class: 'btn', disabled: st.players.length >= R.MAX_PLAYERS || null, text: '＋ Joueur sur cet écran', onclick: () => { U.sess.lobby('addLocal', { name: nm.value || 'Joueur ' + (st.players.length + 1) }); } })) : null),
      h('button', { id: 'btn-start', class: 'btn primary xl', disabled: st.players.length < 2 || null, text: st.players.length < 2 ? 'Il faut au moins 2 joueurs' : `C’est parti ! (${st.players.length} joueurs)`, onclick: () => U.sess.lobby('start') })].filter(Boolean));
  } else {
    const ts = (meta.timer || {}).sec;
    ctl.replaceChildren(h('p', { class: 'wait', text: `⏳ En attente que l’hôte lance la partie… (${st.months} mois, ≈ ${st.months * 20} min à 4${ts ? `, ${ts} s par décision` : ', sans chrono'}, vitesse ${PACES[meta.pace || 'normal'].label})` }));
  }
}

/* ═════════════════════ podium ═════════════════════ */
function showPodium() {
  U.gameOverShown = true;
  const st = U.state; const rk = st.ranking || [];
  const ov = $('#podium');
  const top = rk.slice(0, 3);
  const order = [top[1], top[0], top[2]].filter(Boolean);
  ov.replaceChildren(h('div', { class: 'podium-card' },
    h('div', { class: 'pod-title', text: '🏆 Fin du mois… et de la partie !' }),
    h('div', { class: 'pod-row' }, order.map((r) => h('div', { class: 'pod pod-' + r.rank, style: `--pc:${colorOf(r.p)}` },
      h('span', { class: 'pod-av', text: (r.name || nameOf(r.p)).charAt(0).toUpperCase() }),
      h('b', { text: r.name || nameOf(r.p) }), h('span', { class: r.capital >= 0 ? 'gain' : 'loss', text: euro(r.capital) }),
      h('div', { class: 'pod-step', text: String(r.rank) })))),
    h('ol', { class: 'pod-list' }, rk.map((r) => h('li', null, h('b', { text: r.name || nameOf(r.p) }), h('span', { class: r.capital >= 0 ? 'gain' : 'loss', text: euro(r.capital) })))),
    h('p', { class: 'hint', text: 'Capital = cash + épargne − 1 500 € par prêt restant.' }),
    h('div', { class: 'btns' }, h('button', { class: 'btn ghost', text: 'Voir le plateau', onclick: () => ov.classList.remove('show') }),
      h('button', { class: 'btn primary', text: 'Nouvelle partie', onclick: () => U.onLeave && U.onLeave('', { newGame: true }) }), ruleBtn('fin'))));
  ov.classList.add('show');
  fx.sfx('fanfare'); fx.confetti(3500);
}
