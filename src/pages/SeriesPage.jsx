import { useEffect, useMemo, useState } from "react";
import CardDialog from "../components/CardDialog.jsx";
import CardImage from "../components/CardImage.jsx";
import Copies from "../components/Copies.jsx";
import { cardMatcher, cardNumber } from "../lib/cards.js";
import { allCards, ownedWhere, useCollection } from "../lib/collection.js";
import { plural } from "../lib/format.js";
import { normalize } from "../lib/pokedex.js";
import { loadSeries } from "../lib/series.js";

const FILTERS = [
  { id: "all", label: "Toutes" },
  { id: "missing", label: "Manquantes" },
  { id: "owned", label: "Possédées" },
];
let lastSearch = { query: "", started: false }; // retrouvé en revenant d'une extension

/** { series, failed, retry } : series est null pendant le chargement. */
function useSeries() {
  const [series, setSeries] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setFailed(false);
    loadSeries().then(
      (s) => active && setSeries(s),
      () => active && setFailed(true),
    );
    return () => {
      active = false;
    };
  }, [attempt]);
  return { series, failed, retry: () => setAttempt(attempt + 1) };
}

/** Exemplaires possédés par carte, toutes versions et tous classeurs confondus. */
function useOwned() {
  const collection = useCollection();
  return useMemo(() => {
    const owned = new Map();
    for (const c of allCards(collection)) owned.set(c.id, (owned.get(c.id) ?? 0) + c.n);
    return owned;
  }, [collection]);
}

function Waiting({ failed, retry }) {
  if (!failed) return <p className="empty">Chargement des séries…</p>;
  return (
    <div className="empty">
      <b>La liste des séries n'a pas pu être chargée.</b>
      <p>Vérifie ta connexion. Tes cartes enregistrées ne sont pas touchées.</p>
      <button className="add" type="button" onClick={retry}>
        Réessayer
      </button>
    </div>
  );
}

function Logo({ set }) {
  const [failed, setFailed] = useState(false);
  if (!set.logo || failed) return <span className="set-logo none">{set.name}</span>;
  return (
    <span className="set-logo">
      <img src={set.logo} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />
    </span>
  );
}

const Progress = ({ part }) => <i className="set-bar" style={{ "--part": part }} aria-hidden="true" />;

