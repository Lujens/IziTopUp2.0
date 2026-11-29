// How a player redeems their code, per game. Shown on the confirmation and order pages.
// Each game is matched by keywords found in the product slug or name.
// To change a guide, edit its steps / link here; nothing else needs to change.

type Text = { fr: string; ht: string };

export type RedeemGuide = {
  game: string;
  /** Official page where the code is entered, when there is one. */
  url?: string;
  urlLabel?: Text;
  steps: Text[];
  tip?: Text;
};

const GUIDES: Array<{ match: string[]; guide: RedeemGuide }> = [
  {
    match: ["pubg"],
    guide: {
      game: "PUBG Mobile",
      url: "https://www.midasbuy.com/midasbuy/ot/redeem/pubgm",
      urlLabel: { fr: "Ouvrir Midasbuy (Redeem)", ht: "Louvri Midasbuy (Redeem)" },
      steps: [
        {
          fr: "Copie ton code avec le bouton « Copier ».",
          ht: "Kopye kòd ou a ak bouton « Kopye » a.",
        },
        {
          fr: "Ouvre la page Redeem de Midasbuy pour PUBG Mobile (bouton ci-dessous).",
          ht: "Louvri paj Redeem Midasbuy pou PUBG Mobile (bouton anba a).",
        },
        {
          fr: "Entre ton ID joueur (dans le jeu : touche ton avatar, l'ID est sous ton nom).",
          ht: "Mete ID jwè ou (nan jwèt la : peze sou avatar ou, ID a anba non ou).",
        },
        {
          fr: "Colle le code dans « Redemption code », vérifie le pseudo affiché, puis valide.",
          ht: "Kole kòd la nan « Redemption code », verifye non ki parèt la, epi valide.",
        },
        {
          fr: "Les UC arrivent dans ta boîte mail du jeu en quelques minutes.",
          ht: "UC yo rive nan bwat mesaj jwèt la nan kèk minit.",
        },
      ],
    },
  },
  {
    match: ["free-fire", "freefire", "free fire"],
    guide: {
      game: "Free Fire",
      url: "https://reward.ff.garena.com",
      urlLabel: { fr: "Ouvrir le site Garena Rewards", ht: "Louvri sit Garena Rewards" },
      steps: [
        {
          fr: "Copie ton code avec le bouton « Copier ».",
          ht: "Kopye kòd ou a ak bouton « Kopye » a.",
        },
        {
          fr: "Ton compte Free Fire doit être lié (les comptes invités ne peuvent pas utiliser de code) : dans le jeu, Paramètres > Compte, lie-le à Google, Facebook, Apple ID, X, VK ou Huawei ID.",
          ht: "Kont Free Fire ou dwe konekte (kont envite pa ka itilize kòd) : nan jwèt la, Paramèt > Kont, konekte l ak Google, Facebook, Apple ID, X, VK oswa Huawei ID.",
        },
        {
          fr: "Ouvre le site officiel Garena Rewards (bouton ci-dessous) et connecte-toi avec le même compte que celui lié au jeu.",
          ht: "Louvri sit ofisyèl Garena Rewards la (bouton anba a) epi konekte ak menm kont ki konekte ak jwèt la.",
        },
        {
          fr: "Vérifie que ton pseudo et ta région s'affichent correctement.",
          ht: "Verifye non jwè ou ak rejyon ou parèt kòrèkteman.",
        },
        {
          fr: "Colle le code (lettres majuscules et chiffres, sans espace) puis clique sur « Confirm ».",
          ht: "Kole kòd la (lèt majiskil ak chif, san espas) epi klike sou « Confirm ».",
        },
        {
          fr: "Ouvre le jeu et regarde l'onglet Mail : les diamants arrivent en quelques minutes (parfois jusqu'à 24 h).",
          ht: "Louvri jwèt la epi gade nan Mail : dyaman yo rive nan kèk minit (pafwa jiska 24 è).",
        },
      ],
    },
  },
  {
    match: ["mobile-legends", "mobile legends", "mlbb"],
    guide: {
      game: "Mobile Legends",
      steps: [
        {
          fr: "Copie ton code avec le bouton « Copier ».",
          ht: "Kopye kòd ou a ak bouton « Kopye » a.",
        },
        {
          fr: "Dans le jeu, touche ton avatar : note ton User ID et ton Zone ID (le nombre entre parenthèses).",
          ht: "Nan jwèt la, peze sou avatar ou : note User ID ou ak Zone ID ou (chif ki nan parantèz la).",
        },
        {
          fr: "Ouvre la page officielle « Code Exchange » de Mobile Legends et entre ton code, ton User ID et ton Zone ID.",
          ht: "Louvri paj ofisyèl « Code Exchange » Mobile Legends la epi mete kòd ou, User ID ak Zone ID ou.",
        },
        {
          fr: "Touche « Send » à côté du code de vérification : un code temporaire arrive dans le Mail du jeu.",
          ht: "Peze « Send » bò kòd verifikasyon an : yon kòd tanporè rive nan Mail jwèt la.",
        },
        {
          fr: "Copie ce code de vérification depuis le Mail du jeu, colle-le sur la page, puis touche « Redeem ».",
          ht: "Kopye kòd verifikasyon sa a nan Mail jwèt la, kole l sou paj la, epi peze « Redeem ».",
        },
        {
          fr: "Les diamants arrivent dans le Mail du jeu. Ne donne jamais ton mot de passe : la page ne le demande pas.",
          ht: "Dyaman yo rive nan Mail jwèt la. Pa janm bay modpas ou : paj la pa mande l.",
        },
      ],
    },
  },
  {
    match: ["call-of-duty", "call of duty", "codm"],
    guide: {
      game: "Call of Duty Mobile",
      steps: [
        {
          fr: "Copie ton code avec le bouton « Copier ».",
          ht: "Kopye kòd ou a ak bouton « Kopye » a.",
        },
        {
          fr: "Dans le jeu, touche ton profil et note ton UID (version Activision du jeu).",
          ht: "Nan jwèt la, peze sou pwofil ou epi note UID ou (vèsyon Activision jwèt la).",
        },
        {
          fr: "Ouvre le centre de rédemption officiel Call of Duty Mobile d'Activision.",
          ht: "Louvri sant rediksyon ofisyèl Call of Duty Mobile Activision la.",
        },
        {
          fr: "Entre ton UID, le code et le code de vérification (captcha), puis valide. Ton mot de passe n'est jamais demandé.",
          ht: "Mete UID ou, kòd la ak kòd verifikasyon an (captcha), epi valide. Yo pa janm mande modpas ou.",
        },
        {
          fr: "Les CP arrivent dans la boîte Mail du jeu en quelques minutes.",
          ht: "CP yo rive nan bwat Mail jwèt la nan kèk minit.",
        },
      ],
    },
  },
];

