import { getPokemon, normalize, pokemons } from "./pokedex.js";

const API = "https://api.tcgdex.net/v2";
const cache = new Map();

/** Une seule requête par adresse ; un échec n'est pas gardé, pour pouvoir réessayer. */
function getJson(path) {
  if (!cache.has(path)) {
    const request = fetch(`${API}${path}`, { signal: AbortSignal.timeout(20000) }).then((r) => {
      if (!r.ok) throw new Error(`TCGdex a répondu ${r.status}`);
      return r.json();
    });
    request.catch(() => cache.delete(path));
    cache.set(path, request);
  }
  return cache.get(path);
}

/** Fiche complète d'une carte, en anglais si elle n'existe pas en français. */
export const fetchDetails = (id) =>
  getJson(`/fr/cards/${id}`).catch(() => getJson(`/en/cards/${id}`));

const setIdOf = (card) => card.id.slice(0, -(card.localId.length + 1));

export const compareNumbers = new Intl.Collator("fr", { numeric: true }).compare;

/** Ordre du classeur : par date d'extension, puis par numéro. */
export const byRelease = (a, b) => a.order - b.order || compareNumbers(a.no, b.no);

/** Les cartes de cartes.json, avec leurs Pokémon (dex). */
export const cardsOfCatalog = (catalog) =>
catalog.cards.map(([setPos, no, name, dex, image]) => {
    const [setId, set, of, order] = catalog.sets[setPos];
    return {
      id: `${setId}-${no}`,
      name,
      no,
      of,
      set,
      order,
      img: image.startsWith("images/") ? image : `https://assets.tcgdex.net/${image}`,
      dex,
    };
  });

/** Cartes que TCGdex ne donne pas par Pokémon en français (voir scripts/build-index.mjs). */
let complementRequest;
function loadComplement() {
  complementRequest ??= fetch("reconnaissance/complement.json")
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error("complément absent"))))
    .catch(() => {
      complementRequest = undefined;
      return { cards: {}, images: {} }; // le reste du catalogue s'affiche quand même
    });
  return complementRequest;
}

/**
 * Toutes les cartes physiques d'un Pokémon, des plus récentes aux plus anciennes :
 * { id, name, no, of, set, order, img }.
 */
export async function fetchCards(num) {
  const [cards, sets, pocket, complement] = await Promise.all([
    getJson(`/fr/cards?dexId=eq:${num}`),
    getJson("/fr/sets"),
    getJson("/fr/series/tcgp"), // Pokémon Pocket : cartes numériques, à écarter
    loadComplement(),
  ]);
  const setIndex = new Map(sets.map((s, order) => [s.id, { ...s, order }]));
  const pocketIds = new Set(pocket.sets.map((s) => s.id));
  const physical = cards.filter((c) => !pocketIds.has(setIdOf(c)));

  // Image anglaise en secours ; sans elle, l'interface dessine une carte de remplacement.
  let english = new Map();
  if (physical.some((c) => !c.image)) {
    const list = await getJson(`/en/cards?dexId=eq:${num}`).catch(() => []);
    english = new Map(list.map((c) => [c.id, c.image]));
  }

  const known = physical
    .map((c) => {
      const set = setIndex.get(setIdOf(c));
      return {
        id: c.id,
        name: c.name,
        no: c.localId,
        of: set?.cardCount?.official || 0,
        set: set?.name ?? setIdOf(c),
        order: set?.order ?? sets.length,
        img: c.image ?? english.get(c.id) ?? complement.images[c.id] ?? "",
      };
    });
  const ids = new Set(known.map((c) => c.id));
  const added = (complement.cards[num] ?? []).filter((c) => !ids.has(c.id));
  return [...known, ...added].sort((a, b) => byRelease(b, a));
}

/**
 * Adresse TCGdex, ou copie gardée dans public/images/ (une seule taille). Une carte rangée quand elle
 * n'avait pas d'image essaie sa copie, arrivée depuis ; à défaut, CardImage la dessine.
 */
