import { useEffect, useMemo, useRef, useState } from "react";
import Artwork from "../components/Artwork.jsx";
import { PENCIL } from "../components/BinderTop.jsx";
import Neighbors from "../components/Neighbors.jsx";
import RecentCards from "../components/RecentCards.jsx";
import PokemonHero from "../components/PokemonHero.jsx";
import Shelf from "../components/Shelf.jsx";
import { distinctCount, placeOf, useCollection } from "../lib/collection.js";
import { coverStyle } from "../lib/cover.js";
import { pageLabel, plural } from "../lib/format.js";
import { genStyle } from "../lib/genStyle.js";
import { normalize, searchPokemons } from "../lib/pokedex.js";

const MAX_HITS = 40;

function ResultRow({ pokemon }) {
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

function Results({ query }) {
  const hits = useMemo(() => searchPokemons(query), [query]);
  if (!hits.length) {
    return (
      <p className="empty">
        <b>Aucun Pokémon ne correspond à « {query.trim()} ».</b>
        Essaie avec moins de lettres.
      </p>
    );
  }
  const [best, ...others] = hits;
  const hidden = others.length - MAX_HITS;
  return (
    <>
      <PokemonHero pokemon={best} />
      <Neighbors num={best.num} />
      {others.length > 0 && (
        <section className="others">
          <h2>Autres résultats</h2>
          <ul>
            {others.slice(0, MAX_HITS).map((p) => (
              <ResultRow key={p.num} pokemon={p} />
            ))}
          </ul>
          {hidden > 0 && (
            <p className="note">
              Encore {hidden} résultat{hidden > 1 && "s"}. Ajoute des lettres pour préciser.
            </p>
          )}
        </section>
      )}
    </>
  );
}

export default function HomePage({ query, onQueryChange }) {
  const inputRef = useRef(null);
  const [editing, setEditing] = useState(false);
  const searching = normalize(query) !== "";

  // Sur téléphone, on n'ouvre pas le clavier d'office : il cacherait l'étagère.
  useEffect(() => {
    if (window.matchMedia("(pointer: fine)").matches) {
      inputRef.current.focus({ preventScroll: true });
    }
  }, []);

  const change = (value) => {
    onQueryChange(value);
    window.scrollTo(0, 0);
  };

  return (
    <>
      <h1 className="home-title">Mes classeurs</h1>
      <div className="home-bar">
        <div className="search">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="6.5" />
            <path d="M20 20l-4.3-4.3" />
          </svg>
          <input
            ref={inputRef}
            type="search"
            placeholder="Chercher un Pokémon"
            aria-label="Rechercher un Pokémon"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck="false"
            enterKeyHint="search"
            value={query}
            onChange={(e) => change(e.target.value)}
          />
          {query && (
            <button
              type="button"
              aria-label="Effacer la recherche"
              onClick={() => {
                change("");
                inputRef.current.focus();
              }}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M7 7l10 10M17 7L7 17" />
              </svg>
            </button>
          )}
        </div>
        {!searching && (
          <button
            className="home-edit"
            type="button"
            aria-pressed={editing}
            aria-label={editing ? "Terminer les modifications" : "Modifier les classeurs"}
            title={editing ? "Terminer" : "Modifier les classeurs"}
            onClick={() => setEditing(!editing)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={editing ? "M5 12.5l4.5 4.5L19 7.5" : PENCIL} />
            </svg>
          </button>
        )}
      </div>
      {searching ? (
        <Results query={query} />
      ) : (
        <>
          {editing && <p className="home-hint" role="status">Touche un classeur pour le modifier.</p>}
          <Shelf editing={editing} />
          <RecentCards />
        </>
      )}
    </>
  );
}
