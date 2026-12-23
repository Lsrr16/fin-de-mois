// FIN DE MOIS — édition 2026 — moteur de règles (pur, sans DOM, sans dépendance).
// Compatible navigateur (module ES) et node ≥ 18.
//
// ─── Écarts/ajouts par rapport à SPEC.md ─────────────────────────────────────
// API (ajouts) :
//  - createGame({months=2, cards}) : `cards` ({COURRIER,EVENEMENTS,ACQUISITIONS}) est
//    optionnel (défaut : ./cards.js). Les cartes vivent dans un registre de module
//    (pas dans l'état, pour garder un état léger sur le réseau).
//  - setCards(cards), cardById(id) : registre (l'UI peut afficher une carte via son id ;
//    l'objet renvoyé a en plus `deck`).
//  - waitingFor(state) -> [playerId] : joueurs dont on attend une décision.
//  - capitalOf(player), billsPreview(state, pid) (factures du mois, couvertures incluses).
// legal() :
//  - 'buy' (pending acquisition) et 'lotteryJoin' sont listés même si le cash est
//    insuffisant, pour que l'UI affiche le bouton ; l'action renvoie alors une erreur
//    claire (« retire de l'épargne ou emprunte »). Tout le reste listé est exécutable.
//  - 'bid' n'est listé que si le joueur peut couvrir l'enchère minimum.
// État (champs ajoutés) :
//  - bankNet : solde net journalisé de tous les flux banque → joueurs/cagnotte.
//    Invariant : Σcash + Σépargne + cagnotte === bankNet.
//  - insQueue : [{player, card}] assurances tirées en attente de décision.
//  - seq : compteur du log ; log[].t = numéro d'ordre (pas une date, le moteur est pur).
//  - players[].ins : [cardId] assurances gardées (MAJ SPEC).
//  - pending payday : + bills:[{card,label,amount,covered}] (recalculé après chaque
//    vente : une assurance vendue ne protège plus), + lines:[{label,delta}] (récap).
//  - pending auction : + resume (le pending payday à restaurer).
//  - queue : [{kind:'heure', player}] (Changement d'heure).
//  - ranking : [{p, name, capital, rank}] (rank identique pour les ex æquo).
//  - lastRoll : {p, value, why}.
// Évènements (ajouts) :
//  - card : + info (objet carte) ; action peut aussi valoir 'auction' (adjugée, p =
//    acheteur) ou 'bank' (vendue à la banque).
//  - money : vers/depuis la cagnotte sans joueur (jamais : toujours un joueur), p = le
//    joueur concerné ; un transfert joueur→joueur produit 2 évènements (−/+).
//  - payday : + stage:'arrival' (étapes 1-3) puis stage:'done' (récap complet).
//  - commission : rolls[] ont un champ round (relances en cas d'égalité).
//  - lottery : + entries ; si personne ne mise : {t:'lottery', rolls:[], winner:null,
//    amount:0, cancelled:true}.
//  - {t:'reshuffle', deck} : talon remélangé en pioche.
//  - {t:'auction', seller, card, info, best} à l'ouverture et à chaque enchère ;
//    {t:'auctionEnd', seller, card, winner|null, amount}.
// Interprétations :
//  - Loto : rejoindre exige 100 € de cash ; les mises sont prélevées au tirage
//    (perdants → gagnant ; banque → gagnant 1000 €) avec prêt auto si besoin.
//  - Jour de paye : vente (enchère/banque) autorisée à tout moment du Jour de paye, sans
//    exiger d'avoir tenté l'enchère d'abord. Prix banque = moitié du prix d'achat
//    (assurance : moitié de la prime), arrondi à la dizaine inférieure.
//  - Enchères : seuls les joueurs non finis enchérissent ; 1re mise ≥ 50 €, puis +50 €.
//  - Remboursement : uniquement pendant son Jour de paye (par tranches de 1500 €).
//  - loansNew remis à 0 à la fin du Jour de paye (un prêt pris au Jour de paye porte
//    intérêt au Jour de paye suivant).
//  - Fin de partie d'un joueur : acquisitions ET assurances au talon.
// ─────────────────────────────────────────────────────────────────────────────

import { RULES_CONST as R, BOARD, PAYDAY_POS, HEURE_POS, HEURE_REDIRECT_POS, PLAYER_COLORS } from './data.js';
import * as DEFAULT_CARDS from './cards.js';

// ─── Registre des cartes ────────────────────────────────────────────────────
let CARDS = null;
let DECK_IDS = null;
export function setCards(cards) {
  const c = cards || DEFAULT_CARDS;
  CARDS = {};
  DECK_IDS = { courrier: [], evenement: [], acquisition: [] };
  const add = (list, deck) => { for (const k of list || []) { CARDS[k.id] = { ...k, deck }; DECK_IDS[deck].push(k.id); } };
  add(c.COURRIER, 'courrier'); add(c.EVENEMENTS, 'evenement'); add(c.ACQUISITIONS, 'acquisition');
}
export function cardById(id) { if (!CARDS) setCards(); return CARDS[id] || null; }
const card = cardById;
const isIns = (c) => !!c && (c.kind === 'assurance_sante' || c.kind === 'assurance_auto');

