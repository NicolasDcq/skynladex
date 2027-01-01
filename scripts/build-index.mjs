/*
 * Prépare la reconnaissance par photo : npm run index
 * Lit les cartes Pokémon de TCGdex et écrit public/reconnaissance/ : les empreintes, et
 * complement.json, les cartes que la recherche par Pokémon de TCGdex ne donne pas en français :
 * extensions trop récentes (numéro de Pokémon pas encore saisi) et fiches seulement en anglais.
 * Les vignettes sont gardées dans node_modules/.cache : relancer ne lit que les nouvelles cartes.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { normalize, pokemons } from "../src/lib/pokedex.js";
import { extraImages } from "./extra-images.mjs";
import { DIMS, rawDescriptor, THUMB_H, THUMB_W, whiten } from "../src/vision/descriptor.js";

const API = "https://api.tcgdex.net/v2";
const CACHE = new URL("../node_modules/.cache/cartes/", import.meta.url);
const OUT = new URL("../public/reconnaissance/", import.meta.url);
const THUMB_BYTES = THUMB_W * THUMB_H * 3;
const PARALLEL = 12;
mkdirSync(CACHE, { recursive: true });
mkdirSync(OUT, { recursive: true });

async function get(url, type, tries = 4) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(20000) });
      if (r.status === 404) return null;
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      return type === "json" ? await r.json() : Buffer.from(await r.arrayBuffer());
    } catch (e) {
      if (i === tries) throw e;
      await new Promise((ok) => setTimeout(ok, 500 * 2 ** i));
    }
  }
}

async function pool(items, work) {
  let next = 0;
  await Promise.all(
    Array.from({ length: PARALLEL }, async () => {
      while (next < items.length) await work(items[next++]);
    }),
  );
}

const setIdOf = (c) => c.id.slice(0, -(c.localId.length + 1));

const [sets, pocket, french, english, frenchPokemon, englishSets] = await Promise.all([
  get(`${API}/fr/sets`, "json"),
  get(`${API}/fr/series/tcgp`, "json"),
  get(`${API}/fr/cards`, "json"),
  get(`${API}/en/cards`, "json"),
  get(`${API}/fr/cards?category=eq:Pokémon`, "json"),
  get(`${API}/en/sets`, "json"),
]);
const setIndex = new Map(sets.map((s, order) => [s.id, { ...s, order }]));
const pocketIds = new Set(pocket.sets.map((s) => s.id));
const englishImage = new Map(english.map((c) => [c.id, c.image]));

// Quels Pokémon sur quelle carte ? L'API le donne Pokémon par Pokémon.
const dexOf = new Map();
const englishDex = new Map();
const requests = pokemons.flatMap(({ num }) => [["fr", num, dexOf], ["en", num, englishDex]]);
await pool(requests, async ([lang, num, found]) => {
  for (const c of (await get(`${API}/${lang}/cards?dexId=eq:${num}`, "json")) ?? []) {
    if (!found.has(c.id)) found.set(c.id, []);
    found.get(c.id).push(num);
  }
});
for (const nums of [...dexOf.values(), ...englishDex.values()]) nums.sort((a, b) => a - b);

/** Pokémon cités dans un nom de carte : « Méga-Sarmuraï-ex » donne Sarmuraï. */
const names = pokemons.map((p) => ({ num: p.num, key: normalize(p.name) }));
function pokemonsNamed(name) {
  const key = normalize(name);
  const found = names.filter((p) => key.includes(p.key));
  return found.filter((p) => !found.some((q) => q.key !== p.key && q.key.includes(p.key))).map((p) => p.num);
}
const extra = [];
for (const c of frenchPokemon) {
  if (dexOf.has(c.id) || pocketIds.has(setIdOf(c))) continue;
  const nums = pokemonsNamed(c.name);
  if (nums.length) {
    dexOf.set(c.id, nums);
    extra.push(c);
  } else console.log(`Pokémon non trouvé : ${c.id} ${c.name}`);
}

// Extensions sans version française : rangées juste après celle qui les précède.
let last = 0;
let step = 0;
for (const s of englishSets) {
  if (setIndex.has(s.id)) {
    last = setIndex.get(s.id).order;
    step = 0;
  } else setIndex.set(s.id, { ...s, order: last + ++step / 100 });
}
const frenchIds = new Set(french.map((c) => c.id));
const onlyEnglish = english.filter(
  (c) => englishDex.has(c.id) && !frenchIds.has(c.id) && !pocketIds.has(setIdOf(c)),
);
const englishIds = new Set(onlyEnglish.map((c) => c.id));
for (const c of onlyEnglish) dexOf.set(c.id, englishDex.get(c.id));
extra.push(...onlyEnglish);
const setName = (c) => {
  const name = setIndex.get(setIdOf(c))?.name ?? setIdOf(c);
  return englishIds.has(c.id) ? `${name} (en anglais)` : name;
};
console.log(`${extra.length} cartes en complément, dont ${onlyEnglish.length} en anglais`);

const englishName = new Map(english.map((c) => [c.id, c.name]));
const blank = [...french, ...onlyEnglish]
  .filter((c) => dexOf.has(c.id) && !pocketIds.has(setIdOf(c)) && !c.image && !englishImage.get(c.id))
  .map((c) => ({ ...c, set: setIdOf(c), english: englishName.get(c.id), dex: dexOf.get(c.id) }));
const extraImage = await extraImages(blank, { get, pool, api: API });
const lost = {};
for (const c of blank) if (!extraImage.has(c.id)) lost[c.set] = (lost[c.set] ?? 0) + 1;
console.log(`${blank.length} cartes sans image, ${extraImage.size} trouvées ailleurs ; restent :`, lost);

