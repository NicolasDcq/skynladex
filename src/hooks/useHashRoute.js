import { useLayoutEffect, useSyncExternalStore } from "react";
import { isBox } from "../lib/collectionData.js";
import { getBinder, getPokemon } from "../lib/pokedex.js";

const getHash = () => window.location.hash.slice(1);

// Un clic sur un lien ouvre la page en haut ; « précédent » rend la position quittée.
const positions = new Map();
let followedLink = false;

window.history.scrollRestoration = "manual";
window.addEventListener("scroll", () => positions.set(getHash(), window.scrollY), {
  passive: true,
});
document.addEventListener("click", (e) => {
  const link = e.target.closest?.('a[href^="#"]');
  if (link && link.hash !== window.location.hash) followedLink = true;
});

/** Change l'adresse sans changer de page ni bouger l'écran. */
export function replaceHash(hash) {
  if (getHash() === hash) return;
  positions.set(hash, window.scrollY);
  window.history.replaceState(null, "", `#${hash}`);
}

function subscribe(callback) {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}

const PAGES = ["classeurs", "recherche", "pokedex", "series", "collection", "photo", "scanner"];

function parse(hash) {
  const box = /^classeur-(.+)$/.exec(hash)?.[1];
  if (isBox(box)) return { page: "classeur", box };
  const [, kind, id, num] = /^(classeur|pokemon)-(\d+)(?:-(\d+))?$/.exec(hash) ?? [];
  const binder = kind === "classeur" && getBinder(Number(id));
  if (binder) return { page: "classeur", binder, at: getPokemon(Number(num))?.binder === binder ? Number(num) : undefined };
  const pokemon = kind === "pokemon" && getPokemon(Number(id));
  if (pokemon) return { page: "pokemon", pokemon };
  const set = /^serie-([\w.-]+)$/.exec(hash)?.[1];
  if (set) return { page: "serie", set };
  return { page: PAGES.includes(hash) ? hash : "accueil" };
}

/** Route d'après l'URL : #accueil et #recherche (téléphone ; sur PC, les classeurs), #classeurs, #pokedex, #series, #serie-sv03.5, #collection, #photo, #scanner, #classeur-3 (ou
 * #classeur-3-133, ouvert à ce Pokémon ; #classeur-b… pour un classeur créé à la main), #pokemon-133. */
export function useHashRoute() {
  const hash = useSyncExternalStore(subscribe, getHash);
  useLayoutEffect(() => {
    window.scrollTo(0, followedLink ? 0 : (positions.get(hash) ?? 0));
    followedLink = false;
  }, [hash]);
  return parse(hash);
}
