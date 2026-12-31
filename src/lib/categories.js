/**
 * Catégories de l'étagère : une par région, plus celles données aux classeurs créés à la main.
 * Un classeur sans catégorie va dans DEFAULT_CATEGORY.
 */
import { listBoxes } from "./collection.js";
import { binders, groupBy } from "./pokedex.js";

export const DEFAULT_CATEGORY = "Mes classeurs";
export const PER_ROW = 5;

const keyOf = (name = "") => name.trim().toLowerCase();
const regions = groupBy(binders, (b) => b.gen).map(({ key: gen, items }) => ({ name: gen.region, gen, items }));

/** [{ name, gen?, items: classeurs de Pokémon, boxes: classeurs créés à la main }], la catégorie par défaut en dernier. */
export function listCategories(collection) {
  const list = regions.map((r) => ({ ...r, boxes: [] }));
  const own = { name: DEFAULT_CATEGORY, items: [], boxes: [] };
  for (const box of listBoxes(collection)) {
    const wanted = keyOf(box.category);
    let category = !wanted || wanted === keyOf(own.name) ? own : list.find((c) => keyOf(c.name) === wanted);
    if (!category) list.push((category = { name: box.category, items: [], boxes: [] }));
    category.boxes.push(box);
  }
  return [...list, own];
}

/** Répartit les catégories, dans l'ordre, en rangées de PER_ROW classeurs sans en couper aucune. */
export function toRows(categories, sizeOf) {
  const rows = [];
  let room = 0;
  for (const category of categories) {
    const size = sizeOf(category);
    if (size > room) {
      rows.push([]);
      room = PER_ROW;
    }
    rows.at(-1).push(category);
    room -= size;
  }
  return rows;
}
