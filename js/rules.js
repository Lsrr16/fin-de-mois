// Fin de Mois — édition 2026 : textes de règle (agent CONTENU).
// Reformulation libre et fidèle de la règle officielle (édition euros), adaptée aux noms du jeu :
// Notifs = Courrier · Bon plan = Acquisition · Revends ! = Vendez ! · Breaking news = Quoi de neuf ?
// Loto du groupe = Loterie · Ton anniv = Bon anniversaire · Campagne électorale = Caisse électorale
// Dimanche canap = Dimanche.

export const RULES = {
  but: {
    title: '🎯 But du jeu',
    body: `<p>Finir la partie avec le <b>plus gros capital</b>.</p>
<p>Capital = argent en poche + livret d’épargne − <b>1500 € par prêt</b> encore dû.</p>
<p>Si tout le monde finit dans le rouge, c’est le <b>moins endetté</b> qui gagne (même calcul).</p>`,
  },
  preparation: {
    title: '🧰 Préparation',
    body: `<p>Chaque joueur démarre avec <b>1500 €</b> (2 × 500 €, 3 × 100 €, 4 × 50 €), un livret d’épargne vide et un pion sur <b>DÉPART</b>.</p>
<p>On choisit ensemble le nombre de <b>mois</b> (2 par défaut). Un mois = un tour complet du plateau, de DÉPART jusqu’au <b>Jour de paye (31)</b>.</p>
<p>Les trois pioches (Notifs, Breaking news, Bons plans) sont mélangées. La banque gère tous les paiements, les prêts et la cagnotte.</p>`,
  },
  tour: {
    title: '🎲 Ton tour',
    body: `<p>Lance <b>un dé</b>, avance ton pion d’autant de cases, puis fais ce qu’indique la case où tu t’arrêtes.</p>
<ul><li>On joue chacun son tour, dans l’ordre des joueurs.</li>
<li>Chaque case (= un jour du mois) déclenche quelque chose, sauf le <b>Dimanche canap</b>.</li>
<li>Le <b>Jour de paye (31)</b> t’arrête obligatoirement, même si ton dé allait plus loin.</li></ul>`,
  },
  cagnotte: {
    title: '💰 La cagnotte',
    body: `<p>Au centre du plateau, la cagnotte se remplit avec les Breaking news « Cotise », la Campagne électorale et les paris « Besoin d’argent » perdus.</p>
<p>Si tu fais un <b>6</b> en lançant le dé <b>pour te déplacer pendant ton tour</b>, tu ramasses <b>toute la cagnotte</b>.</p>
<p>Un 6 obtenu au Loto du groupe, au lancer de commission ou sur une carte « Besoin d’argent » <b>ne compte pas</b>.</p>`,
  },
  notifs: {
    title: '📱 Notifs (Courrier)',
    body: `<p>Sur une case Notifs, pioche le nombre de cartes indiqué (1, 2 ou 3) et <b>garde-les jusqu’à ton Jour de paye</b>.</p>
<ul><li><b>Posts, DM, pubs</b> : juste pour rire, rien à payer.</li>
<li><b>Factures, honoraires médicaux, frais de garage, frais de vacances</b> : à régler à la banque au Jour de paye.</li>
<li><b>Assurances</b> : optionnelles, tu choisis tout de suite de les garder (et de payer) ou non.</li>
<li><b>Besoin d’argent ?</b> : à garder et à jouer quand tu veux.</li></ul>
<p>Au Jour de paye, <b>toutes</b> tes Notifs partent à la défausse, même celles qui ne coûtaient rien (les assurances gardées, elles, restent).</p>`,
  },
  factures: {
    title: '🧾 Factures & frais',
    body: `<p>Factures, dépenses, honoraires médicaux, frais de garage et frais de vacances <b>ne se paient pas tout de suite</b> : tu les gardes et tu les règles toutes à la banque lors de ton <b>Jour de paye</b>.</p>
<p>Une assurance <b>santé</b> gardée annule tous les honoraires médicaux ; une assurance <b>auto</b> gardée annule toutes les factures de garage.</p>
<p>Pas assez d’argent à ce moment-là ? Tu dois prendre un <b>prêt</b> (ou un complément de prêt).</p>`,
  },
  assurance: {
    title: '🛡️ Assurances santé & auto',
    body: `<p>Les assurances sont <b>facultatives</b>. Quand tu en pioches une, tu décides :</p>
<ul><li><b>La garder</b> : tu paies <b>tout de suite</b> sa prime à la banque (santé <b>450 €</b>, auto <b>600 €</b>). Pas assez d’argent ? Prêt.</li>
<li><b>La jeter</b> : elle part à la défausse, tu ne paies rien.</li></ul>
<p>Gardée, elle te protège <b>pour toute la partie</b> : à chaque Jour de paye, l’assurance <b>santé</b> annule tous tes <b>honoraires médicaux</b>, l’assurance <b>auto</b> toutes tes <b>factures de garage</b>.</p>
<p>Une deuxième assurance du même type n’apporte rien : tu peux la refuser. Au Jour de paye, tu peux revendre une assurance aux <b>enchères</b> ou à la banque (moitié de la prime). Elle ne compte pas dans le capital final.</p>`,
  },
  besoin: {
    title: '🎰 Besoin d’argent ?',
    body: `<p>Garde cette carte et utilise-la <b>à n’importe quel moment</b>, même pendant le tour d’un autre.</p>
<ul><li>Mise une somme <b>inférieure à 300 €</b> (de 1 à 299 €) puis lance le dé.</li>
<li><b>5 ou 6</b> : la banque te verse <b>10 fois ta mise</b>.</li>
<li>Autre chiffre : ta mise part dans la <b>cagnotte</b>.</li></ul>
<p>La carte va à la défausse après usage. Non utilisée, elle est défaussée au Jour de paye. Un 6 ici ne fait pas gagner la cagnotte.</p>`,
  },
  acquisition: {
    title: '🛍️ Bon plan (Acquisition)',
    body: `<p>Sur une case Bon plan, retourne la première carte de la pioche.</p>
<ul><li><b>Ça te tente</b> : paie le prix d’achat à la banque et garde la carte.</li>
<li><b>Bof</b> : remets-la à la défausse.</li></ul>
<p>Pas assez d’argent ? Retire de ton épargne (frais de 150 €), emprunte, ou combine les deux, puis achète.</p>
<p>Tu peux posséder autant de Bons plans que tu veux. Tu les revends sur les cases <b>Revends !</b> à leur valeur réelle.</p>
<p>Exemple : acheté 1000 €, revendu 1800 € → 800 € de bénéfice.</p>`,
  },
  vendez: {
    title: '🤑 Revends ! (Vendez !)',
    body: `<p>Tu peux vendre <b>un seul</b> de tes Bons plans (celui que tu veux), ou aucun.</p>
<p>La banque te le rachète à sa <b>valeur réelle</b> indiquée sur la carte, puis la carte part à la défausse.</p>
<p>Après chaque vente, tous les joueurs lancent le dé pour la <b>commission</b>.</p>`,
  },
  commission: {
    title: '🤝 Commission',
    body: `<p>Dès qu’un Bon plan est revendu, <b>tous les joueurs</b> lancent le dé, le vendeur et les joueurs ayant fini compris.</p>
<p>Le plus haut score touche la <b>commission</b> inscrite sur la carte, payée par la banque. En cas d’égalité, seuls les ex æquo relancent.</p>
<p>Un 6 ici ne fait pas gagner la cagnotte.</p>`,
  },
  news: {
    title: '📰 Breaking news (Quoi de neuf ?)',
    body: `<p>Pioche la première carte Breaking news, applique-la, puis défausse-la.</p>
<ul><li><b>Cotise pour la cagnotte</b> : verse la somme indiquée dans la cagnotte.</li>
<li><b>Garde les sous</b> : la banque te verse la somme indiquée.</li></ul>`,
  },
  loterie: {
    title: '🎟️ Loto du groupe (Loterie)',
    body: `<p>La banque met <b>1000 €</b> en jeu.</p>
<ul><li>Chaque joueur qui le souhaite (rien d’obligatoire, joueurs ayant fini compris) mise <b>100 €</b> et choisit un chiffre de 1 à 6 <b>que personne n’a déjà pris</b>.</li>
<li>Le joueur arrivé sur la case lance le dé. Celui dont le chiffre sort <b>empoche tout</b> : les 1000 € + toutes les mises.</li>
<li>Aucun chiffre choisi ne sort ? On relance jusqu’à ce qu’il y ait un gagnant.</li></ul>
<p>Si personne ne mise, il n’y a pas de tirage. Un 6 au loto ne fait pas gagner la cagnotte.</p>`,
  },
  anniversaire: {
    title: '🎂 Ton anniv (Bon anniversaire)',
    body: `<p>C’est ta fête ! <b>Chaque autre joueur</b> te donne <b>150 €</b> en cadeau, y compris ceux qui ont déjà fini la partie.</p>`,
  },
  caisse: {
    title: '🗳️ Campagne électorale (Caisse électorale)',
    body: `<p><b>Tout le monde</b> (sauf les joueurs qui ont fini) doit verser <b>150 €</b> dans la cagnotte.</p>`,
  },
  dimanche: {
    title: '🛋️ Dimanche canap',
    body: `<p>Repos total : il ne se passe rien. C’est la seule case du mois où tu peux souffler.</p>`,
  },
  heure: {
    title: '⏰ Changement d’heure',
    body: `<p>Quand quelqu’un arrive sur cette case, <b>tous les joueurs encore en jeu reculent d’une case</b> et appliquent la case où ils arrivent.</p>
<ul><li>Celui qui recule depuis <b>DÉPART</b> va directement au <b>31</b> et touche <b>1500 €</b> de la banque (simple cadeau, ce n’est pas un Jour de paye), puis il revient à DÉPART.</li>
<li>Celui qui, en reculant, retombe sur la case Changement d’heure va à la place au <b>Bon plan du 25</b>.</li></ul>`,
  },
  paye: {
    title: '💶 Jour de paye (31)',
    body: `<p><b>STOP !</b> Tu t’arrêtes ici même si ton dé allait plus loin. Puis, dans cet ordre :</p>
<ul><li>1. Tu touches ton <b>salaire de 1500 €</b>.</li>
<li>2. Tu touches les <b>intérêts de ton épargne</b>.</li>
<li>3. Tu paies à la banque <b>10 % d’intérêts</b> sur ce que tu dois encore (sauf sur les prêts pris ce mois-ci).</li>
<li>4. Tu rembourses tes prêts, en tout, en partie (par tranches de 1500 €) ou pas du tout.</li>
<li>5. Tu règles toutes les factures du mois (tes assurances annulent honoraires médicaux / factures de garage). Pas assez ? Prends un prêt.</li>
<li>6. Toutes tes Notifs vont à la défausse (tes assurances restent).</li>
<li>7. Ton pion retourne à <b>DÉPART</b> pour un nouveau mois.</li></ul>
<p>Si tu ne peux pas rembourser, tu peux mettre tes Bons plans et assurances aux <b>enchères</b>.</p>
<p>Après ton <b>dernier mois</b>, tes Bons plans (et tes assurances) encore en main sont <b>perdus</b> : ton pion reste sur le 31 et tu attends la fin.</p>`,
  },
  epargne: {
    title: '🐷 Épargne',
    body: `<p>Place de l’argent sur ton livret pour toucher des <b>intérêts</b> à chaque Jour de paye (exemple officiel : 200 € épargnés rapportent 50 €).</p>
<ul><li><b>Dépôt</b> : possible quand tu veux, tant que ton pion est <b>avant la case 23</b>. Une fois la case 23 passée, plus de dépôt pour ce mois.</li>
<li><b>Retrait</b> : possible à tout moment, mais chaque retrait coûte <b>150 € de frais</b> à la banque, quel que soit le montant.</li></ul>
<p>Dans ce jeu, le barème appliqué est de <b>25 € par tranche complète de 100 €</b> épargnés.</p>`,
  },
  prets: {
    title: '🏦 Prêts',
    body: `<p>Tu peux emprunter à la banque <b>à tout moment</b>, par tranches de <b>1500 €</b> (une carte PRÊT par tranche). Exemple : 3000 € = 2 cartes PRÊT.</p>
<ul><li>À chaque Jour de paye, tu paies d’abord <b>10 % d’intérêts</b> sur le solde encore dû.</li>
<li>Le mois où tu as obtenu un prêt, tu ne dois <b>rien</b> dessus, pas même les intérêts.</li>
<li>Tu peux ensuite rembourser tout, une partie (toujours par tranches de 1500 €) ou reporter.</li></ul>
<p>Si un paiement obligatoire dépasse ton argent, le jeu t’accorde automatiquement le nombre de prêts nécessaire.</p>`,
  },
  encheres: {
    title: '🔨 Enchères',
    body: `<p>Si tu n’arrives pas à rembourser tes dettes à ton Jour de paye, tu peux <b>mettre aux enchères</b> tes Bons plans et tes assurances : la carte va au <b>plus offrant</b>.</p>
<p>Si personne n’en veut, tu peux la revendre à la banque, mais pour seulement <b>la moitié de son prix d’achat</b> (pour une assurance : la moitié de sa prime).</p>
<p>Une assurance vendue ne te protège plus.</p>`,
  },
  fin: {
    title: '🏁 Fin de la partie',
    body: `<p>Quand tous les joueurs ont bouclé le nombre de mois prévu, chacun calcule son capital (les factures sont déjà réglées) :</p>
<p><b>argent + épargne − 1500 € par prêt non remboursé</b>.</p>
<p>Le plus gros capital gagne. Si tout le monde est endetté, c’est le <b>moins endetté</b> qui l’emporte.</p>
<p>En attendant les autres, un joueur qui a fini peut encore jouer au <b>Loto du groupe</b>, et doit payer les <b>Ton anniv</b>.</p>`,
  },
};