// ─── Utilitaires ────────────────────────────────────────────────────────────
const clone = (x) => (typeof structuredClone === 'function' ? structuredClone(x) : JSON.parse(JSON.stringify(x)));
const euro = (n) => `${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} €`;
const die = (rng) => 1 + Math.min(5, Math.floor(rng() * 6));
const isInt = (n) => Number.isInteger(n);
function shuffle(arr, rng) {
  for (let i = arr.length - 1; i > 0; i--) { const j = Math.min(i, Math.floor(rng() * (i + 1))); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
}
const P = (s, id) => s.players.find((p) => p.id === id);
const nameOf = (s, id) => (P(s, id) ? P(s, id).name : id);
function log(s, ev, text) {
  s.seq = (s.seq || 0) + 1;
  s.log.push({ t: s.seq, text });
  if (s.log.length > 300) s.log.splice(0, s.log.length - 300);
  ev.push({ t: 'log', text });
}
export function capitalOf(p) { return p.cash + p.savings - R.LOAN_TRANCHE * p.loans; }

// Transfert élémentaire (from/to : 'bank' | 'cagnotte' | pid) ; le payeur doit avoir
// les fonds (sinon utiliser pay()).
function transfer(s, ev, from, to, amount, reason) {
  if (amount <= 0) return;
  if (from === 'bank') s.bankNet += amount; else if (from === 'cagnotte') s.cagnotte -= amount; else P(s, from).cash -= amount;
  if (to === 'bank') s.bankNet -= amount; else if (to === 'cagnotte') s.cagnotte += amount; else P(s, to).cash += amount;
  const isP = (x) => x !== 'bank' && x !== 'cagnotte';
  if (isP(from)) ev.push({ t: 'money', p: from, delta: -amount, reason, from, to });
  if (isP(to)) ev.push({ t: 'money', p: to, delta: amount, reason, from, to });
}
function takeLoan(s, ev, pid, tranches, auto) {
  const p = P(s, pid);
  p.loans += tranches; p.loansNew += tranches;
  ev.push({ t: 'loan', p: pid, tranches, auto: !!auto });
  transfer(s, ev, 'bank', pid, tranches * R.LOAN_TRANCHE, auto ? 'Prêt automatique' : 'Prêt');
  log(s, ev, `${p.name} emprunte ${euro(tranches * R.LOAN_TRANCHE)}${auto ? ' (prêt automatique)' : ''}.`);
}
// Paiement obligatoire : prêt automatique du nombre minimal de tranches si besoin.
function pay(s, ev, pid, to, amount, reason) {
  if (amount <= 0) return;
  const p = P(s, pid);
  if (p.cash < amount) takeLoan(s, ev, pid, Math.ceil((amount - p.cash) / R.LOAN_TRANCHE), true);
  transfer(s, ev, pid, to, amount, reason);
}
function drawCard(s, ev, deck, rng) {
  const d = s.decks[deck];
  if (!d.draw.length) {
    if (!d.discard.length) return null;
    d.draw = shuffle(d.discard.splice(0), rng);
    ev.push({ t: 'reshuffle', deck });
    log(s, ev, 'Talon remélangé : nouvelle pioche.');
  }
  return d.draw.shift();
}
const toDiscard = (s, deck, id) => s.decks[deck].discard.push(id);

// ─── Création / lobby ───────────────────────────────────────────────────────
export function createGame({ months = 2, cards } = {}) {
  setCards(cards);
  return {
    phase: 'lobby', months: Math.max(1, Math.min(12, (months | 0) || 2)), turn: 0, round: 1,
    players: [],
    decks: { courrier: { draw: [], discard: [] }, evenement: { draw: [], discard: [] }, acquisition: { draw: [], discard: [] } },
    cagnotte: 0, pending: null, queue: [], insQueue: [], lastRoll: null, log: [], seq: 0, ranking: null, bankNet: 0,
  };
}
export function addPlayer(state, { id, name }) {
  if (state.phase !== 'lobby' || state.players.length >= R.MAX_PLAYERS || state.players.some((p) => p.id === id)) return state;
  const s = clone(state);
  const used = new Set(s.players.map((p) => p.color));
  const color = PLAYER_COLORS.find((c) => !used.has(c)) || PLAYER_COLORS[s.players.length % PLAYER_COLORS.length];
  s.players.push({ id, name: String(name || 'Joueur').slice(0, 24), color, pos: 0, cash: 0, savings: 0, loans: 0, loansNew: 0,
    mail: [], acq: [], ins: [], monthsDone: 0, finished: false });
  return s;
}
export function removePlayer(state, id) {
  if (state.phase !== 'lobby') return state;
  const s = clone(state);
  s.players = s.players.filter((p) => p.id !== id);
  return s;
}
export function startGame(state, rng = Math.random) {
  if (state.phase !== 'lobby') return { state, events: [], error: 'La partie a déjà commencé.' };
  if (state.players.length < 2) return { state, events: [], error: 'Il faut au moins 2 joueurs pour lancer la partie.' };
  if (!CARDS) setCards();
  const s = clone(state); const ev = [];
  s.phase = 'playing';
  for (const deck of ['courrier', 'evenement', 'acquisition']) s.decks[deck] = { draw: shuffle([...DECK_IDS[deck]], rng), discard: [] };
  for (const p of s.players) transfer(s, ev, 'bank', p.id, R.START_CASH, 'Mise de départ');
  s.turn = 0; s.round = 1;
  log(s, ev, `La partie commence (${s.months} mois). ${s.players[0].name} commence.`);
  s.pending = { kind: 'roll', player: s.players[0].id };
  ev.push({ t: 'turn', p: s.players[0].id });
  return { state: s, events: ev };
}

// ─── Déplacements / cases ───────────────────────────────────────────────────
function moveTo(s, ev, pid, to, { back = false, jump = false } = {}) {
  const p = P(s, pid); const from = p.pos;
  const steps = [];
  if (back || jump) steps.push(to); else for (let i = from + 1; i <= to; i++) steps.push(i);
  p.pos = to;
  ev.push(back ? { t: 'move', p: pid, from, to, steps, back: true } : { t: 'move', p: pid, from, to, steps });
}
function orderFrom(s, pid) {
  const i = s.players.findIndex((p) => p.id === pid);
  return [...s.players.slice(i), ...s.players.slice(0, i)];
}
function resolveCase(s, ev, pid, rng) {
  const p = P(s, pid); const sq = BOARD[p.pos];
  switch (sq.type) {
    case 'depart': case 'dimanche': log(s, ev, `${p.name} : ${sq.label}, rien à faire.`); break;
    case 'notifs': {
      let n = 0;
      for (let i = 0; i < sq.n; i++) {
        const id = drawCard(s, ev, 'courrier', rng);
        if (!id) { log(s, ev, 'Plus aucune notif disponible dans la pioche.'); break; }
        n++;
        const c = card(id);
        ev.push({ t: 'card', p: pid, deck: 'courrier', card: id, info: c, action: 'draw' });
        if (isIns(c)) s.insQueue.push({ player: pid, card: id }); else p.mail.push(id);
      }
      log(s, ev, `${p.name} reçoit ${n} notif${n > 1 ? 's' : ''}.`);
      break;
    }
    case 'acquisition': {
      const id = drawCard(s, ev, 'acquisition', rng);
      if (!id) { log(s, ev, 'Plus aucun bon plan disponible.'); break; }
      ev.push({ t: 'card', p: pid, deck: 'acquisition', card: id, info: card(id), action: 'draw' });
      s.pending = { kind: 'acquisition', player: pid, card: id };
      break;
    }
    case 'vendez':
      if (p.acq.length) s.pending = { kind: 'sell', player: pid };
      else log(s, ev, `${p.name} n'a rien à revendre.`);
      break;
    case 'news': {
      const id = drawCard(s, ev, 'evenement', rng);
      if (!id) break;
      const c = card(id);
      ev.push({ t: 'card', p: pid, deck: 'evenement', card: id, info: c, action: 'draw' });
      if (c.kind === 'cotisez') pay(s, ev, pid, 'cagnotte', c.amount, `Cagnotte : ${c.title}`);
      else transfer(s, ev, 'bank', pid, c.amount, c.title);
      toDiscard(s, 'evenement', id);
      ev.push({ t: 'card', p: pid, deck: 'evenement', card: id, info: c, action: 'discard' });
      log(s, ev, `${p.name} — ${c.title} (${c.kind === 'cotisez' ? '−' : '+'}${euro(c.amount)}).`);
      break;
    }
    case 'loterie':
      s.pending = { kind: 'lottery', lander: pid, entries: {}, waiting: orderFrom(s, pid).map((x) => x.id) };
      log(s, ev, `Loto lancé par ${p.name} : ${euro(R.LOTTERY_BANK)} en jeu, mise ${euro(R.LOTTERY_BET)}.`);
      break;
    case 'anniversaire':
      log(s, ev, `C'est l'anniv de ${p.name} ! Chacun lui donne ${euro(R.BIRTHDAY)}.`);
      for (const o of orderFrom(s, pid)) if (o.id !== pid) pay(s, ev, o.id, pid, R.BIRTHDAY, `Anniv de ${p.name}`);
      break;
    case 'caisse':
      log(s, ev, `${sq.label} : chaque joueur en jeu verse ${euro(R.CAISSE)} à la cagnotte.`);
      for (const o of orderFrom(s, pid)) if (!o.finished) pay(s, ev, o.id, 'cagnotte', R.CAISSE, sq.label);
      break;
    case 'heure':
      log(s, ev, "Changement d'heure : tout le monde recule d'une case !");
      for (const o of orderFrom(s, pid)) if (!o.finished) s.queue.push({ kind: 'heure', player: o.id });
      break;
    case 'paye': startPayday(s, ev, pid); break;
    default: break;
  }
}
function processHeure(s, ev, pid, rng) {
  const p = P(s, pid);
  if (p.finished) return;
  if (p.pos === 0) {
    moveTo(s, ev, pid, PAYDAY_POS, { back: true });
    transfer(s, ev, 'bank', pid, R.HEURE_FROM_DEPART_GIFT, "Changement d'heure : cadeau");
    log(s, ev, `${p.name} recule de DÉPART au 31 et touche ${euro(R.HEURE_FROM_DEPART_GIFT)}, puis revient à DÉPART.`);
    moveTo(s, ev, pid, 0, { jump: true });
    return;
  }
  let to = p.pos - 1;
  if (to === HEURE_POS) to = HEURE_REDIRECT_POS;
  moveTo(s, ev, pid, to, { back: true });
  resolveCase(s, ev, pid, rng);
}

// Fait avancer le jeu tant qu'aucune décision n'est attendue.
function advance(s, ev, rng) {
  for (let guard = 0; guard < 1000; guard++) {
    if (s.pending) return;
    if (s.insQueue.length) { const x = s.insQueue[0]; s.pending = { kind: 'insurance', player: x.player, card: x.card }; return; }
    if (s.queue.length) { processHeure(s, ev, s.queue.shift().player, rng); continue; }
    endTurn(s, ev);
    return;
  }
  throw new Error('advance : boucle infinie');
}
function endTurn(s, ev) {
  const n = s.players.length;
  for (let k = 1; k <= n; k++) {
    const idx = (s.turn + k) % n;
    if (!s.players[idx].finished) {
      if (idx <= s.turn) s.round++;
      s.turn = idx;
      s.pending = { kind: 'roll', player: s.players[idx].id };
      ev.push({ t: 'turn', p: s.players[idx].id });
      return;
    }
  }
  s.phase = 'ended'; s.pending = null;
  const list = s.players.map((p) => ({ p: p.id, name: p.name, capital: capitalOf(p) })).sort((a, b) => b.capital - a.capital);
  list.forEach((x, i) => { x.rank = i > 0 && x.capital === list[i - 1].capital ? list[i - 1].rank : i + 1; });
  s.ranking = list;
  ev.push({ t: 'gameOver', ranking: list });
  log(s, ev, `Fin de la partie ! ${list[0].name} gagne avec ${euro(list[0].capital)} de capital.`);
}

// ─── Jour de paye ───────────────────────────────────────────────────────────
export function billsPreview(state, pid) {
  const p = P(state, pid); if (!p) return [];
  const sante = (p.ins || []).some((id) => card(id) && card(id).kind === 'assurance_sante');
  const auto = (p.ins || []).some((id) => card(id) && card(id).kind === 'assurance_auto');
  const bills = [];
  for (const c of p.mail.map(card).filter(Boolean)) {
    if (c.kind === 'facture' || c.kind === 'vacances') bills.push({ card: c.id, label: c.title, amount: c.amount, covered: false });
    else if (c.kind === 'medecin') bills.push({ card: c.id, label: c.title, amount: c.amount, covered: sante });
    else if (c.kind === 'garage') bills.push({ card: c.id, label: c.title, amount: c.amount, covered: auto });
  }
  return bills;
}
function startPayday(s, ev, pid) {
  const p = P(s, pid); const lines = [];
  log(s, ev, `${p.name} arrive au JOUR DE PAYE !`);
  transfer(s, ev, 'bank', pid, R.SALARY, 'Salaire'); lines.push({ label: 'Salaire', delta: R.SALARY });
  const intr = Math.floor(p.savings / R.SAVINGS_STEP) * R.SAVINGS_RATE_PER_STEP;
  if (intr > 0) { transfer(s, ev, 'bank', pid, intr, 'Intérêts épargne'); lines.push({ label: 'Intérêts épargne', delta: intr }); }
  const li = Math.round((p.loans - p.loansNew) * R.LOAN_TRANCHE * R.LOAN_INTEREST);
  if (li > 0) { pay(s, ev, pid, 'bank', li, 'Intérêts du prêt'); lines.push({ label: 'Intérêts du prêt', delta: -li }); }
  ev.push({ t: 'payday', p: pid, stage: 'arrival', lines: clone(lines) });
  s.pending = { kind: 'payday', player: pid, step: 'decide', bills: billsPreview(s, pid), lines };
}
const bankPrice = (c) => Math.floor((c.cost != null ? c.cost : c.amount) / 2); // REVIEW: moitié exacte du prix d'achat
// REVIEW: règle officielle — vente/enchères seulement si le joueur ne parvient pas à rembourser toutes ses dettes au 31
export function inDebt(state, pid) {
  const p = P(state, pid); if (!p) return false;
  const due = billsPreview(state, pid).filter((b) => !b.covered).reduce((a, b) => a + b.amount, 0);
  return p.cash < due + p.loans * R.LOAN_TRANCHE;
}
function sellable(p, id) { return p.acq.includes(id) ? 'acq' : p.ins.includes(id) ? 'ins' : null; }
function removeOwned(p, id) {
  const w = sellable(p, id);
  if (w) p[w].splice(p[w].indexOf(id), 1);
  return w;
}
const deckOf = (w) => (w === 'acq' ? 'acquisition' : 'courrier');
function finishPayday(s, ev, pid) {
  const p = P(s, pid); const pd = s.pending; const lines = pd.lines;
  const bills = billsPreview(s, pid);
  const due = bills.filter((b) => !b.covered).reduce((a, b) => a + b.amount, 0);
  for (const b of bills) lines.push({ label: b.covered ? `${b.label} (couvert par l'assurance)` : b.label, delta: b.covered ? 0 : -b.amount });
  if (due > 0) pay(s, ev, pid, 'bank', due, 'Factures du mois');
  for (const id of p.mail) { toDiscard(s, 'courrier', id); ev.push({ t: 'card', p: pid, deck: 'courrier', card: id, info: card(id), action: 'discard' }); }
  p.mail = []; p.loansNew = 0; p.monthsDone++;
  s.pending = null;
  ev.push({ t: 'payday', p: pid, stage: 'done', lines });
  if (p.monthsDone >= s.months) {
    for (const w of ['acq', 'ins']) {
      for (const id of p[w]) { toDiscard(s, deckOf(w), id); ev.push({ t: 'card', p: pid, deck: deckOf(w), card: id, info: card(id), action: 'discard' }); }
      p[w] = [];
    }
    p.finished = true;
    ev.push({ t: 'finished', p: pid });
    log(s, ev, `${p.name} a terminé ses ${s.months} mois (capital ${euro(capitalOf(p))}).`);
  } else {
    moveTo(s, ev, pid, 0, { jump: true });
    log(s, ev, `${p.name} repart pour un nouveau mois.`);
  }
}

// ─── Commission ─────────────────────────────────────────────────────────────
function runCommission(s, ev, amount, rng) {
  let cands = s.players.map((p) => p.id); const rolls = []; let round = 1;
  for (;;) {
    let best = 0; const vals = {};
    for (const id of cands) {
      const v = die(rng); vals[id] = v; rolls.push({ p: id, value: v, round });
      ev.push({ t: 'roll', p: id, value: v, why: 'commission' });
      if (v > best) best = v;
    }
    cands = cands.filter((id) => vals[id] === best);
    if (cands.length === 1) break;
    round++;
  }
  const winner = cands[0];
  ev.push({ t: 'commission', rolls, winner, amount });
  transfer(s, ev, 'bank', winner, amount, 'Commission');
  log(s, ev, `${nameOf(s, winner)} remporte la commission de ${euro(amount)}.`);
}

// ─── legal / waitingFor ─────────────────────────────────────────────────────
const minBid = (pd) => (pd.best ? pd.best.amount + 50 : 50);
export function waitingFor(state) {
  const pd = state.pending; if (!pd || state.phase !== 'playing') return [];
  if (pd.kind === 'lottery') return pd.waiting.length ? [...pd.waiting] : [pd.lander];
  if (pd.kind === 'auction') return [pd.seller];
  return [pd.player];
}
export function legal(state, pid) {
  const out = [];
  if (state.phase !== 'playing') return out;
  const p = P(state, pid); if (!p) return out;
  const pd = state.pending;
  if (pd) {
    switch (pd.kind) {
      case 'roll': if (pd.player === pid) out.push('roll'); break;
      case 'acquisition': if (pd.player === pid) out.push('buy', 'pass'); break;
      case 'insurance': if (pd.player === pid) out.push('keepInsurance', 'dropInsurance'); break;
      case 'sell': if (pd.player === pid) { if (p.acq.length) out.push('sell'); out.push('sellNone'); } break;
      case 'lottery':
        if (pd.waiting.includes(pid)) out.push('lotteryJoin', 'lotteryPass');
        else if (!pd.waiting.length && pd.lander === pid) out.push('lotteryDraw');
        break;
      case 'payday':
        if (pd.player === pid) {
          if (p.loans > 0 && p.cash >= R.LOAN_TRANCHE) out.push('repay');
          if (p.acq.length + p.ins.length && inDebt(state, pid)) {
            out.push('sellToBank');
            if (state.players.some((o) => o.id !== pid && !o.finished)) out.push('auctionStart');
          }
          out.push('paydayDone');
        }
        break;
      case 'auction':
        if (pd.seller === pid) out.push('auctionClose', 'auctionCancel');
        else if (!p.finished && p.cash >= minBid(pd)) out.push('bid');
        break;
      default: break;
    }
  }
  if (!p.finished && p.pos <= R.SAVINGS_LAST_POS && p.cash > 0) out.push('deposit');
  if (p.savings > 0 && p.savings + p.cash >= R.WITHDRAW_FEE) out.push('withdraw');
  out.push('loan');
  if (p.cash > 0 && p.mail.some((id) => card(id) && card(id).kind === 'besoin')) out.push('useBesoin');
  return out;
}

// ─── applyAction ────────────────────────────────────────────────────────────
export function applyAction(state, action, rng = Math.random) {
  const fail = (error) => ({ state, events: [], error });
  if (!action || typeof action.type !== 'string') return fail('Action invalide.');
  if (state.phase !== 'playing') return fail("La partie n'est pas en cours.");
  if (!P(state, action.player)) return fail('Joueur inconnu.');
  if (!CARDS) setCards();
  const s = clone(state); const ev = [];
  const pid = action.player; const p = P(s, pid); const pd = s.pending;
  const mine = (kind) => pd && pd.kind === kind && pd.player === pid;
  const ok = () => ({ state: s, events: ev });
  const done = () => { s.pending = null; advance(s, ev, rng); return ok(); };

  switch (action.type) {
    // ── Banque (toujours permis) ──
    case 'deposit': {
      const a = action.amount;
      if (p.finished) return fail('Tu as terminé la partie : plus de dépôt possible.');
      if (p.pos > R.SAVINGS_LAST_POS) return fail('Dépôt impossible à partir de la case 23 (attends le prochain mois).');
      if (!isInt(a) || a <= 0) return fail('Montant de dépôt invalide.');
      if (a > p.cash) return fail("Tu n'as pas assez de cash pour ce dépôt.");
      p.cash -= a; p.savings += a;
      ev.push({ t: 'savings', p: pid, delta: a, fee: 0 });
      log(s, ev, `${p.name} épargne ${euro(a)}.`);
      return ok();
    }
    case 'withdraw': {
      const a = action.amount;
      if (!isInt(a) || a <= 0) return fail('Montant de retrait invalide.');
      if (a > p.savings) return fail("Ton épargne ne contient pas autant d'argent.");
      if (p.cash + a < R.WITHDRAW_FEE) return fail(`Il faut pouvoir payer les ${euro(R.WITHDRAW_FEE)} de frais de retrait.`);
      p.savings -= a; p.cash += a;
      ev.push({ t: 'savings', p: pid, delta: -a, fee: R.WITHDRAW_FEE });
      transfer(s, ev, pid, 'bank', R.WITHDRAW_FEE, 'Frais de retrait');
      log(s, ev, `${p.name} retire ${euro(a)} de son épargne (frais ${euro(R.WITHDRAW_FEE)}).`);
      return ok();
    }
    case 'loan': {
      const n = action.tranches == null ? 1 : action.tranches;
      if (!isInt(n) || n < 1 || n > 20) return fail('Nombre de tranches de prêt invalide (1 à 20).');
      takeLoan(s, ev, pid, n, false);
      return ok();
    }
    case 'useBesoin': {
      const id = action.card; const bet = action.bet; const c = card(id);
      if (!p.mail.includes(id) || !c || c.kind !== 'besoin') return fail("Tu n'as pas cette carte « Besoin d'argent ? ».");
      if (!isInt(bet) || bet < 1 || bet > R.BESOIN_MAX_BET) return fail(`La mise doit être comprise entre 1 et ${R.BESOIN_MAX_BET} €.`);
      if (bet > p.cash) return fail("Tu n'as pas assez de cash pour cette mise.");
      const v = die(rng);
      s.lastRoll = { p: pid, value: v, why: 'besoin' };
      ev.push({ t: 'roll', p: pid, value: v, why: 'besoin' });
      p.mail.splice(p.mail.indexOf(id), 1); toDiscard(s, 'courrier', id);
      ev.push({ t: 'card', p: pid, deck: 'courrier', card: id, info: c, action: 'discard' });
      if (v >= 5) {
        transfer(s, ev, 'bank', pid, bet * R.BESOIN_MULT, "Besoin d'argent : gagné");
        log(s, ev, `${p.name} fait ${v} : la banque lui verse ${euro(bet * R.BESOIN_MULT)} !`);
      } else {
        transfer(s, ev, pid, 'cagnotte', bet, "Besoin d'argent : perdu");
        log(s, ev, `${p.name} fait ${v} : sa mise de ${euro(bet)} part dans la cagnotte.`);
      }
      return ok();
    }

    // ── Tour ──
    case 'roll': {
      if (!mine('roll')) return fail("Ce n'est pas à toi de lancer le dé.");
      const v = die(rng);
      s.lastRoll = { p: pid, value: v, why: 'move' };
      ev.push({ t: 'roll', p: pid, value: v, why: 'move' });
      s.pending = null;
      if (v === 6 && s.cagnotte > 0) {
        const amt = s.cagnotte;
        transfer(s, ev, 'cagnotte', pid, amt, 'Cagnotte raflée');
        ev.push({ t: 'jackpot', p: pid, amount: amt });
        log(s, ev, `6 ! ${p.name} rafle la cagnotte : ${euro(amt)} !`);
      }
      const to = Math.min(p.pos + v, PAYDAY_POS); // STOP au Jour de paye
      moveTo(s, ev, pid, to);
      resolveCase(s, ev, pid, rng);
      advance(s, ev, rng);
      return ok();
    }
    case 'buy': {
      if (!mine('acquisition')) return fail('Aucun bon plan à acheter pour toi.');
      const c = card(pd.card);
      if (p.cash < c.cost) return fail(`Il te manque ${euro(c.cost - p.cash)} : retire de l'épargne ou emprunte avant d'acheter.`);
      transfer(s, ev, pid, 'bank', c.cost, `Achat : ${c.title}`);
      p.acq.push(pd.card);
      ev.push({ t: 'card', p: pid, deck: 'acquisition', card: pd.card, info: c, action: 'buy' });
      log(s, ev, `${p.name} achète « ${c.title} » pour ${euro(c.cost)}.`);
      return done();
    }
    case 'pass': {
      if (!mine('acquisition')) return fail('Aucun bon plan en attente pour toi.');
      toDiscard(s, 'acquisition', pd.card);
      ev.push({ t: 'card', p: pid, deck: 'acquisition', card: pd.card, info: card(pd.card), action: 'discard' });
      log(s, ev, `${p.name} laisse passer « ${card(pd.card).title} ».`);
      return done();
    }
    case 'keepInsurance': case 'dropInsurance': {
      if (!mine('insurance')) return fail('Aucune assurance en attente pour toi.');
      const c = card(pd.card);
      s.insQueue.shift();
      if (action.type === 'keepInsurance') {
        pay(s, ev, pid, 'bank', c.amount, `Prime : ${c.title}`);
        p.ins.push(pd.card);
        ev.push({ t: 'card', p: pid, deck: 'courrier', card: pd.card, info: c, action: 'keep' });
        log(s, ev, `${p.name} souscrit « ${c.title} » (${euro(c.amount)}).`);
      } else {
        toDiscard(s, 'courrier', pd.card);
        ev.push({ t: 'card', p: pid, deck: 'courrier', card: pd.card, info: c, action: 'discard' });
        log(s, ev, `${p.name} refuse « ${c.title} ».`);
      }
      return done();
    }
    case 'sell': {
      if (!mine('sell')) return fail("Ce n'est pas le moment de revendre.");
      const id = action.card;
      if (!p.acq.includes(id)) return fail('Tu ne possèdes pas cette acquisition.');
      const c = card(id);
      p.acq.splice(p.acq.indexOf(id), 1); toDiscard(s, 'acquisition', id);
      ev.push({ t: 'card', p: pid, deck: 'acquisition', card: id, info: c, action: 'sell' });
      transfer(s, ev, 'bank', pid, c.value, `Revente : ${c.title}`);
      log(s, ev, `${p.name} revend « ${c.title} » ${euro(c.value)}.`);
      s.pending = null;
      runCommission(s, ev, c.commission, rng);
      return done();
    }
    case 'sellNone': {
      if (!mine('sell')) return fail("Ce n'est pas le moment de revendre.");
      log(s, ev, `${p.name} ne vend rien.`);
      return done();
    }

    // ── Loterie ──
    case 'lotteryJoin': {
      if (!pd || pd.kind !== 'lottery' || !pd.waiting.includes(pid)) return fail('Tu ne peux pas miser au loto maintenant.');
      const n = action.number;
      if (!isInt(n) || n < 1 || n > 6) return fail('Choisis un chiffre entre 1 et 6.');
      if (Object.values(pd.entries).includes(n)) return fail('Ce chiffre est déjà pris par un autre joueur.');
      if (p.cash < R.LOTTERY_BET) return fail(`Il faut ${euro(R.LOTTERY_BET)} de cash pour miser : retire ou emprunte d'abord.`);
      pd.entries[pid] = n; pd.waiting = pd.waiting.filter((x) => x !== pid);
      log(s, ev, `${p.name} mise ${euro(R.LOTTERY_BET)} sur le ${n}.`);
      return ok();
    }
    case 'lotteryPass': {
      if (!pd || pd.kind !== 'lottery' || !pd.waiting.includes(pid)) return fail("Tu n'as pas à répondre au loto.");
      pd.waiting = pd.waiting.filter((x) => x !== pid);
      log(s, ev, `${p.name} ne joue pas au loto.`);
      if (!pd.waiting.length && !Object.keys(pd.entries).length) {
        ev.push({ t: 'lottery', rolls: [], winner: null, amount: 0, cancelled: true, entries: {} });
        log(s, ev, "Personne ne mise : pas de loto, la banque reprend ses 1 000 €.");
        return done();
      }
      return ok();
    }
    case 'lotteryDraw': {
      if (!pd || pd.kind !== 'lottery' || pd.waiting.length || pd.lander !== pid) return fail("Ce n'est pas à toi de tirer le loto.");
      const byNum = {}; for (const [id, n] of Object.entries(pd.entries)) byNum[n] = id;
      const rolls = []; let winner = null;
      while (!winner) { const v = die(rng); rolls.push(v); ev.push({ t: 'roll', p: pid, value: v, why: 'lottery' }); winner = byNum[v] || null; }
      s.lastRoll = { p: pid, value: rolls[rolls.length - 1], why: 'lottery' };
      const ids = Object.keys(pd.entries);
      const amount = R.LOTTERY_BANK + R.LOTTERY_BET * ids.length;
      ev.push({ t: 'lottery', rolls, winner, amount, entries: clone(pd.entries) });
      transfer(s, ev, 'bank', winner, R.LOTTERY_BANK, 'Loto : lot de la banque');
      for (const id of ids) if (id !== winner) pay(s, ev, id, winner, R.LOTTERY_BET, 'Loto : mise');
      log(s, ev, `Le ${rolls[rolls.length - 1]} sort : ${nameOf(s, winner)} gagne ${euro(amount)} au loto !`);
      return done();
    }

    // ── Jour de paye ──
    case 'repay': {
      if (!mine('payday')) return fail("On ne rembourse ses prêts que pendant son Jour de paye.");
      const n = action.tranches;
      if (!isInt(n) || n < 1) return fail('Nombre de tranches invalide.');
      if (n > p.loans) return fail(`Tu n'as que ${p.loans} tranche(s) de prêt.`);
      if (p.cash < n * R.LOAN_TRANCHE) return fail(`Il faut ${euro(n * R.LOAN_TRANCHE)} de cash pour rembourser ${n} tranche(s).`);
      transfer(s, ev, pid, 'bank', n * R.LOAN_TRANCHE, 'Remboursement de prêt');
      p.loans -= n; p.loansNew = Math.min(p.loansNew, p.loans);
      ev.push({ t: 'repay', p: pid, tranches: n });
      pd.lines.push({ label: `Remboursement (${n} tranche${n > 1 ? 's' : ''})`, delta: -n * R.LOAN_TRANCHE });
      log(s, ev, `${p.name} rembourse ${euro(n * R.LOAN_TRANCHE)} de prêt.`);
      return ok();
    }
    case 'sellToBank': {
      if (!mine('payday')) return fail('Vente à la banque possible uniquement pendant ton Jour de paye.');
      if (!inDebt(s, pid)) return fail('Revente possible seulement si tu ne peux pas rembourser toutes tes dettes (factures + prêts).');
      const id = action.card; const w = removeOwned(p, id);
      if (!w) return fail('Tu ne peux pas vendre cette carte.');
      const c = card(id); const price = bankPrice(c);
      toDiscard(s, deckOf(w), id);
      ev.push({ t: 'card', p: pid, deck: deckOf(w), card: id, info: c, action: 'bank' });
      transfer(s, ev, 'bank', pid, price, `Vente banque : ${c.title}`);
      pd.lines.push({ label: `Vente à la banque : ${c.title}`, delta: price });
      pd.bills = billsPreview(s, pid);
      log(s, ev, `${p.name} vend « ${c.title} » à la banque pour ${euro(price)} (moitié prix).`);
      return ok();
    }
    case 'auctionStart': {
      if (!mine('payday')) return fail('Enchères possibles uniquement pendant ton Jour de paye.');
      if (!inDebt(s, pid)) return fail('Enchères possibles seulement si tu ne peux pas rembourser toutes tes dettes (factures + prêts).');
      const id = action.card;
      if (!sellable(p, id)) return fail('Tu ne peux pas mettre cette carte aux enchères.');
      if (!s.players.some((o) => o.id !== pid && !o.finished)) return fail('Personne ne peut enchérir.');
      s.pending = { kind: 'auction', seller: pid, card: id, best: null, resume: pd };
      ev.push({ t: 'auction', seller: pid, card: id, info: card(id), best: null });
      log(s, ev, `${p.name} met « ${card(id).title} » aux enchères (départ ${euro(50)}).`);
      return ok();
    }
    case 'bid': {
      if (!pd || pd.kind !== 'auction') return fail('Aucune enchère en cours.');
      if (pd.seller === pid) return fail('Tu ne peux pas enchérir sur ta propre vente.');
      if (p.finished) return fail('Tu as terminé la partie : tu ne peux plus enchérir.');
      const a = action.amount;
      if (!isInt(a) || a < minBid(pd)) return fail(`Enchère minimum : ${euro(minBid(pd))}.`);
      if (a > p.cash) return fail("Tu n'as pas assez de cash pour cette enchère.");
      pd.best = { player: pid, amount: a };
      ev.push({ t: 'auction', seller: pd.seller, card: pd.card, info: card(pd.card), best: clone(pd.best) });
      log(s, ev, `${p.name} enchérit ${euro(a)}.`);
      return ok();
    }
    case 'auctionClose': case 'auctionCancel': {
      if (!pd || pd.kind !== 'auction' || pd.seller !== pid) return fail("Tu n'as pas d'enchère à clôturer.");
      const id = pd.card; const c = card(id); const back = pd.resume;
      if (action.type === 'auctionClose' && pd.best) {
        const buyer = P(s, pd.best.player); const w = removeOwned(p, id);
        pay(s, ev, buyer.id, pid, pd.best.amount, `Enchère : ${c.title}`);
        buyer[w].push(id);
        ev.push({ t: 'card', p: buyer.id, deck: c.deck, card: id, info: c, action: 'auction' });
        ev.push({ t: 'auctionEnd', seller: pid, card: id, winner: buyer.id, amount: pd.best.amount });
        back.lines.push({ label: `Enchère : ${c.title}`, delta: pd.best.amount });
        log(s, ev, `Adjugé ! « ${c.title} » part chez ${buyer.name} pour ${euro(pd.best.amount)}.`);
      } else {
        ev.push({ t: 'auctionEnd', seller: pid, card: id, winner: null, amount: 0 });
        log(s, ev, `Pas d'acheteur pour « ${c.title} ».`);
      }
      back.bills = billsPreview(s, pid);
      s.pending = back;
      return ok();
    }
    case 'paydayDone': {
      if (!mine('payday')) return fail("Ce n'est pas ton Jour de paye.");
      finishPayday(s, ev, pid);
      advance(s, ev, rng);
      return ok();
    }
    default: return fail(`Action inconnue : ${action.type}.`);
  }
}
