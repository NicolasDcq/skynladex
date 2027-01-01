import { useEffect, useRef, useState } from "react";
import { setDestination } from "../hooks/useDestination.js";
import { searchCards } from "../lib/cards.js";
import { allCards, moveCopies, useCollection, whereName } from "../lib/collection.js";
import { conditionName } from "../lib/conditions.js";
import { foreignName } from "../lib/languages.js";
import { versionBadge } from "../lib/versions.js";
import CardBadges from "./CardBadges.jsx";
import CardImage from "./CardImage.jsx";

const STEP = 60;

/** Remplir un classeur créé à la main avec des cartes déjà possédées : toucher une carte l'y range. */
export default function BoxPicker({ id, onClose }) {
  const ref = useRef(null);
  const collection = useCollection();
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(STEP);
  const [message, setMessage] = useState("");
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  const others = allCards(collection).filter((c) => c.where !== id);
  const found = query.trim() ? searchCards(others, query) : others;
  return (
    <dialog
      ref={ref}
      className="card-dialog picker"
      aria-label="Ajouter des cartes"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      <div className="picker-head sticky">
        <div className="picker-title">
          <h2>Ajouter des cartes</h2>
          <button className="add" type="button" onClick={onClose}>
            Terminer
          </button>
        </div>
        <input
          className="field"
          type="search"
          placeholder="Nom, extension ou numéro"
          aria-label="Chercher parmi mes cartes"
          autoComplete="off"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setLimit(STEP);
          }}
        />
        <p role="status">{message || "Touche une carte pour la ranger ici. Elle quitte son classeur actuel."}</p>
      </div>
      <ul className="catalog">
        {found.slice(0, limit).map((c) => (
          <li key={`${c.where}-${c.key}`}>
            <button
              className="catalog-card"
              type="button"
              aria-label={[c.name, versionBadge(c.version), foreignName(c), conditionName(c.state), c.set, whereName(collection, c.where)].filter(Boolean).join(", ")}
              onClick={() => {
                if (moveCopies(c.where, c.key, id, 1))
                  setMessage(`Carte rangée ici : ${c.name}${c.n > 1 ? ` ; il en reste ${c.n - 1} ailleurs` : ""}.`);
              }}
            >
              <CardImage card={c} />
              <CardBadges card={c} />
              {c.n > 1 && <span className="times">×{c.n}</span>}
            </button>
            <span className="catalog-set">{c.name}</span>
            <span className="catalog-no">{whereName(collection, c.where)}</span>
          </li>
        ))}
      </ul>
      {!found.length && <p className="note">{others.length ? "Aucune carte trouvée." : "Tu n'as pas d'autre carte à ranger ici."}</p>}
      <div className="actions">
        {found.length > limit && (
          <button className="plain" type="button" onClick={() => setLimit(limit + STEP)}>
            Afficher plus de cartes
          </button>
        )}
        <a className="plain" href="#photo" onClick={() => setDestination(id)}>
          Photographier de nouvelles cartes
        </a>
      </div>
    </dialog>
  );
}
