import { GENERATIONS } from "../data/generations.js";
import { BINDER_RANGES } from "../data/binders.js";

const collator = new Intl.Collator("fr", { sensitivity: "base", ignorePunctuation: true });

const stripAccents = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Clé de recherche : sans accents, ligatures, espaces ni ponctuation. */
export const normalize = (s) =>
  stripAccents(s).toLowerCase().replace(/œ/g, "oe").replace(/[^a-z0-9]/g, "");

export const pad = (n, length = 3) => String(n).padStart(length, "0");

/** Tous les classeurs : { id, start, end, size, gen }. */
export const binders = BINDER_RANGES.map(([start, end], i) => ({
  id: i + 1,
  start,
  end,
  size: end - start + 1,
  gen: GENERATIONS.findLast((g) => g.start <= start),
}));

/** Tous les Pokémon, triés par numéro : { num, name, key, gen, binder }. */
export const pokemons = GENERATIONS.flatMap((gen) =>
  gen.names.split("|").map((name, i) => {
    const num = gen.start + i;
    const binder = binders.find((b) => num >= b.start && num <= b.end);
    return { num, name, key: normalize(name), gen, binder };
  }),
);

export const generations = GENERATIONS;

export const getPokemon = (num) => pokemons[num - 1];
export const getBinder = (id) => binders[id - 1];
export const pokemonsOfGen = (n) => pokemons.filter((p) => p.gen.n === n);
export const pokemonsOfBinder = (id) => pokemons.filter((p) => p.binder.id === id);

export const sortByName = (list) =>
  [...list].sort((a, b) => collator.compare(a.name, b.name) || a.num - b.num);

/** Regroupe des éléments consécutifs partageant la même clé : [{ key, items }]. */
export function groupBy(list, getKey) {
  const groups = [];
  for (const item of list) {
    const key = getKey(item);
    const last = groups.at(-1);
    if (last?.key === key) last.items.push(item);
    else groups.push({ key, items: [item] });
  }
  return groups;
}

export const firstLetter = (p) => stripAccents(p.name).charAt(0).toUpperCase();

/** Correspondance exacte, puis noms qui commencent par la recherche, puis noms qui la contiennent. */
export function searchPokemons(query) {
  const q = normalize(query);
  if (!q) return [];
  const rank = (p) => (p.key === q ? 0 : p.key.startsWith(q) ? 1 : 2);
  return pokemons
    .filter((p) => p.key.includes(q))
    .sort((a, b) => rank(a) - rank(b) || a.num - b.num);
}

export const artworkUrl = (num) =>
  `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${num}.png`;
