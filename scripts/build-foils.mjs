/*
 * Vrais reflets des cartes : npm run reflets (ou npm run reflets -- swsh3 sm8 pour quelques séries)
 * malie.io publie, pour les cartes françaises depuis Noir et Blanc, un calque gris de leur partie
 * brillante. Son index soigné commence à Écarlate et Violet ; avant, on lit ses fiches brutes. Il est réduit en public/reflets/<série>/<numéro><sorte>.webp : le gris est le motif, la
 * transparence sa zone, sans le bord de la carte. Sortes : r reverse, b Poké Ball et Master Ball,
 * h holo, c autre tirage holo d'une carte. src/data/foils.js liste les calques présents.
 * Copies plutôt que liens : malie.io demande aux navigateurs de ne rien garder en mémoire.
 * Relancer ne télécharge que les nouvelles cartes.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const CDN = "https://cdn.malie.io/file/malie-io/tcgl/";
const EXPORT = `${CDN}export/`;
const only = process.argv.slice(2);
const OUT = new URL("../public/reflets/", import.meta.url);
const PARALLEL = 12;

async function get(url, type, tries = 4) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(20000) });
      if (r.status === 404) return null; // quelques calques annoncés n'existent pas
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      return type === "json" ? await r.json() : Buffer.from(await r.arrayBuffer());
    } catch (e) {
      if (i === tries) throw e;
      await new Promise((ok) => setTimeout(ok, 500 * 2 ** i));
    }
  }
}

/** « sv3-5 » → « sv03.5 », « swsh3-5 » → « swsh3.5 » : l'identifiant de TCGdex. */
const NAMES = {
  svbsp: "svp", mebsp: "mep", "zsv10-5": "sv10.5b", "rsv10-5": "sv10.5w",
  swshbsp: "swshp", smbsp: "smp", xybsp: "xyp", bwbsp: "bwp",
  swsh9a: "swsh9tg", swsh10a: "swsh10tg", swsh11a: "swsh11tg", swsh12a: "swsh12tg", "swsh12-5a": "swsh12.5gg",
  "swsh7-5": "cel25", "sm11-5": "sm115", "xy9-5": "g1", "xy5-5": "dc1", "bw6-5": "dv1",
};
const setOf = (id) => NAMES[id] ?? id.replace(/^(bw|xy|sm|swsh)(\d+)-5$/, "$1$2.5").replace(/^(sv|me)(\d+)(?:-(\d))?$/, (_, era, n, half) => era + n.padStart(2, "0") + (half ? `.${half}` : ""));

function kindOf(suffix, { mask }) {
  if (suffix === "ph") return "r";
  if (suffix === "sph" || suffix === "mph") return "b"; // la même zone pour les deux
  if (mask !== "HOLO") return ""; // illustrations pleine page : le reflet les délave
  return suffix === "std" ? "h" : "c";
}

const clamp = (x) => Math.max(0, Math.min(1, x));
async function layer(png, kind, old) {
  const { data, info } = await sharp(png).resize(old ? 300 : null).flatten({ background: "#000" }).greyscale().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h, channels } = info;
  const out = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const v = data[(y * w + x) * channels];
      const inside = clamp((Math.min(x, w - 1 - x) / w - 0.035) / 0.012) * clamp((Math.min(y, h - 1 - y) / h - 0.027) / 0.009);
      // Les anciens motifs vont plus loin dans le sombre, sur un fond tout à fait noir.
      const [dark, light] = old ? [60, 230] : [95, 215];
      const zone = old && kind === "r" ? clamp((v - 28) / 40) : kind === "r" || kind === "b" ? clamp((v - 45) / 60) : clamp((v - 48) / 177);
      const i = (y * w + x) * 4;
      out.fill(Math.round(50 + 190 * clamp((v - dark) / (light - dark))), i, i + 3);
      out[i + 3] = Math.round(255 * inside * zone);
    }
  return sharp(out, { raw: { width: w, height: h, channels: 4 } }).webp({ quality: 30, alphaQuality: 20, effort: 6 }).toBuffer();
}

const catalog = JSON.parse(readFileSync(new URL("../public/reconnaissance/cartes.json", import.meta.url)));
/** « swsh8 25 » → « 025 » ; les numéros de promos ont un préfixe (« SM198 »), pas ceux de malie.io. */
const numbers = new Map(catalog.cards.filter(([, no]) => !/^RC/.test(no)).map(([set, no]) => [`${catalog.sets[set][0]} ${Number(no.replace(/^\D+/, ""))}`, no]));

