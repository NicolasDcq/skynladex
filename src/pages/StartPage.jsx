import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import CardDialog from "../components/CardDialog.jsx";
import CardImage from "../components/CardImage.jsx";
import Copies from "../components/Copies.jsx";
import ResultRow from "../components/ResultRow.jsx";
import SearchField from "../components/SearchField.jsx";
import SetRow from "../components/SetRow.jsx";
import { ShelfStrip } from "../components/Shelf.jsx";
import { usePrices } from "../hooks/usePrices.js";
import { useOwned, useSeries } from "../hooks/useSeries.js";
import { cardImage, cardNumber, searchCards } from "../lib/cards.js";
import { allCards, listBoxes, ownedWhere, totals, useCollection } from "../lib/collection.js";
import { plural, shortEuros } from "../lib/format.js";
import { entriesOf, progressOf } from "../lib/master.js";
import { binders, normalize, pokemons, searchPokemons } from "../lib/pokedex.js";
import { versionBadge } from "../lib/versions.js";

const STEP = 30;
const MAX_POKEMONS = 3;
const MAX_SETS = 4;

const Chevron = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M9 5l7 7-7 7" />
  </svg>
);

/** La collection en un coup d'œil : sa valeur, et ses trois cartes les plus chères en éventail. */
function CollectionCard() {
  const collection = useCollection();
  const cards = useMemo(() => allCards(collection), [collection]);
  const { priceOf, total, date } = usePrices(cards);
  const { copies, pokemons: owned } = totals(collection);
  const fan = [...new Map(cards.filter((c) => c.img).map((c) => [c.id, c])).values()]
    .sort((a, b) => (priceOf(b) ?? 0) - (priceOf(a) ?? 0))
    .slice(0, 3);
  return (
    <a className="mine" href="#collection">
      <span className="mine-text">
        <span>Ma collection</span>
        <strong>{date ? shortEuros(total) : plural(copies, "carte")}</strong>
        {copies ? (
          <>
            {date && <b>{plural(copies, "carte")}</b>}
            <span>
              {owned} Pokémon sur {pokemons.length.toLocaleString("fr")}
            </span>
          </>
        ) : (
          <span>Ajoute ta première carte avec le bouton bleu</span>
        )}
      </span>
      {/* La plus chère devant, donc en dernier. */}
      <span className="mine-fan" aria-hidden="true">
        {fan.reverse().map((c) => (
          <img key={c.id} src={cardImage(c)} alt="" width="98" height="136" decoding="async" onError={(e) => (e.currentTarget.style.visibility = "hidden")} />
        ))}
      </span>
    </a>
  );
}

function StartedSets() {
  const { series } = useSeries();
  const owned = useOwned();
  const started = useMemo(
    () =>
      [...(series?.sets.values() ?? [])]
        .map((set) => ({ set, ...progressOf(set, owned) }))
        .filter(({ have }) => have)
        .sort((a, b) => b.have - a.have || b.have / b.total - a.have / a.total)
        .slice(0, MAX_SETS),
    [series, owned],
  );
  if (!started.length) return null;
  return (
    <section className="start-block">
      <header>
        <h2>Séries commencées</h2>
        <a href="#series">
          Tout voir <Chevron />
        </a>
      </header>
      <ul className="set-list">
        {started.map(({ set, have, total }) => (
          <SetRow key={set.id} set={set} have={have} total={total} owned={owned} />
        ))}
      </ul>
    </section>
  );
}

