import { normalize } from "./pokedex.js";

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

/** Adresse TCGdex, ou copie gardée dans public/images/ (une seule taille). */
export const cardImage = (card, size = "low") =>
  card.img && (card.img.startsWith("images/") ? `${card.img}.webp` : `${card.img}/${size}.webp`);

/** Numéro tel qu'imprimé : « 136/189 », ou « SM169 » pour une promo. */
export const cardNumber = (card) =>
  card.of && /^\d+$/.test(card.no) ? `${card.no}/${card.of}` : card.no;

const bare = (s) => normalize(s).replace(/^0+(?=\d)/, "");

/** Filtre par nom, extension ou numéro imprimé (« 136 », « 136/189 », « flammes »). */
export function matchesCard(card, query) {
  return query
    .trim()
    .split(/\s+/)
    .every((word) => {
      const [no, of] = word.split("/");
      if (of !== undefined) {
        return bare(no) === bare(card.no) && (!of || String(card.of).startsWith(bare(of)));
      }
      const text = normalize(card.set) + " " + normalize(card.name);
      return bare(word) === bare(card.no) || text.includes(normalize(word));
    });
}
