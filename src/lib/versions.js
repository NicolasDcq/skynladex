import { foilLayer } from "./foils.js";

/*
 * Versions d'une même carte. Chacune est rangée à part, sous la clé « carte~version » ; la version
 * de base garde la clé de la carte seule : c'est « Normale », ou « Holo » si la carte n'existe pas
 * autrement. `foil` reconnaît le motif des reverses dans les fiches TCGdex.
 * Les tirages particuliers (Cosmos, tampon d'un magasin, jumbo…) ont un id tiré de leur fiche, où
 * « f- » annonce la finition : « reverse_f-cosmos », « normal_gamestop », « holo_jumbo ».
 */
export const VERSIONS = [
  { id: "", label: "Normale" },
  { id: "r", label: "Reverse" },
  { id: "h", label: "Holo" },
  { id: "e", label: "1re édition" },
  { id: "pb", label: "Reverse Poké Ball", badge: "Poké Ball", foil: /pok.?.?ball/i },
  { id: "mb", label: "Reverse Master Ball", badge: "Master Ball", foil: /master/i },
  { id: "en", label: "Reverse Énergie", badge: "Énergie", foil: /^([ée]nergie|energy)/i },
  { id: "co", label: "Reverse Copain Ball", badge: "Copain Ball", foil: /copain|friend/i },
  { id: "lo", label: "Reverse Love Ball", badge: "Love Ball", foil: /love/i },
  { id: "ra", label: "Reverse Rapide Ball", badge: "Rapide Ball", foil: /rapide|quick/i },
  { id: "so", label: "Reverse Sombre Ball", badge: "Sombre Ball", foil: /sombre|dusk/i },
  { id: "tr", label: "Reverse Team Rocket", badge: "Team Rocket", foil: /rocket/i },
  { id: "o", label: "Autre tirage, absent des fiches", badge: "Spéciale" },
];

const TYPES = { normal: "Normale", holo: "Holo", reverse: "Reverse" };
const FOILS = {
  or: "dorée",
  gold: "dorée",
  rainbow: "arc-en-ciel",
  galaxie: "Galaxie",
  "cracked-ice": "glace brisée",
  tinsel: "guirlande",
  mirror: "miroir",
  league: "Ligue",
  "player-reward": "Récompense joueur",
};
const STAMPS = {
  "logo-de-la-serie": "logo de la série",
  "set-logo": "logo de la série",
  gamestop: "GameStop",
  "eb-games": "EB Games",
  mcdonalds: "McDonald's",
  "comic-con": "Comic-Con",
  "pokemon-center": "Pokémon Center",
  "pre-release": "Avant-première",
  snowflake: "flocon",
  "countdown-calendar": "calendrier de l'Avent",
  "trick-or-trade": "Halloween",
  "player-rewards-program": "Play! Pokémon",
  "programme-professeur": "Programme Professeur",
  "pokemon-together": "Pokémon Together",
  "pokemon-day": "Journée Pokémon",
  "30th-pokeday": "Journée Pokémon 30 ans",
  "30th-anniversary": "30e anniversaire",
  "25e-anniversaire": "25e anniversaire",
  "25th-celebration": "25e anniversaire",
  "regional-championships": "Championnats régionaux",
  "distributor-meeting": "réunion des distributeurs",
  "defi-d-arene": "Défi d'Arène",
};

const slug = (text) =>
  String(text).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const words = (id) => id.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

/** Nom d'un tirage particulier, d'après son seul id : la collection s'affiche aussi sans réseau. */
function describe(id) {
  const [type, ...rest] = id.split("_");
  const foils = rest.filter((p) => p.startsWith("f-")).map((p) => FOILS[p.slice(2)] ?? words(p.slice(2)));
  const stamps = rest.filter((p) => !p.startsWith("f-") && p !== "jumbo").map((p) => STAMPS[p] ?? words(p));
  const jumbo = rest.includes("jumbo") ? ["jumbo"] : [];
  const label = [TYPES[type] ?? words(type), ...foils, ...jumbo].join(" ") + (stamps.length ? `, tampon ${stamps.join(" et ")}` : "");
  const badge = jumbo.length ? "Jumbo" : stamps.length ? stamps.join(" ") : label;
  return { id, label, badge: badge.charAt(0).toUpperCase() + badge.slice(1) };
}

/** « carte~version@langue#état » ; lang vide si c'est celle de la fiche (languages.js), état vide pour Near Mint (conditions.js). */
export const versionKey = (cardId, version = "", lang = "", state = "") =>
  cardId + (version && `~${version}`) + (lang && `@${lang}`) + (state && `#${state}`);

