import { useState } from "react";
import { generations } from "../lib/pokedex.js";

const KEY = "pkdx-gen";

function read() {
  try {
    const n = Number(localStorage.getItem(KEY));
    if (generations.some((g) => g.n === n)) return n;
  } catch {
    // Stockage indisponible (navigation privée) : valeur par défaut.
  }
  return 1;
}

/** Génération choisie, mémorisée d'une visite à l'autre. */
export function useStoredGen() {
  const [gen, setGen] = useState(read);
  const change = (n) => {
    setGen(n);
    try {
      localStorage.setItem(KEY, String(n));
    } catch {
      // Sans stockage, le choix vaut seulement pour cette visite.
    }
  };
  return [gen, change];
}