export function cardImage(card, size = "low") {
  const img = card.img || (card.id && `images/${card.id.replace(/[^\w.-]/g, "_")}`);
  return img && (img.startsWith("images/") ? `${img}.webp` : `${img}/${size}.webp`);
}

/** Numéro tel qu'imprimé : « 136/189 », ou « SM169 » pour une promo. */
export const cardNumber = (card) =>
  card.of && /^\d+$/.test(card.no) ? `${card.no}/${card.of}` : card.no;

const bare = (s) => normalize(s).replace(/^0+(?=\d)/, "");

/** Les numéros des Pokémon portant exactement ce nom : « nidoran » en désigne deux. */
const numsByName = new Map();
for (const { key, num } of pokemons) numsByName.set(key, [...(numsByName.get(key) ?? []), num]);

/** « Rugit-Lune ex » → ["rugit", "lune", "ex"] */
const wordsOf = (s) => s.split(/[^\p{L}\p{M}\p{N}]+/u).map(normalize).filter(Boolean);
/** Vrai si l'un des mots commence par text, qui peut en couvrir plusieurs (« rugitlune »). */
const startsWord = (words, text) => words.some((_, i) => words.slice(i).join("").startsWith(text));

const numsOf = (card) => card.dex ?? (card.num ? [card.num] : []);
const cardWords = new WeakMap();
/** Mots du nom, avec le nom français du Pokémon (certaines cartes n'existent qu'en anglais), et de l'extension. */
function describe(card) {
  if (!cardWords.has(card)) {
    const names = [card.name, ...numsOf(card).map((n) => getPokemon(n)?.name ?? "")];
    cardWords.set(card, { names: names.map(wordsOf), set: wordsOf(card.set) });
  }
  return cardWords.get(card);
}

/** Lit la recherche : noms exacts de Pokémon, numéros imprimés, et autres mots. */
function readQuery(query) {
  const words = query.trim().split(/\s+/).filter((w) => normalize(w));
  const parts = [];
  for (let i = 0; i < words.length; ) {
    // Le nom le plus long d'abord : « Porygon 2 » avant « Porygon ».
    let end = words.length;
    while (end > i && !numsByName.has(normalize(words.slice(i, end).join("")))) end--;
    if (end > i) {
      const text = normalize(words.slice(i, end).join(""));
      parts.push({ text, nums: numsByName.get(text) });
      i = end;
    } else {
      const [no, of] = words[i++].split("/");
      parts.push(of === undefined ? { text: normalize(no), no: bare(no) } : { no: bare(no), of: bare(of) });
    }
  }
  return parts;
}

/**
 * Prépare une recherche par nom, extension ou numéro imprimé (« 136 », « 136/189 », « flammes »).
 * Renvoie une fonction qui note une carte : 2 par le nom, le numéro ou le nom complet
 * de l'extension, 1 par un mot de l'extension, 0 sinon.
 * sets : chercher aussi dans le nom des extensions. Un mot se cherche au début des mots, et le nom exact d'un Pokémon ne donne que ses cartes.
 */
export function cardMatcher(query, { sets = true } = {}) {
  const parts = readQuery(query);
  const score = (card, { text, nums, no, of }) => {
    if (of !== undefined) return no === bare(card.no) && String(card.of).startsWith(of) ? 2 : 0;
    const own = numsOf(card);
    if (nums && own.length) return own.some((n) => nums.includes(n)) ? 2 : 0;
    const { names, set } = describe(card);
    if (no === bare(card.no) || names.some((words) => startsWord(words, text))) return 2;
    if (!sets || !startsWord(set, text)) return 0;
    return set.join("") === text ? 2 : 1;
  };
  return (card) => Math.min(2, ...parts.map((part) => score(card, part)));
}

/** Les cartes trouvées, celles dont le nom ou le numéro correspond en premier. */
export function searchCards(cards, query) {
  const rate = cardMatcher(query);
  const rated = cards.map((card) => [card, rate(card)]).filter(([, score]) => score);
  return [2, 1].flatMap((level) => rated.filter(([, score]) => score === level).map(([card]) => card));
}
