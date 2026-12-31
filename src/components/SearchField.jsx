/** Barre de recherche fine, avec sa loupe et sa croix. inputRef : pour y placer le curseur. */
export default function SearchField({ inputRef, label, placeholder = label, value, onChange }) {
  return (
    <div className="search">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="11" cy="11" r="6.5" />
        <path d="M20 20l-4.3-4.3" />
      </svg>
      <input
        ref={inputRef}
        type="search"
        placeholder={placeholder}
        aria-label={label}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck="false"
        enterKeyHint="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {value && (
        <button
          type="button"
          aria-label="Effacer la recherche"
          onClick={(e) => {
            const input = e.currentTarget.parentElement.querySelector("input");
            onChange("");
            input.focus();
          }}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M7 7l10 10M17 7L7 17" />
          </svg>
        </button>
      )}
    </div>
  );
}
