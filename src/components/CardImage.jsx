import { useState } from "react";
import { energyOf } from "../data/energies.js";
import { cardImage, cardNumber } from "../lib/cards.js";
import { foilLayer } from "../lib/foils.js";
import { foreignName, imageIn } from "../lib/languages.js";
import { versionBadge, versionFoil } from "../lib/versions.js";

/**
 * Image d'une carte, ou carte dessinée quand aucune image n'existe. Reverses et holos portent leur
 * vrai reflet quand il est connu (lib/foils.js), sinon un reflet dessiné selon leur version.
 */
export default function CardImage({ card, size = "low", version = card.version }) {
  const [failed, setFailed] = useState([]);
  const [loaded, setLoaded] = useState(""); // le vrai reflet attend la carte : seul, il ferait une tache
  // Dans la langue de la carte si cette image existe, sinon celle du catalogue.
  const src = [cardImage({ ...card, img: imageIn(card) }, size), cardImage(card, size), cardImage({ id: card.id })].find((s) => s && !failed.includes(s));
  const pattern = version ? versionFoil(version) : "";
  const foil = pattern ? ` foil foil-${pattern}${pattern === "en" ? ` ${energyOf(card)}` : ""}` : "";
  if (!src) {
    return (
      <span className={`card-img card-blank${foil}`}>
        <b>{card.name}</b>
        <span>{card.set}</span>
        <span>{cardNumber(card)}</span>
      </span>
    );
  }
  const layer = foilLayer(card, version);
  const img = (
    <img
      className={foil || layer ? undefined : "card-img"}
      src={src}
      alt={[card.name, versionBadge(version), foreignName(card), card.set, cardNumber(card)].filter(Boolean).join(", ")}
      width="245"
      height="337"
      draggable={false} // c'est la pochette entière qu'on déplace
      loading="lazy"
      decoding="async"
      onLoad={() => setLoaded(src)}
      onError={() => setFailed((list) => [...list, src])}
    />
  );
  if (layer) {
    return (
      <span
        className={`card-img${foil} foil foil-real foil-real-${layer.kind}`}
        style={{ "--foil": loaded === src ? `url("${new URL(layer.src, document.baseURI)}")` : "linear-gradient(#0000, #0000)" }}
      >
        {img}
        <i />
      </span>
    );
  }
  if (!foil) return img;
  // Le liseré des cartes récentes, à recouvrir sous le reflet Énergie (voir energies.css).
  const margin = pattern === "en" && card.id.startsWith("me") && <i className="foil-margin" style={{ backgroundImage: `url("${src}")` }} />;
  return (
    <span className={`card-img${foil}`}>
      {img}
      {margin}
    </span>
  );
}
