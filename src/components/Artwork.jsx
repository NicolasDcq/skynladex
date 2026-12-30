import { useState } from "react";
import { artworkUrl } from "../lib/pokedex.js";

/** Illustration décorative (le nom est toujours écrit à côté). Hors ligne, l'initiale la remplace. */
export default function Artwork({ pokemon, eager = false }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="art" aria-hidden="true">
      {failed ? (
        <span className="art-letter">{pokemon.name.charAt(0)}</span>
      ) : (
        <img
          src={artworkUrl(pokemon.num)}
          alt=""
          width="475"
          height="475"
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          onError={() => setFailed(true)}
        />
      )}
    </span>
  );
}
