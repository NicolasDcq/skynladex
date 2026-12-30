import { useState } from "react";
import { binderLayout, boxLayout, listBoxes, useCollection } from "../lib/collection.js";
import { coverStyle } from "../lib/cover.js";
import { plural } from "../lib/format.js";
import { genStyle } from "../lib/genStyle.js";
import { binders, groupBy, pad } from "../lib/pokedex.js";
import BinderEditor from "./BinderEditor.jsx";

const groups = groupBy(binders, (b) => b.gen);

/**
 * Les classeurs rangés par génération, puis ceux créés à la main. La jauge indique la part de
 * Pokémon ayant une carte.
 */
export default function Shelf() {
  const collection = useCollection();
  const [creating, setCreating] = useState(false);
  return (
    <div className="shelf">
      {groups.map(({ key: gen, items }) => (
        <section key={gen.n} className="shelf-group" style={genStyle(gen)}>
          <div className="spines">
            {items.map((b) => {
              const { filled, cards } = binderLayout(collection, b);
              return (
                <a
                  key={b.id}
                  className="spine"
                  style={coverStyle(collection.colors[b.id])}
                  href={`#classeur-${b.id}`}
                  aria-label={`Classeur ${b.id}, numéros ${b.start} à ${b.end}, ${plural(cards, "carte")}`}
                >
                  <strong>{b.id}</strong>
                  <span>
                    {pad(b.start)}–{pad(b.end)}
                  </span>
                  <i className="fill" style={{ "--part": filled / b.size }} />
                </a>
              );
            })}
          </div>
          <h2>{gen.region}</h2>
        </section>
      ))}
      <section className="shelf-group">
        <div className="spines mine">
          {listBoxes(collection).map((box) => (
            <a
              key={box.id}
              className="spine named"
              style={coverStyle(box.color)}
              href={`#classeur-${box.id}`}
              aria-label={`${box.name}, ${plural(boxLayout(collection, box.id).cards, "carte")}`}
            >
              <strong>{box.name}</strong>
            </a>
          ))}
          <button className="spine-new" type="button" aria-label="Créer un classeur" onClick={() => setCreating(true)}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
            <span>Nouveau</span>
          </button>
        </div>
        <h2>Mes classeurs</h2>
      </section>
      {creating && <BinderEditor onClose={() => setCreating(false)} />}
    </div>
  );
}
