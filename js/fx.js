// Fin de Mois — effets visuels et sonores (agent UI).
// Aucune dépendance. Toutes les durées passent par T() pour pouvoir accélérer (tests) ou réduire.

const LS_MUTE = 'fdm26-muted';
export const FX = {
  speed: 1, // multiplicateur global (0.02 en test rapide)
  pace: 1, // réglage de la partie : Tranquille 1.5 / Normal 1 / Rapide 0.55
  backlog: false, // grosse file d'attente : on presse un peu le pas (jamais de flash)
  reduced: typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches,
  muted: localStorage.getItem(LS_MUTE) === '1',
};
const HIDDEN_RUSH = 0.05, BACKLOG_RUSH = 0.6;
/** Rattrapage : fort seulement si l'onglet est caché (personne ne regarde). */
const rush = () => (document.hidden ? HIDDEN_RUSH : FX.backlog ? BACKLOG_RUSH : 1);
export const T = (ms) => Math.max(0, Math.round(ms * FX.speed * FX.pace * rush()));
export const wait = (ms) => new Promise((r) => setTimeout(r, T(ms)));
export function setSpeed(s) { FX.speed = s; }
const fast = () => FX.speed < 0.2 || document.hidden;
const layer = () => document.getElementById('fx-layer');

/** Attend `ms` ; un clic sur `el` passe la suite, avec une garde contre le double-tap. */
export function holdFor(el, ms, guard = 600) {
  return new Promise((resolve) => {
    const t0 = performance.now();
    const fin = () => { clearTimeout(t); if (el) el.removeEventListener('click', on); resolve(); };
    const on = () => { if (performance.now() - t0 >= T(guard)) fin(); };
    const t = setTimeout(fin, T(ms));
    if (el) el.addEventListener('click', on);
  });
}
/** Animation WAAPI attendue sans risque de blocage (les onglets cachés ne « finissent » pas leurs animations). */
function run(el, frames, opts) {
  const a = el.animate(frames, opts);
  return Promise.race([a.finished.catch(() => {}), new Promise((res) => setTimeout(res, (opts.duration || 0) + 200))]);
}

/* ── format ── */
const NF = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
export const euro = (n) => (n < 0 ? '−' : '') + NF.format(Math.abs(Math.round(n))) + ' €';
export const signed = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + NF.format(Math.abs(Math.round(n))) + ' €';

/* ── sons (WebAudio synthétisé) ── */
let actx = null, master = null;
function ac() {
  if (FX.muted) return null;
  try {
    if (!actx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      actx = new C();
      master = actx.createGain(); master.gain.value = 0.22; master.connect(actx.destination);
    }
    if (actx.state === 'suspended') actx.resume();
    return actx;
  } catch { return null; }
}
['pointerdown', 'keydown'].forEach((ev) => addEventListener(ev, () => { if (!FX.muted) ac(); }, { once: true, passive: true }));
export function setMuted(m) { FX.muted = !!m; localStorage.setItem(LS_MUTE, m ? '1' : '0'); if (!m) ac(); }

