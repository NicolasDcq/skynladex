import { useEffect, useMemo, useState } from "react";
import { allCards, useCollection } from "../lib/collection.js";
import { loadSeries } from "../lib/series.js";

/** { series, failed, retry } : series est null pendant le chargement. */
export function useSeries() {
  const [series, setSeries] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setFailed(false);
    loadSeries().then(
      (s) => active && setSeries(s),
      () => active && setFailed(true),
    );
    return () => {
      active = false;
    };
  }, [attempt]);
  return { series, failed, retry: () => setAttempt(attempt + 1) };
}

/** Exemplaires possédés par carte, toutes versions et tous classeurs confondus. */
export function useOwned() {
  const collection = useCollection();
  return useMemo(() => {
    const owned = new Map();
    for (const c of allCards(collection)) owned.set(c.id, (owned.get(c.id) ?? 0) + c.n);
    return owned;
  }, [collection]);
}