export function splitKey(key) {
  const [full, state = ""] = key.split("#");
  const [rest, lang = ""] = full.split("@");
  const [id, version = ""] = rest.split("~");
  return { id, version, lang, state };
}

/** Étiquette sur la pochette. Rien pour la version de base. */
export function versionBadge(version) {
  if (!version) return "";
  const known = version.includes("_") ? describe(version) : (VERSIONS.find((v) => v.id === version) ?? VERSIONS.at(-1));
  return known.badge ?? known.label;
}

/** Reflet à dessiner sur l'image : celui de « Holo », des reverses, d'un motif, ou aucun ("e"). */
export function versionFoil(version) {
  if (!version.includes("_")) return version;
  if (version.includes("_f-")) return "o";
  return { normal: "e", holo: "h" }[version.split("_")[0]] ?? "r";
}

/** Noms français des raretés que TCGdex traduit mal, ou donne en anglais. */
const RARITIES = {
  "sans rareté": "",
  none: "",
  common: "Commune",
  uncommon: "Peu commune",
  "peu commune": "Peu commune",
  "ultra rare": "Ultra rare",
  "magnifique rare": "Rare secrète",
  "secret rare": "Rare secrète",
  magnifique: "Rare magnifique",
  "radieux rare": "Rare radieuse",
  "rare holo lv.x": "Rare Holo NIV.X",
  "shiny rare": "Chromatique rare",
  "shiny rare v": "Chromatique rare V",
  "shiny rare vmax": "Chromatique rare VMAX",
  "méga hyper rare": "Méga hyper rare",
  "mega attack rare": "Méga-attaque rare",
  "futuristic rare": "Futuriste rare",
};
const BASIC = /^(|Commune|Peu commune|Rare|Rare Holo)$/;

/** « ex », « EX », « GX », « V »… dans un nom de carte. */
const mechanicOf = (name = "") => /[-\u2011 ](ex|EX|GX|VMAX|VSTAR|V)(?=$|\s)/.exec(name)?.[1] ?? "";

/** Vraie rareté d'une carte. Les fiches notent les anciennes ex et EX « Rare » tout court. */
export function rarityOf(details) {
  const given = details?.rarity ?? "";
  const rarity = RARITIES[given.toLowerCase()] ?? given.replace(/^Holo Rare/, "Rare Holo");
  if (/^(basep|np|dpp|bwp)-/.test(details?.id)) return "Promo"; // promos notées « Commune »
  const mechanic = mechanicOf(details?.name);
  // « V » seul peut être la lettre d'un Zarbi.
  if (!mechanic || mechanic === "V" || !BASIC.test(rarity)) return rarity;
  return rarity ? `Rare Holo ${mechanic}` : mechanic;
}

/**
 * Nom de la version de base : une ex ou une illustration rare n'est pas une « Holo », c'est sa rareté qui
 * la nomme. « Normale » et « Holo » restent pour les cartes ordinaires, où ils distinguent les tirages.
 */
function baseLabel(details, finish) {
  const rarity = rarityOf(details);
  if (rarity === "Promo" && !mechanicOf(details.name)) return finish === "Holo" ? "Promo Holo" : finish;
  if (!BASIC.test(rarity)) return rarity;
  return finish === "Holo" && /^Rare/.test(rarity) ? "Rare Holo" : finish;
}

/** Extensions d'avant 2002 : les reverses n'existaient pas encore. */
const BEFORE_REVERSE = /^(base|gym|neo|si|bog|wp|jumbo)/;

const isStandard = (v) => /^standard$/i.test(v.size ?? "Standard"); // écrit avec ou sans majuscule
const isPlain = (v) => !v.foil && !v.stamp?.length && isStandard(v);

/** Séries EX : le logo de la série est imprimé sur toutes les reverses, ce n'est pas un tampon à part. */
function plainReverse(variants) {
  if (variants.some((v) => /^reverse$/i.test(v.type) && isPlain(v))) return variants;
  return variants.map((v) => (/^reverse$/i.test(v.type) && [v.stamp ?? []].flat().every((t) => /^(set-logo|logo-de-la-serie)$/.test(slug(t))) ? { ...v, stamp: undefined } : v));
}

function idOf(v) {
  const type = String(v.type).toLowerCase();
  const stamps = [v.stamp ?? []].flat();
  if (stamps.some((t) => /^(1re|1st|first)/i.test(t))) return "e";
  if (isPlain(v)) return type === "reverse" ? "r" : type;
  const jumbo = !isStandard(v);
  const pattern = !stamps.length && !jumbo && type === "reverse" && VERSIONS.find((known) => known.foil?.test(v.foil));
  if (pattern) return pattern.id;
  return [type, v.foil && `f-${slug(v.foil)}`, ...stamps.map(slug), jumbo && "jumbo"].filter(Boolean).join("_");
}

