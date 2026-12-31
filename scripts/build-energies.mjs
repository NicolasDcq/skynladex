/*
 * Type de chaque carte des séries à reverse Énergie : npm run energies
 * Écrit src/data/energies.js, lu par CardImage pour dessiner le bon symbole sur le reflet.
 */
import { writeFileSync } from "node:fs";

const SETS = ["ex5", "ex6", "me02.5"]; // les seules où TCGdex connaît le motif Énergie
const TYPES = ["Plante", "Feu", "Eau", "Électrique", "Psy", "Combat", "Obscurité", "Métal", "Dragon", "Incolore"];
const slug = (type) => type.normalize("NFD").replace(/[^a-z]/gi, "").toLowerCase();

const lines = await Promise.all(
  SETS.map(async (set) => {
    const rows = await Promise.all(
      TYPES.map(async (type) => {
        const url = `https://api.tcgdex.net/v2/fr/cards?set=eq:${set}&types=eq:${encodeURIComponent(type)}`;
        const r = await fetch(url, { signal: AbortSignal.timeout(20000) });
        if (!r.ok) throw new Error(`${r.status} ${url}`);
        const numbers = (await r.json()).filter((c) => c.id === `${set}-${c.localId}`).map((c) => c.localId);
        return numbers.length ? `    ${slug(type)}: "${numbers.join(" ")}",\n` : "";
      }),
    );
    return `  "${set}": {\n${rows.join("")}  },\n`;
  }),
);
writeFileSync(
  new URL("../src/data/energies.js", import.meta.url),
  `// Écrit par scripts/build-energies.mjs : série, type, numéros des cartes.\nconst ENERGIES = {\n${lines.join("")}};

const typeOf = new Map(
  Object.entries(ENERGIES).flatMap(([set, types]) =>
    Object.entries(types).flatMap(([type, numbers]) => numbers.split(" ").map((no) => [\`\${set}-\${no}\`, type])),
  ),
);

/** Type d'une carte (« eau », « dragon »…), pour le symbole des reverses Énergie. */
export const energyOf = (card) => typeOf.get(card.id) ?? "";
`,
);
