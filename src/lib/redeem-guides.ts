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
          fr: "Ouvre la page de recharge où ce code s'utilise et choisis Mobile Legends.",
          ht: "Louvri paj rechaj kote kòd sa a itilize a epi chwazi Mobile Legends.",
        },
        {
          fr: "Entre ton User ID, ton Zone ID et le code, puis valide.",
          ht: "Mete User ID, Zone ID ak kòd la, epi valide.",
        },
        {
          fr: "Les diamants arrivent dans ton compte en quelques minutes.",
          ht: "Dyaman yo rive sou kont ou nan kèk minit.",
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
          fr: "Dans le jeu, ouvre ton profil et note ton UID.",
          ht: "Nan jwèt la, louvri pwofil ou epi note UID ou.",
        },
        {
          fr: "Ouvre la page de recharge où ce code s'utilise et choisis Call of Duty Mobile.",
          ht: "Louvri paj rechaj kote kòd sa a itilize a epi chwazi Call of Duty Mobile.",
        },
        {
          fr: "Entre ton UID et le code, puis valide.",
          ht: "Mete UID ou ak kòd la, epi valide.",
        },
        {
          fr: "Les CP sont ajoutés à ton compte en quelques minutes.",
          ht: "CP yo ajoute sou kont ou nan kèk minit.",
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
          fr: "Ouvre le menu « … » puis choisis « Utiliser un code ».",
          ht: "Louvri meni « … » a epi chwazi « Itilize yon kòd ».",
        },
        {
          fr: "Entre le code et confirme : le crédit est ajouté à ton compte PSN.",
          ht: "Antre kòd la epi konfime : kredi a ajoute sou kont PSN ou.",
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
