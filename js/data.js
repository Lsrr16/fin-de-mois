// Plateau et constantes — fichier du coordinateur. Ne pas modifier sans prévenir.
export const RULES_CONST = {
  START_CASH: 1500,        // 2×500 + 3×100 + 4×50
  SALARY: 1500,
  LOAN_TRANCHE: 1500,
  LOAN_INTEREST: 0.10,     // 10 % du solde restant dû, à chaque Jour de paye
  WITHDRAW_FEE: 150,
  SAVINGS_LAST_POS: 22,    // dépôt possible tant que le pion est avant la case 23
  SAVINGS_STEP: 100,       // barème : 25 € par tranche complète de 100 € (200 € → 50 €)
  SAVINGS_RATE_PER_STEP: 25,
  LOTTERY_BANK: 1000,
  LOTTERY_BET: 100,
  BIRTHDAY: 150,
  CAISSE: 150,
  BESOIN_MAX_BET: 299,     // mise inférieure à 300 €
  BESOIN_MULT: 10,
  HEURE_FROM_DEPART_GIFT: 1500,
  MAX_PLAYERS: 6,
};

// type, n (pour notifs), label court affiché, sous-titre
const D = (type, label, sub = '', n = 0) => ({ type, label, sub, n });
export const DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];

export const BOARD = [
  D('depart', 'DÉPART', 'Nouveau mois'),
  D('notifs', 'Notifs', '1 notif', 1),            // 1 lun
  D('news', 'Breaking news', 'Pioche un événement'), // 2 mar
  D('notifs', 'Notifs', '3 notifs', 3),           // 3 mer
  D('acquisition', 'Bon plan', 'Achète si tu veux'), // 4 jeu
  D('notifs', 'Notifs', '2 notifs', 2),           // 5 ven
  D('news', 'Breaking news', 'Pioche un événement'), // 6 sam
  D('dimanche', 'Dimanche canap', 'Repos total'), // 7 dim
  D('caisse', 'Campagne électorale', 'Tout le monde verse 150 €'), // 8 lun
  D('vendez', 'Revends !', 'Vends une acquisition'), // 9 mar
  D('loterie', 'Loto du groupe', 'Mise 100 €, 1000 € en jeu'), // 10 mer
  D('notifs', 'Notifs', '1 notif', 1),            // 11 jeu
  D('acquisition', 'Bon plan', 'Achète si tu veux'), // 12 ven
  D('anniversaire', 'Ton anniv', '150 € de chaque joueur'), // 13 sam
  D('dimanche', 'Dimanche canap', 'Repos total'), // 14 dim
  D('news', 'Breaking news', 'Pioche un événement'), // 15 lun
  D('notifs', 'Notifs', '3 notifs', 3),           // 16 mar
  D('acquisition', 'Bon plan', 'Achète si tu veux'), // 17 mer
  D('notifs', 'Notifs', '1 notif', 1),            // 18 jeu
  D('news', 'Breaking news', 'Pioche un événement'), // 19 ven
  D('vendez', 'Revends !', 'Vends une acquisition'), // 20 sam
  D('dimanche', 'Dimanche canap', 'Repos total'), // 21 dim
  D('news', 'Breaking news', 'Pioche un événement'), // 22 lun
  D('vendez', 'Revends !', 'Dernier jour pour épargner : avant'), // 23 mar
  D('notifs', 'Notifs', '1 notif', 1),            // 24 mer
  D('acquisition', 'Bon plan', 'Achète si tu veux'), // 25 jeu
  D('heure', "Changement d'heure", 'Tout le monde recule d’une case'), // 26 ven
  D('notifs', 'Notifs', '2 notifs', 2),           // 27 sam
  D('dimanche', 'Dimanche canap', 'Repos total'), // 28 dim
  D('vendez', 'Revends !', 'Vends une acquisition'), // 29 lun
  D('loterie', 'Loto du groupe', 'Mise 100 €, 1000 € en jeu'), // 30 mar
  D('paye', 'JOUR DE PAYE', 'STOP ! +1500 €'),    // 31 mer
];
BOARD[23].sub = 'Vends une acquisition';
export const PAYDAY_POS = 31;
export const HEURE_POS = 26;
export const HEURE_REDIRECT_POS = 25; // reculer sur le 26 → Acquisition du 25
export const dayName = (pos) => (pos >= 1 && pos <= 31 ? DAYS[(pos - 1) % 7] : '');

export const PLAYER_COLORS = ['#ff3b5c', '#2f7bff', '#ffb300', '#16c784', '#a259ff', '#ff7a1a'];
