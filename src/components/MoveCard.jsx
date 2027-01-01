import { useState } from "react";
import { useVersions } from "../hooks/useVersions.js";
import { getPokemon } from "../lib/pokedex.js";
import { isBox, listBoxes, moveCopies, ownedVersions, useCollection, whereName } from "../lib/collection.js";
import { conditionName, DEFAULT_CONDITION } from "../lib/conditions.js";
import { foreignName } from "../lib/languages.js";
import { versionBadge } from "../lib/versions.js";

/** Changer une carte de classeur ; n'apparaît que si un classeur a été créé à la main. */
export default function MoveCard({ where, card, onMoved }) {
  const collection = useCollection();
  const [what, setWhat] = useState(card.key ? `${card.key}|all` : "");
  const { known } = useVersions(card);
  const [to, setTo] = useState("");
  const versions = ownedVersions(collection, where, card.id);
  const boxes = listBoxes(collection).filter((b) => b.id !== where);
  if (!versions.length || (!boxes.length && !isBox(where))) return null;

  const choices = versions.flatMap((v) => {
    const name = [versionBadge(v.version) || known[0].label, foreignName(v).toLowerCase(), v.state !== DEFAULT_CONDITION && conditionName(v.state)].filter(Boolean).join(" ");
    if (v.n === 1) return [{ id: `${v.key}|all`, key: v.key, n: 1, label: name }];
    return [
      { id: `${v.key}|all`, key: v.key, n: v.n, label: `${name}, les ${v.n}` },
      { id: `${v.key}|one`, key: v.key, n: 1, label: `${name}, 1 exemplaire` },
    ];
  });
  const choice = choices.find((c) => c.id === what) ?? choices[0];
  return (
    <div className="move">
      <b>Changer de classeur</b>
      {choices.length > 1 && (
        <select aria-label="Exemplaires à déplacer" value={choice.id} onChange={(e) => setWhat(e.target.value)}>
          {choices.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      )}
      <select aria-label="Vers quel classeur" value={to} onChange={(e) => setTo(e.target.value)}>
        <option value="" disabled>
          Vers…
        </option>
        {isBox(where) && <option value="home">{whereName(collection, versions[0].num)}</option>}
        {boxes.map((b) => (
          <option key={b.id} value={b.id}>
            {b.name}
          </option>
        ))}
      </select>
      <button
        className="plain"
        type="button"
        disabled={!to}
        onClick={() => moveCopies(where, choice.key, to === "home" ? versions[0].num : to, choice.n) && onMoved()}
      >
        Déplacer
      </button>
    </div>
  );
}
