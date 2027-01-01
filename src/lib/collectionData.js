import { byRelease } from "./cards.js";
import { DEFAULT_CONDITION } from "./conditions.js";
import { getBinder, getPokemon } from "./pokedex.js";

/* Lecture et fusion des collections : partagé par l'application et le serveur. */

export const POCKET_CHOICES = [4, 9, 12];
export const EMPTY = { pockets: 9, cards: {}, boxes: {}, colors: {}, names: {}, categories: {} };

/** Réglages des 21 classeurs de Pokémon : { "3": valeur }, absents quand ils sont d'origine. */
export const BINDER_SETTINGS = ["colors", "names", "categories"];
export const MAX_SLOT = 2000;

const text = (v) => (typeof v === "string" ? v.slice(0, 200) : "");
/** Couleur d'un classeur ; "" est le noir d'origine. */
const color = (v) => (/^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : "");

/** Un classeur créé à la main a un identifiant en lettres, un classeur de Pokémon un simple numéro. */
export const BOX_ID = /^b[0-9a-f]{12}$/;
export const isBox = (where) => BOX_ID.test(where);
export const NAME_MAX = 30;

const count = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);

/** Première pochette libre après la dernière carte. */
export const nextSlot = (owned) => Math.max(-1, ...Object.values(owned).map((c) => c.slot)) + 1;

/** Une pochette par carte. Celles qui n'en ont pas (ou en double) vont à la fin, par extension. */
function assignSlots(entries) {
  const placed = {};
  const taken = new Set();
  const waiting = [];
  for (const [id, c] of entries) {
    const valid = Number.isInteger(c.slot) && c.slot >= 0 && c.slot < MAX_SLOT;
    if (valid && !taken.has(c.slot)) {
      taken.add(c.slot);
      placed[id] = c;
    } else {
      waiting.push([id, c]);
    }
  }
  let slot = nextSlot(placed);
  waiting.sort((a, b) => byRelease(a[1], b[1]));
  for (const [id, c] of waiting) placed[id] = { ...c, slot: slot++ };
  return placed;
}

/** Ne garde que ce qui est valide. Renvoie null si ce n'est pas une collection. */
export function parseCollection(json) {
  try {
    return cleanCollection(JSON.parse(json));
  } catch {
    return null;
  }
}

/** Near Mint ne se note plus dans la clé : « carte#NM » rejoint « carte », dans la pochette de celle-ci si elle existe. */
function dropDefaultCondition(owned) {
  const mark = `#${DEFAULT_CONDITION}`;
  const result = { ...owned };
  for (const key of Object.keys(owned).filter((k) => k.endsWith(mark))) {
    const plain = key.slice(0, -mark.length);
    const [kept, more] = [count(result[plain]?.n) ? result[plain] : null, owned[key]];
    delete result[key];
    if (count(more?.n)) result[plain] = kept ? { ...kept, n: count(kept.n) + count(more.n) } : more;
  }
  return result;
}

/** Les cartes rangées à un endroit. Dans un classeur créé à la main, chacune garde son Pokémon (num). */
function cleanOwned(owned, inBox) {
  if (!owned || typeof owned !== "object") return {};
  const kept = Object.entries(dropDefaultCondition(owned)).flatMap(([id, c]) => {
    if (!c || !count(c.n) || (inBox && !getPokemon(c.num))) return [];
    const img = text(c.img);
    return [[id, {
      n: count(c.n),
      name: text(c.name),
      no: text(c.no),
      of: count(c.of),
      set: text(c.set),
      order: Number.isFinite(c.order) && c.order > 0 ? c.order : 0,
      img: /^(https:\/\/assets\.tcgdex\.net\/|images\/[\w.-]+$)/.test(img) ? img : "",
      t: count(c.t),
      slot: c.slot,
      ...(inBox && { num: c.num }),
    }]];
  });
  return assignSlots(kept);
}