function tone(freq, t0, dur, { type = 'sine', vol = 0.6, to = null } = {}) {
  const o = actx.createOscillator(); const g = actx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.02);
}
function noise(t0, dur, { vol = 0.5, freq = 3000, q = 1 } = {}) {
  const len = Math.max(1, Math.floor(actx.sampleRate * dur));
  const buf = actx.createBuffer(1, len, actx.sampleRate); const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const s = actx.createBufferSource(); s.buffer = buf;
  const f = actx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  const g = actx.createGain(); g.gain.value = vol;
  s.connect(f); f.connect(g); g.connect(master); s.start(t0);
}
export function sfx(name) {
  // onglet caché : seuls les sons qui préviennent (à toi, chat) passent
  if (FX.muted || FX.speed < 0.2 || (document.hidden && name !== 'turn' && name !== 'chat')) return;
  const c = ac(); if (!c) return;
  const t = c.currentTime + 0.01;
  switch (name) {
    case 'dice': for (let i = 0; i < 7; i++) noise(t + i * 0.06 + Math.random() * 0.03, 0.04, { vol: 0.9, freq: 1800 + Math.random() * 2500, q: 3 }); break;
    case 'hop': tone(320, t, 0.07, { type: 'triangle', vol: 0.25, to: 560 }); break;
    case 'coin': tone(1318, t, 0.08, { type: 'square', vol: 0.12 }); tone(1975, t + 0.07, 0.25, { type: 'square', vol: 0.1 }); break;
    case 'cash': noise(t, 0.12, { vol: 0.6, freq: 5000, q: 0.7 }); tone(2093, t + 0.1, 0.6, { vol: 0.35 }); tone(2637, t + 0.1, 0.6, { vol: 0.25 }); break;
    case 'pay': tone(440, t, 0.14, { type: 'sawtooth', vol: 0.12, to: 220 }); break;
    case 'notif': tone(880, t, 0.09, { vol: 0.4 }); tone(1320, t + 0.1, 0.16, { vol: 0.4 }); break;
    case 'flip': noise(t, 0.09, { vol: 0.35, freq: 1200, q: 0.8 }); break;
    case 'turn': tone(660, t, 0.1, { type: 'triangle', vol: 0.4 }); tone(990, t + 0.12, 0.18, { type: 'triangle', vol: 0.4 }); break;
    case 'fanfare': [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, t + i * 0.11, i === 5 ? 0.6 : 0.16, { type: 'triangle', vol: 0.45 })); break;
    case 'fail': tone(300, t, 0.35, { type: 'sawtooth', vol: 0.15, to: 120 }); break;
    case 'tick': tone(1600, t, 0.03, { type: 'square', vol: 0.08 }); break;
    case 'chat': tone(1046, t, 0.07, { vol: 0.25 }); break;
  }
}

/* ── utilitaires ── */
function centerOf(el) {
  if (!el) return { x: innerWidth / 2, y: innerHeight / 2 };
  const r = el.getBoundingClientRect();
  if (!r.width && !r.height) return { x: innerWidth / 2, y: innerHeight / 2 };
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}
export function isVisible(el) {
  if (!el || !el.isConnected) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
}
export function pickVisible(...els) { return els.find(isVisible) || null; }

/* ── pop-up d'argent ── */
export function moneyPop(anchor, delta, label = '') {
  const L = layer(); if (!L) return;
  let { x, y } = centerOf(anchor);
  const mx = Math.min(130, innerWidth / 3); x = Math.max(mx, Math.min(innerWidth - mx, x)); y = Math.max(130, Math.min(innerHeight - 20, y)); // assez bas pour ne pas sortir par le haut en montant
  // plusieurs montants au même endroit : on les empile au lieu de les superposer
  const live = [...L.querySelectorAll('.money-pop')].map((e) => ({ x: parseFloat(e.style.left), y: parseFloat(e.style.top) }));
  for (let k = 0; k < 5 && live.some((o) => Math.abs(o.x - x) < 130 && Math.abs(o.y - y) < 58) && y + 62 < innerHeight - 20; k++) y += 62;
  const el = document.createElement('div');
  el.className = 'money-pop ' + (delta >= 0 ? 'gain' : 'loss') + (Math.abs(delta) >= 1000 ? ' big' : '');
  const a = document.createElement('b'); a.textContent = signed(delta); el.appendChild(a);
  if (label) { const s = document.createElement('small'); s.textContent = label; el.appendChild(s); }
  el.style.left = x + 'px'; el.style.top = y + 'px';
  L.appendChild(el);
  const anim = el.animate([
    { transform: 'translate(-50%,-50%) scale(.4)', opacity: 0 },
    { transform: 'translate(-50%,-90%) scale(1.15)', opacity: 1, offset: 0.1 },
    { transform: 'translate(-50%,-110%) scale(1)', opacity: 1, offset: 0.85 },
    { transform: 'translate(-50%,-190%) scale(.9)', opacity: 0 },
  ], { duration: Math.max(500, T(3000)), easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'both' });
  anim.onfinish = () => el.remove();
}

