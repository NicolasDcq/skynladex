import { useState } from "react";
import Brand from "./components/Brand.jsx";
import Nav from "./components/Nav.jsx";
import ThemeToggle from "./components/ThemeToggle.jsx";
import { PHONE, useMedia } from "./hooks/useMedia.js";
import { useHashRoute } from "./hooks/useHashRoute.js";
import { useStoredGen } from "./hooks/useStoredGen.js";
import { useSyncStatus } from "./lib/sync.js";
import BinderPage, { BoxPage } from "./pages/BinderPage.jsx";
import CollectionPage from "./pages/CollectionPage.jsx";
import HomePage from "./pages/HomePage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import PhotoPage from "./pages/PhotoPage.jsx";
import PokedexPage from "./pages/PokedexPage.jsx";
import PokemonPage from "./pages/PokemonPage.jsx";
import ScannerPage from "./pages/ScannerPage.jsx";
import StartPage from "./pages/StartPage.jsx";
import SeriesPage, { SetPage } from "./pages/SeriesPage.jsx";

const TABS = ["accueil", "recherche", "classeurs", "pokedex", "series", "collection", "photo", "scanner"];

export default function App() {
  const phone = useMedia(PHONE);
  const { page: asked, binder, box, set, at, pokemon } = useHashRoute();
  // Sur PC, l'étagère sert d'accueil.
  const page = !phone && ["accueil", "recherche"].includes(asked) ? "classeurs" : asked;
  // Conservés ici pour survivre aux changements de page.
  const [query, setQuery] = useState("");
  const [cardQuery, setCardQuery] = useState(""); // accueil du téléphone
  const [alpha, setAlpha] = useState(false);
  const [gen, setGen] = useStoredGen();

  if (useSyncStatus() === "login") return <LoginPage />;

  return (
    <>
      <Nav current={TABS.includes(page) ? page : page === "serie" ? "series" : "classeurs"} onHome={() => setCardQuery("")} />
      {/* Téléphone : les pages de détail ont déjà leur en-tête, avec un bouton retour. */}
      {TABS.includes(page) && (
        <header className="topbar">
          <Brand />
          <ThemeToggle />
        </header>
      )}
      <main className={`page page-${page}`}>
        {page === "accueil" && <StartPage query={cardQuery} onQueryChange={setCardQuery} />}
        {page === "recherche" && <StartPage focus query={cardQuery} onQueryChange={setCardQuery} />}
        {page === "classeurs" && <HomePage query={query} onQueryChange={setQuery} />}
        {page === "pokedex" && (
          <PokedexPage gen={gen} onGenChange={setGen} alpha={alpha} onAlphaChange={setAlpha} />
        )}
        {page === "series" && <SeriesPage />}
        {page === "serie" && <SetPage key={set} id={set} />}
        {page === "collection" && <CollectionPage />}
        {page === "photo" && <PhotoPage />}
        {page === "scanner" && <ScannerPage />}
        {page === "classeur" && binder && <BinderPage key={binder.id} binder={binder} at={at} />}
        {page === "classeur" && box && <BoxPage key={box} id={box} />}
        {page === "pokemon" && <PokemonPage key={pokemon.num} pokemon={pokemon} />}
      </main>
    </>
  );
}
