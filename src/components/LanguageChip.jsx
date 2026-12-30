import { LANGUAGES, langName } from "../lib/languages.js";
import Flag from "./Flag.jsx";

/** Langue d'une carte en petite pastille : le vrai menu, invisible, est posé par-dessus. */
export default function LanguageChip({ value, onChange, label }) {
  return (
    <span className="lang-chip">
      <Flag lang={value} />
      <span aria-hidden="true">{langName(value)}</span>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M6 9l6 6 6-6" />
      </svg>
      <select aria-label={label} title="Changer la langue" value={value} onChange={(e) => onChange(e.target.value)}>
        {LANGUAGES.map((l) => (
          <option key={l.id} value={l.id}>
            {l.label}
          </option>
        ))}
      </select>
    </span>
  );
}
