import { versionBadge } from "../lib/versions.js";
import { ConditionBadge } from "./Condition.jsx";
import Flag from "./Flag.jsx";

/** Sur la pochette : la version à gauche ; à droite, le drapeau de la langue et l'état dessous. */
export default function CardBadges({ card }) {
  return (
    <span className="badges">
      {card.version && <span className="badge">{versionBadge(card.version)}</span>}
      <span className="badges-end">
        {card.lang && <Flag lang={card.lang} />}
        {card.state && <ConditionBadge state={card.state} />}
      </span>
    </span>
  );
}