export function cleanCollection(data) {
  if (!data || typeof data.cards !== "object" || !data.cards || Array.isArray(data.cards)) return null;
  const cards = {};
  for (const [num, owned] of Object.entries(data.cards)) {
    if (!getPokemon(Number(num))) continue;
    const kept = cleanOwned(owned, false);
    if (Object.keys(kept).length) cards[Number(num)] = kept;
  }
  const boxes = {};
  for (const [id, box] of Object.entries(data.boxes ?? {})) {
    if (!isBox(id) || !box) continue;
    boxes[id] = {
      name: text(box.name).trim().slice(0, NAME_MAX) || "Sans nom",
      color: color(box.color),
      category: text(box.category).trim().slice(0, NAME_MAX),
      t: count(box.t),
      cards: cleanOwned(box.cards, true),
    };
  }
  const settings = {};
  for (const part of BINDER_SETTINGS) {
    settings[part] = {};
    for (const [id, raw] of Object.entries(data[part] ?? {})) {
      const value = part === "colors" ? color(raw) : text(raw).trim().slice(0, NAME_MAX);
      if (getBinder(Number(id)) && value) settings[part][Number(id)] = value;
    }
  }
  return { pockets: POCKET_CHOICES.includes(data.pockets) ? data.pockets : EMPTY.pockets, cards, boxes, ...settings };
}

/** Réunit les cartes d'un même endroit, vu des deux côtés. */
function mergeOwned(hasBase, was = {}, here = {}, there = {}) {
  const kept = [];
  for (const id of new Set([...Object.keys(there), ...Object.keys(here)])) {
    const [b, l, r] = [was[id], here[id], there[id]];
    const n = hasBase
      ? (r?.n ?? 0) + (l?.n ?? 0) - (b?.n ?? 0)
      : Math.max(r?.n ?? 0, l?.n ?? 0);
    if (n <= 0) continue;
    const movedHere = l && (!r || (hasBase && l.slot !== b?.slot));
    kept.push([id, { ...(r ?? l), n, slot: (movedHere ? l : r).slot }]);
  }
  return assignSlots(kept);
}

/** Pour un réglage : ce qui a changé ici depuis l'état commun l'emporte. */
const pick = (hasBase, was, here, there) => (hasBase ? (here === was ? there : here) : here || there);

/**
 * Réunit les modifications de deux appareils. `base` est leur dernier état commun : on ajoute à
 * `remote` ce qui a changé ici depuis. Sans base (première rencontre), on garde tout, et le plus
 * grand nombre d'exemplaires quand une carte est des deux côtés.
 */
export function mergeCollections(base, local, remote) {
  const known = Boolean(base);
  const idsOf = (part) => new Set([...Object.keys(remote[part]), ...Object.keys(local[part])]);
  const cards = {};
  for (const num of idsOf("cards")) {
    const kept = mergeOwned(known, base?.cards[num], local.cards[num], remote.cards[num]);
    if (Object.keys(kept).length) cards[num] = kept;
  }
  const boxes = {};
  for (const id of idsOf("boxes")) {
    const [was, here, there] = [base, local, remote].map((c) => c?.boxes[id]);
    const kept = mergeOwned(known, was?.cards, here?.cards, there?.cards);
    // Supprimé d'un côté : il ne reste que si l'autre y a rangé des cartes entre-temps.
    if (was && !(here && there) && !Object.keys(kept).length) continue;
    const [one, other] = [here ?? there, there ?? here];
    boxes[id] = {
      name: pick(known, was?.name, one.name, other.name),
      color: pick(known, was?.color, one.color, other.color),
      category: pick(known, was?.category ?? "", one.category ?? "", other.category ?? ""),
      t: other.t,
      cards: kept,
    };
  }
  const settings = {};
  for (const part of BINDER_SETTINGS) {
    settings[part] = {};
    for (const id of idsOf(part)) {
      const value = pick(known, base?.[part][id], local[part][id], remote[part][id]);
      if (value) settings[part][id] = value;
    }
  }
  const changed = base ? local.pockets !== base.pockets : local.pockets !== EMPTY.pockets;
  return { pockets: changed ? local.pockets : remote.pockets, cards, boxes, ...settings };
}