function Results({ query }) {
  const collection = useCollection();
  const { series, failed, retry } = useSeries();
  const owned = useOwned();
  const [limit, setLimit] = useState(STEP);
  const [opened, setOpened] = useState(null);
  useEffect(() => setLimit(STEP), [query]);

  // Des noms qui commencent par la recherche ; à défaut, ceux qui la contiennent.
  const names = useMemo(() => {
    const all = searchPokemons(query);
    const starts = all.filter((p) => p.key.startsWith(normalize(query)));
    return (starts.length ? starts : all).slice(0, MAX_POKEMONS);
  }, [query]);
  const every = useMemo(() => [...(series?.sets.values() ?? [])].flatMap((s) => s.cards), [series]);
  const found = useMemo(() => searchCards(every, query), [every, query]);
  const cards = useMemo(() => found.flatMap((c) => entriesOf(c, owned)), [found, owned]); // normale et reverse à part
  const whereOf = (card) => ownedWhere(collection, card) ?? card.dex[0];

  return (
    <>
      {names.length > 0 && (
        <section className="others start-names">
          <h2>Pokémon</h2>
          <ul>
            {names.map((p) => (
              <ResultRow key={p.num} pokemon={p} />
            ))}
          </ul>
        </section>
      )}
      {series ? (
        cards.length > 0 && (
          <section className="block">
            <h2>{plural(cards.length, "carte")}</h2>
            <ul className="catalog">
              {cards.slice(0, limit).map((c) => {
                const { n, version } = c;
                const badge = versionBadge(version);
                return (
                  <li key={`${c.set}-${c.id}~${version}`}>
                    <button
                      className="catalog-card"
                      type="button"
                      aria-label={[c.name, badge, c.set, cardNumber(c), n > 0 && plural(n, "exemplaire")].filter(Boolean).join(", ")}
                      onClick={() => setOpened(c)}
                    >
                      <CardImage card={c} />
                      {badge && <span className="badge">{badge}</span>}
                      {n > 1 && <span className="times">×{n}</span>}
                    </button>
                    <span className="catalog-set">{c.set}</span>
                    <span className="catalog-no">{cardNumber(c)}</span>
                    <Copies where={whereOf(c)} card={c} version={version} label={badge} />
                  </li>
                );
              })}
            </ul>
            {cards.length > limit && (
              <button className="plain start-more" type="button" onClick={() => setLimit(limit + STEP)}>
                Afficher plus de cartes
              </button>
            )}
          </section>
        )
      ) : failed ? (
        <div className="empty">
          <b>La liste des cartes n'a pas pu être chargée.</b>
          <button className="add" type="button" onClick={retry}>
            Réessayer
          </button>
        </div>
      ) : (
        <p className="empty">Recherche des cartes…</p>
      )}
      {series && !names.length && !cards.length && (
        <p className="empty">
          <b>Rien ne correspond à « {query.trim()} ».</b>
          Essaie avec moins de lettres, ou avec le numéro de la carte.
        </p>
      )}
      {opened && (
        <CardDialog where={whereOf(opened)} card={opened} onClose={() => setOpened(null)}>
          <a className="plain" href={`#pokemon-${whereOf(opened)}`}>
            Voir toutes ses cartes
          </a>
        </CardDialog>
      )}
    </>
  );
}

/** Accueil du téléphone. focus : ouvert par « Chercher par nom », la recherche seule. */
export default function StartPage({ query, onQueryChange, focus = false }) {
  const inputRef = useRef(null);
  const collection = useCollection();
  const settled = useDeferredValue(query);
  useEffect(() => {
    if (focus) inputRef.current.focus({ preventScroll: true });
  }, [focus]);
  const change = (value) => {
    onQueryChange(value);
    window.scrollTo(0, 0);
  };
  return (
    <>
      <h1 className="home-title">{focus ? "Chercher une carte" : "Accueil"}</h1>
      <div className="home-bar">
        <SearchField inputRef={inputRef} label="Chercher une carte ou un Pokémon" value={query} onChange={change} />
      </div>
      {normalize(settled) ? (
        <Results query={settled} />
      ) : focus ? (
        <p className="empty">Tape un nom, un numéro ou une extension, par exemple « évoli 118 ».</p>
      ) : (
        <>
          <CollectionCard />
          <section className="start-block">
            <header>
              <h2>Classeurs</h2>
              <a href="#classeurs">
                Voir les {binders.length + listBoxes(collection).length} <Chevron />
              </a>
            </header>
            <ShelfStrip />
          </section>
          <StartedSets />
        </>
      )}
    </>
  );
}
