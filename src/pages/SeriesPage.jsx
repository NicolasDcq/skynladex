import { useMemo, useState } from "react";
import CardDialog from "../components/CardDialog.jsx";
import CardImage from "../components/CardImage.jsx";
import Copies from "../components/Copies.jsx";
import { cardMatcher, cardNumber } from "../lib/cards.js";
import SearchField from "../components/SearchField.jsx";
import SetRow from "../components/SetRow.jsx";
import { PHONE, useMedia } from "../hooks/useMedia.js";
import { useOwned, useSeries } from "../hooks/useSeries.js";
import { ownedWhere, useCollection } from "../lib/collection.js";
import { plural } from "../lib/format.js";
import { entriesOf, progressOf } from "../lib/master.js";
import { normalize } from "../lib/pokedex.js";
import { versionBadge } from "../lib/versions.js";

const FILTERS = [
  { id: "all", label: "Toutes" },
  { id: "missing", label: "Manquantes" },
  { id: "owned", label: "Possédées" },
];
const STARTED = [
  { id: "", label: "Toutes" },
  { id: "yes", label: "Commencées" },
  { id: "no", label: "À débuter" }, // téléphone seulement
];
let lastSearch = { query: "", started: "" }; // retrouvé en revenant d'une extension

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
  const phone = useMedia(PHONE);

  const progress = useMemo(() => new Map([...(series?.sets.values() ?? [])].map((set) => [set.id, progressOf(set, owned)])), [series, owned]);
  const key = normalize(query);
  const groups = (series?.groups ?? [])
    .map((g) => ({
      ...g,
      sets: g.sets
        .map((set) => ({ set, ...progress.get(set.id) }))
        .filter(({ set, have }) => (!started || (started === "yes") === have > 0) && (!key || normalize(`${set.name} ${g.name}`).includes(key))),
    }))
    .filter((g) => g.sets.length);

  return (
    <>
      <h1 className="page-title">Séries</h1>
      <p className="summary">Le master set de chaque extension : la normale, la reverse et les autres versions comptent chacune pour une carte.</p>
      {!series ? (
        <Waiting failed={failed} retry={retry} />
      ) : (
        <>
          <div className="catalog-tools series-tools">
            {phone ? (
              <SearchField label="Chercher une extension" value={query} onChange={(v) => change({ query: v })} />
            ) : (
              <input
                className="field"
                type="search"
                placeholder="Nom d'une extension"
                aria-label="Chercher une extension"
                autoComplete="off"
                value={query}
                onChange={(e) => change({ query: e.target.value })}
              />
            )}
            <div className="order" role="group" aria-label="Extensions affichées">
              {STARTED.slice(0, phone ? 3 : 2).map(({ id, label }) => (
                <button key={id} type="button" aria-pressed={id === started} onClick={() => change({ started: id })}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          {groups.map((g) => (
            <section key={g.name} className="block">
              <h2>{g.name}</h2>
              <ul className={phone ? "set-list" : "sets"}>
                {g.sets.map(({ set, have, total }) => phone ? <SetRow key={set.id} set={set} have={have} total={total} owned={owned} /> : (
                  <li key={set.id}>
                    <a className={have ? "set" : "set none"} href={`#serie-${set.id}`}>
                      <Logo set={set} />
                      <b>{set.name}</b>
                      <span>
                        {have === total ? "Complète, " : ""}
                        {have} sur {total}
                      </span>
                      <Progress part={have / total} />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {!groups.length && (
            <p className="empty">
              <b>{key ? "Aucune extension trouvée." : started === "no" ? "Toutes tes extensions sont commencées." : "Aucune extension commencée."}</b>
              {key ? "Essaie avec moins de lettres." : started === "yes" && "Ajoute une carte : son extension apparaîtra ici."}
            </p>
          )}
        </>
      )}
    </>
  );
}

const monthYear = new Intl.DateTimeFormat("fr", { month: "long", year: "numeric", timeZone: "UTC" });

/** Les cartes d'une extension dans l'ordre des numéros, chaque version à part. */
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

  const cards = set.cards.flatMap((c) => entriesOf(c, owned));
  const have = cards.filter((c) => c.n).length;
  const counts = { all: cards.length, missing: cards.length - have, owned: have };
  const matches = cardMatcher(query, { sets: false });
  const shown = cards.filter(
    (c) => (filter === "all" || c.n > 0 === (filter === "owned")) && matches(c),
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
        <b>{have}</b> sur {plural(cards.length, "carte")}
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
          const { n, version } = c;
          const badge = versionBadge(version);
          return (
            <li key={`${c.id}~${version}`} className={n ? undefined : "missing"}>
              <button
                className="catalog-card"
                type="button"
                aria-label={`${[c.name, badge, cardNumber(c)].filter(Boolean).join(", ")}, ${n ? plural(n, "exemplaire") : "manquante"}`}
                onClick={() => setOpened(c)}
              >
                <CardImage card={c} />
                {badge && <span className="badge">{badge}</span>}
                {n > 1 && <span className="times">×{n}</span>}
              </button>
              <span className="catalog-set">{c.name}</span>
              <span className="catalog-no">{cardNumber(c)}</span>
              <Copies where={whereOf(c)} card={c} version={version} label={badge} />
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