/* ── pièces / billets qui volent ── */
export function flyCoins(fromEl, toEl, amount = 100) {
  const L = layer(); if (!L || FX.reduced || fast()) return;
  const a = centerOf(fromEl), b = centerOf(toEl);
  const n = Math.min(10, 3 + Math.floor(Math.abs(amount) / 400));
  for (let i = 0; i < n; i++) {
    const el = document.createElement('div');
    const bill = Math.abs(amount) >= 500 && i % 2 === 0;
    el.className = bill ? 'fly-bill' : 'fly-coin';
    el.textContent = '€';
    L.appendChild(el);
    const jx = (Math.random() - 0.5) * 50, jy = (Math.random() - 0.5) * 30;
    const mx = (a.x + b.x) / 2 + jx * 2, my = Math.min(a.y, b.y) - 60 - Math.random() * 60;
    const anim = el.animate([
      { transform: `translate(${a.x + jx}px,${a.y + jy}px) scale(.6) rotate(0deg)`, opacity: 0 },
      { transform: `translate(${a.x + jx}px,${a.y + jy}px) scale(1) rotate(0deg)`, opacity: 1, offset: 0.1 },
      { transform: `translate(${mx}px,${my}px) scale(1.1) rotate(200deg)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${b.x}px,${b.y}px) scale(.5) rotate(400deg)`, opacity: 0.2 },
    ], { duration: T(1100 + i * 50), delay: T(i * 70), easing: 'ease-in-out', fill: 'both' });
    anim.onfinish = () => el.remove();
  }
}

/* ── achat : la carte se fait tamponner puis file dans la poche du joueur ── */
export async function buyStamp(emoji, title, toEl, { stamp = 'ACHETÉ !', color = '#16c784', price = '' } = {}) {
  const L = layer(); if (!L || fast()) return;
  const el = document.createElement('div'); el.className = 'buy-card';
  el.style.setProperty('--sc', color);
  const e = document.createElement('div'); e.className = 'bc-emoji'; e.textContent = emoji || '🛍️';
  const t = document.createElement('div'); t.className = 'bc-title'; t.textContent = title;
  const p = document.createElement('div'); p.className = 'bc-price'; p.textContent = price;
  const st = document.createElement('div'); st.className = 'bc-stamp'; st.textContent = stamp;
  el.append(e, t, p, st); L.appendChild(el);
  const cx = innerWidth / 2, cy = innerHeight * 0.42;
  el.style.left = cx + 'px'; el.style.top = cy + 'px';
  sfx('flip');
  await run(el, [{ transform: 'translate(-50%,-50%) scale(.3) rotate(-14deg)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1.06) rotate(3deg)', opacity: 1, offset: .7 }, { transform: 'translate(-50%,-50%) scale(1) rotate(0)', opacity: 1 }], { duration: T(380), easing: 'cubic-bezier(.2,1.4,.4,1)', fill: 'both' });
  st.classList.add('on'); sfx('cash');
  await holdFor(el, 2200);
  const b = centerOf(toEl);
  await run(el, [{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1, left: cx + 'px', top: cy + 'px' }, { transform: 'translate(-50%,-50%) scale(.12) rotate(20deg)', opacity: .3, left: b.x + 'px', top: b.y + 'px' }], { duration: T(600), easing: 'cubic-bezier(.6,0,.4,1)', fill: 'both' });
  el.remove();
}

/* ── « moment » d'arrivée sur une case spéciale ── */
export async function cellMoment(emoji, title, sub = '', { color = '#ffd23f', hold = 2200, sound = 'notif' } = {}) {
  const L = layer(); if (!L || fast()) return;
  const el = document.createElement('div'); el.className = 'cell-moment'; el.style.setProperty('--mc', color);
  for (const [c, t] of [['cm-e', emoji], ['cm-t', title], ['cm-s', sub]]) { if (!t) continue; const s = document.createElement('span'); s.className = c; s.textContent = t; el.appendChild(s); }
  L.appendChild(el); if (sound) sfx(sound);
  await run(el, [{ transform: 'translate(-50%,-50%) scale(.2) rotate(-10deg)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1.12) rotate(2deg)', opacity: 1, offset: .6 }, { transform: 'translate(-50%,-50%) scale(1) rotate(-1deg)', opacity: 1 }], { duration: T(340), easing: 'ease-out', fill: 'both' });
  await holdFor(el, hold);
  await run(el, [{ opacity: 1 }, { transform: 'translate(-50%,-80%) scale(.9)', opacity: 0 }], { duration: T(220), fill: 'both' });
  el.remove();
}

