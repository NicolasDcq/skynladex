import { useSyncExternalStore } from "react";
import { cleanCollection, EMPTY, isBox, MAX_SLOT, nextSlot, parseCollection } from "./collectionData.js";
import { DEFAULT_CONDITION } from "./conditions.js";
import { getPokemon, pokemonsOfBinder } from "./pokedex.js";
import { nativeLang } from "./languages.js";
import { splitKey, versionKey } from "./versions.js";

export { isBox, NAME_MAX, parseCollection, POCKET_CHOICES } from "./collectionData.js";

/*
 * La collection, enregistrée dans le navigateur :
 *   { pockets: 9, cards: { "133": { "swsh3-136": { n, name, no, of, set, order, img, t, slot } } } }
 * n = exemplaires, t = date d'ajout, slot = pochette (0 = première de la première page). Les infos de la carte sont copiées pour que
 * les classeurs s'affichent sans interroger l'API.
 * À côté des cartes :
 *   boxes : les classeurs créés à la main, { id: { name, color, category, t, cards: comme ci-dessus, plus num } }
 *   colors, names, categories : ce qui a été changé aux classeurs de Pokémon, { "3": "#b3262e" }
 * Un exemplaire est à un seul endroit : sur la page de son Pokémon, ou dans un classeur créé à la main.
 * Cet endroit s'appelle `where` dans le code : un numéro de Pokémon, ou l'identifiant du classeur.
 * Une version particulière (reverse, holo…), une autre langue ou un autre état a sa propre pochette :
 * « swsh3-136~r », « swsh3-136~r@en », « swsh3-136~r@en#EX » (versions.js, languages.js, conditions.js).
 * `sync`, à côté, retient le dernier état commun avec le serveur (voir sync.js). Tout est dans une
 * seule clé : la collection et ce repère ne peuvent pas se contredire.
 */
const KEY = "collection-cartes";
function load() {
  try {
    const json = localStorage.getItem(KEY);
    return { state: parseCollection(json) ?? EMPTY, sync: JSON.parse(json)?.sync ?? null };
  } catch {
    return { state: EMPTY, sync: null };
  }
}

let { state, sync } = load();
const listeners = new Set();

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function publish(next) {
  state = next;
  listeners.forEach((l) => l());
}

function reload() {
  const stored = load();
  sync = stored.sync;
  publish(stored.state);
}

// Modification faite dans un autre onglet.
window.addEventListener("storage", (e) => {
  if (e.key === KEY || e.key === null) reload();
});

/** Enregistre d'abord, affiche ensuite : l'écran ne montre jamais une carte non enregistrée. */
function save(next) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...next, sync }));
  } catch {
    window.alert(
      "Impossible d'enregistrer : le stockage du navigateur est plein ou désactivé. Ta modification n'a pas été prise en compte.",
    );
    return false;
  }
  publish(next);
  onEdit();
  return true;
}

/* ---------- Pour la synchronisation ---------- */

let onEdit = () => {};
export const whenEdited = (callback) => (onEdit = callback);

/** Relit ce qui est enregistré : un autre onglet a pu y toucher. */
export function readStored() {
  reload();
  return { state, sync: sync && { ...sync, base: sync.base && cleanCollection(sync.base) } };
}

/** Enregistre ensemble la collection et le repère de synchronisation. Lève une erreur si c'est plein. */
export function writeStored(next, nextSync) {
  localStorage.setItem(KEY, JSON.stringify({ ...next, sync: nextSync }));
  sync = nextSync;
  if (JSON.stringify(next) !== JSON.stringify(state)) publish(next);
}

/** Efface la copie de cet appareil. */
export const forgetCollection = () => localStorage.removeItem(KEY);

export const useCollection = () => useSyncExternalStore(subscribe, () => state);

/** Ce qu'on recopie d'une carte. */
const infoOf = ({ name, no, of, set, order, img }) => ({ name, no, of, set, order, img });

/** Les cartes rangées à un endroit, telles qu'enregistrées. */
const ownedAt = (collection, where) =>
  (isBox(where) ? collection.boxes[where]?.cards : collection.cards[where]) ?? {};

/** La collection avec d'autres cartes à cet endroit. */
function withOwned(collection, where, owned) {
  if (isBox(where)) {
    const box = collection.boxes[where];
    return box ? { ...collection, boxes: { ...collection.boxes, [where]: { ...box, cards: owned } } } : collection;
  }
  const cards = { ...collection.cards, [where]: owned };
  if (!Object.keys(owned).length) delete cards[where];
  return { ...collection, cards };
}

