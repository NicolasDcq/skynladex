import { useEffect, useRef, useState } from "react";
import { DEFAULT_CATEGORY, listCategories } from "../lib/categories.js";
import { createBox, deleteBox, editBox, NAME_MAX, setBinderColor, useCollection } from "../lib/collection.js";
import { COVERS, coverStyle } from "../lib/cover.js";
import { plural } from "../lib/format.js";

const NEW = "\n"; // choix « Nouvelle catégorie… » : aucun nom ne contient de retour à la ligne

/**
 * Créer un classeur (sans `binder`), ou modifier celui donné : { id, name, color, category, cards, box }.
 * Un classeur de Pokémon n'a que sa couleur à régler.
 */
export default function BinderEditor({ binder, onClose, onDeleted }) {
  const ref = useRef(null);
  const [name, setName] = useState(binder?.name ?? "");
  const [color, setColor] = useState(binder?.color ?? "");
  const categories = listCategories(useCollection()).map((c) => c.name);
  const [category, setCategory] = useState(binder?.category || DEFAULT_CATEGORY);
  const [newCategory, setNewCategory] = useState("");
  const [deleting, setDeleting] = useState(false);
  const named = !binder || binder.box;
  const custom = !COVERS.some((c) => c.color === color);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  const submit = (e) => {
    e.preventDefault();
    const chosen = (category === NEW ? newCategory : category).trim();
    const change = { name: name.trim(), color, category: chosen === DEFAULT_CATEGORY ? "" : chosen };
    if (!binder) {
      const id = createBox(change);
      if (!id) return;
      onClose();
      window.location.hash = `classeur-${id}`;
      return;
    }
    if (binder.box ? editBox(binder.id, change) : setBinderColor(binder.id, color)) onClose();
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
          <span className={named ? "spine named" : "spine"} style={coverStyle(color)} aria-hidden="true">
            {named ? <strong>{name.trim() || "Nom"}</strong> : <strong>{binder.id}</strong>}
          </span>
          <div className="editor-fields">
            <h2>{binder ? (named ? "Modifier le classeur" : `Classeur ${binder.id}`) : "Nouveau classeur"}</h2>
            {named && (
              <label>
                Nom
                <input
                  className="field"
                  required
                  pattern=".*\S.*"
                  title="Donne un nom au classeur"
                  maxLength={NAME_MAX}
                  autoComplete="off"
                  placeholder="Doublons, Full Art…"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
            )}
            {named && (
              <label>
                Catégorie
                <select className="field" value={category} onChange={(e) => setCategory(e.target.value)}>
                  {categories.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                  <option value={NEW}>Nouvelle catégorie…</option>
                </select>
              </label>
            )}
            {named && category === NEW && (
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
              <button className="add" type="button" onClick={() => deleteBox(binder.id) && onDeleted()}>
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
