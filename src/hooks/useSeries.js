import { useEffect, useMemo, useState } from "react";
import { allCards, useCollection } from "../lib/collection.js";
import { countOwned } from "../lib/master.js";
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

/** Exemplaires possédés par carte et par version (lib/master.js), tous classeurs confondus. */
export function useOwned() {
  const collection = useCollection();
  return useMemo(() => countOwned(allCards(collection)), [collection]);
}
