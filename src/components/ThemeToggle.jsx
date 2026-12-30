import { useSyncExternalStore } from "react";
import { isDark, subscribeTheme, toggleTheme } from "../lib/theme.js";

/** Interrupteur clair / sombre : un soleil à gauche, une lune à droite. */
export default function ThemeToggle() {
  const dark = useSyncExternalStore(subscribeTheme, isDark);
  return (
    <button className="theme" type="button" role="switch" aria-checked={dark} aria-label="Mode sombre" title={dark ? "Passer en clair" : "Passer en sombre"} onClick={toggleTheme}>
      <span>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          {dark ? (
            <path d="M19.5 14.5A8 8 0 019.5 4.5a8 8 0 1010 10z" />
          ) : (
            <>
              <circle cx="12" cy="12" r="4" />
              <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4" />
            </>
          )}
        </svg>
      </span>
    </button>
  );
}