/** Met n exemplaires de plus à un endroit, après la dernière carte si elle n'y est pas déjà. */
function put(collection, where, key, card, n) {
  const owned = { ...ownedAt(collection, where) };
  const { num, ...info } = card;
  owned[key] = owned[key]
    ? { ...owned[key], n: owned[key].n + n }
    : { ...info, n, slot: nextSlot(owned), ...(isBox(where) && { num }) };
  return withOwned(collection, where, owned);
}

/** Clé d'une carte dans une version, une langue (celle de sa fiche si elle n'est pas donnée) et un état. */
const keyOf = (card, version, lang, condition) =>
  versionKey(card.id, version, lang === nativeLang(card) ? "" : lang, condition === DEFAULT_CONDITION ? "" : condition);

/** La même carte quel que soit son état. */
const sameCard = (key) => key.split("#")[0];

/** Ajoute n exemplaires (1 par défaut) de chaque [{ card, version, lang, state, n }], à la suite, dans l'ordre donné. */
export function addCards(list, box = "") {
  let next = state;
  list.forEach(({ card, version, lang, state: condition, n = 1 }, i) => {
    const num = ownedWhere(state, card) ?? card.dex[0];
    next = put(next, box || num, keyOf(card, version, lang, condition), { ...infoOf(card), t: Date.now() + i, num }, n);
  });
  return save(next);
}

/** Corrige la langue ou l'état d'une carte ; elle garde sa pochette, ou rejoint la même carte si elle y est déjà. */
export function relabel(where, key, change) {
  const owned = { ...ownedAt(state, where) };
  const card = owned[key];
  if (!card) return;
  const { id, version, lang, state: condition } = { ...splitKey(key), ...change };
  const next = keyOf({ ...card, id }, version, lang, condition);
  if (next === key) return;
  delete owned[key];
  owned[next] = owned[next] ? { ...owned[next], n: owned[next].n + card.n } : card;
  save(withOwned(state, where, owned));
}

/**
 * Fixe le nombre d'exemplaires d'une version d'une carte ; 0 la retire. Sans état donné, n compte tous
 * les états : on en ajoute un à la première pochette, on en retire un à la dernière.
 */
export function setCopies(where, card, n, version, lang, condition) {
  const owned = { ...ownedAt(state, where) };
  let key = keyOf(card, version, lang, condition);
  if (condition === undefined) {
    const mine = Object.keys(owned).filter((k) => sameCard(k) === key).sort((a, b) => owned[a].slot - owned[b].slot);
    const more = n - mine.reduce((sum, k) => sum + owned[k].n, 0);
    if (mine.length) key = more < 0 ? mine.at(-1) : mine[0];
    n = (owned[key]?.n ?? 0) + more;
  }
  if (n > 0) {
    // Une carte retirée par erreur puis remise retrouve sa pochette si elle est restée libre.
    const free = card.slot >= 0 && !Object.values(owned).some((c) => c.slot === card.slot);
    const slot = owned[key]?.slot ?? (free ? card.slot : nextSlot(owned));
    owned[key] = { ...infoOf(card), n, t: owned[key]?.t ?? Date.now(), slot };
    if (isBox(where)) owned[key].num = card.num ?? card.dex[0];
  } else {
    delete owned[key];
  }
  navigator.storage?.persist?.(); // demande au navigateur de ne pas effacer ces données
  save(withOwned(state, where, owned));
}

/**
 * Range une carte dans une pochette. Si elle est occupée, les cartes se décalent d'une place
 * vers la pochette libérée, jusqu'au premier vide. Les autres ne bougent pas.
 */
export function moveCard(where, id, target) {
  const owned = { ...ownedAt(state, where) };
  const source = owned[id]?.slot;
  if (source === undefined || source === target || target < 0 || target >= MAX_SLOT) return;
  const idAt = new Map(Object.entries(owned).map(([key, c]) => [c.slot, key]));
  idAt.delete(source);
  const step = source > target ? 1 : -1;
  for (let slot = target; idAt.has(slot); slot += step) {
    const key = idAt.get(slot);
    owned[key] = { ...owned[key], slot: slot + step };
  }
  owned[id] = { ...owned[id], slot: target };
  save(withOwned(state, where, owned));
}