/* ── bandeau de tour : « À toi de jouer ! » / « Au tour de X » ── */
export async function turnBanner(title, sub = '', { color = '#ffd23f', mine = false, hold = 1300 } = {}) {
  if (mine) sfx('turn');
  const L = layer(); if (!L || fast()) return;
  const el = document.createElement('div'); el.className = 'turn-banner' + (mine ? ' mine' : ''); el.style.setProperty('--pc', color);
  const b = document.createElement('b'); b.textContent = title; el.appendChild(b);
  if (sub) { const s = document.createElement('small'); s.textContent = sub; el.appendChild(s); }
  L.appendChild(el);
  await run(el, [{ transform: 'translate(-50%,-50%) scaleX(.3)', opacity: 0 }, { transform: 'translate(-50%,-50%) scaleX(1)', opacity: 1 }], { duration: T(180), easing: 'ease-out', fill: 'both' });
  await holdFor(el, hold, 400);
  await run(el, [{ opacity: 1 }, { opacity: 0 }], { duration: T(160), fill: 'both' });
  el.remove();
}

/* ── compteur qui défile ── */
const counters = new WeakMap();
export function setCounter(el, to, fmt = euro, { flash = true } = {}) {
  if (!el) return;
  const cur = counters.get(el);
  const from = cur ? cur.value : (el.dataset.v !== undefined ? Number(el.dataset.v) : to);
  if (cur && cur.raf) cancelAnimationFrame(cur.raf);
  const st = { value: from, raf: 0 };
  counters.set(el, st);
  el.dataset.v = to;
  if (from === to || FX.reduced || fast()) { st.value = to; el.textContent = fmt(to); return; }
  if (flash) { el.classList.remove('flash-up', 'flash-down'); void el.offsetWidth; el.classList.add(to > from ? 'flash-up' : 'flash-down'); }
  const dur = T(750), t0 = performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - t0) / dur);
    const e = 1 - Math.pow(1 - k, 3);
    st.value = Math.round(from + (to - from) * e);
    el.textContent = fmt(st.value);
    if (k < 1) st.raf = requestAnimationFrame(step); else { st.value = to; el.textContent = fmt(to); }
  };
  st.raf = requestAnimationFrame(step);
}

/* ── dés 3D ── */
const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
const ORIENT = { 1: [0, 0], 6: [0, 180], 3: [0, -90], 4: [0, 90], 5: [-90, 0], 2: [90, 0] };
export function makeDie() {
  const wrap = document.createElement('div'); wrap.className = 'die-wrap';
  const cube = document.createElement('div'); cube.className = 'die';
  for (let n = 1; n <= 6; n++) {
    const f = document.createElement('div'); f.className = 'face f' + n;
    for (let i = 1; i <= 9; i++) { const p = document.createElement('i'); if (PIPS[n].includes(i)) p.className = 'pip'; f.appendChild(p); }
    cube.appendChild(f);
  }
  wrap.appendChild(cube);
  return wrap;
}
export async function spinDie(wrap, value, ms = 950) {
  const cube = wrap.querySelector('.die');
  const [x, y] = ORIENT[value] || [0, 0];
  if (FX.reduced || fast()) { cube.style.transition = 'none'; cube.style.transform = `rotateX(${x}deg) rotateY(${y}deg)`; return; }
  cube.style.transition = 'none';
  cube.style.transform = `rotateX(${Math.random() * 360}deg) rotateY(${Math.random() * 360}deg)`;
  void cube.offsetWidth;
  const sx = 360 * (2 + Math.floor(Math.random() * 2)), sy = 360 * (2 + Math.floor(Math.random() * 2));
  cube.style.transition = `transform ${T(ms)}ms cubic-bezier(.15,.75,.25,1)`;
  cube.style.transform = `rotateX(${x + sx}deg) rotateY(${y + sy}deg)`;
  wrap.animate([{ transform: 'translateY(-50px)' }, { transform: 'translateY(0)', offset: 0.35 }, { transform: 'translateY(-14px)', offset: 0.55 }, { transform: 'translateY(0)' }],
    { duration: T(ms * 0.8), easing: 'ease-out' });
  sfx('dice');
  await wait(ms);
}
/** rolls: [{value, label?, color?}] */
export async function diceOverlay(rolls, { title = '', winners = [], hold = 1600, sub = '' } = {}) {
  const ov = document.getElementById('dice-overlay'); if (!ov) return;
  ov.replaceChildren();
  const box = document.createElement('div'); box.className = 'dice-box' + (rolls.length > 1 ? ' multi' : '');
  if (title) { const h = document.createElement('div'); h.className = 'dice-title'; h.textContent = title; box.appendChild(h); }
  const row = document.createElement('div'); row.className = 'dice-row'; box.appendChild(row);
  const dice = rolls.map((r) => {
    const cell = document.createElement('div'); cell.className = 'dice-cell';
    const d = makeDie(); if (r.color) d.style.setProperty('--die', r.color);
    cell.appendChild(d);
    if (r.label) { const l = document.createElement('span'); l.className = 'dice-label'; l.textContent = r.label; if (r.color) l.style.background = r.color; cell.appendChild(l); }
    row.appendChild(cell);
    return { cell, d, r };
  });
  const s = document.createElement('div'); s.className = 'dice-sub'; box.appendChild(s);
  ov.appendChild(box);
  ov.classList.add('show');
  await Promise.all(dice.map(({ d, r }, i) => wait(i * 70).then(() => spinDie(d, r.value))));
  winners.forEach((i) => dice[i] && dice[i].cell.classList.add('win'));
  if (sub) s.textContent = sub;
  await holdFor(box, hold, 350);
  ov.classList.remove('show');
  await wait(180);
  ov.replaceChildren();
}

