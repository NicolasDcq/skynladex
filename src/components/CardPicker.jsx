import { useEffect, useMemo, useRef, useState } from "react";
import { cardNumber, matchesCard } from "../lib/cards.js";
import CardImage from "./CardImage.jsx";

/** Choix de la bonne carte : les plus ressemblantes, ou une recherche parmi toutes. */
export default function CardPicker({ matches, cards, onPick, onClose }) {
  const ref = useRef(null);
  const [query, setQuery] = useState("");
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  const shown = useMemo(
    () =>
      query.trim()
        ? cards.filter((c) => matchesCard(c, query)).slice(0, 40)
        : matches.map((m) => m.card),
    [query, cards, matches],
  );
  return (
    <dialog
      ref={ref}
      className="card-dialog picker"
      aria-label="Choisir la bonne carte"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      <div className="picker-head">
        <h2>Quelle est la bonne carte ?</h2>
        <input
          className="field"
          type="search"
          placeholder="Nom et numéro, ex. évoli 118/128"
          aria-label="Chercher une carte"
          autoComplete="off"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <ul className="catalog">
        {shown.map((c) => (
          <li key={c.id}>
            <button className="catalog-card" type="button" onClick={() => onPick(c)}>
              <CardImage card={c} />
            </button>
            <span className="catalog-set">{c.set}</span>
            <span className="catalog-no">{cardNumber(c)}</span>
          </li>
        ))}
      </ul>
      {!shown.length && <p className="note">Aucune carte trouvée.</p>}
      <button className="plain" type="button" onClick={onClose}>
        Annuler
      </button>
    </dialog>
  );
}
