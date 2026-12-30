import { useState } from "react";
import { useCollection } from "../lib/collection.js";

let last = ""; // gardé d'une page à l'autre, jusqu'à la fermeture de l'application
export const setDestination = (box) => (last = box);

/** Où ranger les cartes ajoutées : "" pour la page de leur Pokémon, sinon un classeur créé à la main. */
export function useDestination() {
  const { boxes } = useCollection();
  const [box, setBox] = useState(last);
  const change = (next) => {
    setDestination(next);
    setBox(next);
  };
  return [boxes[box] ? box : "", change];
}
