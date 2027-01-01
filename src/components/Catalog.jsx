import { useEffect, useState } from "react";
import { cardMatcher, cardNumber, fetchCards } from "../lib/cards.js";
import { boxedCards, ownedCards, useCollection, whereName } from "../lib/collection.js";
import { DEFAULT_CONDITION } from "../lib/conditions.js";
import { plural } from "../lib/format.js";
import { langBadge, nativeLang } from "../lib/languages.js";
import { countOwned, entriesOf } from "../lib/master.js";
import { loadVersions } from "../lib/series.js";
import { versionBadge } from "../lib/versions.js";
import CardImage from "./CardImage.jsx";
import Copies from "./Copies.jsx";

const FILTERS = [
  { id: "all", label: "Toutes" },
  { id: "missing", label: "Manquantes" },
  { id: "owned", label: "Possédées" },
];

/** Toutes les cartes existantes d'un Pokémon, chaque version à part, pour cocher celles qu'on possède. */
export default function Catalog({ num, onOpen }) {
  const collection = useCollection();
  const [all, setAll] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    let active = true;
    setFailed(false);
    // Sans la liste des versions, les cartes s'affichent quand même.
    Promise.all([fetchCards(num), loadVersions().catch(() => () => [""])]).then(
      ([list, versionsOf]) => active && setAll(list.map((c) => ({ ...c, versions: versionsOf(c.id) }))),
      () => active && setFailed(true),
    );
    return () => {
      active = false;
    };
  }, [num, attempt]);

  if (failed) {
    return (
      <div className="empty">
        <b>La liste des cartes n'a pas pu être chargée.</b>
        <p>Vérifie ta connexion. Tes cartes enregistrées ne sont pas touchées.</p>
        <button className="add" type="button" onClick={() => setAttempt(attempt + 1)}>
          Réessayer
        </button>
      </div>
    );
  }
  if (!all) return <p className="empty">Chargement des cartes…</p>;
  if (!all.length) return <p className="empty">Aucune carte française connue pour ce Pokémon.</p>;

  const elsewhere = boxedCards(collection, num);
  const here = ownedCards(collection, num);
  const owned = countOwned([...here, ...elsewhere]);
  const cards = all.flatMap((c) => entriesOf(c, owned));
  const isOwned = (c) => c.n > 0;
  const same = (c) => (v) => v.id === c.id && v.version === c.version;
  const details = (c) =>
    [
      ...here.filter(same(c)).filter((v) => v.state !== DEFAULT_CONDITION || v.lang !== nativeLang(c)).map((v) => `${[v.lang !== nativeLang(c) && (langBadge(v) || "FR"), v.state].filter(Boolean).join(" ")} ×${v.n}`),
      ...elsewhere.filter(same(c)).map((v) => `${v.n} dans ${whereName(collection, v.where)}`),
    ].join(", ");
  const matches = cardMatcher(query);
  const shown = cards.filter(
    (c) =>
      (filter === "all" || isOwned(c) === (filter === "owned")) &&
      matches(c),
  );

  return (
    <>
      <div className="catalog-tools">
        <input
          className="field"
          type="search"
          placeholder="Extension ou numéro, ex. 136/189"
          aria-label="Filtrer les cartes par extension ou numéro"
          autoComplete="off"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="order" role="group" aria-label="Cartes affichées">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={f.id === filter}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>
      <p className="note" role="status">
        {cards.filter(isOwned).length} sur {plural(cards.length, "carte")} dans ta collection
        {shown.length !== cards.length && `, ${plural(shown.length, "affichée")}`}
      </p>
      <ul className="catalog">
        {shown.map((c) => (
          <li key={`${c.id}~${c.version}`} className={isOwned(c) ? "owned" : undefined}>
            <button className="catalog-card" type="button" onClick={() => onOpen(c)}>
              <CardImage card={c} />
              {c.version && <span className="badge">{versionBadge(c.version)}</span>}
            </button>
            <span className="catalog-set">{c.set}</span>
            <span className="catalog-no">{cardNumber(c)}</span>
            <Copies where={num} card={c} version={c.version} label={versionBadge(c.version)} />
            <button className="link" type="button" aria-label={`Versions de ${c.name}, ${c.set}`} onClick={() => onOpen(c)}>
              {details(c) || "Autres versions"}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
