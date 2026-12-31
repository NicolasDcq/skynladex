import { useEffect, useMemo, useRef, useState } from "react";
import Artwork from "../components/Artwork.jsx";
import BinderEditor from "../components/BinderEditor.jsx";
import BinderPages from "../components/BinderPages.jsx";
import BinderSheet from "../components/BinderSheet.jsx";
import BinderTop from "../components/BinderTop.jsx";
import Book from "../components/Book.jsx";
import BoxPicker from "../components/BoxPicker.jsx";
import CardDialog from "../components/CardDialog.jsx";
import CardImage from "../components/CardImage.jsx";
import { replaceHash } from "../hooks/useHashRoute.js";
import { useMedia } from "../hooks/useMedia.js";
import { usePrices } from "../hooks/usePrices.js";
import { binderLayout, binderName, boxLayout, ownedCards, useCollection } from "../lib/collection.js";
import { coverStyle } from "../lib/cover.js";
import { euros, plural } from "../lib/format.js";
import { genStyle } from "../lib/genStyle.js";
import { getBinder, pad, pokemonsOfBinder } from "../lib/pokedex.js";

const DISPLAY = "classeur-affichage";
const lastSpots = new Map(); // dernier endroit vu de chaque classeur

const VIEWS = [
  { id: "livre", label: "Feuilleter", icon: "M12 6v14M12 6C10 4.5 7 4 3 4v14c4 0 7 .5 9 2 2-1.5 5-2 9-2V4c-4 0-7 .5-9 2z" },
  { id: "ensemble", label: "Vue d'ensemble", icon: "M4 4h6v7H4zM14 4h6v7h-6zM4 15h6v5H4zM14 15h6v5h-6z" },
];

function readDisplay() {
  try {
    return JSON.parse(localStorage.getItem(DISPLAY)) ?? {};
  } catch {
    return {};
  }
}

/**
 * Les pages du classeur, recto verso : { page, pokemon, part, parts, owned, sides }. Un
 * Pokémon qui a beaucoup de cartes occupe `parts` pages. sides = [recto, verso], et pour chaque côté { first, cards: Map(pochette -> carte) }.
 */
function listSheets(collection, binder) {
  const { places } = binderLayout(collection, binder);
  return pokemonsOfBinder(binder.id).flatMap((pokemon) => {
    const { from, to } = places.get(pokemon.num);
    const owned = ownedCards(collection, pokemon.num);
    const side = (n) => {
      const first = n * collection.pockets;
      const cards = owned.filter((c) => c.slot >= first && c.slot < first + collection.pockets);
      return { first, cards: new Map(cards.map((c) => [c.slot, c])) };
    };
    return Array.from({ length: to - from + 1 }, (_, i) => ({
      page: from + i,
      part: i + 1,
      parts: to - from + 1,
      pokemon,
      owned: owned.length,
      sides: [side(2 * i), side(2 * i + 1)],
    }));
  });
}
/** Pages d'un classeur créé à la main : les mêmes, sans Pokémon attitré. */
function listBoxSheets(collection, id) {
  const owned = ownedCards(collection, id);
  const { pockets } = collection;
  const side = (n) => {
    const first = n * pockets;
    const cards = owned.filter((c) => c.slot >= first && c.slot < first + pockets);
    return { first, cards: new Map(cards.map((c) => [c.slot, c])) };
  };
  return Array.from({ length: boxLayout(collection, id).total }, (_, i) => ({
    page: i + 1,
    owned: owned.length,
    sides: [side(2 * i), side(2 * i + 1)],
  }));
}
const hasCards = (sheet) => sheet.sides.some((s) => s.cards.size);

const Arrow = ({ back }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={back ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} />
  </svg>
);

/** Bouton pour tourner ; au bout du classeur, il mène au classeur voisin. */
function Turn({ back, end, neighbor, onClick }) {
  const cls = back ? "turn back-turn" : "turn";
  if (!end) {
    return (
      <button className={cls} type="button" aria-label={back ? "Page précédente" : "Page suivante"} onClick={onClick}>
        <Arrow back={back} />
      </button>
    );
  }
  if (!neighbor) return <span className={cls} />;
  return (
    <a className={`${cls} other`} href={`#classeur-${neighbor.id}`} aria-label={`Classeur ${neighbor.id}`}>
      <Arrow back={back} />
    </a>
  );
}

