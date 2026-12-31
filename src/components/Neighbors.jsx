import { binderName, placeOf, useCollection } from "../lib/collection.js";
import { pageLabel } from "../lib/format.js";
import { genStyle } from "../lib/genStyle.js";
import { getPokemon } from "../lib/pokedex.js";
import Artwork from "./Artwork.jsx";

function Neighbor({ pokemon, label, side }) {
  const collection = useCollection();
  if (!pokemon) return <span />;
  return (
    <a className={`neighbor ${side}`} href={`#pokemon-${pokemon.num}`} style={genStyle(pokemon.gen)}>
      <Artwork key={pokemon.num} pokemon={pokemon} />
      <span className="neighbor-text">
        <small>{label}</small>
        <b>{pokemon.name}</b>
        <span>
          {binderName(collection, pokemon.binder.id)}, {pageLabel(placeOf(collection, pokemon)).toLowerCase()}
        </span>
      </span>
    </a>
  );
}

export default function Neighbors({ num }) {
  return (
    <div className="neighbors">
      <Neighbor pokemon={getPokemon(num - 1)} label="Juste avant" side="prev" />
      <Neighbor pokemon={getPokemon(num + 1)} label="Juste après" side="next" />
    </div>
  );
}
