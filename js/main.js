// Fin de Mois — démarrage (agent UI) : écran d'accueil, choix hôte / client / local.
import * as fx from './fx.js';
import { attach, UIState, h } from './ui.js';
import { HostSession, ClientSession, LocalSession, newCode, cleanCode, validCode, savedRoom, forgetRoom, cleanName } from './net.js';

const $ = (s) => document.querySelector(s);
const params = new URLSearchParams(location.search);
const LOCAL = params.get('local') === '1';
if (params.get('fast')) fx.setSpeed(Number(params.get('fast')) || 0.02);
const LS_NAME = 'fdm26-name';

let session = null;
window.__fdm = { get sess() { return session; }, U: UIState, fx };

function showHome(msg = '') {
  for (const s of ['home', 'lobby', 'game']) $('#' + s).hidden = s !== 'home';
  document.body.dataset.screen = 'home';
  const err = $('#home-msg');
  err.textContent = msg || sessionStorage.getItem('fdm26-msg') || '';
  err.hidden = !err.textContent;
  sessionStorage.removeItem('fdm26-msg');
}
function leave(msg, opts = {}) {
  sessionStorage.setItem('fdm26-msg', msg || '');
  if (opts.newGame && session && session.isHost) forgetRoom(session.code || 'LOCAL');
  try { session && session.destroy && session.destroy(); } catch { }
  history.replaceState(null, '', location.pathname + location.search);
  location.reload();
}
function nameVal() {
  const v = cleanName($('#home-name').value);
  localStorage.setItem(LS_NAME, v);
  return v;
}
function start(sess) {
  session = sess;
  $('#home').classList.add('connecting');
  $('#home-cancel').onclick = () => leave('');
  attach(sess, { onLeave: leave });
  if (sess.room && params.get('fast')) sess.room.botDelay = 20;
  sess.start();
}
function host(code, saved = null) {
  history.replaceState(null, '', location.pathname + location.search + '#' + code);
  start(new HostSession({ code, name: nameVal(), saved }));
}
function join(code) {
  history.replaceState(null, '', location.pathname + location.search + '#' + code);
  start(new ClientSession({ code, name: nameVal() }));
}

function init() {
  const nameIn = $('#home-name');
  nameIn.value = localStorage.getItem(LS_NAME) || '';
  const codeIn = $('#home-code');
  const hashCode = cleanCode(location.hash.slice(1));
  addEventListener('hashchange', () => { if (cleanCode(location.hash.slice(1)) !== (session && session.code)) location.reload(); });

  if (LOCAL) {
    document.body.classList.add('local');
    $('#home-online').hidden = true;
    $('#home-local').hidden = false;
    const saved = savedRoom('LOCAL');
    $('#btn-local-resume').hidden = !(saved && saved.state && saved.state.phase !== 'lobby' && saved.state.phase !== 'ended');
    $('#btn-local-new').onclick = () => { if (!nameIn.value.trim()) nameIn.value = 'Moi'; forgetRoom('LOCAL'); start(new LocalSession({ name: nameVal() })); };
    $('#btn-local-resume').onclick = () => start(new LocalSession({ name: nameVal(), saved: savedRoom('LOCAL') }));
    showHome();
    return;
  }

  // l'hôte qui recharge sa page reprend sa salle automatiquement
  if (hashCode && validCode(hashCode)) {
    const saved = savedRoom(hashCode);
    if (saved && nameIn.value) { showHome(); host(hashCode, saved); return; }
    codeIn.value = hashCode;
    $('#home').classList.add('invited');
    $('#home-invite').textContent = `Tu es invité·e dans la partie ${hashCode} 🎉`;
    // joueur déjà venu (pseudo connu) : on reprend sa place directement
    if (nameIn.value) { showHome(); join(hashCode); return; }
  }
  showHome();
  const need = () => { if (!nameIn.value.trim()) { nameIn.focus(); nameIn.classList.add('err'); setTimeout(() => nameIn.classList.remove('err'), 800); return false; } return true; };
  $('#btn-create').onclick = () => { if (need()) host(newCode()); };
  $('#join-form').onsubmit = (e) => {
    e.preventDefault();
    if (!need()) return;
    const c = cleanCode(codeIn.value);
    if (!validCode(c)) { codeIn.focus(); codeIn.classList.add('err'); setTimeout(() => codeIn.classList.remove('err'), 800); return; }
    join(c);
  };
  // Entrée dans le pseudo : rejoint si on est invité (lien), sinon crée la partie
  nameIn.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return; e.preventDefault();
    if ($('#home').classList.contains('invited')) $('#join-form').requestSubmit(); else $('#btn-create').click();
  });
  codeIn.oninput = () => { codeIn.value = cleanCode(codeIn.value); };
  const last = localStorage.getItem('fdm26-lastroom');
  const ls = last && savedRoom(last);
  if (ls && ls.state && ls.state.phase === 'playing') {
    const b = $('#btn-resume'); b.hidden = false; b.textContent = `↩︎ Reprendre ma partie ${last} (hôte)`;
    b.onclick = () => { if (need()) host(last, savedRoom(last)); };
  }
}
init();
