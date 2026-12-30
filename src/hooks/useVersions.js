import { useEffect, useState } from "react";
import { fetchDetails } from "../lib/cards.js";
import { pricesOf } from "../lib/prices.js";
import { rarityName, VERSIONS, versionsOf } from "../lib/versions.js";

/** Versions d'une carte, chacune { id, label } : known à proposer d'abord, others ensuite (tampons,
 * jumbos), et certain, celles de known dont l'existence est confirmée ; patterned : a des reverses à
 * motif ; rarity : sa rareté. Sans réseau, toutes sont proposées. */
export function useVersions(card) {
  const [found, setFound] = useState(null); // { id, details }
  useEffect(() => {
    let active = true;
    fetchDetails(card.id).then(
      (details) => active && setFound({ id: card.id, details }),
      () => active && setFound({ id: card.id, details: null }),
    );
    return () => {
      active = false;
    };
  }, [card.id]);

  const details = found?.id === card.id ? found.details : undefined; // undefined : pas encore lue
  const last = VERSIONS.at(-1);
  if (details === null) return { known: VERSIONS, others: [], certain: [], patterned: false, prices: {}, rarity: "" };
  const { list, guessed, patterned } = versionsOf(details);
  const usual = list.filter((v) => !v.special);
  return {
    known: [...usual, ...VERSIONS.filter((v) => guessed.has(v.id))],
    others: [...list.filter((v) => v.special), last],
    certain: details ? usual : [],
    patterned,
    prices: details ? pricesOf(details) : null, // null : pas encore lues
    rarity: rarityName(details?.rarity),
  };
}
