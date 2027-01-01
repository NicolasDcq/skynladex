import { cardsOfCatalog, compareNumbers } from "./cards.js";

/*
 * Toutes les extensions et leurs cartes Pokémon, d'après public/reconnaissance/ (cartes.json, le
 * catalogue du scanner, et series.json). Les cartes Dresseur et Énergie n'y sont pas.
 */
let request;

async function read(name) {
  const r = await fetch(`reconnaissance/${name}`, { signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`${name} : ${r.status}`);
  return r.json();
}

let versionsRequest;
/** Fonction donnant les versions d'une carte d'après son id : ["", "r"]. */
export function loadVersions() {
  versionsRequest ??= read("versions.json").then(
    (table) => {
      const known = new Map();
      for (const [set, versions] of Object.entries(table))
        for (const [version, numbers] of Object.entries(versions))
          for (const no of numbers.split(" ")) {
            const id = `${set}-${no}`;
            known.set(id, [...(known.get(id) ?? [""]), version]);
          }
      return (id) => known.get(id) ?? [""];
    },
    (e) => {
      versionsRequest = undefined;
      throw e;
    },
  );
  return versionsRequest;
}

const ENGLISH = " (en anglais)";

async function start() {
  const [catalog, series, versionsOf] = await Promise.all([read("cartes.json"), read("series.json"), loadVersions()]);
  const bySet = new Map(); // « sv03.5 », ou « sm10-en » pour les cartes connues seulement en anglais
  const add = (key, card) => bySet.set(key, [...(bySet.get(key) ?? []), { ...card, versions: versionsOf(card.id) }]);
  const setOf = new Map(series.groups.flatMap((g) => g.sets.map((s) => [s[0], s])));

  cardsOfCatalog(catalog).forEach((card, i) => {
    const id = catalog.sets[catalog.cards[i][0]][0];
    add(card.set.endsWith(ENGLISH) ? `${id}-en` : id, card);
  });
  for (const [id, no, name, dex] of series.cards) {
    const [, set, of, order] = setOf.get(id);
    add(id, { id: `${id}-${no}`, name, no, of, set, order, img: "", dex });
  }

  const pick = (suffix) => (group) => ({
    name: group.name,
    sets: group.sets
      .flatMap(([id, name, official, , date, logo]) => {
        const cards = bySet.get(id + suffix);
        if (!cards) return [];
        cards.sort((a, b) => compareNumbers(a.no, b.no));
        return [{ id: id + suffix, name, official, date, english: suffix !== "", logo: logo && (logo.startsWith("logos/") ? `${logo}.webp` : `https://assets.tcgdex.net/${logo}.webp`), cards }];
      })
      .sort((a, b) => b.date.localeCompare(a.date)),
  });
  const newest = (g) => g.sets[0].date;
  const groups = series.groups
    .map(pick(""))
    .filter((g) => g.sets.length)
    .sort((a, b) => newest(b).localeCompare(newest(a)));
  const english = series.groups.flatMap((g) => pick("-en")(g).sets).sort((a, b) => b.date.localeCompare(a.date));
  if (english.length) groups.push({ name: "Cartes connues seulement en anglais", english: true, sets: english });
  return { date: catalog.date, groups, sets: new Map(groups.flatMap((g) => g.sets.map((s) => [s.id, { ...s, group: g.name }]))) };
}

/** { date, groups: [{ name, sets }], sets: Map(id -> { id, name, date, logo, cards }) }, lu une seule fois. */
export function loadSeries() {
  request ??= start().catch((e) => {
    request = undefined;
    throw e;
  });
  return request;
}