const cards = [...french, ...onlyEnglish]
  .filter((c) => dexOf.has(c.id) && !pocketIds.has(setIdOf(c)))
  .map((c) => ({ ...c, image: c.image ?? englishImage.get(c.id) ?? extraImage.get(c.id) }))
  .filter((c) => c.image);
console.log(`${cards.length} cartes Pokémon avec image`);

const idsFile = new URL("ids.txt", CACHE);
const thumbsFile = new URL("vignettes.bin", CACHE);
const thumbs = new Map();
if (existsSync(idsFile) && existsSync(thumbsFile)) {
  const bytes = readFileSync(thumbsFile);
  readFileSync(idsFile, "utf8").split("\n").filter(Boolean).forEach((url, i) => {
    const thumb = bytes.subarray(i * THUMB_BYTES, (i + 1) * THUMB_BYTES);
    if (thumb.length === THUMB_BYTES) thumbs.set(url, thumb);
  });
  // Réécrit un cache cohérent si une exécution précédente a été coupée.
  writeFileSync(thumbsFile, Buffer.concat([...thumbs.values()]));
  writeFileSync(idsFile, [...thumbs.keys()].map((u) => `${u}\n`).join(""));
}
const missing = cards.filter((c) => !thumbs.has(c.image));
console.log(`${missing.length} images à lire`);
let done = 0;
const broken = [];
const readThumb = async (c) => {
  try {
    const file = c.image.startsWith("images/")
      ? readFileSync(new URL(`../public/${c.image}.webp`, import.meta.url))
      : await get(`${c.image}/low.webp`, "buffer");
    if (!file) throw new Error("absente");
    const thumb = await sharp(file)
      .resize(THUMB_W, THUMB_H, { fit: "fill" })
      .flatten({ background: "#888" })
      .toColourspace("srgb")
      .raw()
      .toBuffer();
    if (thumb.length !== THUMB_BYTES) throw new Error("format inattendu");
    thumbs.set(c.image, thumb);
    appendFileSync(thumbsFile, thumb);
    appendFileSync(idsFile, `${c.image}\n`);
  } catch {
    broken.push(c);
  }
  if (++done % 1000 === 0) console.log(`${done}/${missing.length}`);
};
await pool(missing, readThumb);
// Images annoncées par TCGdex mais introuvables : mêmes secours que pour les cartes sans image.
if (broken.length) {
  const list = broken.splice(0);
  const rescue = await extraImages(
    list.map((c) => ({ ...c, set: setIdOf(c), english: englishName.get(c.id), dex: dexOf.get(c.id) })),
    { get, pool, api: API },
  );
  const saved = list.filter((c) => rescue.get(c.id)?.startsWith("images/"));
  for (const c of saved) c.image = rescue.get(c.id);
  await pool(saved.filter((c) => !thumbs.has(c.image)), readThumb);
  console.log(`${list.length} images illisibles, ${saved.length - broken.length} retrouvées ailleurs`);
}

const kept = cards.filter((c) => thumbs.has(c.image));
const raws = kept.map((c) => rawDescriptor(thumbs.get(c.image)));
const mean = new Float32Array(DIMS);
const std = new Float32Array(DIMS);
for (const r of raws) for (let i = 0; i < DIMS; i++) mean[i] += r[i] / raws.length;
for (const r of raws) for (let i = 0; i < DIMS; i++) std[i] += (r[i] - mean[i]) ** 2 / raws.length;
for (let i = 0; i < DIMS; i++) std[i] = Math.sqrt(std[i]) + 1e-4;

// Une empreinte = DIMS octets signés.
const packed = new Int8Array(kept.length * DIMS);
raws.forEach((raw, n) => {
  whiten(raw, mean, std).forEach((v, i) => {
    packed[n * DIMS + i] = Math.max(-127, Math.min(127, Math.round(v * 400)));
  });
});
writeFileSync(new URL("empreintes.bin", OUT), packed);

const complement = {};
for (const c of extra) {
  const set = setIndex.get(setIdOf(c));
  for (const num of dexOf.get(c.id)) {
    (complement[num] ??= []).push({
      id: c.id,
      name: c.name,
      no: c.localId,
      of: set?.cardCount?.official ?? 0,
      set: setName(c),
      order: set?.order ?? sets.length,
      img: c.image ?? englishImage.get(c.id) ?? extraImage.get(c.id) ?? "",
    });
  }
}
writeFileSync(new URL("complement.json", OUT), JSON.stringify({ cards: complement, images: Object.fromEntries(extraImage) }));

// Une extension mêlant fiches françaises et anglaises compte pour deux, à cause du nom affiché.
const setKey = (c) => `${setIdOf(c)}|${setName(c)}`;
const usedSets = [...new Map(kept.map((c) => [setKey(c), c])).entries()];
const setPos = new Map(usedSets.map(([key], i) => [key, i]));
const round = (a) => Array.from(a, (v) => Number(v.toPrecision(5)));
writeFileSync(
  new URL("cartes.json", OUT),
  JSON.stringify({
    date: new Date().toISOString().slice(0, 10),
    mean: round(mean),
    std: round(std),
    sets: usedSets.map(([, c]) => {
      const s = setIndex.get(setIdOf(c));
      return [setIdOf(c), setName(c), s?.cardCount?.official ?? 0, s?.order ?? sets.length];
    }),
    // [extension, numéro, nom, numéros des Pokémon, image]
    cards: kept.map((c) => [
      setPos.get(setKey(c)),
      c.localId,
      c.name,
      dexOf.get(c.id),
      c.image.replace("https://assets.tcgdex.net/", ""),
    ]),
  }),
);
console.log(`Terminé : ${kept.length} empreintes`);
