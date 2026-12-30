/*
 * Images des cartes que TCGdex n'a ni en français ni en anglais. Dans l'ordre :
 *  1. pokemontcg.io, en anglais. Ce service ferme le 1er mars 2027 : on en garde une copie dans
 *     public/images/, et les copies déjà faites suffisent ensuite ;
 *  2. TCGdex dans une autre langue.
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const DATA = "https://raw.githubusercontent.com/PokemonTCG/pokemon-tcg-data/master/cards/en";
const COPIES = new URL("../public/images/", import.meta.url);

/** Extension TCGdex : la même chez pokemontcg.io. */
const SETS = {
  "sm3.5": ["sm35"], "sm7.5": ["sm75"], "swsh4.5sv": ["swsh45sv"], "swsh12.5gg": ["swsh12pt5gg"],
  swsh9tg: ["swsh9tg"], swsh10tg: ["swsh10tg"], swsh11tg: ["swsh11tg"], swsh12tg: ["swsh12tg"],
  smp: ["smp"], svp: ["svp"], swshp: ["swshp"], hgssp: ["hsp"], ecard2: ["ecard2"], exu: ["ex10"],
  cel25: ["cel25"], cel25cc: ["cel25c"], "30th-c": ["me55c"],
  "tk-ex-latia": ["tk1a"], "tk-ex-latio": ["tk1b"], "tk-ex-p": ["tk2a"], "tk-ex-m": ["tk2b"],
  "2011bw": ["mcd11"], "2012bw": ["mcd12"], "2014xy": ["mcd14"], "2015xy": ["mcd15"], "2016xy": ["mcd16"],
  "2017sm": ["mcd17"], "2018sm": ["mcd18"], "2019sm": ["mcd19"], ecard3: ["ecard3"], bog: ["bp"], pop6: ["pop6"], sm10: ["sm10"], "2021swsh": ["mcd21"], "2022swsh": ["mcd22"],
  xya: ["xy1", "xy2", "xy3", "xy4", "xy5", "xy6", "xy7", "xy8", "xy9", "xy10", "xy11"],
};

const plain = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, "");
const number = (s) => decodeURIComponent(s).toLowerCase().replace(/\d+/, (d) => String(Number(d)));
const fileName = (id) => id.replace(/[^\w.-]/g, "_");

/**
 * cards : [{ id, localId, set, english, dex }]. Renvoie Map(id -> image), où image est
 * « images/… » pour une copie, ou une adresse TCGdex.
 */
export async function extraImages(cards, { get, pool, api }) {
  mkdirSync(COPIES, { recursive: true });
  const found = new Map();
  const copy = (c) => new URL(`${fileName(c.id)}.webp`, COPIES);
  const todo = cards.filter((c) => {
    if (!existsSync(copy(c))) return true;
    found.set(c.id, `images/${fileName(c.id)}`);
    return false;
  });

  const lists = new Map();
  const wanted = [...new Set(todo.flatMap((c) => SETS[c.set] ?? []))];
  await pool(wanted, async (id) => {
    lists.set(id, (await get(`${DATA}/${id}.json`, "json").catch(() => null)) ?? []);
  });
  await pool(todo, async (c) => {
    // Le Pokémon doit être le même : un numéro seul pourrait désigner une autre carte.
    const same = (SETS[c.set] ?? [])
      .flatMap((id) => lists.get(id))
      .filter((o) => o.nationalPokedexNumbers?.some((n) => c.dex.includes(n)));
    const named = same.filter((o) => c.english && plain(o.name) === plain(c.english));
    const match =
      same.find((o) => number(o.number) === number(c.localId)) ?? (named.length === 1 ? named[0] : null);
    if (!match) return;
    try {
      const file = await get(match.images.small, "buffer");
      if (!file) return;
      writeFileSync(copy(c), await sharp(file).resize({ width: 245 }).webp({ quality: 82 }).toBuffer());
      found.set(c.id, `images/${fileName(c.id)}`);
    } catch {
      // Image illisible : on essaie les autres langues.
    }
  });

  for (const lang of ["es", "it", "de", "pt"]) {
    if (cards.every((c) => found.has(c.id))) break;
    const images = new Map(((await get(`${api}/${lang}/cards`, "json")) ?? []).map((c) => [c.id, c.image]));
    for (const c of cards) if (!found.has(c.id) && images.get(c.id)) found.set(c.id, images.get(c.id));
  }
  return found;
}
