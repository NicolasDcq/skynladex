import { distinctCount, placeOf, useCollection } from "../lib/collection.js";
import { coverStyle } from "../lib/cover.js";
import { pageLabel, plural } from "../lib/format.js";
import { genStyle } from "../lib/genStyle.js";
import Artwork from "./Artwork.jsx";

/** Un Pokémon trouvé : sa page, son nombre de cartes et son classeur. */
export default function ResultRow({ pokemon }) {
  const collection = useCollection();
  const { num, name, gen, binder } = pokemon;
  const owned = distinctCount(collection, num);
  return (
    <li>
      <a className="result" href={`#pokemon-${num}`} style={genStyle(gen)}>
        <Artwork pokemon={pokemon} />
        <span className="result-text">
          <b>{name}</b>
          <span>
            {pageLabel(placeOf(collection, pokemon))}, {owned ? plural(owned, "carte") : "aucune carte"}
          </span>
        </span>
        <span className="binder-tag" style={coverStyle(collection.colors[binder.id])}>
          <small>Classeur</small>
          {binder.id}
        </span>
      </a>
    </li>
  );
}
