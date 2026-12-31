import { useEffect, useRef, useState } from "react";
import { DEFAULT_CATEGORY, describeBinder, listCategories } from "../lib/categories.js";
import { createBox, deleteBox, editBinder, editBox, NAME_MAX, useCollection } from "../lib/collection.js";
import { COVERS, coverStyle } from "../lib/cover.js";
import { plural } from "../lib/format.js";

const NEW = "\n"; // choix « Nouvelle catégorie… » : aucun nom ne contient de retour à la ligne

/**
 * Créer un classeur (sans `id`), ou modifier celui donné. Un classeur de Pokémon garde son numéro et ses
 * Pokémon ; son nom est facultatif.
 */
export default function BinderEditor({ id, onClose, onDeleted }) {
  const ref = useRef(null);
  const collection = useCollection();
  const [binder] = useState(() => (id ? describeBinder(collection, id) : null)); // tel qu'à l'ouverture
  const [name, setName] = useState(binder?.name ?? "");
  const [color, setColor] = useState(binder?.color ?? "");
  const categories = listCategories(collection).map((c) => c.name);
  const [category, setCategory] = useState(
    () => categories.find((c) => c.toLowerCase() === binder?.category.toLowerCase()) ?? DEFAULT_CATEGORY,
  );
  const [newCategory, setNewCategory] = useState("");
  const [deleting, setDeleting] = useState(false);
  const own = !binder || binder.box;
  const custom = !COVERS.some((c) => c.color === color);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  const submit = (e) => {
    e.preventDefault();
    const chosen = (category === NEW ? newCategory : category).trim();
    const change = { name: name.trim(), color, category: chosen === (own ? DEFAULT_CATEGORY : binder.region) ? "" : chosen };
    if (!binder) {
      const created = createBox(change);
      if (!created) return;
      onClose();
      window.location.hash = `classeur-${created}`;
      return;
    }
    const edit = own ? editBox : editBinder;
    if (edit(id, change)) onClose();
  };

  return (
    <dialog
      ref={ref}
      className="card-dialog editor"
      aria-label={binder ? "Modifier le classeur" : "Nouveau classeur"}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      <form onSubmit={submit}>
        <div className="editor-top">
          <span className={own ? "spine named" : "spine"} style={coverStyle(color)} aria-hidden="true">
            <strong>{own ? name.trim() || "Nom" : id}</strong>
            {!own && name.trim() && <span className="given">{name.trim()}</span>}
          </span>
          <div className="editor-fields">
            <h2>{!binder ? "Nouveau classeur" : own ? "Modifier le classeur" : `Modifier le classeur ${id}`}</h2>
            <label>
              Nom
              <input
                className="field"
                required={own}
                pattern=".*\S.*"
                title="Donne un nom au classeur"
                maxLength={NAME_MAX}
                autoComplete="off"
                placeholder={own ? "Doublons, Full Art…" : `Classeur ${id}`}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label>
              Catégorie
              <select className="field" value={category} onChange={(e) => setCategory(e.target.value)}>
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
                <option value={NEW}>Nouvelle catégorie…</option>
              </select>
            </label>
            {category === NEW && (
              <label>
                Nom de la catégorie
                <input
                  className="field"
                  required
                  autoFocus
                  pattern=".*\S.*"
                  title="Donne un nom à la catégorie"
                  maxLength={NAME_MAX}
                  autoComplete="off"
                  placeholder="Échanges, Rares…"
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                />
              </label>
            )}
          </div>
        </div>
        <fieldset className="covers">
          <legend>Couleur</legend>
          {COVERS.map((c) => (
            <label key={c.label} title={c.label}>
              <input type="radio" name="couleur" checked={c.color === color} onChange={() => setColor(c.color)} aria-label={c.label} />
              <span style={{ background: c.color || "#17181c" }} />
            </label>
          ))}
          <label title="Une autre couleur" className={custom ? "any chosen" : "any"}>
            <input
              type="color"
              aria-label="Une autre couleur"
              value={color || "#17181c"}
              onChange={(e) => setColor(e.target.value)}
            />
            <span style={custom ? { background: color } : undefined} />
          </label>
        </fieldset>
        {deleting ? (
          <div className="confirm" role="alert">
            <p>
              Supprimer « {binder.name} » ?{" "}
              {binder.cards > 0 &&
                `${binder.cards > 1 ? `Ses ${plural(binder.cards, "carte")} retourneront` : "Sa carte retournera"} dans le classeur de ${binder.cards > 1 ? "leur" : "son"} Pokémon.`}
            </p>
            <div className="actions">
              <button className="add" type="button" onClick={() => deleteBox(id) && onDeleted()}>
                Supprimer
              </button>
              <button className="plain" type="button" onClick={() => setDeleting(false)}>
                Garder
              </button>
            </div>
          </div>
        ) : (
          <div className="actions">
            <button className="add" type="submit">
              {binder ? "Enregistrer" : "Créer le classeur"}
            </button>
            <button className="plain" type="button" onClick={onClose}>
              Annuler
            </button>
            {binder?.box && (
              <button className="link" type="button" onClick={() => setDeleting(true)}>
                Supprimer ce classeur
              </button>
            )}
          </div>
        )}
      </form>
    </dialog>
  );
}
