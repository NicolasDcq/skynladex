import { useState } from "react";
import { cardNumber } from "../lib/cards.js";
import { euros, plural } from "../lib/format.js";
import { versionBadge } from "../lib/versions.js";
import CardImage from "./CardImage.jsx";
import { ConditionBadge } from "./Condition.jsx";
import Flag from "./Flag.jsx";

const SIZES = [5, 10, 25];
const KEY = "top-cartes";

function readSize() {
  try {
    const size = Number(localStorage.getItem(KEY));
    return SIZES.includes(size) ? size : SIZES[0];
  } catch {
    return SIZES[0];
  }
}

/** Les cartes possédées les plus chères, au prix d'un exemplaire dans son état. */
export default function TopCards({ cards, value: { priceOf, total }, onOpen }) {
  const [size, setSize] = useState(readSize);
  const priced = cards
    .map((card) => ({ card, price: priceOf(card) }))
    .filter((c) => c.price !== null)
    .sort((a, b) => b.price - a.price);
  if (!priced.length) return null;
  const top = priced.slice(0, size);
  const sum = top.reduce((s, { card, price }) => s + price * card.n, 0);
  const copies = top.reduce((s, { card }) => s + card.n, 0);
  const choose = (n) => {
    setSize(n);
    try {
      localStorage.setItem(KEY, n);
    } catch {
      // Le choix ne sera pas retenu, rien de grave.
    }
  };
  return (
    <section className="block top">
      <div className="top-head">
        <h2>Mes cartes les plus chères</h2>
        {priced.length > SIZES[0] && (
          <div className="order" role="group" aria-label="Nombre de cartes du classement">
            {SIZES.map((n) => (
              <button key={n} type="button" aria-pressed={n === size} aria-label={`Top ${n}`} onClick={() => choose(n)}>
                {n}
              </button>
            ))}
          </div>
        )}
      </div>
      <ol>
        {top.map(({ card, price }, i) => (
          <li key={`${card.where}-${card.key}`}>
            <button type="button" onClick={() => onOpen(card)}>
              <span className="top-rank">{i + 1}</span>
              <span className="top-img" aria-hidden="true">
                <CardImage card={card} />
              </span>
              <span className="top-text">
                <b>{card.name}</b>
                <span>
                  {card.set}, {cardNumber(card)}
                </span>
                <span className="top-tags">
                  {card.lang && <Flag lang={card.lang} />}
                  {card.state && <ConditionBadge state={card.state} />}
                  {card.version && versionBadge(card.version)}
                </span>
              </span>
              <span className="top-price">
                <b>{euros(price)}</b>
                {card.n > 1 && <span>×{card.n}</span>}
              </span>
            </button>
          </li>
        ))}
      </ol>
      <p className="top-sum">
        {plural(copies, "carte")} pour {euros(sum)}, soit {Math.round((sum / total) * 100)} % de la valeur de ta collection.
      </p>
    </section>
  );
}