/** Supprime les pochettes vides entre les cartes, sans changer leur ordre. */
export function closeGaps(where) {
  const before = ownedAt(state, where);
  const owned = Object.fromEntries(
    ownedCards(state, where).map(({ key }, slot) => [key, { ...before[key], slot }]),
  );
  save(withOwned(state, where, owned));
}

/** Change n exemplaires d'endroit. Sa pochette reste libre s'il n'en reste aucun. */
export function moveCopies(from, key, to, n) {
  const owned = { ...ownedAt(state, from) };
  const card = owned[key];
  if (!card || from === to || (isBox(to) && !state.boxes[to])) return false;
  const moved = Math.min(n, card.n);
  if (moved === card.n) delete owned[key];
  else owned[key] = { ...card, n: card.n - moved };
  const num = card.num ?? Number(from);
  return save(put(withOwned(state, from, owned), to, key, { ...card, num }, moved));
}

/* ---------- Classeurs créés à la main, et couleurs ---------- */

/** Crée un classeur et renvoie son identifiant, ou null s'il n'a pas pu être enregistré. */
export function createBox({ name, color, category }) {
  const id = `b${Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(16).padStart(2, "0")).join("")}`;
  const box = { name, color, category, t: Date.now(), cards: {} };
  return save({ ...state, boxes: { ...state.boxes, [id]: box } }) ? id : null;
}

export const editBox = (id, change) =>
  save({ ...state, boxes: { ...state.boxes, [id]: { ...state.boxes[id], ...change } } });

/** Supprime un classeur ; ses cartes retournent à la page de leur Pokémon. */
export function deleteBox(id) {
  let next = state;
  for (const { key, num } of ownedCards(state, id)) {
    const card = state.boxes[id].cards[key];
    next = put(next, num, key, card, card.n);
  }
  const boxes = { ...next.boxes };
  delete boxes[id];
  return save({ ...next, boxes });
}

/** Règle un classeur de Pokémon : { name, color, category }. "" revient à l'origine. */
export function editBinder(id, { name, color, category }) {
  const next = { ...state };
  for (const [part, value] of [["names", name], ["colors", color], ["categories", category]]) {
    next[part] = { ...state[part], [id]: value };
    if (!value) delete next[part][id];
  }
  return save(next);
}

export const setPockets = (pockets) => save({ ...state, pockets });
export const replaceCollection = (next) => save(next);
export const exportCollection = () => JSON.stringify(state, null, 1);

/* ---------- Lecture ---------- */

/** key : clé dans la collection ; id : carte TCGdex ; version : "" pour celle de base. */
const toList = (owned = {}) => Object.entries(owned).map(([key, c]) => {
    const { id, version, lang, state } = splitKey(key);
    return { key, id, version, lang: lang || nativeLang(c), state: state || DEFAULT_CONDITION, ...c };
  });

/** Cartes rangées à un endroit, dans l'ordre des pochettes. */
export const ownedCards = (collection, where) =>
  toList(ownedAt(collection, where)).sort((a, b) => a.slot - b.slot);

/** Exemplaires d'une carte à un endroit, dans un état, ou dans tous s'il n'est pas donné. */
export function copiesOf(collection, where, card, version, lang, condition) {
  const owned = ownedAt(collection, where);
  const key = keyOf(card, version, lang, condition);
  if (condition !== undefined) return owned[key]?.n ?? 0;
  return Object.keys(owned).reduce((sum, k) => (sameCard(k) === key ? sum + owned[k].n : sum), 0);
}

/** Les classeurs créés à la main, du plus ancien au plus récent : { id, name, color, … }. */
export const listBoxes = (collection) =>
  Object.entries(collection.boxes)
    .map(([id, box]) => ({ id, ...box }))
    .sort((a, b) => a.t - b.t);

/** Cartes d'un Pokémon rangées dans les classeurs créés à la main, avec cet endroit. */
export const boxedCards = (collection, num) =>
  listBoxes(collection).flatMap(({ id }) =>
    ownedCards(collection, id)
      .filter((c) => c.num === num)
      .map((c) => ({ ...c, where: id })),
  );

/** Tous les endroits où se trouve une carte, toutes versions confondues. */
export const locationsOf = (collection, card) => [
  ...card.dex.flatMap((num) => ownedVersions(collection, num, card.id).map((c) => ({ ...c, num, where: num }))),
  ...listBoxes(collection).flatMap((box) =>
    ownedVersions(collection, box.id, card.id).map((c) => ({ ...c, where: box.id })),
  ),
];

