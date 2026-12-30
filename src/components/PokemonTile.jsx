import { distinctCount, placeOf, useCollection } from "../lib/collection.js";
import { pageLabel, plural } from "../lib/format.js";
import { genStyle } from "../lib/genStyle.js";
import Artwork from "./Artwork.jsx";

export default function PokemonTile({ pokemon, showBinder = false }) {
  const collection = useCollection();
  const { num, name, gen, binder } = pokemon;
  const owned = distinctCount(collection, num);
  const page = pageLabel(placeOf(collection, pokemon));
  return (
    <a className={owned ? "tile" : "tile none"} href={`#pokemon-${num}`} style={genStyle(gen)}>
      <Artwork pokemon={pokemon} />
      <span className="tile-name">{name}</span>
      <span className="tile-info">
        <span>{owned ? plural(owned, "carte") : "Aucune carte"}</span>
        <span>{showBinder ? `Classeur ${binder.id}` : page}</span>
      </span>
    </a>
  );
}
