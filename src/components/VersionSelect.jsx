import { useVersions } from "../hooks/useVersions.js";

/** Choix de la version d'une carte reconnue en photo. value null : pas encore choisie. */
export default function VersionSelect({ card, value, onChange }) {
  const { known, others, patterned } = useVersions(card);
  const option = (v) => (
    <option key={v.id} value={v.id}>
      {v.label}
    </option>
  );
  return (
    <>
      <select aria-label={`Version de ${card.name}`} value={value ?? "?"} onChange={(e) => onChange(e.target.value)}>
        {value === null && (
          <option value="?" disabled>
            Choisir le motif…
          </option>
        )}
        {known.map(option)}
        {others.length > 0 && <optgroup label="Tirages spéciaux">{others.map(option)}</optgroup>}
      </select>
      {patterned && value === "" && <small className="version-hint">Existe en reverse à motif</small>}
    </>
  );
}
