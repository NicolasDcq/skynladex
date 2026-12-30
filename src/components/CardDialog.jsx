import { useEffect, useRef } from "react";
import { cardNumber } from "../lib/cards.js";
import { ownedVersions, useCollection } from "../lib/collection.js";
import { useVersions } from "../hooks/useVersions.js";
import CardImage from "./CardImage.jsx";
import MoveCard from "./MoveCard.jsx";
import VersionList from "./VersionList.jsx";

/** Carte en grand. Se ferme avec Échap, le bouton, ou un clic à côté. */
export default function CardDialog({ where, card, onClose, children }) {
  const ref = useRef(null);
  const { rarity } = useVersions(card);
  // La même pochette telle qu'elle est maintenant : sa langue a pu être corrigée ici.
  const shown = ownedVersions(useCollection(), where, card.id).find((c) => c.slot === card.slot) ?? card;
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    dialog.focus(); // sinon le premier bouton s'ouvre entouré
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="card-dialog"
      tabIndex={-1}
      aria-label={card.name}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      <div className="card-dialog-body">
        <CardImage card={shown} size="high" />
        <div className="card-dialog-info">
          <h2>{card.name}</h2>
          <p>{card.set}</p>
          <p>{[`N° ${cardNumber(card)}`, rarity].filter(Boolean).join(" · ")}</p>
          <VersionList where={where} card={card} />
          <MoveCard where={where} card={card} onMoved={onClose} />
          <div className="card-dialog-end">
            {children}
            <button className="plain" type="button" onClick={onClose}>
              Fermer
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
