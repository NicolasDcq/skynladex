import { CONDITIONS, conditionName } from "../lib/conditions.js";

const options = CONDITIONS.map((c) => (
  <option key={c.id} value={c.id}>
    {c.label} ({c.id}), {c.hint}
  </option>
));

/** Pastille de couleur : « NM ». */
export function ConditionBadge({ state }) {
  return (
    <span className={`state state-${state}`} role="img" aria-label={`État ${conditionName(state)}`}>
      {state}
    </span>
  );
}

/** État d'une carte en petite pastille, comme la langue : le vrai menu, invisible, est posé par-dessus. */
export function ConditionChip({ value, onChange, label }) {
  return (
    <span className="lang-chip">
      {value ? <ConditionBadge state={value} /> : <span aria-hidden="true">État</span>}
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M6 9l6 6 6-6" />
      </svg>
      <select aria-label={label} title="Changer l'état" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Non précisé</option>
        {options}
      </select>
    </span>
  );
}

export function ConditionSelect({ value, onChange, label, placeholder = "État non précisé" }) {
  return (
    <select className="lang-select" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{placeholder}</option>
      {options}
    </select>
  );
}