/* ── carte qui se retourne ── */
export function flipCard(frontEl, { backLabel = 'FIN DE MOIS', kind = 'courrier', hold = 6000, mine = false, onRule = null, ruleLabel = '📖 Lire la règle' } = {}) {
  // Lecture : `hold` est un temps réel. Ni le rattrapage ni la vitesse de partie ne le raccourcissent ;
  // seuls le mode test (FX.speed) et, pour la carte d'un autre, un onglet caché le font.
  const H = (ms) => Math.round(ms * FX.speed * (document.hidden && !mine ? HIDDEN_RUSH : 1));
  return new Promise((resolve) => {
    const ov = document.getElementById('card-overlay'); if (!ov) return resolve();
    ov.replaceChildren();
    const scene = document.createElement('div'); scene.className = 'flip-scene kind-' + kind;
    const inner = document.createElement('div'); inner.className = 'flip-inner';
    const back = document.createElement('div'); back.className = 'flip-face flip-back';
    const logo = document.createElement('div'); logo.className = 'flip-logo'; logo.textContent = backLabel; back.appendChild(logo);
    const front = document.createElement('div'); front.className = 'flip-face flip-front';
    front.appendChild(frontEl);
    const bar = document.createElement('div'); bar.className = 'flip-bar';
    let done = false, timer = 0;
    if (onRule) {
      const rb = document.createElement('button'); rb.className = 'btn tiny ghost'; rb.textContent = ruleLabel;
      rb.onclick = (e) => { e.stopPropagation(); clearTimeout(timer); timer = setTimeout(finish, H(45000)); prog.remove(); onRule(); };
      bar.appendChild(rb);
    }
    const ok = document.createElement('button'); ok.className = mine ? 'btn primary flip-ok' : 'btn tiny'; ok.textContent = mine ? 'J’ai lu ✓' : 'Passer';
    bar.appendChild(ok); front.appendChild(bar);
    const prog = document.createElement('div'); prog.className = 'flip-prog'; if (!mine) front.appendChild(prog);
    const t0 = performance.now(); // anti double-tap : pas de fermeture tant que la carte se retourne
    inner.append(back, front); scene.appendChild(inner); ov.appendChild(scene);
    ov.classList.add('show');
    const finish = () => {
      if (done) return; done = true; clearTimeout(timer);
      scene.classList.add('leave');
      setTimeout(() => { ov.classList.remove('show'); ov.replaceChildren(); resolve(); }, H(260));
    };
    const close = () => { if (performance.now() - t0 > H(900)) finish(); };
    ok.onclick = (e) => { e.stopPropagation(); close(); };
    if (!mine) scene.onclick = close; // sa propre carte ne se ferme qu'avec le bouton
    // pas de requestAnimationFrame : il ne se déclenche jamais dans un onglet caché
    void scene.offsetWidth;
    scene.classList.add('in');
    setTimeout(() => { inner.classList.add('flipped'); sfx('flip'); }, FX.reduced ? 0 : H(240));
    prog.style.animationDuration = H(hold) + 'ms'; prog.classList.add('run');
    timer = setTimeout(finish, H(hold));
  });
}

