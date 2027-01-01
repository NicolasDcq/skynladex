/*
 * Prépare l'onglet Séries : npm run series (après npm run index)
 * Écrit public/reconnaissance/series.json : les extensions par série, et les cartes Pokémon
 * absentes de cartes.json parce qu'elles n'ont aucune image.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { normalize, pokemons } from "../src/lib/pokedex.js";
import { addLogos } from "./extra-logos.mjs";

const API = "https://api.tcgdex.net/v2";
const OUT = new URL("../public/reconnaissance/", import.meta.url);

async function get(path, tries = 4) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(`${API}/${path}`, { signal: AbortSignal.timeout(20000) });
      if (r.status === 404) return null;
      if (!r.ok) throw new Error(`${r.status} ${path}`);
      return await r.json();
    } catch (e) {
      if (i === tries) throw e;
      await new Promise((ok) => setTimeout(ok, 500 * 2 ** i));
    }
  }
}
async function map(items, work) {
  const out = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: 12 }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await work(items[i]);
      }
    }),
  );
  return out;
}

const known = JSON.parse(readFileSync(new URL("cartes.json", OUT)));
const knownIds = new Set(known.cards.map((c) => `${known.sets[c[0]][0]}-${c[1]}`));
const [series, sets, french] = await Promise.all([get("fr/series"), get("fr/sets"), get("fr/cards?category=eq:Pokémon")]);
const order = new Map(sets.map((s, i) => [s.id, i]));
const ids = [...new Set([...sets.map((s) => s.id), ...known.sets.map((s) => s[0])])];
const details = (await map(ids, async (id) => (await get(`fr/sets/${id}`)) ?? (await get(`en/sets/${id}`)))).filter(Boolean);

// [extension, nom, nombre officiel, ordre, date de sortie, logo]
const toRow = (d) => [
  d.id,
  d.name,
  d.cardCount?.official ?? 0,
  order.get(d.id) ?? known.sets.find((k) => k[0] === d.id)[3],
  d.releaseDate ?? "",
  d.logo?.replace("https://assets.tcgdex.net/", "") ?? "",
];
const groups = series
  .filter((s) => s.id !== "tcgp") // cartes numériques
  .map((s) => ({
    name: s.name,
    sets: details
      .filter((d) => d.serie.id === s.id)
      .map(toRow),
  }));
const lost = details.filter((d) => d.serie.id !== "tcgp" && !series.some((s) => s.id === d.serie.id));
for (const d of lost) {
  let group = groups.find((g) => g.name === d.serie.name);
  if (!group) groups.push((group = { name: d.serie.name, sets: [] }));
  group.sets.push(toRow(d));
}

const assetOf = (url) => url?.replace("https://assets.tcgdex.net/", "");
await addLogos(groups.flatMap((g) => g.sets), new Map((await get("en/sets")).map((s) => [s.id, assetOf(s.logo)])));

const names = pokemons.map((p) => ({ num: p.num, key: normalize(p.name) }));
const digital = new Set(details.filter((d) => d.serie.id === "tcgp").map((d) => d.id));
const setIdOf = (c) => c.id.slice(0, -(c.localId.length + 1));
const cards = [];
await map(
  french.filter((c) => !knownIds.has(c.id) && !digital.has(setIdOf(c))),
  async (c) => {
    let dex = (await get(`fr/cards/${encodeURIComponent(c.id)}`))?.dexId?.filter((n) => pokemons[n - 1]) ?? [];
    if (!dex.length) {
      const key = normalize(c.name);
      const found = names.filter((p) => key.includes(p.key));
      dex = found.filter((p) => !found.some((q) => q.key !== p.key && q.key.includes(p.key))).map((p) => p.num);
    }
    if (dex.length) cards.push([setIdOf(c), c.localId, c.name, dex]);
    else console.log(`Pokémon non trouvé : ${c.id} ${c.name}`);
  },
);
cards.sort((a, b) => `${a[0]} ${a[1]}`.localeCompare(`${b[0]} ${b[1]}`));
writeFileSync(new URL("series.json", OUT), JSON.stringify({ groups, cards }));
console.log(`${groups.reduce((n, g) => n + g.sets.length, 0)} extensions, ${cards.length} cartes sans image`);
