import { FOILS } from "../data/foils.js";
import { versionFoil } from "./versions.js";

const has = (list = "", no) =>
  list.split(" ").some((run) => {
    const [from, to = from] = run.split("-").map(Number);
    return no >= from && no <= to;
  });

/**
 * Vrai reflet d'une carte, copié de malie.io (scripts/build-foils.mjs) : { src, kind }, ou null.
 * Il n'existe que pour les cartes récentes ; les autres gardent le reflet dessiné de leur version.
 */
export function foilLayer(card, version = "") {
  const cut = card.id.lastIndexOf("-");
  const set = card.id.slice(0, cut);
  const no = card.id.slice(cut + 1);
  if (!FOILS[set] || !/^\d+$/.test(no)) return null;
  const pattern = version.startsWith("holo_") ? "h" : versionFoil(version);
  const kinds = { "": ["h"], h: ["c", "h"], r: ["r"], pb: ["b"], mb: ["b"] }[pattern] ?? [];
  const kind = kinds.find((k) => has(FOILS[set][k], Number(no)));
  return kind ? { src: `reflets/${set}/${no}${kind}.webp`, kind } : null;
}