/** Variantes d'une fiche. Celles que TCGdex invente faute de données sont remplacées par ce que vend TCGplayer. */
function variantsOf(details) {
  const listed = details?.variants_detailed ?? [];
  const sold = Object.keys(details?.pricing?.tcgplayer ?? {}).filter((k) => typeof details.pricing.tcgplayer[k] === "object");
  const real = listed.some((v) => v.variantId !== "generated");
  const flags = details?.variants ?? {};
  let variants = listed;
  if (!real) {
    const first = sold.some((k) => k.startsWith("1st")) || (!sold.length && flags.firstEdition);
    const holo = sold.length ? sold.some((k) => /^(unlimited-|1st-edition-)?holofoil$/.test(k)) : flags.holo;
    const normal = sold.length ? ["normal", "unlimited", "1st-edition"].some((k) => sold.includes(k)) : flags.normal;
    variants = [
      normal && { type: "normal" },
      holo && { type: "holo" },
      !sold.length && flags.reverse && { type: "reverse" },
      first && { type: normal ? "normal" : "holo", stamp: ["1re Édition"] },
    ].filter(Boolean);
  }
  // Promos holo notées « normales » par erreur : TCGplayer ne les vend qu'en holo.
  const onlyHolo = sold.length > 0 && sold.every((k) => k === "holofoil");
  if (onlyHolo && variants.length === 1 && isPlain(variants[0]) && /^normal$/i.test(variants[0].type)) variants = [{ ...variants[0], type: "holo" }];
  // Seule la reverse est souvent oubliée, même dans une fiche détaillée.
  if (sold.includes("reverse-holofoil") && !variants.some((v) => /^reverse$/i.test(v.type))) variants = [...variants, { type: "reverse" }];
  if (/^ex\d/.test(details?.id)) variants = plainReverse(variants);
  return { variants, sure: sold.length > 0 };
}

/**
 * Tirages d'une carte d'après sa fiche TCGdex : { list, guessed, patterned }.
 * list : [{ id, label, badge, variants, special }], la version de base (id "") en tête ;
 * special : tampon ou jumbo, plus rare. guessed : une reverse probable, que rien ne confirme.
 */
export function versionsOf(details) {
  const { variants, sure } = variantsOf(details);
  const found = new Map();
  for (const v of variants) {
    const id = idOf(v);
    found.set(id, [...(found.get(id) ?? []), v]);
  }
  const ids = [...found.keys()];
  const special = (id) => id.includes("_") && id.split("_").slice(1).some((p) => !p.startsWith("f-"));
  // Une carte peut n'exister qu'en Holo Cosmos ou qu'avec un tampon : c'est alors sa version de base.
  const only = (test) => ids.find((id) => id.includes("_") && !id.endsWith("jumbo") && test(id));
  const base =
    ["normal", "holo"].find((id) => found.has(id)) ?? only((id) => !special(id) && !id.startsWith("reverse")) ?? only((id) => !id.startsWith("reverse"));
  // La seule holo d'une carte normale garde l'id "h", même si sa finition est particulière.
  const holo = base === "normal" ? (found.has("holo") ? "holo" : ids.find((id) => id.startsWith("holo_") && !special(id))) : undefined;

  const nameOf = (id) => (id.includes("_") ? describe(id).label : TYPES[id]);
  const list = [{ id: "", label: baseLabel(details, base ? nameOf(base).split(",")[0] : "Normale"), variants: found.get(base) ?? [], special: false }];
  for (const known of VERSIONS) {
    if (known.id === "h" && holo) list.push({ ...known, label: nameOf(holo), variants: found.get(holo), special: false });
    else if (known.id && found.has(known.id)) list.push({ ...known, variants: found.get(known.id), special: false });
  }
  for (const id of ids)
    if (id.includes("_") && id !== base && id !== holo) list.push({ ...describe(id), variants: found.get(id), special: special(id) });

  const has = (id) => list.some((v) => v.id === id);
  // Reverse que la fiche ignore, mais dont on a le vrai reflet.
  if (details && !has("r") && foilLayer(details, "r")) list.splice(1, 0, { ...VERSIONS[1], variants: [], special: false });
  const patterned = list.some((v) => v.foil);
  const guess = base === "normal" && !patterned && !has("r") && !sure && !BEFORE_REVERSE.test(details.id);
  return { list, guessed: new Set(guess ? ["r"] : []), patterned };
}