const MORE_GUIDES: Array<{ match: string[]; guide: RedeemGuide }> = [
  {
    match: ["fortnite"],
    guide: {
      game: "Fortnite",
      url: "https://www.fortnite.com/vbuckscard",
      urlLabel: { fr: "Ouvrir la page V-Bucks", ht: "Louvri paj V-Bucks la" },
      steps: [
        {
          fr: "Copie ton code avec le bouton « Copier ».",
          ht: "Kopye kòd ou a ak bouton « Kopye » a.",
        },
        {
          fr: "Ouvre la page officielle d'activation des cartes V-Bucks (bouton ci-dessous).",
          ht: "Louvri paj ofisyèl pou aktive kat V-Bucks (bouton anba a).",
        },
        {
          fr: "Connecte-toi avec ton compte Epic Games (celui de ton Fortnite).",
          ht: "Konekte ak kont Epic Games ou (sa ki gen Fortnite ou a).",
        },
        {
          fr: "Colle le code, confirme : les V-Bucks apparaissent dans le jeu.",
          ht: "Kole kòd la, konfime : V-Bucks yo parèt nan jwèt la.",
        },
      ],
    },
  },
  {
    match: ["steam"],
    guide: {
      game: "Steam",
      url: "https://store.steampowered.com/account/redeemwalletcode",
      urlLabel: { fr: "Ouvrir Steam (activer un code)", ht: "Louvri Steam (aktive yon kòd)" },
      steps: [
        {
          fr: "Copie ton code avec le bouton « Copier ».",
          ht: "Kopye kòd ou a ak bouton « Kopye » a.",
        },
        {
          fr: "Connecte-toi à ton compte Steam et ouvre la page « Utiliser un code de porte-monnaie Steam ».",
          ht: "Konekte sou kont Steam ou epi louvri paj « Itilize yon kòd bous Steam » nan.",
        },
        {
          fr: "Colle le code et valide : le montant est ajouté à ton porte-monnaie Steam.",
          ht: "Kole kòd la epi valide : lajan an ajoute nan bous Steam ou.",
        },
      ],
    },
  },
  {
    match: ["playstation", "psn"],
    guide: {
      game: "PlayStation",
      url: "https://www.playstation.com/redeem",
      urlLabel: { fr: "Guide officiel PlayStation", ht: "Gid ofisyèl PlayStation" },
      steps: [
        {
          fr: "Copie ton code avec le bouton « Copier ».",
          ht: "Kopye kòd ou a ak bouton « Kopye » a.",
        },
        {
          fr: "Sur ta console, ouvre le PlayStation Store.",
          ht: "Sou konsòl ou, louvri PlayStation Store.",
        },
        {
          fr: "Touche ton profil en haut de l'écran, puis choisis « Utiliser un code » (Redeem Code).",
          ht: "Peze sou pwofil ou anlè ekran an, epi chwazi « Itilize yon kòd » (Redeem Code).",
        },
        {
          fr: "Entre le code de 12 caractères et touche « Continuer » : le crédit est ajouté à ton compte PSN.",
          ht: "Antre kòd 12 karaktè a epi peze « Kontinye » : kredi a ajoute sou kont PSN ou.",
        },
        {
          fr: "Le code ne marche que dans la même région PlayStation Store que ton compte.",
          ht: "Kòd la mache sèlman nan menm rejyon PlayStation Store ak kont ou.",
        },
      ],
    },
  },
  {
    match: ["clash-of-clans", "clash of clans"],
    guide: {
      game: "Clash of Clans",
      url: "https://store.supercell.com",
      urlLabel: { fr: "Ouvrir le Supercell Store", ht: "Louvri Supercell Store" },
      steps: [
        {
          fr: "Copie ton code avec le bouton « Copier ».",
          ht: "Kopye kòd ou a ak bouton « Kopye » a.",
        },
        {
          fr: "Ouvre le Supercell Store officiel et connecte-toi avec le même Supercell ID que dans le jeu.",
          ht: "Louvri Supercell Store ofisyèl la epi konekte ak menm Supercell ID ou itilize nan jwèt la.",
        },
        {
          fr: "Utilise la carte cadeau / le code (option « Redeem » en bas de la page) pour l'ajouter à ton solde.",
          ht: "Itilize kat kado a / kòd la (opsyon « Redeem » anba paj la) pou ajoute l sou balans ou.",
        },
        {
          fr: "Choisis Clash of Clans, achète tes gemmes avec ce solde : elles arrivent dans le jeu.",
          ht: "Chwazi Clash of Clans, achte jèm ou yo ak balans sa a : yo rive nan jwèt la.",
        },
      ],
    },
  },
];

GUIDES.push(...MORE_GUIDES);

const FALLBACK: RedeemGuide = {
  game: "",
  steps: [
    {
      fr: "Copie ton code avec le bouton « Copier ».",
      ht: "Kopye kòd ou a ak bouton « Kopye » a.",
    },
    {
      fr: "Ouvre la page de recharge officielle du jeu et connecte-toi avec ton ID joueur.",
      ht: "Louvri paj rechaj ofisyèl jwèt la epi konekte ak ID jwè ou.",
    },
    {
      fr: "Colle le code dans le champ prévu et valide.",
      ht: "Kole kòd la nan plas ki fèt pou li a epi valide.",
    },
  ],
};

export function findRedeemGuide(product: { slug?: unknown; name?: unknown }): RedeemGuide {
  const haystack = `${String(product.slug ?? "")} ${String(product.name ?? "")}`.toLowerCase();
  const hit = GUIDES.find((g) => g.match.some((k) => haystack.includes(k)));
  if (hit) return hit.guide;
  return { ...FALLBACK, game: String(product.name ?? "") };
}
