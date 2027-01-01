/*
 * Versions de chaque carte, pour les master sets : npm run versions (après npm run series et npm run reflets)
 * Écrit public/reconnaissance/versions.json : par extension et par version, les numéros des cartes.
 * La version de base n'y est pas : toutes les cartes l'ont.
 * L'essentiel des fiches est gardé dans node_modules/.cache : relancer ne lit que les nouvelles cartes
 * (supprimer ce fichier pour tout relire).
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { foilLayer } from "../src/lib/foils.js";
import { versionsOf } from "../src/lib/versions.js";

const API = "https://api.tcgdex.net/v2";
const DATA = new URL("../public/reconnaissance/", import.meta.url);
const CACHE = new URL("../node_modules/.cache/versions.json", import.meta.url);
const read = (url) => JSON.parse(readFileSync(url));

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

/** Ce que versionsOf lit dans une fiche. */
const slim = (d) => ({
  id: d.id,
  variants: d.variants,
  variants_detailed: d.variants_detailed?.map(({ type, size, foil, stamp, variantId }) => ({ type, size, foil, stamp, variantId })),
  pricing: { tcgplayer: Object.fromEntries(Object.entries(d.pricing?.tcgplayer ?? {}).filter(([, v]) => v && typeof v === "object").map(([k]) => [k, {}])) },
});

const catalog = read(new URL("cartes.json", DATA));
const ids = [
  ...new Set([
    ...catalog.cards.map(([set, no]) => `${catalog.sets[set][0]}-${no}`),
    ...read(new URL("series.json", DATA)).cards.map(([set, no]) => `${set}-${no}`),
  ]),
];
const cache = existsSync(CACHE) ? read(CACHE) : {};
const missing = ids.filter((id) => !cache[id]);
console.log(`${ids.length} cartes, ${missing.length} fiches à lire`);
let next = 0;
let failed = 0;
const save = () => writeFileSync(CACHE, JSON.stringify(cache));
await Promise.all(
  Array.from({ length: 24 }, async () => {
    while (next < missing.length) {
      const id = missing[next++];
      if (next % 2000 === 0) save();
      const path = encodeURIComponent(id);
      try {
        const d = (await get(`fr/cards/${path}`)) ?? (await get(`en/cards/${path}`));
        cache[id] = d ? slim(d) : { id };
      } catch {
        failed++;
      }
    }
  }),
);
save();
if (failed) throw new Error(`${failed} fiches non lues : relancer`);

/** Séries d'avant malie.io où toute carte a sa reverse, même quand aucune vente ne le confirme. */
const ALWAYS_REVERSE = /^(ex|dp|pl|hgss)\d+$/;

/**
 * Ce qu'on trouve dans les boosters : la base, la holo, la reverse et ses motifs. Ni Holo Cosmos, ni
 * tampon, ni jumbo, ni 1re édition (produits à part, ou même carte).
 */
function masterVersions(details) {
  const set = details.id.slice(0, details.id.lastIndexOf("-"));
  const { list, guessed } = versionsOf(details);
  return list
    .filter((v) => !v.special && v.id !== "e" && !v.id.includes("_"))
    .filter((v) => v.id !== "h" || v.variants.some((x) => !x.foil))
    .filter((v) => v.id !== "r" || !/tg$/.test(set)) // Galerie de Dresseurs : pas de reverse, erreur des fiches
    .map((v) => v.id)
    .concat(guessed.has("r") && ALWAYS_REVERSE.test(set) ? ["r"] : []);
}

const table = {};
for (const id of ids) {
  const cut = id.lastIndexOf("-");
  const set = (table[id.slice(0, cut)] ??= {});
  for (const version of masterVersions(cache[id])) if (version) (set[version] ??= []).push(id.slice(cut + 1));
}
for (const [set, versions] of Object.entries(table)) {
  for (const v in versions) versions[v] = versions[v].join(" ");
  if (!Object.keys(versions).length) delete table[set];
}
writeFileSync(new URL("versions.json", DATA), JSON.stringify(table));
console.log(`${Object.keys(table).length} extensions avec plusieurs versions`);