const sets = Object.values((await get(`${EXPORT}index.json`, "json"))["fr-FR"]).filter((s) => s.num);
const found = new Map(); // « sv03.5/001r » → { url, old }
function add(set, number, kind, url, old) {
  const no = numbers.get(`${set} ${Number(number)}`);
  const name = `${set}/${no}${kind}`;
  if (no && kind && !found.has(name)) found.set(name, { url, old });
}
for (const cards of await Promise.all(sets.map((s) => get(EXPORT + s.path, "json"))))
  for (const { foil, images } of cards) {
    const url = images?.tcgl?.png?.foil;
    const [, id, no, suffix] = url?.match(/\/([^/]+)_fr_(\d+)_([a-z]+)\d*\.foil\.png$/) ?? [];
    const set = id && setOf(id);
    // Héros Transcendants : ses reverses Énergie et Ball ont déjà leur dessin (energies.css).
    if (set && !(set === "me02.5" && suffix !== "std")) add(set, no, kindOf(suffix, foil), url, false);
  }

// Avant Écarlate et Violet : « Papilusion_swsh8_3_ph_RareHolo_FlatSilver_Reverse » suffit à trouver le calque.
const raw = Object.entries(await get(`${CDN}databases/index.json`, "json")).filter(([k]) => /^card-database-(bw|xy|sm|swsh)[^_]*_\d+_fr_/.test(k));
const tables = await Promise.all(
  raw.map(async ([key, { data }]) => ({
    folder: key.match(/^card-database-([^_]+)/)[1],
    rows: (await get(`${CDN}databases/${encodeURIComponent(data)}`, "json")).rows,
  })),
);
for (const { folder, rows } of tables)
  for (const row of rows) {
    const [, id, number, suffix, mask] = row.longFormID.match(/_([^_]+)_([A-Z]*\d+)_(std|ph|alt)\d*_.*_([A-Za-z]+)$/) ?? [];
    if (!id || /^RC/.test(number) || /^RC/.test(row["EN Card #"])) continue; // Radiant Collection : numéros en double
    const no = number.replace(/^\D+/, "").padStart(3, "0");
    add(setOf(id), no, kindOf(suffix, { mask: mask.toUpperCase() }), `${CDN}cards/png/fr/${folder}/${id}_fr_${no}_${suffix}.foil.png`, true);
  }

const here = (name) => existsSync(new URL(`${name}.webp`, OUT));
const missing = [...found].filter(([name]) => !here(name) && (!only.length || only.includes(name.split("/")[0])));
console.log(`${found.size} reflets, ${missing.length} à télécharger`);
for (const set of new Set([...found.keys()].map((n) => n.split("/")[0]))) mkdirSync(new URL(`${set}/`, OUT), { recursive: true });
let next = 0;
await Promise.all(
  Array.from({ length: PARALLEL }, async () => {
    while (next < missing.length) {
      const [name, { url, old }] = missing[next++];
      const png = await get(url);
      if (png) writeFileSync(new URL(`${name}.webp`, OUT), await layer(png, name.at(-1), old));
    }
  }),
);

/** 1, 2, 3, 7 → « 1-3 7 » */
function ranges(list) {
  const runs = [];
  for (const n of list.sort((a, b) => a - b)) {
    if (runs.at(-1)?.[1] === n - 1) runs.at(-1)[1] = n;
    else runs.push([n, n]);
  }
  return runs.map(([a, b]) => (a === b ? a : `${a}-${b}`)).join(" ");
}
const table = {};
for (const name of [...found.keys()].filter(here).sort()) {
  const [set, file] = name.split("/");
  ((table[set] ??= {})[file.at(-1)] ??= []).push(Number(file.slice(0, -1).replace(/^\D+/, "")));
}
for (const kinds of Object.values(table)) for (const k in kinds) kinds[k] = ranges(kinds[k]);
writeFileSync(
  new URL("../src/data/foils.js", import.meta.url),
  `// Écrit par scripts/build-foils.mjs : calques présents dans public/reflets/, par série et par sorte.\nexport const FOILS = ${JSON.stringify(table, null, 2)};\n`,
);
