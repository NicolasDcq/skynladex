import { useEffect, useSyncExternalStore } from "react";
import { priceIn } from "../lib/conditions.js";
import { hasPrice } from "../lib/languages.js";
import { getPrices, loadPrices, subscribePrices } from "../lib/prices.js";

/** Valeur des cartes données, chacune dans son état : { priceOf(card), total, missing, pending, failed, date }. */
export function usePrices(cards) {
  const { cards: known, pending, failed } = useSyncExternalStore(subscribePrices, getPrices);
  const ids = [...new Set(cards.map((c) => c.id))].sort().join(" ");
  useEffect(() => {
    if (ids) loadPrices(ids.split(" "));
  }, [ids]);

  const priceOf = (card) => (hasPrice(card.lang) ? priceIn(known[card.id]?.p[card.version ?? ""] ?? null, card.state) : null);
  let total = 0;
  let missing = 0; // exemplaires sans cote
  let date = Infinity; // la plus ancienne cote utilisée
  for (const c of cards) {
    const price = priceOf(c);
    if (price === null) missing += c.n;
    else {
      total += price * c.n;
      date = Math.min(date, known[c.id].t);
    }
  }
  return { priceOf, total, missing, pending, failed, date: Number.isFinite(date) ? new Date(date) : null };
}
