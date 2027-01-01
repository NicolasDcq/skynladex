import { useRef, useState } from "react";
import { closeGaps, moveCard, slotLabel } from "../lib/collection.js";
import { conditionName } from "../lib/conditions.js";
import { foreignName } from "../lib/languages.js";
import { versionBadge } from "../lib/versions.js";
import CardBadges from "./CardBadges.jsx";
import CardImage from "./CardImage.jsx";

/**
 * Les pages d'un Pokémon, ou d'un classeur créé à la main, un côté après l'autre, pochette par pochette. Pour déplacer une carte :
 * la glisser à la souris, ou « Ranger mes cartes » puis toucher la carte et sa nouvelle pochette.
 */
export default function BinderPages({ where, cards, pockets, place, onOpen, startSorting = false, onDone }) {
  const [sorting, setSorting] = useState(startSorting);
  const [picked, setPicked] = useState(null); // carte choisie au toucher
  const [dragged, setDragged] = useState(null); // carte glissée à la souris
  const draggedRef = useRef(null); // idem, connu sans attendre l'affichage : le geste peut être bref
  const [over, setOver] = useState(null);

  const bySlot = new Map(cards.map((c) => [c.slot, c]));
  const hasGaps = cards.some((c, i) => c.slot !== i);
  const used = Math.floor(Math.max(0, ...cards.map((c) => c.slot)) / pockets) + 1;
  // Un côté de plus pendant le rangement, pour pouvoir y commencer.
  const count = used + (sorting || dragged ? 1 : 0);

  const drop = (id, slot) => {
    moveCard(where, id, slot);
    setPicked(null);
    setDragged(null);
    setOver(null);
  };

  const activate = (card, slot) => {
    if (!sorting) {
      if (card) onOpen(card);
    } else if (picked) {
      drop(picked, slot); // sur elle-même : la carte est simplement reposée
    } else if (card) {
      setPicked(card.key);
    }
  };

  const renderPocket = (slot) => {
    const card = bySlot.get(slot);
    const active = card || (sorting && picked);
    const classes = ["pocket"];
    if (card && [picked, dragged].includes(card.key)) classes.push("moving");
    if (over === slot && dragged) classes.push("target");
    if (sorting && picked) classes.push("open");
    const position = slotLabel(place, slot, pockets);
    return (
      <div
        key={slot}
        className={classes.join(" ")}
        role={active ? "button" : undefined}
        tabIndex={active ? 0 : undefined}
        aria-label={active ? `${card ? `${[card.name, versionBadge(card.version), foreignName(card), conditionName(card.state), card.set].filter(Boolean).join(", ")}` : "Vide"}, ${position}` : undefined}
        aria-pressed={sorting && card ? picked === card.key : undefined}
        onClick={() => activate(card, slot)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            activate(card, slot);
          } else if (e.key === "Escape") {
            setPicked(null);
          }
        }}
        draggable={Boolean(card)}
        onDragStart={(e) => {
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", card.name);
          draggedRef.current = card.key;
          // Différé : modifier la page pendant dragstart annulerait le glisser dans Chrome.
          setTimeout(() => {
            setPicked(null);
            setDragged(draggedRef.current);
          });
        }}
        onDragEnd={() => {
          draggedRef.current = null;
          setDragged(null);
          setOver(null);
        }}
        onDragEnter={(e) => draggedRef.current && e.preventDefault()}
        onDragOver={(e) => {
          if (!draggedRef.current) return;
          e.preventDefault();
          setOver(slot);
        }}
        onDrop={(e) => {
          if (!draggedRef.current) return;
          e.preventDefault();
          drop(draggedRef.current, slot);
        }}
      >
        {card && <CardImage card={card} />}
        {card && <CardBadges card={card} />}
        {card?.n > 1 && <span className="times">×{card.n}</span>}
      </div>
    );
  };

  return (
    <>
      <div className="sort-tools">
        <button
          className={sorting ? "add" : "plain"}
          type="button"
          onClick={() => {
            if (sorting && onDone) onDone();
            else setSorting(!sorting);
            setPicked(null);
          }}
        >
          {sorting ? "Terminer" : "Ranger mes cartes"}
        </button>
        {sorting && hasGaps && (
          <button
            className="plain"
            type="button"
            onClick={() => {
              closeGaps(where);
              setPicked(null);
            }}
          >
            Combler les vides
          </button>
        )}
        {sorting && (
          <p role="status">
            {picked ? "Choisis sa nouvelle pochette." : "Choisis la carte à déplacer."}
          </p>
        )}
      </div>
      <div className={count > 1 ? "pages several" : "pages"}>
        {Array.from({ length: count }, (_, p) => (
          <figure key={p} className="sheet">
            <div className={`pockets pockets-${pockets}`}>
              {Array.from({ length: pockets }, (_, i) => renderPocket(p * pockets + i))}
            </div>
            <figcaption>
              Page {place.from + Math.floor(p / 2)}, {p % 2 ? "verso" : "recto"}
              {p >= used && " (vide)"}
            </figcaption>
          </figure>
        ))}
      </div>
    </>
  );
}
