/*
 * Vrais reflets des cartes récentes : npm run reflets
 * malie.io publie, pour les cartes françaises depuis Écarlate et Violet, un calque gris de leur partie
 * brillante. Il est réduit en public/reflets/<série>/<numéro><sorte>.webp : le gris est le motif, la
 * transparence sa zone, sans le bord de la carte. Sortes : r reverse, b Poké Ball et Master Ball,
 * h holo, c autre tirage holo d'une carte. src/data/foils.js liste les calques présents.
 * Copies plutôt que liens : malie.io demande aux navigateurs de ne rien garder en mémoire.
 * Relancer ne télécharge que les nouvelles cartes.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const EXPORT = "https://cdn.malie.io/file/malie-io/tcgl/export/";
const OUT = new URL("../public/reflets/", import.meta.url);
const PARALLEL = 12;

async function get(url, type, tries = 4) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      return type === "json" ? await r.json() : Buffer.from(await r.arrayBuffer());
    } catch (e) {
      if (i === tries) throw e;
      await new Promise((ok) => setTimeout(ok, 500 * 2 ** i));
    }
  }
}

/** « sv3-5 » → « sv03.5 », l'identifiant de TCGdex. */
const NAMES = { svbsp: "svp", mebsp: "mep", "zsv10-5": "sv10.5b", "rsv10-5": "sv10.5w" };
const setOf = (id) => NAMES[id] ?? id.replace(/^(sv|me)(\d+)(?:-(\d))?$/, (_, era, n, half) => era + n.padStart(2, "0") + (half ? `.${half}` : ""));

function kindOf(suffix, { mask }) {
  if (suffix === "ph") return "r";
  if (suffix === "sph" || suffix === "mph") return "b"; // la même zone pour les deux
  if (mask !== "HOLO") return ""; // illustrations pleine page : le reflet les délave
  return suffix === "std" ? "h" : "c";
}

const clamp = (x) => Math.max(0, Math.min(1, x));
async function layer(png, kind) {
  const { data, info } = await sharp(png).flatten({ background: "#000" }).greyscale().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h, channels } = info;
  const out = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const v = data[(y * w + x) * channels];
      const inside = clamp((Math.min(x, w - 1 - x) / w - 0.035) / 0.012) * clamp((Math.min(y, h - 1 - y) / h - 0.027) / 0.009);
      const zone = kind === "r" || kind === "b" ? clamp((v - 45) / 60) : clamp((v - 48) / 177);
      const i = (y * w + x) * 4;
      out.fill(Math.round(50 + 190 * clamp((v - 95) / 120)), i, i + 3);
      out[i + 3] = Math.round(255 * inside * zone);
    }
  return sharp(out, { raw: { width: w, height: h, channels: 4 } }).webp({ quality: 30, alphaQuality: 20, effort: 6 }).toBuffer();
}

const catalog = JSON.parse(readFileSync(new URL("../public/reconnaissance/cartes.json", import.meta.url)));
const known = new Set(catalog.cards.map(([set, no]) => `${catalog.sets[set][0]}-${no}`));

const sets = Object.values((await get(`${EXPORT}index.json`, "json"))["fr-FR"]).filter((s) => s.num);
const found = new Map(); // « sv03.5/001r » → adresse du calque
for (const cards of await Promise.all(sets.map((s) => get(EXPORT + s.path, "json"))))
  for (const { foil, images } of cards) {
    const url = images?.tcgl?.png?.foil;
    const [, id, no, suffix] = url?.match(/\/([^/]+)_fr_(\d+)_([a-z]+)\d*\.foil\.png$/) ?? [];
    const set = id && setOf(id);
    // Héros Transcendants : ses reverses Énergie et Ball ont déjà leur dessin (energies.css).
    if (!set || !known.has(`${set}-${no}`) || (set === "me02.5" && suffix !== "std")) continue;
    const kind = kindOf(suffix, foil);
    const name = `${set}/${no}${kind}`;
    if (kind && !found.has(name)) found.set(name, url);
  }

const missing = [...found].filter(([name]) => !existsSync(new URL(`${name}.webp`, OUT)));
console.log(`${found.size} reflets, ${missing.length} à télécharger`);
for (const set of new Set([...found.keys()].map((n) => n.split("/")[0]))) mkdirSync(new URL(`${set}/`, OUT), { recursive: true });
let next = 0;
await Promise.all(
  Array.from({ length: PARALLEL }, async () => {
    while (next < missing.length) {
      const [name, url] = missing[next++];
      writeFileSync(new URL(`${name}.webp`, OUT), await layer(await get(url), name.at(-1)));
    }
  }),
);

/** 1, 2, 3, 7 → « 1-3 7 » */
function ranges(numbers) {
  const runs = [];
  for (const n of numbers.sort((a, b) => a - b)) {
    if (runs.at(-1)?.[1] === n - 1) runs.at(-1)[1] = n;
    else runs.push([n, n]);
  }
  return runs.map(([a, b]) => (a === b ? a : `${a}-${b}`)).join(" ");
}
const table = {};
for (const name of [...found.keys()].sort()) {
  const [set, file] = name.split("/");
  ((table[set] ??= {})[file.at(-1)] ??= []).push(Number(file.slice(0, -1)));
}
for (const kinds of Object.values(table)) for (const k in kinds) kinds[k] = ranges(kinds[k]);
writeFileSync(
  new URL("../src/data/foils.js", import.meta.url),
  `// Écrit par scripts/build-foils.mjs : calques présents dans public/reflets/, par série et par sorte.\nexport const FOILS = ${JSON.stringify(table, null, 2)};\n`,
);
