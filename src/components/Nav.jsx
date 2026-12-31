import { useState } from "react";
import { PHONE, useMedia } from "../hooks/useMedia.js";
import AddSheet, { SCAN_ICON } from "./AddSheet.jsx";
import Brand from "./Brand.jsx";
import ThemeToggle from "./ThemeToggle.jsx";

const LINKS = [
  {
    id: "classeurs",
    label: "Classeurs",
    icon: <path d="M5 4v16M10 4v16M14.5 4.6l4.5 15" />,
  },
  {
    id: "pokedex",
    label: "Pokédex",
    icon: <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" />,
  },
  {
    id: "series",
    label: "Séries",
    icon: <path d="M4 9h16v11H4zM6.5 6h11M9 3h6" />,
  },
  {
    id: "photo",
    label: "Ajouter",
    icon: (
      <>
        <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
        <circle cx="12" cy="13" r="3.5" />
      </>
    ),
  },
  {
    id: "scanner",
    label: "Scanner",
    icon: <path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M4 12h16" />,
  },
  {
    id: "collection",
    label: "Collection",
    icon: <path d="M4 7.5l9-3 5 13-9 3zM18 6h2v12" />,
  },
];

const HOME = { id: "accueil", label: "Accueil", icon: <path d="M4 11l8-7 8 7v9h-5.5v-6h-5v6H4z" /> };
const [BINDERS, DEX, SERIES] = LINKS;

function Tab({ link: { id, label, icon }, current, onClick }) {
  return (
    <a href={`#${id}`} aria-current={id === current ? "page" : undefined} onClick={onClick}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {icon}
      </svg>
      {label}
    </a>
  );
}

/** Téléphone : cinq boutons, dont celui du milieu pour ajouter une carte. « Collection » s'ouvre depuis l'accueil. */
function PhoneNav({ current, onHome }) {
  const [adding, setAdding] = useState(false);
  const tab = { collection: HOME.id, recherche: "ajout", photo: "ajout", scanner: "ajout" }[current] ?? current;
  return (
    <>
      <nav className="nav" aria-label="Navigation principale">
        <Tab link={HOME} current={tab} onClick={onHome} />
        <Tab link={BINDERS} current={tab} />
        <button className="nav-add" type="button" aria-label="Ajouter une carte" aria-haspopup="dialog" aria-current={tab === "ajout" ? "page" : undefined} onClick={() => setAdding(true)}>
          <span>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              {SCAN_ICON}
            </svg>
          </span>
        </button>
        <Tab link={SERIES} current={tab} />
        <Tab link={DEX} current={tab} />
      </nav>
      {adding && <AddSheet onClose={() => setAdding(false)} />}
    </>
  );
}

/** onHome : toucher « Accueil » vide aussi la recherche. */
export default function Nav({ current, onHome }) {
  if (useMedia(PHONE)) return <PhoneNav current={current} onHome={onHome} />;
  return (
    <nav className="nav" aria-label="Navigation principale">
      <Brand />
      {LINKS.map((link) => (
        <Tab key={link.id} link={link} current={current} />
      ))}
      <ThemeToggle />
    </nav>
  );
}