/** Les Pokémon du classeur, pour sauter à une page. */
function Strip({ sheets, num, onGo }) {
  const ref = useRef(null);
  useEffect(() => {
    const box = ref.current;
    const chip = box.querySelector("[aria-current]");
    if (!chip) return;
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    box.scrollTo({
      left: chip.offsetLeft - (box.clientWidth - chip.offsetWidth) / 2,
      behavior: smooth ? "smooth" : "auto",
    });
  }, [num]);
  return (
    <div className="strip" ref={ref} role="group" aria-label="Aller à un Pokémon">
      {sheets
        .filter((s, i) => sheets[i - 1]?.pokemon !== s.pokemon)
        .map(({ page, pokemon, owned }) => (
          <button
            key={pokemon.num}
            type="button"
            className={owned ? undefined : "none"}
            aria-label={pokemon.name}
            title={pokemon.name}
            aria-current={pokemon.num === num ? "true" : undefined}
            onClick={() => onGo({ page, side: 0 })}
          >
            <Artwork pokemon={pokemon} />
          </button>
        ))}
    </div>
  );
}

/** Toutes les pages en petit, d'un seul regard. Un verso vide n'est pas montré. */
function Overview({ sheets, pockets, priceOf, onGo }) {
  const worth = (cards) => [...cards.values()].reduce((sum, c) => sum + (priceOf(c) ?? 0) * c.n, 0);
  const sides = sheets.flatMap((sheet) =>
    [0, 1].filter((side) => !side || sheet.sides[1].cards.size).map((side) => ({ sheet, side })),
  );
  return (
    <ul className="overview">
      {sides.map(({ sheet: { page, pokemon, owned, sides: faces }, side }) => (
        <li key={`${page}-${side}`} style={pokemon && genStyle(pokemon.gen)}>
          <button type="button" onClick={() => onGo({ page, side })}>
            <span className="mini">
              {Array.from({ length: pockets }, (_, i) => {
                const card = faces[side].cards.get(faces[side].first + i);
                return <span key={i}>{card && <CardImage card={card} />}</span>;
              })}
              {pokemon && !owned && <Artwork pokemon={pokemon} />}
            </span>
            {pokemon && <b>{pokemon.name}</b>}
            <span>
              Page {page}
              {side > 0 && ", verso"}
            </span>
            {worth(faces[side].cards) > 0 && <span className="price">{euros(worth(faces[side].cards))}</span>}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Un classeur créé à la main ; il a pu être supprimé depuis un autre appareil. */
export function BoxPage({ id }) {
  if (useCollection().boxes[id]) return <BinderPage binder={{ id }} />;
  return (
    <div className="empty">
      <b>Ce classeur n'existe plus.</b>
      <a className="plain" href="#classeurs">
        Voir mes classeurs
      </a>
    </div>
  );
}

export default function BinderPage({ binder, at }) {
  const { id, start, end, size, gen } = binder;
  const collection = useCollection();
  const box = collection.boxes[id]; // absent pour un classeur de Pokémon
  const color = box ? box.color : collection.colors[id];
  const title = box ? box.name : binderName(collection, id);
  const { total, filled, cards } = box ? boxLayout(collection, id) : binderLayout(collection, binder);
  const [editing, setEditing] = useState(false);
  const [picking, setPicking] = useState(false);
  const [sorting, setSorting] = useState(false);
  const double = useMedia("(min-width: 900px)");
  const [display, setDisplay] = useState(readDisplay);
  const [opened, setOpened] = useState(null); // { card, where }
  const all = useMemo(
    () => (collection.boxes[id] ? listBoxSheets(collection, id) : listSheets(collection, binder)),
    [collection, id],
  );

  const owned = useMemo(
    () =>
      collection.boxes[id]
        ? ownedCards(collection, id)
        : pokemonsOfBinder(id).flatMap((pokemon) => ownedCards(collection, pokemon.num)),
    [collection, id],
  );
  const value = usePrices(owned);

  const startAt = (num) => {
    const seen = lastSpots.get(id);
    const sheet = seen && all.find((s) => s.page === seen.page);
    if (sheet && (!num || sheet.pokemon.num === num)) return seen;
    return { page: (all.find((s) => (num ? s.pokemon.num === num : s.owned)) ?? all[0]).page, side: 0 };
  };
  const [focus, setFocus] = useState(() => startAt(at)); // { page, side } regardé

  const hideEmpty = Boolean(display.hideEmpty) && cards > 0;
  const sheets = hideEmpty ? all.filter(hasCards) : all;
  // Page demandée, ou la suivante si elle est masquée.
  const found = sheets.findIndex((s) => s.page >= focus.page);
  const index = found < 0 ? sheets.length - 1 : found;
  const sheet = sheets[index];

  // Les positions où l'on s'arrête en feuilletant. Sur petit écran, un verso vide est sauté.
  const spots = double
    ? Array.from({ length: sheets.length + 1 }, (_, turned) => ({
        turned,
        right: true,
        focus: turned < sheets.length ? { page: sheets[turned].page, side: 0 } : { page: sheets.at(-1).page, side: 1 },
      }))
    : sheets.flatMap((s, i) => [
        { turned: i, right: true, focus: { page: s.page, side: 0 } },
        ...(s.sides[1].cards.size ? [{ turned: i + 1, right: false, focus: { page: s.page, side: 1 } }] : []),
      ]);
  const verso = focus.side === 1 && focus.page === sheet.page;
  const here = double
    ? index + (verso ? 1 : 0)
    : Math.max(
        spots.findIndex((s) => s.focus.page === sheet.page),
        verso ? spots.findLastIndex((s) => s.focus.page === sheet.page) : 0,
      );
  const spot = spots[here];
  const previousSpot = spots[here - 1];
  const nextSpot = spots[here + 1];
  const go = (target) => target && setFocus(target.focus);

  const num = sheet.pokemon?.num;
  useEffect(() => {
    lastSpots.set(id, focus);
    replaceHash(num ? `classeur-${id}-${num}` : `classeur-${id}`); // « précédent » ramène à cette page
  }, [id, focus, num]);
  // Lien vers un autre Pokémon du même classeur.
  useEffect(() => {
    if (at && at !== num) setFocus(startAt(at));
  }, [at]);

  const empty = box && !cards;
  const arranging = box && sorting && !empty;
  const overview = display.view === "ensemble" && !empty && !arranging;
  useEffect(() => {
    if (overview || opened || editing || picking) return undefined;
    const onKey = (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.target.closest?.("input, select, dialog")) return;
      if (e.key === "ArrowRight") go(nextSpot);
      else if (e.key === "ArrowLeft") go(previousSpot);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const change = (part) => {
    const next = { ...display, ...part };
    setDisplay(next);
    try {
      localStorage.setItem(DISPLAY, JSON.stringify(next));
    } catch {
      // Préférence non retenue : sans gravité.
    }
  };
  const previous = box ? undefined : getBinder(id - 1);
  const next = box ? undefined : getBinder(id + 1);
  const cols = { 4: 2, 9: 3, 12: 4 }[collection.pockets];
  const folio = double
    ? [
        spot.turned > 0 && `Page ${sheets[spot.turned - 1].page} verso`,
        spot.turned < sheets.length && `${spot.turned ? "page" : "Page"} ${sheets[spot.turned].page} recto`,
      ]
        .filter(Boolean)
        .join(", ")
    : `Page ${sheet.page} sur ${total}, ${spot.right ? "recto" : "verso"}`;
  const emptySwitch = cards > 0 && !box && (
    <label className="switch">
      <input
        type="checkbox"
        checked={hideEmpty}
        onChange={(e) => change({ hideEmpty: e.target.checked })}
      />
      Masquer les pages vides
    </label>
  );

  const actions = (
    <div className="actions binder-actions">
      {box && (
        <button className="add" type="button" onClick={() => setPicking(true)}>
          Ajouter des cartes
        </button>
      )}
      {box && !empty && (
        <button className="plain" type="button" aria-pressed={arranging} onClick={() => setSorting(!sorting)}>
          {arranging ? "Feuilleter" : "Ranger"}
        </button>
      )}
      <button className="plain" type="button" onClick={() => setEditing(true)}>
        <i className="cover-dot" />
        Modifier
      </button>
    </div>
  );

  return (
    <div
      className={box ? "binder own" : "binder"}
      style={{ ...(gen && genStyle(gen)), ...coverStyle(color), "--cols": cols, "--rows": collection.pockets / cols }}
    >
      <BinderTop
        title={title}
        region={box ? box.category : (collection.categories[id] ?? gen.region)}
        onEdit={() => setEditing(true)}
        cards={cards}
        filled={filled}
        size={size}
        value={value}
        views={!empty && !arranging && VIEWS}
        view={overview ? "ensemble" : "livre"}
        onView={(view) => change({ view })}
        wide={double}
        page={!empty && !arranging && !overview && folio}
      >
        {emptySwitch}
        {actions}
      </BinderTop>

      {empty ? (
        <div className="empty">
          <b>Ce classeur est vide.</b>
          <p>Ranges-y des cartes que tu possèdes, ou photographie de nouvelles cartes.</p>
          {!double && actions}
        </div>
      ) : arranging ? (
        <>
          <BinderPages
            startSorting
            where={id}
            cards={owned}
            pockets={collection.pockets}
            place={{ from: 1 }}
            onDone={() => setSorting(false)}
          />
          {!double && actions}
        </>
      ) : overview ? (
        <>
          {!double && emptySwitch}
          <Overview
            sheets={sheets}
            pockets={collection.pockets}
            priceOf={value.priceOf}
            onGo={(target) => {
              setFocus(target);
              change({ view: "livre" });
              window.scrollTo(0, 0);
            }}
          />
          {!double && actions}
        </>
      ) : (
        <>
          <div className="book-row">
            <Turn back end={!previousSpot} neighbor={previous} onClick={() => go(previousSpot)} />
            <Book
              sheets={sheets}
              double={double}
              spot={spot}
              previous={previousSpot}
              next={nextSpot}
              onMove={go}
              renderSide={(s, side) => (
                <BinderSheet
                  sheet={s}
                  side={side}
                  pockets={collection.pockets}
                  priceOf={value.priceOf}
                  onOpen={(card) => setOpened({ card, where: box ? id : s.pokemon.num })}
                />
              )}
              front={
                box ? (
                  <>
                    <b className="box-name">{title}</b>
                    <p>{plural(cards, "carte")}</p>
                  </>
                ) : (
                <>
                  <strong>{id}</strong>
                  <b>{collection.names[id] ?? gen.region}</b>
                  <p>
                    N° {pad(start)} à {pad(end)}
                  </p>
                  <p>
                    {filled} Pokémon sur {size}
                  </p>
                </>
                )
              }
              back={
                next && (
                  <a className="plain" href={`#classeur-${next.id}`}>
                    Ouvrir {binderName(collection, next.id, "le classeur")}
                  </a>
                )
              }
            />
            <Turn end={!nextSpot} neighbor={next} onClick={() => go(nextSpot)} />
            <p className="folio" role="status">
              {folio}
            </p>
          </div>
          {!box && <Strip sheets={sheets} num={num} onGo={setFocus} />}
          {!double && emptySwitch}
          {!double && actions}
        </>
      )}

      {opened && (
        <CardDialog where={opened.where} card={opened.card} onClose={() => setOpened(null)}>
          <a className="plain" href={`#pokemon-${opened.card.num ?? opened.where}`}>
            Voir toutes ses cartes
          </a>
        </CardDialog>
      )}
      {picking && <BoxPicker id={id} onClose={() => setPicking(false)} />}
      {editing && (
        <BinderEditor
          id={id}
          onClose={() => setEditing(false)}
          onDeleted={() => window.location.replace("#classeurs")}
        />
      )}
    </div>
  );
}