/* ── confettis ── */
export function confetti(ms = 2600) {
  if (FX.reduced || fast()) return;
  const c = document.createElement('canvas'); c.className = 'confetti';
  const dpr = Math.min(2, devicePixelRatio || 1);
  c.width = innerWidth * dpr; c.height = innerHeight * dpr;
  document.body.appendChild(c);
  const g = c.getContext('2d'); g.scale(dpr, dpr);
  const cols = ['#ff3b5c', '#2f7bff', '#ffd23f', '#16c784', '#ff7a1a', '#111'];
  const P = Array.from({ length: 170 }, () => ({
    x: innerWidth / 2 + (Math.random() - 0.5) * 240, y: innerHeight * 0.38,
    vx: (Math.random() - 0.5) * 17, vy: -Math.random() * 15 - 4,
    r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.4,
    w: 6 + Math.random() * 8, h: 4 + Math.random() * 6, c: cols[(Math.random() * cols.length) | 0],
  }));
  const t0 = performance.now(), dur = T(ms);
  const frame = (now) => {
    const k = (now - t0) / dur;
    g.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of P) {
      p.vy += 0.35; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.globalAlpha = Math.max(0, 1 - k * k);
      g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); g.restore();
    }
    if (k < 1) requestAnimationFrame(frame); else c.remove();
  };
  requestAnimationFrame(frame);
}

/* ── gros bandeau ── */
export async function banner(title, sub = '', { color = '#ffd23f', emoji = '🎉', hold = 3200, sound = 'fanfare', confettis = true } = {}) {
  const ov = document.getElementById('banner'); if (!ov) return;
  ov.replaceChildren();
  const b = document.createElement('div'); b.className = 'banner-card'; b.style.setProperty('--bc', color);
  const e = document.createElement('div'); e.className = 'banner-emoji'; e.textContent = emoji;
  const h = document.createElement('div'); h.className = 'banner-title'; h.textContent = title;
  const s = document.createElement('div'); s.className = 'banner-sub'; s.textContent = sub;
  b.append(e, h, s); ov.appendChild(b);
  ov.classList.add('show');
  if (sound) sfx(sound);
  if (confettis) confetti();
  await holdFor(ov, hold, 700);
  ov.classList.remove('show');
  await wait(220);
  ov.replaceChildren();
}

/* ── secousse ── */
export function shake(el, s = 6) {
  if (!el || FX.reduced || fast()) return;
  el.animate([
    { transform: 'translate(0,0)' }, { transform: `translate(${-s}px,${s / 2}px)` }, { transform: `translate(${s}px,${-s / 2}px)` },
    { transform: `translate(${-s / 2}px,0)` }, { transform: `translate(${s / 2}px,${s / 3}px)` }, { transform: 'translate(0,0)' },
  ], { duration: T(380), easing: 'ease-out' });
}

/* ── toasts ── */
export function toast(text, { kind = 'info', color = null, ms = 5000, icon = '' } = {}) {
  const box = document.getElementById('toasts'); if (!box) return;
  const t = document.createElement('div'); t.className = 'toast ' + kind;
  if (color) t.style.setProperty('--tc', color);
  if (icon) { const i = document.createElement('span'); i.className = 'toast-ic'; i.textContent = icon; t.appendChild(i); }
  const s = document.createElement('span'); s.textContent = text; t.appendChild(s);
  box.prepend(t);
  const max = innerWidth < 600 ? 3 : 5;
  while (box.children.length > max) box.lastChild.remove();
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, Math.max(900, ms * Math.max(FX.speed, 0.3) * FX.pace));
}

/* ── saut de pion ── */
export function hopTo(el, from, to, ms = 300, height = 22) {
  if (FX.reduced || fast()) { el.style.transform = `translate(${to.x}px,${to.y}px)`; return Promise.resolve(); }
  const mid = { x: (from.x + to.x) / 2, y: Math.min(from.y, to.y) - height };
  el.style.transform = `translate(${to.x}px,${to.y}px)`;
  return run(el, [
    { transform: `translate(${from.x}px,${from.y}px) scale(1,1)` },
    { transform: `translate(${mid.x}px,${mid.y}px) scale(.92,1.1)`, offset: 0.5 },
    { transform: `translate(${to.x}px,${to.y}px) scale(1.15,.85)`, offset: 0.88 },
    { transform: `translate(${to.x}px,${to.y}px) scale(1,1)` },
  ], { duration: T(ms), easing: 'ease-in-out' });
}
