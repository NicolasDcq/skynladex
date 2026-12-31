import { useState } from "react";
import { cardImage } from "../lib/cards.js";

/** Une extension en ligne : la dernière de ses cartes possédées, sa jauge et son avancement. */
export default function SetRow({ set, have, owned }) {
  const [failed, setFailed] = useState(false);
  const total = set.cards.length;
  // Jamais 100 % tant qu'il en manque une, ni 0 % dès la première.
  const percent = have === total ? 100 : have && Math.min(99, Math.max(1, Math.round((have / total) * 100)));
  const card = have > 0 && set.cards.findLast((c) => c.img && owned.has(c.id));
  return (
    <li>
      <a className="set-row" href={`#serie-${set.id}`} aria-label={`${set.name}, ${have} sur ${total}`}>
        {card && !failed ? (
          <img src={cardImage(card)} alt="" width="34" height="47" loading="lazy" decoding="async" onError={() => setFailed(true)} />
        ) : (
          <i className="set-row-none" />
        )}
        <span className="set-row-text">
          <b>{set.name}</b>
          <i className="set-bar" style={{ "--part": percent / 100 }} />
        </span>
        <span className="set-row-count">
          <b>{percent} %</b>
          {have} / {total}
        </span>
      </a>
    </li>
  );
}