/** Versions possédées d'une carte, dans l'ordre des pochettes. */
export const ownedVersions = (collection, where, id) =>
  ownedCards(collection, where).filter((c) => c.id === id);

/** Une carte à plusieurs Pokémon peut être rangée chez l'un ou l'autre : lequel ? */
export const ownedWhere = (collection, card) =>
  card.dex.find((num) => ownedVersions(collection, num, card.id).length > 0);

/** Cartes différentes d'un Pokémon (sans compter les états), où qu'elles soient rangées. */
export const distinctCount = (collection, num) =>
  new Set([...Object.keys(collection.cards[num] ?? {}), ...(boxedKeys(collection).get(num) ?? [])].map(sameCard)).size;

const boxed = new WeakMap();
/** Clés des cartes rangées dans les classeurs créés à la main, par Pokémon. */
function boxedKeys({ boxes }) {
  if (!boxed.has(boxes)) {
    const keys = new Map();
    for (const box of Object.values(boxes))
      for (const [key, { num }] of Object.entries(box.cards)) keys.set(num, [...(keys.get(num) ?? []), key]);
    boxed.set(boxes, keys);
  }
  return boxed.get(boxes);
}

/** Toutes les cartes, la dernière ajoutée en premier, avec leur Pokémon et leur endroit. */
export const allCards = (collection) =>
  [
    ...Object.entries(collection.cards).flatMap(([num, owned]) =>
      toList(owned).map((c) => ({ ...c, num: Number(num), where: Number(num) })),
    ),
    ...Object.entries(collection.boxes).flatMap(([id, box]) => toList(box.cards).map((c) => ({ ...c, where: id }))),
  ].sort((a, b) => b.t - a.t);

export function totals(collection) {
  const cards = allCards(collection);
  return {
    copies: cards.reduce((sum, c) => sum + c.n, 0),
    distinct: new Set(cards.map((c) => `${c.num} ${sameCard(c.key)}`)).size,
    pokemons: new Set(cards.map((c) => c.num)).size,
  };
}

const layouts = new WeakMap();

/**
 * Pages d'un classeur, recto verso comme les vraies. Chaque Pokémon commence au recto d'une nouvelle
 * page, continue au verso, puis sur d'autres pages si ses cartes en débordent.
 */
export function binderLayout(collection, binder) {
  if (!layouts.has(collection)) layouts.set(collection, new Map());
  const cached = layouts.get(collection);
  if (!cached.has(binder.id)) {
    let page = 1;
    let filled = 0;
    let cards = 0;
    const places = new Map();
    for (const { num } of pokemonsOfBinder(binder.id)) {
      const n = Object.keys(collection.cards[num] ?? {}).length;
      const pages = Math.max(1, Math.ceil(nextSlot(collection.cards[num] ?? {}) / (2 * collection.pockets)));
      places.set(num, { from: page, to: page + pages - 1 });
      page += pages;
      cards += n;
      if (n) filled += 1;
    }
    cached.set(binder.id, { places, total: page - 1, filled, cards });
  }
  return cached.get(binder.id);
}

/** Pages d'un classeur créé à la main : ses cartes se suivent, sans changer de page par Pokémon. */
export function boxLayout(collection, id) {
  const { cards } = collection.boxes[id];
  return {
    total: Math.max(1, Math.ceil(nextSlot(cards) / (2 * collection.pockets))),
    cards: Object.keys(cards).length,
  };
}

/** Nom d'un classeur de Pokémon : celui qu'on lui a donné, ou « Classeur 3 » (word : début de phrase ou non). */
export const binderName = (collection, id, word = "Classeur") => collection.names[id] ?? `${word} ${id}`;

/** Nom d'un endroit : le classeur du Pokémon, ou celui créé à la main. */
export const whereName = (collection, where, word) =>
  isBox(where) ? (collection.boxes[where]?.name ?? "") : binderName(collection, getPokemon(where).binder.id, word);

/** Où est une pochette : « page 4, verso, pochette 2 ». */
export function slotLabel(place, slot, pockets) {
  const face = Math.floor(slot / pockets);
  return `page ${place.from + Math.floor(face / 2)}, ${face % 2 ? "verso" : "recto"}, pochette ${(slot % pockets) + 1}`;
}

/** Place d'un Pokémon dans son classeur : { from, to, total }. */
export function placeOf(collection, pokemon) {
  const { places, total } = binderLayout(collection, pokemon.binder);
  return { ...places.get(pokemon.num), total };
}
