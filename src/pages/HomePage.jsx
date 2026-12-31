import { useEffect, useMemo, useRef, useState } from "react";
import { PENCIL } from "../components/BinderTop.jsx";
import Neighbors from "../components/Neighbors.jsx";
import RecentCards from "../components/RecentCards.jsx";
import PokemonHero from "../components/PokemonHero.jsx";
import ResultRow from "../components/ResultRow.jsx";
import SearchField from "../components/SearchField.jsx";
import Shelf from "../components/Shelf.jsx";
import { normalize, searchPokemons } from "../lib/pokedex.js";

const MAX_HITS = 40;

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
        <SearchField inputRef={inputRef} label="Rechercher un Pokémon" placeholder="Chercher un Pokémon" value={query} onChange={change} />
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
