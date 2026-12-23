// Bot simple : renvoie une action légale raisonnable pour `pid`, ou null.
// Sert aux tests (simulations) et peut remplir une table.
import { legal, cardById } from './engine.js';
import { RULES_CONST as R } from './data.js';

const pick = (arr, rng) => arr[Math.floor(rng() * arr.length) % arr.length];

// opts.optional (défaut true) : autorise des actions facultatives (dépôt, besoin, enchère…).
export function botAction(state, pid, rng = Math.random, opts = {}) {
  const optional = opts.optional !== false;
  const L = legal(state, pid);
  if (!L.length) return null;
  const p = state.players.find((x) => x.id === pid);
  const pd = state.pending;
  const A = (type, extra = {}) => ({ type, player: pid, ...extra });

  // Facultatif : carte « Besoin d'argent ? » de temps en temps
  if (optional && L.includes('useBesoin') && rng() < 0.15) {
    const id = p.mail.find((c) => cardById(c).kind === 'besoin');
    return A('useBesoin', { card: id, bet: Math.max(1, Math.min(R.BESOIN_MAX_BET, p.cash, 10 * (1 + Math.floor(rng() * 29)))) });
  }

  if (L.includes('roll')) {
    if (optional && L.includes('deposit') && p.cash > 2500 && rng() < 0.3) return A('deposit', { amount: Math.floor((p.cash - 1500) / 100) * 100 || 100 });
    return A('roll');
  }
  if (L.includes('buy')) {
    const c = cardById(pd.card);
    if (p.cash >= c.cost && rng() < 0.7) return A('buy');
    if (p.cash < c.cost && rng() < 0.2) {
      if (L.includes('withdraw') && p.savings + p.cash - R.WITHDRAW_FEE >= c.cost) return A('withdraw', { amount: p.savings });
      return A('loan', { tranches: Math.ceil((c.cost - p.cash) / R.LOAN_TRANCHE) });
    }
    return A('pass');
  }
  if (L.includes('keepInsurance')) {
    const c = cardById(pd.card);
    const has = p.ins.some((id) => cardById(id).kind === c.kind);
    return A(!has && rng() < 0.6 ? 'keepInsurance' : 'dropInsurance');
  }
  if (L.includes('sellNone')) {
    if (L.includes('sell') && rng() < 0.8) return A('sell', { card: pick(p.acq, rng) });
    return A('sellNone');
  }
  if (L.includes('lotteryJoin')) {
    const taken = new Set(Object.values(pd.entries));
    const free = [1, 2, 3, 4, 5, 6].filter((n) => !taken.has(n));
    if (free.length && p.cash >= R.LOTTERY_BET && rng() < 0.6) return A('lotteryJoin', { number: pick(free, rng) });
    return A('lotteryPass');
  }
  if (L.includes('lotteryDraw')) return A('lotteryDraw');
  if (L.includes('paydayDone')) {
    if (L.includes('repay')) return A('repay', { tranches: Math.min(p.loans, Math.floor(p.cash / R.LOAN_TRANCHE)) });
    if (p.loans > 0 && (L.includes('sellToBank') || L.includes('auctionStart')) && rng() < 0.4) {
      const all = [...p.acq, ...p.ins];
      if (L.includes('auctionStart') && rng() < 0.5) return A('auctionStart', { card: pick(all, rng) });
      return A('sellToBank', { card: pick(all, rng) });
    }
    return A('paydayDone');
  }
  if (L.includes('auctionClose')) return A('auctionClose');
  if (L.includes('bid')) {
    if (!optional) return null;
    const c = cardById(pd.card);
    const ref = c.value != null ? c.value : c.amount;
    const min = pd.best ? pd.best.amount + 50 : 50;
    if (pd.best && pd.best.player === pid) return null;
    if (min <= ref * 0.6 && min <= p.cash && rng() < 0.5) return A('bid', { amount: min });
    return null;
  }
  return null;
}
