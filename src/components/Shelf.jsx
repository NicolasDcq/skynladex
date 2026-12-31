import { useState } from "react";
import { DEFAULT_CATEGORY, listCategories, toRows } from "../lib/categories.js";
import { binderLayout, binderName, boxLayout, useCollection } from "../lib/collection.js";
import { coverStyle } from "../lib/cover.js";
import { plural } from "../lib/format.js";
import { genStyle } from "../lib/genStyle.js";
import { pad } from "../lib/pokedex.js";
import BinderEditor from "./BinderEditor.jsx";

const isDefault = (category) => category.name === DEFAULT_CATEGORY;
/** Le bouton « Nouveau » prend la place d'un classeur. */
const sizeOf = (category) => category.items.length + category.boxes.length + (isDefault(category) ? 1 : 0);

/** Un classeur de Pokémon. La jauge indique la part de Pokémon ayant une carte. */
function BinderSpine({ binder: b, collection, onClick }) {
  const { filled, cards } = binderLayout(collection, b);
  return (
    <a
      className="spine"
      style={coverStyle(collection.colors[b.id])}
      href={`#classeur-${b.id}`}
      onClick={onClick}
      aria-label={`${onClick ? "Modifier " : ""}${binderName(collection, b.id)}, numéros ${b.start} à ${b.end}, ${plural(cards, "carte")}`}
    >
      <strong>{b.id}</strong>
      {collection.names[b.id] ? <span className="given">{collection.names[b.id]}</span> : <span>{pad(b.start)}–{pad(b.end)}</span>}
      <i className="fill" style={{ "--part": filled / b.size }} />
    </a>
  );
}

function BoxSpine({ box, collection, onClick }) {
  return (
    <a
      className="spine named"
      style={coverStyle(box.color)}
      href={`#classeur-${box.id}`}
      onClick={onClick}
      aria-label={`${onClick ? "Modifier " : ""}${box.name}, ${plural(boxLayout(collection, box.id).cards, "carte")}`}
    >
      <strong>{box.name}</strong>
    </a>
  );
}

/** Accueil du téléphone : tous les classeurs sur une seule rangée, à faire glisser. */
export function ShelfStrip() {
  const collection = useCollection();
  return (
    <div className="shelf-strip">
      {listCategories(collection)
        .filter((c) => c.items.length + c.boxes.length)
        .map((category) => (
          <section key={category.name} className="shelf-group" style={category.gen && genStyle(category.gen)}>
            <div className="spines">
              {category.items.map((b) => (
                <BinderSpine key={b.id} binder={b} collection={collection} />
              ))}
              {category.boxes.map((box) => (
                <BoxSpine key={box.id} box={box} collection={collection} />
              ))}
            </div>
            <h3>{category.name}</h3>
          </section>
        ))}
    </div>
  );
}

/** Les classeurs par catégorie. Sur téléphone : cinq par rangée au plus, sans couper une catégorie.
 * editing : toucher un classeur le modifie au lieu de l'ouvrir. */
export default function Shelf({ editing }) {
  const collection = useCollection();
  const [creating, setCreating] = useState(false);
  const [edited, setEdited] = useState(null);
  const categories = listCategories(collection).filter((c) => sizeOf(c) > 0);
  const onSpine = (id) =>
    editing
      ? (e) => {
          e.preventDefault();
          setEdited(id);
        }
      : undefined;
  return (
    <div className={editing ? "shelf editing" : "shelf"}>
      {toRows(categories, sizeOf).map((row) => (
        <div key={row[0].name} className="shelf-row">
          {row.map((category) => (
            <section key={category.name} className="shelf-group" style={category.gen && genStyle(category.gen)}>
              <div className="spines">
                {category.items.map((b) => (
                  <BinderSpine key={b.id} binder={b} collection={collection} onClick={onSpine(b.id)} />
                ))}
                {category.boxes.map((box) => (
                  <BoxSpine key={box.id} box={box} collection={collection} onClick={onSpine(box.id)} />
                ))}
                {isDefault(category) && (
                  <button className="spine-new" type="button" aria-label="Créer un classeur" onClick={() => setCreating(true)}>
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M12 5v14M5 12h14" />
                    </svg>
                    <span>Nouveau</span>
                  </button>
                )}
              </div>
              <h2>{category.name}</h2>
            </section>
          ))}
        </div>
      ))}
      {edited && <BinderEditor id={edited} onClose={() => setEdited(null)} onDeleted={() => setEdited(null)} />}
      {creating && <BinderEditor onClose={() => setCreating(false)} />}
    </div>
  );
}