export const RULES_ORDER = [
  'but', 'preparation', 'tour', 'cagnotte',
  'notifs', 'factures', 'assurance', 'besoin',
  'acquisition', 'vendez', 'commission',
  'news', 'loterie', 'anniversaire', 'caisse', 'dimanche', 'heure',
  'paye', 'epargne', 'prets', 'encheres', 'fin',
];

export const QUICK = {
  but: 'Gagne celui qui a le plus gros capital (argent + épargne − prêts) à la fin.',
  preparation: '1500 € chacun, livret vide, pion sur DÉPART ; on choisit le nombre de mois.',
  tour: 'Lance un dé, avance, applique la case. Le 31 t’arrête toujours.',
  cagnotte: 'Un 6 au dé de déplacement de ton tour = tu rafles la cagnotte.',
  notifs: 'Pioche 1, 2 ou 3 Notifs et garde-les jusqu’à ton Jour de paye.',
  factures: 'Factures et frais se paient au Jour de paye ; tes assurances annulent les frais médicaux / de garage.',
  assurance: 'Optionnelle, payée tout de suite : santé (450 €) ou auto (600 €), elle annule tes frais médicaux / de garage toute la partie.',
  besoin: 'À tout moment : mise < 300 €, 5 ou 6 au dé = 10× la mise, sinon mise à la cagnotte.',
  acquisition: 'Achète le Bon plan au prix indiqué ou laisse-le ; revends-le plus tard à sa valeur réelle.',
  vendez: 'Vends UN de tes Bons plans à sa valeur réelle (ou aucun).',
  commission: 'Après une vente, tout le monde lance le dé : le plus haut touche la commission.',
  news: 'Pioche une Breaking news : cotise à la cagnotte ou reçois de l’argent de la banque.',
  loterie: 'Mise 100 € sur un chiffre libre : le chiffre tiré rafle 1000 € + les mises.',
  anniversaire: 'Chaque autre joueur te donne 150 €.',
  caisse: 'Tous les joueurs en jeu versent 150 € dans la cagnotte.',
  dimanche: 'Repos : rien ne se passe.',
  heure: 'Tous les joueurs en jeu reculent d’une case et appliquent la nouvelle case.',
  paye: 'STOP : salaire 1500 €, intérêts, prêts, factures, puis retour à DÉPART.',
  epargne: 'Dépôt avant la case 23, retrait à tout moment (150 € de frais), intérêts au Jour de paye.',
  prets: 'Prêts par tranches de 1500 €, 10 % d’intérêts par mois (sauf le mois d’obtention).',
  encheres: 'Coincé au Jour de paye ? Mets Bons plans et assurances aux enchères, sinon vente à la banque à moitié prix.',
  fin: 'Capital = argent + épargne − 1500 € par prêt restant ; le plus gros gagne.',
};
