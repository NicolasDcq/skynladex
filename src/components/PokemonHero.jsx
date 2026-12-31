import { binderName, distinctCount, placeOf, useCollection } from "../lib/collection.js";
import { coverStyle } from "../lib/cover.js";
import { pageLabel, plural } from "../lib/format.js";
import { genStyle } from "../lib/genStyle.js";
import { pad } from "../lib/pokedex.js";
import Artwork from "./Artwork.jsx";

/** Le classeur vu par la tranche : un trait par page, celles du Pokémon ressortent. */
function PageEdge({ from, to, total }) {
  return (
    <div className="edge" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => {
        const page = i + 1;
        const cls = page < from ? "before" : page <= to ? "here" : undefined;
        return <i key={page} className={cls} />;
      })}
    </div>
  );
}

export default function PokemonHero({ pokemon, compact = false }) {
  const collection = useCollection();
  const { num, name, gen, binder } = pokemon;
  const place = placeOf(collection, pokemon);
  const owned = distinctCount(collection, num);
  if (compact) {
    return (
      <article className="hero compact">
        <Artwork key={num} pokemon={pokemon} eager />
        <div>
          <h1 className="hero-name">{name}</h1>
          <p className="hero-meta">
            N° {pad(num, 4)}, {gen.region}
          </p>
          <a className="hero-page" style={coverStyle(collection.colors[binder.id])} href={`#classeur-${binder.id}-${num}`}>
            {binderName(collection, binder.id)}, {pageLabel(place).toLowerCase()}
          </a>
        </div>
      </article>
    );
  }
  return (
    <article className="hero" style={genStyle(gen)}>
      <div className="hero-art">
        <Artwork key={num} pokemon={pokemon} eager />
      </div>
      <div className="hero-title">
        <h2 className="hero-name">{name}</h2>
        <p className="hero-meta">
          N° {pad(num, 4)}, {gen.region}
        </p>
      </div>
      <div className="hero-place">
        <div className="place">
          <a className="place-binder" style={coverStyle(collection.colors[binder.id])} href={`#classeur-${binder.id}-${num}`}>
            <span>Classeur</span>
            <strong>{binder.id}</strong>
          </a>
          <div>
            <span>{place.from === place.to ? "Page" : "Pages"}</span>
            <strong>{place.from === place.to ? place.from : `${place.from}–${place.to}`}</strong>
            <span>sur {place.total}</span>
          </div>
        </div>
        <PageEdge {...place} />
        <a className="add hero-link" href={`#pokemon-${num}`}>
          {owned ? `Voir mes cartes (${owned})` : "Ajouter mes cartes"}
        </a>
      </div>
    </article>
  );
}
