import { LANGUAGES } from "../lib/languages.js";

export default function LanguageSelect({ value, onChange, label, placeholder }) {
  return (
    <select className="lang-select" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
      {placeholder && <option value="">{placeholder}</option>}
      {LANGUAGES.map((l) => (
        <option key={l.id} value={l.id}>
          {l.label}
        </option>
      ))}
    </select>
  );
}
