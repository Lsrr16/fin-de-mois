// Fin de Mois — illustrations originales des cases (SVG, viewBox 100×120).
// Zone utile : y 26 → 92 (en haut l'onglet date, en bas le bandeau titre).
const K = '#121212';
const g = (t, inner) => `<g transform="${t}">${inner}</g>`;
const rays = (c, cx = 50, cy = 60) => { let d = ''; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, b = a + Math.PI / 12; d += `M${cx} ${cy}L${(cx + 130 * Math.cos(a)).toFixed(1)} ${(cy + 130 * Math.sin(a)).toFixed(1)}L${(cx + 130 * Math.cos(b)).toFixed(1)} ${(cy + 130 * Math.sin(b)).toFixed(1)}Z`; } return `<path d="${d}" fill="${c}" stroke="none"/>`; };
const dots = (c) => { let s = ''; for (let y = 0; y < 8; y++) for (let x = 0; x < 6; x++) s += `<circle cx="${x * 20 + (y % 2) * 10}" cy="${y * 17 + 4}" r="2.6"/>`; return `<g fill="${c}" stroke="none">${s}</g>`; };
const eyes = (x, y, gap = 10, r = 4, dx = 0, dy = 0) => `<circle cx="${x - gap / 2}" cy="${y}" r="${r}" fill="#fff" stroke-width="1.6"/><circle cx="${x + gap / 2}" cy="${y}" r="${r}" fill="#fff" stroke-width="1.6"/><g fill="${K}" stroke="none"><circle cx="${x - gap / 2 + dx}" cy="${y + dy}" r="${r * .48}"/><circle cx="${x + gap / 2 + dx}" cy="${y + dy}" r="${r * .48}"/></g>`;
const bill = (x, y, r = 0, c = '#7fe3ad') => g(`translate(${x} ${y}) rotate(${r})`, `<rect x="-10" y="-6" width="20" height="12" rx="1.5" fill="${c}" stroke-width="1.8"/><circle r="3.2" fill="#fff" stroke-width="1.3"/>`);
const coin = (x, y, r = 5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffd23f" stroke-width="1.8"/><path d="M${x + r * .35} ${y - r * .4}a${r * .5} ${r * .5} 0 1 0 0 ${r * .8}M${x - r * .6} ${y}h${r * .7}" stroke-width="1.1" fill="none"/>`;
const star = (x, y, s = 1, c = '#fff') => g(`translate(${x} ${y}) scale(${s})`, `<path d="M0-7L1.8-1.8L7 0L1.8 1.8L0 7L-1.8 1.8L-7 0L-1.8-1.8Z" fill="${c}" stroke-width="1.4"/>`);
/* tête : peau, cheveux, bouche */
const head = (x, y, skin, hair, mouth, s = 1, look = [0, 0]) => g(`translate(${x} ${y}) scale(${s})`, `<circle cx="-12" cy="1" r="3" fill="${skin}"/><circle cx="12" cy="1" r="3" fill="${skin}"/><path d="M-12-3a12 12 0 0 1 24 0v5a12 12 0 0 1-24 0z" fill="${skin}"/>${hair}${eyes(0, -1, 10, 3.6, look[0], look[1])}<path d="M-1.5 3.5q1.5 2 3 0" fill="none" stroke-width="1.5"/>${mouth}`);
const HAPPY = '<path d="M-6 6.5h12a6 5.5 0 0 1-12 0z" fill="#8d1230" stroke-width="1.6"/><path d="M-4.5 7.3h9" stroke="#fff" stroke-width="1.6"/>';
const HAIR = {
  curly: (c) => `<g fill="${c}"><circle cx="-10" cy="-9" r="5"/><circle cx="10" cy="-9" r="5"/><circle cx="-4" cy="-14" r="5.5"/><circle cx="5" cy="-14" r="5.5"/></g><path d="M-10-8h20" stroke="${c}" stroke-width="5"/>`,
  bob: (c) => `<path d="M-13 6c-3-24 5-23 13-23s16-1 13 23c-3-4-2-9-4-12-6 0-12-1-15-5-1 4-5 5-6 6-1 5 0 8-1 11z" fill="${c}"/>`,
  spike: (c) => `<path d="M-13-3l-1-9 5 2 1-8 6 5 5-7 3 7 7-4-1 8 2 6c-8-4-19-4-27 0z" fill="${c}"/>`,
};

const phone = (n) => {
  const B = [[17, 48, -10, '#ff3b5c'], [84, 40, 9, '#ffd23f'], [84, 72, -7, '#16c784']].slice(0, n);
  const ic = ['<path d="M0 4C-7-1-5-6-2-5Q0-4 0-2Q0-4 2-5C5-6 7-1 0 4Z" fill="#fff" stroke="none"/>', '<path d="M0-5v6M0 4v.5" stroke-width="3"/>', '<path d="M3-4a4.5 4.5 0 1 0 0 7M-5-1.8h6M-5 1h5" stroke="#fff" fill="none" stroke-width="2"/>'];
  return B.map(([x, y, r, c], i) => g(`translate(${x} ${y}) rotate(${r})`, `<path d="M-11-9h22a3 3 0 0 1 3 3v11a3 3 0 0 1-3 3h-${x < 50 ? 4 : 16}l-3 5-3-5h-${x < 50 ? 12 : 0}a3 3 0 0 1-3-3v-11a3 3 0 0 1 3-3z" fill="${c}"/>` + ic[i])).join('');
};
const notifs = (n) => `<rect width="100" height="120" fill="#2f7bff" stroke="none"/>${rays('#4b8dff', 50, 62)}
  <path d="M31 72q-9 2-11-7M69 72q9 0 9 10" fill="none"/><path d="M42 88v9M58 88v9" />
  ${g('rotate(-5 50 62)', `<rect x="31" y="32" width="38" height="60" rx="7" fill="#22243a"/><rect x="35" y="38" width="30" height="47" rx="2.5" fill="#dff1ff" stroke-width="1.6"/><path d="M46 35h8" stroke="#fff" stroke-width="1.6"/>${eyes(50, 53, 14, 6, n === 3 ? 0 : 1, n === 3 ? -1 : 1)}${n === 1 ? '<path d="M43 68q7 7 14 0" fill="none"/>' : n === 2 ? '<path d="M43 71q3.500-5 7 0t7 0" fill="none"/>' : '<ellipse cx="50" cy="71" rx="6" ry="7.500" fill="#8d1230"/><path d="M45 74q5-4 10 0" stroke="#ff8fb1" stroke-width="3"/>'}<circle cx="69" cy="33" r="8" fill="#ff3b5c"/><text x="69" y="37" font-size="11" font-weight="800" text-anchor="middle" fill="#fff" stroke="none" font-family="inherit">${n}</text>`)}
  ${phone(n)}<path d="M26 34l-5-5M22 39l-6-2" stroke="#fff"/>`;

const SCENE = {
  news: `<rect width="100" height="120" fill="#ffc21a" stroke="none"/>${rays('#ffd65c', 50, 62)}
    <path d="M50 38L38 25M50 38l13-14" /><circle cx="38" cy="25" r="2.500" fill="#ff3b5c"/><circle cx="63" cy="24" r="2.500" fill="#ff3b5c"/>
    <path d="M28 88l-4 8M72 88l4 8"/><rect x="13" y="37" width="74" height="52" rx="9" fill="#e4472f"/><rect x="19" y="43" width="52" height="40" rx="5" fill="#8fd8ff"/>
    <circle cx="79" cy="52" r="3.500" fill="#ffd23f" stroke-width="1.800"/><circle cx="79" cy="62" r="3.500" fill="#fff" stroke-width="1.800"/><path d="M76 71h6M76 75h6M76 79h6" stroke-width="1.600"/>
    <path d="M28 83q1-13 17-13t17 13z" fill="#3b3f8f"/><path d="M41 71l4 6 4-6z" fill="#fff" stroke-width="1.500"/>
    ${head(45, 60, '#f3b98c', HAIR.bob('#5b2a86'), '<ellipse cy="8.500" rx="3.500" ry="4" fill="#8d1230" stroke-width="1.600"/>', .92)}
    <path d="M19 76h52v7h-52z" fill="#fff" stroke-width="1.800"/><path d="M19 76h17v7h-17z" fill="#ff3b5c" stroke-width="1.800"/><path d="M40 79.500h27" stroke-width="2.400"/><path d="M22.500 79.500h10" stroke="#fff" stroke-width="2"/>
    <path d="M90 29l-6 6h5l-5 6" fill="none" stroke="#e4472f" stroke-width="3"/>`,
  acquisition: `<rect width="100" height="120" fill="#12b877" stroke="none"/>${dots('#2cc98b')}
    <g>${g('rotate(24 68 45)', '<path d="M66 20h5v24h-5z" fill="#b5651d"/><path d="M64 16h9v6h-9z" fill="#3d2314"/><path d="M68.500 40c10 0 7 8 6 11 6 4 5 18-6 18s-12-14-6-18c-1-3-4-11 6-11z" fill="#ff7a1a"/><circle cx="68.500" cy="54" r="3.500" fill="#3d2314"/>')}
    ${g('rotate(-14 34 46)', '<path d="M24 62V34a4 4 0 0 1 4-4h14v32z" fill="#a259ff"/><rect x="28" y="35" width="11" height="9" fill="#d9f5ff" stroke-width="1.600"/><path d="M30 50h7M33.500 46.500v7" stroke-width="2"/>')}
    <circle cx="51" cy="50" r="10" fill="#ffd23f"/><circle cx="51" cy="50" r="6" fill="#fff" stroke-width="1.600"/><path d="M51 46.500v4l2.500 1.500" stroke-width="1.600" fill="none"/></g>
    <path d="M18 62h64v33H18z" fill="#d99a5b"/><path d="M18 62l-9 9h16l8-9zM82 62l9 9H75l-8-9z" fill="#efb878"/><path d="M45 62h10v13l-5-3-5 3z" fill="#fff1d6" stroke-width="1.800"/>
    ${eyes(50, 82, 14, 4.500, 0, -2)}<path d="M45 90q5 4 10 0" fill="none" stroke-width="2"/>
    ${star(14, 42, 1)}${star(88, 55, .8)}${star(50, 32, .8, '#ffd23f')}`,
  vendez: `<rect width="100" height="120" fill="#ff7a1a" stroke="none"/>${rays('#ff9142', 50, 50)}
    <path d="M10 48q0-6 6-6h68q6 0 6 6" fill="none"/><path d="M12 30h76l5 14H7z" fill="#fff"/><path d="M12 30h15l-2 14H7zM42 30h16v14H42zM73 30h15l5 14H75z" fill="#ff3b5c" /><path d="M7 44q4.500 7 9 0 4.500 7 9 0 4.500 7 8.500 0 4.500 7 8.500 0 4 7 8 0 4 7 8 0 4.500 7 8.500 0 4.500 7 8.500 0 4.500 7 9 0 4.500 7 9 0" fill="#fff" stroke-width="1.800"/><path d="M12 48v28M88 48v28"/>
    <path d="M34 80q1-13 16-13t16 13z" fill="#2f7bff"/>${head(50, 61, '#8a5636', HAIR.curly('#1d1410'), HAPPY, .95, [1, 0])}
    <path d="M35 76l-9-9" stroke-width="7"/><path d="M35 76l-9-9" stroke="#2f7bff" stroke-width="3"/>${bill(22, 62, -30)}${bill(25, 57, -8)}
    <path d="M7 78h86v19H7z" fill="#a8672f"/><path d="M7 78h86v5H7z" fill="#c98546"/>
    <path d="M71 78l3-12h8l3 12z" fill="#16c784"/><path d="M74 66q-3-8 4-9 7 1 4 9" fill="#ffd23f"/><path d="M14 90h0"/>${g('translate(28 90) rotate(-4)', '<path d="M-14-6H14V7H-14z" fill="#ffd23f"/><path d="M-9 .5h4M-2 .5h4M5 .5h4" stroke-width="2.600"/>')}`,
  loterie: `<rect width="100" height="120" fill="#e5265e" stroke="none"/>${dots('#f04a7a')}
    <path d="M34 80l-8 16h48l-8-16z" fill="#ffd23f"/><circle cx="50" cy="58" r="28" fill="#d9f5ff"/>
    ${[[37, 71, '#ff3b5c'], [50, 76, '#2f7bff'], [63, 71, '#ffd23f'], [43, 60, '#16c784'], [57, 59, '#ff7a1a'], [36, 50, '#a259ff'], [52, 45, '#ff3b5c'], [66, 52, '#16c784']].map(([x, y, c], i) => `<circle cx="${x}" cy="${y}" r="7" fill="${c}" stroke-width="1.900"/><circle cx="${x}" cy="${y}" r="3.700" fill="#fff" stroke="none"/><text x="${x}" y="${y + 2.200}" font-size="6" font-weight="800" text-anchor="middle" stroke="none" fill="${K}" font-family="inherit">${(i % 6) + 1}</text>`).join('')}
    <path d="M30 48q5-12 16-14" fill="none" stroke="#fff" stroke-width="4"/><path d="M78 58h9v-9" fill="none" stroke-width="3.500"/><circle cx="87" cy="47" r="4.500" fill="#ffd23f"/>
    ${g('translate(76 87) rotate(-12)', '<path d="M-15-8H15v5a3 3 0 0 0 0 6v5H-15V3a3 3 0 0 0 0-6z" fill="#fff"/><path d="M-9-2.500H9M-9 2.500H3" stroke-width="2"/>')}${star(14, 48, 1, '#ffd23f')}${star(86, 32, .8)}`,
  anniversaire: `<rect width="100" height="120" fill="#ff77b0" stroke="none"/>${dots('#ff93c1')}
    <path d="M16 56q3 18 14 30M86 52q-2 18-14 32" fill="none" stroke-width="1.600"/><ellipse cx="15" cy="46" rx="9" ry="11" fill="#2f7bff"/><ellipse cx="86" cy="42" rx="9" ry="11" fill="#ffd23f"/><path d="M11 41q1-3 4-4M82 37q1-3 4-4" stroke="#fff"/>
    ${head(50, 53, '#f8cba6', HAIR.spike('#c8501e'), HAPPY, 1.02)}<path d="M50 18l10 21q-10-5-20 0z" fill="#16c784"/><path d="M46 28l10 3M43 34l14 2" stroke="#ffd23f"/><circle cx="50" cy="18" r="3.500" fill="#ffd23f"/>
    <path d="M36 76v-7M50 76v-7M64 76v-7" stroke-width="5"/><path d="M36 76v-7M50 76v-7M64 76v-7" stroke="#fff" stroke-width="2"/>${[36, 50, 64].map((x) => `<path d="M${x} 60q4 4 0 7.500q-4-3.500 0-7.500z" fill="#ffd23f" stroke-width="1.500"/>`).join('')}
    <rect x="22" y="75" width="56" height="21" rx="4" fill="#fff1d6"/><path d="M22 80q0-5 4-5h48q4 0 4 5q-3 6-7 0-3.500 6-7 0-3.500 6-7 0-3.500 6-7 0-3.500 6-7 0-3.500 6-7 0-3.500 6-7 0-4 6-7 0z" fill="#8d1230"/>`,
  caisse: `<rect width="100" height="120" fill="#7a3fe0" stroke="none"/>${rays('#8d57ea', 50, 48)}
    <path d="M29 72q1-17 21-17t21 17z" fill="#22243a"/><path d="M43 56l7 9 7-9z" fill="#fff"/><path d="M50 60l3 3-1.500 9h-3L47 63z" fill="#ff3b5c" stroke-width="1.500"/>
    ${head(50, 44, '#f3b98c', '<path d="M-13 2c-3-16 3-20 13-19 12-3 16 5 13 19-2-6-3-9-7-11-6 3-12 2-16 0-2 3-2 7-3 11z" fill="#c9ccd6"/>', HAPPY, 1, [0, 0])}
    <path d="M71 66l11-17" stroke-width="8"/><path d="M71 66l11-17" stroke="#22243a" stroke-width="5"/><circle cx="83" cy="46" r="5" fill="#f3b98c"/><path d="M81 42l-2-7M86 42l2-7"/>
    ${bill(20, 45, -20)}${bill(15, 62, 14)}${coin(26, 32, 5)}
    <path d="M20 72h60v24H20z" fill="#d9f5ff"/><path d="M16 69h68v7H16z" fill="#fff"/><path d="M38 72.500h24" stroke-width="3.600"/>${bill(38, 90, 6)}${bill(56, 91, -8)}${coin(68, 89, 5)}${coin(28, 90, 4.500)}`,
  heure: `<rect width="100" height="120" fill="#0b2f6b" stroke="none"/><g fill="#fff" stroke="none"><circle cx="14" cy="44" r="1.500"/><circle cx="88" cy="58" r="1.500"/><circle cx="22" cy="78" r="1.300"/><circle cx="62" cy="22" r="1.500"/><circle cx="90" cy="86" r="1.300"/></g><path d="M88 22a11 11 0 1 0 5 15a9 9 0 0 1-5-15z" fill="#ffd23f"/>
    <path d="M34 84l-6 10M64 84l6 10" stroke-width="4"/><circle cx="29" cy="40" r="8" fill="#ff3b5c"/><circle cx="68" cy="40" r="8" fill="#ff3b5c"/><circle cx="49" cy="64" r="26" fill="#ff3b5c"/><circle cx="49" cy="64" r="20" fill="#fff"/>
    <path d="M49 47v3M49 78v3M32 64h3M63 64h3" /><path d="M43 60h-6M61 60h-6" stroke-width="2.200"/><path d="M38 65q3 3 6 0M54 65q3 3 6 0" fill="none" stroke-width="2"/><ellipse cx="49" cy="73" rx="3" ry="3.800" fill="#8d1230" stroke-width="1.500"/><path d="M49 64L41 54M49 64l5-9" stroke="#2f7bff" stroke-width="2.600"/>
    <path d="M32 43q14-24 37-9l7 14q-5-4-9-3-16-9-35-2z" fill="#00b3a4"/><circle cx="77" cy="49" r="4" fill="#fff"/><path d="M12 72a40 40 0 0 0 10 18M12 72l-5 7M12 72l7 4" fill="none" stroke="#ffd23f" stroke-width="3.200"/>`,
  paye: `<rect width="100" height="120" fill="#ffd23f" stroke="none"/>${rays('#ffe382', 50, 60)}
    ${bill(16, 42, -24)}${bill(84, 38, 22)}${bill(12, 68, 16)}${bill(89, 66, -18)}${bill(56, 24, 8)}${coin(20, 88, 6)}${coin(82, 88, 6)}${coin(75, 26, 5)}
    <path d="M38 64L24 50M62 64l14-15" stroke-width="9"/><path d="M38 64L24 50M62 64l14-15" stroke="#ff3b5c" stroke-width="5"/><circle cx="23" cy="48" r="4.500" fill="#8a5636"/><circle cx="77" cy="47" r="4.500" fill="#8a5636"/>
    <path d="M44 84l-9 11M56 84l10 10" stroke-width="9"/><path d="M44 84l-9 11M56 84l10 10" stroke="#2f7bff" stroke-width="5"/><path d="M36 62q14-7 28 0l-3 25H39z" fill="#ff3b5c"/><path d="M53 68a6 6 0 1 0 0 9M43 71h8M43 74.500h7" fill="none" stroke="#fff" stroke-width="2.200"/>
    ${head(50, 48, '#8a5636', HAIR.curly('#1d1410'), HAPPY, 1.05, [0, -1])}`,
};
const dimanche = (v) => {
  const [wall, sofa, sofa2] = [['#00a99b', '#ff7a1a', '#ff9d52'], ['#ff8f5a', '#2f7bff', '#6aa1ff'], ['#7aa7ff', '#ff3b5c', '#ff7189'], ['#5bbf6a', '#a259ff', '#bd8bff']][v % 4];
  const who = [['#f3b98c', HAIR.bob('#3d2314')], ['#8a5636', HAIR.curly('#1d1410')], ['#f8cba6', HAIR.spike('#c8501e')], ['#d99a6c', HAIR.bob('#5b2a86')]][v % 4];
  return `<rect width="100" height="120" fill="${wall}" stroke="none"/><path d="M0 88h100v32H0z" fill="#e8c39a"/>
    <rect x="50" y="24" width="28" height="22" rx="2" fill="#bfeaff"/><circle cx="64" cy="35" r="5.500" fill="#ffd23f" stroke-width="1.800"/><path d="M50 24" />
    <path d="M12 74q0-22 14-22h48q14 0 14 22z" fill="${sofa2}"/>
    ${g('rotate(-14 32 62)', `<circle cx="-10" cy="0" r="0"/>${g('translate(32 60)', `<path d="M-12-3a12 12 0 0 1 24 0v5a12 12 0 0 1-24 0z" fill="${who[0]}"/>${who[1]}<path d="M-8 0q3 3 6 0M2 0q3 3 6 0" fill="none" stroke-width="2"/><ellipse cy="7" rx="2.600" ry="3" fill="#8d1230" stroke-width="1.500"/>`)}`)}
    <path d="M40 78q2-14 18-13 16 0 24 8v9H40z" fill="#fff"/><path d="M52 66l-3 14M63 66l-1 14M74 69v11" stroke="${sofa}" stroke-width="3"/>
    <path d="M7 68q7-5 12 2v10h62V70q5-7 12-2v24H7z" fill="${sofa}"/><path d="M14 92v5M86 92v5" stroke-width="4"/>
    <path d="M62 66q-1-9 8-9l1-5 4 4 4-4 1 7q4 8-4 8z" fill="#ffb347" stroke-width="2"/><path d="M72 61h2M76.500 61h2" stroke-width="1.500"/>
    <g fill="none" stroke="#fff" stroke-width="2.400"><path d="M40 48h5l-5 6h5M45 36h4l-4 5h4"/></g>`;
};
/** Illustration d'une case du plateau. */
export function cellArt(b, pos) {
  const inner = b.type === 'notifs' ? notifs(b.n || 1) : b.type === 'dimanche' ? dimanche(Math.floor(pos / 7) - 1) : SCENE[b.type] || '';
  return `<svg viewBox="0 0 100 120" preserveAspectRatio="xMidYMid slice" fill="none" stroke="${K}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
}
