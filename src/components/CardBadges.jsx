import { versionBadge } from "../lib/versions.js";
import Flag from "./Flag.jsx";

/** Sur la pochette : la version à gauche, le drapeau de la langue à droite. */
export default function CardBadges({ card }) {
  return (
    <span className="badges">
      {card.version && <span className="badge">{versionBadge(card.version)}</span>}
      {card.lang && <Flag lang={card.lang} />}
    </span>
  );
}
