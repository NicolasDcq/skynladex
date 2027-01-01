import { useRef, useState } from "react";
import { addCards, locationsOf, useCollection, whereName } from "../lib/collection.js";
import { DEFAULT_CONDITION } from "../lib/conditions.js";
import { plural } from "../lib/format.js";
import { nativeLang } from "../lib/languages.js";
import { isSure } from "../vision/recognize.js";
import { useDestination } from "./useDestination.js";

let nextKey = 0;
export const newKey = () => nextKey++;

/**
 * Cartes reconnues, à vérifier avant de les ajouter : par photo, ou au scanner en rafale.
 * Un élément : { key, matches, card, version, lang, state, n, foil, sure, owned, checked }.
 */
export function useFound(engine, start = []) {
  const collection = useCollection();
  const [items, show] = useState(start);
  const latest = useRef(start); // la caméra peut ajouter une carte avant que l'écran soit à jour
  const [box, setBox] = useDestination();
  const [allLang, setAllLang] = useState(""); // langue choisie pour toutes les cartes
  const [allState, setAllState] = useState(""); // état choisi pour toutes les cartes

  const setItems = (next) => {
    latest.current = typeof next === "function" ? next(latest.current) : next;
    show(latest.current);
  };
  const has = (card, version = "", lang = nativeLang(card)) =>
    locationsOf(collection, card).some((c) => c.version === version && c.lang === lang);

  // Une carte sûre et nouvelle est cochée ; un doute ou une carte déjà possédée se confirme.
  const toItem = async (canvas, { quad, matches }) => {
    const { card } = matches[0];
    const sure = isSure(matches);
    const foil = await engine.reverse(canvas, quad, card);
    // Reverse à motif : l'image ne dit pas lequel, la version reste à choisir (null).
    const version = foil === "motif" ? null : foil;
    const lang = allLang || nativeLang(card);
    const owned = version !== null && has(card, version, lang);
    return { key: newKey(), quad, matches, card, version, lang, state: allState || DEFAULT_CONDITION, n: 1, foil, sure, owned, checked: sure && !owned && version !== null };
  };

  const update = (key, change) => setItems((list) => list.map((i) => (i.key === key ? { ...i, ...change } : i)));

  /** Une langue que je n'ai pas encore est à ajouter, sauf si la carte reste à vérifier. */
  const inLang = (item, lang) => {
    const owned = item.version !== null && has(item.card, item.version, lang);
    if (owned === item.owned) return { lang };
    return { lang, owned, checked: !owned && item.sure && item.version !== null };
  };

  /** La carte choisie à la main à la place de celle reconnue ; sans clé, elle s'ajoute à la liste. */
  const pick = (editing, card) => {
    const lang = allLang || nativeLang(card);
    const owned = has(card, "", lang);
    const choice = { card, version: "", lang, foil: "", owned, sure: true, checked: !owned };
    if (editing.key !== null) return update(editing.key, choice); // son état reste
    const { quad, matches } = editing;
    setItems((list) => [...list, { key: newKey(), quad, matches, state: allState || DEFAULT_CONDITION, n: 1, ...choice }]);
  };

  const checked = items.filter((i) => i.checked);
  const count = checked.reduce((sum, i) => sum + i.n, 0);
  /** Ajoute les cartes cochées. Renvoie le message à afficher, ou "" si rien n'a pu être enregistré. */
  const add = () =>
    addCards(checked, box)
      ? `${plural(count, "carte ajoutée", "cartes ajoutées")} ${box ? `dans ${whereName(collection, box)}` : "à ta collection"}.`
      : "";

  return { items, latest, setItems, toItem, update, inLang, has, pick, checked, count, add, box, setBox, allLang, setAllLang, allState, setAllState };
}
