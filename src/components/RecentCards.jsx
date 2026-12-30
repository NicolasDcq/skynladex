import { allCards, isBox, useCollection } from "../lib/collection.js";
import { getPokemon } from "../lib/pokedex.js";
import { foreignName } from "../lib/languages.js";
import { versionBadge } from "../lib/versions.js";
import CardImage from "./CardImage.jsx";

/** Les dernières cartes ajoutées ; chacune ouvre le classeur à sa page. */
export default function RecentCards() {
  const cards = allCards(useCollection()).slice(0, 14);
  if (!cards.length) return null;
  return (
    <section className="recent">
      <h2>Derniers ajouts</h2>
      <ul>
        {cards.map((c) => (
          <li key={`${c.where}-${c.key}`}>
            <a
              href={isBox(c.where) ? `#classeur-${c.where}` : `#classeur-${getPokemon(c.num).binder.id}-${c.num}`}
              aria-label={[c.name, versionBadge(c.version), foreignName(c), c.set].filter(Boolean).join(", ")}
            >
              <CardImage card={c} />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
