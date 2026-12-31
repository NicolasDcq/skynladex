import { useEffect, useRef } from "react";

const CHOICES = [
  {
    href: "#scanner",
    title: "Scanner",
    text: "Dit si tu l'as déjà, et son prix",
    icon: (
      <>
        <path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4" />
        <path d="M12 7.5c.6 2.8 1.7 3.9 4.5 4.5-2.8.6-3.9 1.7-4.5 4.5-.6-2.8-1.7-3.9-4.5-4.5 2.8-.6 3.9-1.7 4.5-4.5z" />
      </>
    ),
  },
  {
    href: "#photo",
    title: "Prendre une photo",
    text: "Une carte ou une page de classeur",
    icon: (
      <>
        <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
        <circle cx="12" cy="13" r="3.5" />
      </>
    ),
  },
  {
    href: "#recherche",
    title: "Chercher par nom",
    text: "Sans la carte sous la main",
    icon: (
      <>
        <circle cx="11" cy="11" r="6.5" />
        <path d="M20 20l-4.3-4.3" />
      </>
    ),
  },
];
export const SCAN_ICON = CHOICES[0].icon;

/** Téléphone : le panneau du bouton central, qui monte du bas de l'écran. */
export default function AddSheet({ onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    dialog.focus(); // sinon le premier choix s'ouvre entouré
    return () => dialog.close();
  }, []);
  // Fermer avant de changer de page : le curseur peut alors aller dans la recherche.
  const close = () => {
    ref.current.close();
    onClose();
  };
  return (
    <dialog ref={ref} className="add-sheet" tabIndex={-1} aria-label="Ajouter une carte" onClose={onClose} onClick={(e) => e.target === ref.current && close()}>
      <div className="add-sheet-body">
        <header>
          <h2>Ajouter une carte</h2>
          <button type="button" aria-label="Fermer" onClick={close}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </header>
        {CHOICES.map(({ href, title, text, icon }) => (
          <a key={href} href={href} onClick={close}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              {icon}
            </svg>
            <span>
              <b>{title}</b>
              {text}
            </span>
          </a>
        ))}
      </div>
    </dialog>
  );
}
