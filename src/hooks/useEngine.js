import { useEffect, useState } from "react";
import { loadEngine } from "../vision/engine.js";

/** { engine, failed, retry } : engine est null pendant le chargement. */
export function useEngine() {
  const [engine, setEngine] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setFailed(false);
    loadEngine().then(
      (e) => active && setEngine(e),
      () => active && setFailed(true),
    );
    return () => {
      active = false;
    };
  }, [attempt]);
  return { engine, failed, retry: () => setAttempt((n) => n + 1) };
}