/** Toutes les extensions, les plus récentes d'abord, avec l'avancement de chacune. */
export default function SeriesPage() {
  const { series, failed, retry } = useSeries();
  const owned = useOwned();
  const [search, setSearch] = useState(lastSearch);
  const change = (part) => setSearch((lastSearch = { ...search, ...part }));
  const { query, started } = search;

  const countOf = (set) => set.cards.filter((c) => owned.has(c.id)).length;
  const key = normalize(query);
  const groups = (series?.groups ?? [])
    .map((g) => ({
      ...g,
      sets: g.sets
        .map((set) => ({ set, have: countOf(set) }))
        .filter(({ set, have }) => (!started || have) && (!key || normalize(`${set.name} ${g.name}`).includes(key))),
    }))
    .filter((g) => g.sets.length);

  return (
    <>
      <h1 className="page-title">Séries</h1>
      <p className="summary">Les cartes Pokémon de chaque extension : celles que tu as, celles qui te manquent.</p>
      {!series ? (
        <Waiting failed={failed} retry={retry} />
      ) : (
        <>
          <div className="catalog-tools series-tools">
            <input
              className="field"
              type="search"
              placeholder="Nom d'une extension"
              aria-label="Chercher une extension"
              autoComplete="off"
              value={query}
              onChange={(e) => change({ query: e.target.value })}
            />
            <div className="order" role="group" aria-label="Extensions affichées">
              {[false, true].map((v) => (
                <button key={String(v)} type="button" aria-pressed={v === started} onClick={() => change({ started: v })}>
                  {v ? "Commencées" : "Toutes"}
                </button>
              ))}
            </div>
          </div>
          {groups.map((g) => (
            <section key={g.name} className="block">
              <h2>{g.name}</h2>
              <ul className="sets">
                {g.sets.map(({ set, have }) => (
                  <li key={set.id}>
                    <a className={have ? "set" : "set none"} href={`#serie-${set.id}`}>
                      <Logo set={set} />
                      <b>{set.name}</b>
                      <span>
                        {have === set.cards.length ? "Complète, " : ""}
                        {have} sur {set.cards.length}
                      </span>
                      <Progress part={have / set.cards.length} />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {!groups.length && (
            <p className="empty">
              <b>{key ? "Aucune extension trouvée." : "Aucune extension commencée."}</b>
              {key ? "Essaie avec moins de lettres." : "Ajoute une carte : son extension apparaîtra ici."}
            </p>
          )}
        </>
      )}
    </>
  );
}

const monthYear = new Intl.DateTimeFormat("fr", { month: "long", year: "numeric", timeZone: "UTC" });

/** Les cartes d'une extension, dans l'ordre des numéros. */
export function SetPage({ id }) {
  const { series, failed, retry } = useSeries();
  const collection = useCollection();
  const owned = useOwned();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [opened, setOpened] = useState(null);

  const back = (
    <a className="back" href="#series">
      ← Séries
    </a>
  );
  if (!series) return <>{back}<Waiting failed={failed} retry={retry} /></>;
  const set = series.sets.get(id);
  if (!set) return <>{back}<p className="empty"><b>Cette extension n'existe pas.</b></p></>;

  const { cards } = set;
  const have = cards.filter((c) => owned.has(c.id)).length;
  const counts = { all: cards.length, missing: cards.length - have, owned: have };
  const matches = cardMatcher(query, { sets: false });
  const shown = cards.filter(
    (c) => (filter === "all" || owned.has(c.id) === (filter === "owned")) && matches(c),
  );
  const whereOf = (card) => ownedWhere(collection, card) ?? card.dex[0];

  return (
    <>
      {back}
      <header className="set-head">
        <Logo set={set} />
        <div>
          <h1 className="page-title">{set.name}</h1>
          <p className="summary">
            {[set.group, set.date && monthYear.format(new Date(set.date))].filter(Boolean).join(", ")}
          </p>
        </div>
      </header>
      <p className="set-count" role="status">
        <b>{have}</b> sur {plural(cards.length, "carte")} Pokémon
        {have < cards.length ? `, il t'en manque ${cards.length - have}` : ", tu les as toutes"}
      </p>
      <Progress part={have / cards.length} />
      <div className="catalog-tools">
        <input
          className="field"
          type="search"
          placeholder="Nom ou numéro"
          aria-label="Filtrer les cartes par nom ou numéro"
          autoComplete="off"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="order" role="group" aria-label="Cartes affichées">
          {FILTERS.map((f) => (
            <button key={f.id} type="button" aria-pressed={f.id === filter} onClick={() => setFilter(f.id)}>
              {f.label} <small>{counts[f.id]}</small>
            </button>
          ))}
        </div>
      </div>
      <ul className="catalog set-cards">
        {shown.map((c) => {
          const n = owned.get(c.id) ?? 0;
          return (
            <li key={c.id} className={n ? undefined : "missing"}>
              <button
                className="catalog-card"
                type="button"
                aria-label={`${c.name}, ${cardNumber(c)}, ${n ? plural(n, "exemplaire") : "manquante"}`}
                onClick={() => setOpened(c)}
              >
                <CardImage card={c} />
                {n > 1 && <span className="times">×{n}</span>}
              </button>
              <span className="catalog-set">{c.name}</span>
              <span className="catalog-no">{cardNumber(c)}</span>
              <Copies where={whereOf(c)} card={c} />
            </li>
          );
        })}
      </ul>
      {!shown.length && (
        <p className="empty">
          <b>
            {query.trim() ? "Aucune carte trouvée." : filter === "owned" ? "Tu n'as pas encore de carte ici." : "Il ne t'en manque aucune."}
          </b>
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
