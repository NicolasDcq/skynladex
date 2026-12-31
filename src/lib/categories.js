/**
 * Catégories de l'étagère : une par région, plus celles inventées. Sans choix, un classeur de Pokémon va
 * dans sa région, et un classeur créé à la main dans DEFAULT_CATEGORY.
 */
import { boxLayout, listBoxes } from "./collection.js";
import { binders, generations, getBinder } from "./pokedex.js";

export const DEFAULT_CATEGORY = "Mes classeurs";
export const PER_ROW = 5;

const keyOf = (name = "") => name.trim().toLowerCase();

/** [{ name, gen?, items: classeurs de Pokémon, boxes: classeurs créés à la main }], la catégorie par défaut en dernier.
 * Une région peut être vide. */
export function listCategories(collection) {
  const list = generations.map((gen) => ({ name: gen.region, gen, items: [], boxes: [] }));
  const own = { name: DEFAULT_CATEGORY, items: [], boxes: [] };
  const find = (name) => {
    if (!name || keyOf(name) === keyOf(own.name)) return own;
    let category = list.find((c) => keyOf(c.name) === keyOf(name));
    if (!category) list.push((category = { name, items: [], boxes: [] }));
    return category;
  };
  for (const b of binders) find(collection.categories[b.id] ?? b.gen.region).items.push(b);
  for (const box of listBoxes(collection)) find(box.category).boxes.push(box);
  return [...list, own];
}

/** Ce qu'on peut modifier d'un classeur. region : celle d'origine d'un classeur de Pokémon. */
export function describeBinder(collection, id) {
  const box = collection.boxes[id];
  if (box) {
    const { name, color, category } = box;
    return { id, box: true, name, color, category: category || DEFAULT_CATEGORY, cards: boxLayout(collection, id).cards };
  }
  const { region } = getBinder(id).gen;
  return {
    id,
    box: false,
    region,
    name: collection.names[id] ?? "",
    color: collection.colors[id] ?? "",
    category: collection.categories[id] ?? region,
  };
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
