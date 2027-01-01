/*
 * Logos des extensions qui n'en ont pas en français chez TCGdex : celui de TCGdex en anglais, puis un
 * logo repris d'ailleurs et copié dans public/logos/ (pokemontcg.io ferme le 1er mars 2027), puis celui
 * de l'extension dont elle dépend. Sans rien de tout cela, l'application écrit le nom.
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const COPIES = new URL("../public/logos/", import.meta.url);
const PTCG = (id) => `https://images.pokemontcg.io/${id}/logo.png`;
const SCRYDEX = (id) => `https://images.scrydex.com/pokemon/${id}-logo/logo`;

/** [extensions, fichier, source] : plusieurs extensions partagent le même logo. */
const COPIED = [
  [/^(basep|wp|np|dpp|hgssp|bwp|xyp|smp|svp|mep|miscp)$/, "promo", PTCG("svp")],
  [/^2022swsh$/, "mcdonalds-2022", PTCG("mcd22")],
  [/^20\d\d(bw|xy|sm|swsh|sv)(-fr)?$/, "mcdonalds", PTCG("mcd11")],
  [/^pop\d$/, "pop", PTCG("pop1")],
  [/^tk-ex-/, "kit-ex", PTCG("tk1a")],
  [/^bog$/, "bog", PTCG("bp")],
  [/^sma$/, "sma", PTCG("sma")],
  [/^cel25cc$/, "cel25cc", PTCG("cel25c")],
  [/^swsh4\.5sv$/, "swsh4.5sv", PTCG("swsh45sv")],
  [/^swsh9tg$/, "swsh9tg", PTCG("swsh9tg")],
  [/^swsh10tg$/, "swsh10tg", PTCG("swsh10tg")],
  [/^swsh11tg$/, "swsh11tg", PTCG("swsh11tg")],
  [/^swsh12tg$/, "swsh12tg", PTCG("swsh12tg")],
  [/^swsh12\.5gg$/, "swsh12.5gg", PTCG("swsh12pt5gg")],
  [/^me06$/, "me06", SCRYDEX("me6")],
  [/^30th$/, "30th", SCRYDEX("me55")],
  [/^30th-c$/, "30th-c", SCRYDEX("me55c")],
];
const PARENT = [[/^tk-dp/, "dp1"], [/^tk-hs/, "hgss1"], [/^tk-bw/, "bw1"], [/^tk-xy|^xya$/, "xy1"], [/^tk-sm/, "sm1"], [/^exu$/, "ex10"], [/^rc$/, "bw11"]];

const ASSETS = "https://assets.tcgdex.net/";
const fetchTry = (url, method) => fetch(url, { method, headers: { "User-Agent": "CardApp/1.0" }, signal: AbortSignal.timeout(20000) }).catch(() => null);
const exists = async (path) => (await fetchTry(`${ASSETS}${path}.webp`, "HEAD"))?.ok;

/** Complète la case logo (5) des lignes d'extension, sur place : « fr/… » chez TCGdex, ou « logos/… ». */
export async function addLogos(rows, englishLogo) {
  mkdirSync(COPIES, { recursive: true });
  const copies = new Map(); // fichier -> promesse
  const copy = (name, url) => {
    if (!copies.has(name))
      copies.set(name, (async () => {
        const file = new URL(`${name}.webp`, COPIES);
        if (existsSync(file)) return true;
        const r = await fetchTry(url, "GET");
        if (!r?.ok) return false;
        const image = sharp(Buffer.from(await r.arrayBuffer())).trim().resize({ width: 380, height: 170, fit: "inside", withoutEnlargement: true });
        writeFileSync(file, await image.webp({ quality: 85 }).toBuffer());
        return true;
      })());
    return copies.get(name);
  };
  await Promise.all(rows.map(async (row) => {
    // Quelques logos annoncés par TCGdex n'existent pas.
    if (row[5] && (await exists(row[5]))) return;
    row[5] = "";
    const source = COPIED.find(([test]) => test.test(row[0]));
    if (source && (await copy(source[1], source[2]))) row[5] = `logos/${source[1]}`;
    else {
      const english = englishLogo.get(row[0]);
      if (english && (await exists(english))) row[5] = english;
    }
  }));
  for (const row of rows) {
    const parent = !row[5] && PARENT.find(([test]) => test.test(row[0]))?.[1];
    if (parent) row[5] = rows.find((r) => r[0] === parent)?.[5] ?? "";
  }
  console.log("Sans logo :", rows.filter((r) => !r[5]).map((r) => r[0]).join(" "));
}
