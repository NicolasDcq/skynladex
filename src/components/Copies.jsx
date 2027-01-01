import { copiesOf, setCopies, useCollection } from "../lib/collection.js";
import { nativeLang } from "../lib/languages.js";

/** « Ajouter », puis un compteur d'exemplaires une fois la carte possédée, pour une version et une langue, à un endroit ; tous états confondus sans state. */
export default function Copies({ where, card, version = "", lang = nativeLang(card), state, label = "" }) {
  const n = copiesOf(useCollection(), where, card, version, lang, state);
  const change = (next) => setCopies(where, card, next, version, lang, state);
  const suffix = label && `, ${label}`;
  if (!n) {
    return (
      <button className="add" type="button" aria-label={label && `Ajouter${suffix}`} onClick={() => change(1)}>
        Ajouter
      </button>
    );
  }
  return (
    <div className="copies" role="group" aria-label={`Nombre d'exemplaires${suffix}`}>
      <button
        type="button"
        aria-label={(n === 1 ? "Retirer la carte" : "Un exemplaire de moins") + suffix}
        onClick={() => change(n - 1)}
      >
        −
      </button>
      <output>{n}</output>
      <button type="button" aria-label={`Un exemplaire de plus${suffix}`} onClick={() => change(n + 1)}>
        +
      </button>
    </div>
  );
}
