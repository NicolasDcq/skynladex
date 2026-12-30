import { useState } from "react";
import { cardImage, cardNumber } from "../lib/cards.js";
import { foreignName, imageIn } from "../lib/languages.js";
import { versionBadge, versionFoil } from "../lib/versions.js";

/**
 * Image d'une carte, ou carte dessinée quand aucune image n'existe. Aucune source libre n'a les
 * images des reverses : un reflet dessiné par-dessus l'image normale les distingue.
 */
export default function CardImage({ card, size = "low", version = card.version }) {
  const [failed, setFailed] = useState([]);
  // Dans la langue de la carte si cette image existe, sinon celle du catalogue.
  const src = [cardImage({ ...card, img: imageIn(card) }, size), cardImage(card, size)].find((s) => s && !failed.includes(s));
  const foil = version ? ` foil foil-${versionFoil(version)}` : "";
  if (!src) {
    return (
      <span className={`card-img card-blank${foil}`}>
        <b>{card.name}</b>
        <span>{card.set}</span>
        <span>{cardNumber(card)}</span>
      </span>
    );
  }
  const img = (
    <img
      className={foil ? undefined : "card-img"}
      src={src}
      alt={[card.name, versionBadge(version), foreignName(card), card.set, cardNumber(card)].filter(Boolean).join(", ")}
      width="245"
      height="337"
      draggable={false} // c'est la pochette entière qu'on déplace
      loading="lazy"
      decoding="async"
      onError={() => setFailed((list) => [...list, src])}
    />
  );
  return foil ? <span className={`card-img${foil}`}>{img}</span> : img;
}
