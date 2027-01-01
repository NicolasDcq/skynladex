import { useRef, useState } from "react";
import CardDialog from "../components/CardDialog.jsx";
import CardBadges from "../components/CardBadges.jsx";
import CardImage from "../components/CardImage.jsx";
import Devices from "../components/Devices.jsx";
import TopCards from "../components/TopCards.jsx";
import Value from "../components/Value.jsx";
import { usePrices } from "../hooks/usePrices.js";
import {
  allCards,
  exportCollection,
  parseCollection,
  POCKET_CHOICES,
  replaceCollection,
  setPockets,
  totals,
  useCollection,
  whereName,
} from "../lib/collection.js";
import { euros, plural } from "../lib/format.js";
import { getPokemon, pokemons } from "../lib/pokedex.js";

const STEP = 60;

function download(content, filename) {
  const url = URL.createObjectURL(new Blob([content], { type: "application/json" }));
  const link = Object.assign(document.createElement("a"), { href: url, download: filename });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Backup({ copies }) {
  const fileRef = useRef(null);
  const [pending, setPending] = useState(null);
  const [message, setMessage] = useState("");

  const readFile = async (e) => {
    const [file] = e.target.files;
    e.target.value = ""; // permet de choisir à nouveau le même fichier
    if (!file) return;
    const next = parseCollection(await file.text());
    setPending(next);
    setMessage(next ? "" : "Ce fichier n'est pas une sauvegarde de collection.");
  };
  const restore = () => {
    if (replaceCollection(pending)) setMessage("Collection restaurée.");
    setPending(null);
  };

  return (
    <section className="block panel">
      <h2>Sauvegarde</h2>
      <p>
        Garde une copie de ta collection en lieu sûr, ou restaure une copie précédente.
      </p>
      <div className="actions">
        <button
          className="add"
          type="button"
          disabled={!copies}
          onClick={() =>
            download(exportCollection(), `collection-${new Date().toLocaleDateString("sv")}.json`)
          }
        >
          Télécharger une sauvegarde
        </button>
        <button className="plain" type="button" onClick={() => fileRef.current.click()}>
          Restaurer un fichier
        </button>
        <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={readFile} />
      </div>
      {pending && (
        <div className="confirm" role="alert">
          <p>
            Remplacer ta collection actuelle ({plural(copies, "carte")}) par celle du fichier (
            {plural(totals(pending).copies, "carte")}) ?
          </p>
          <div className="actions">
            <button className="add" type="button" onClick={restore}>
              Remplacer
            </button>
            <button className="plain" type="button" onClick={() => setPending(null)}>
              Annuler
            </button>
          </div>
        </div>
      )}
      {message && <p role="status">{message}</p>}
    </section>
  );
}

export default function CollectionPage() {
  const collection = useCollection();
  const [limit, setLimit] = useState(STEP);
  const [opened, setOpened] = useState(null);
  const cards = allCards(collection);
  const value = usePrices(cards);
  const { copies, distinct, pokemons: owned } = totals(collection);

  return (
    <>
      <h1 className="page-title">Ma collection</h1>
      <p className="summary">
        <b>{plural(copies, "carte")}</b>
        {copies > distinct && `, dont ${plural(copies - distinct, "double")}`}, pour{" "}
        <b>{owned}</b> Pokémon sur {pokemons.length}
      </p>

      {copies > 0 && <Value value={value} copies={copies} />}

      <TopCards cards={cards} value={value} onOpen={setOpened} />

      <section className="block">
        <h2>Dernières cartes ajoutées</h2>
        {cards.length ? (
          <ul className="catalog">
            {cards.slice(0, limit).map((c) => (
              <li key={`${c.where}-${c.key}`}>
                <button className="catalog-card" type="button" onClick={() => setOpened(c)}>
                  <CardImage card={c} />
                  <CardBadges card={c} />
                  {c.n > 1 && <span className="times">×{c.n}</span>}
                </button>
                <a className="catalog-set" href={`#pokemon-${c.num}`}>
                  {getPokemon(c.num).name}
                </a>
                <span className="catalog-no">{whereName(collection, c.where)}</span>
                {value.priceOf(c) !== null && <b className="price">{euros(value.priceOf(c))}</b>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty">
            <b>Aucune carte pour l'instant.</b>
            Cherche un Pokémon dans l'onglet Classeurs, puis ajoute les cartes que tu possèdes.
          </p>
        )}
        {cards.length > limit && (
          <button className="plain" type="button" onClick={() => setLimit(limit + STEP)}>
            Afficher plus de cartes
          </button>
        )}
      </section>

      <section className="block panel">
        <h2>Pochettes par page</h2>
        <p>Choisis le format de tes classeurs. Les numéros de page s'adaptent.</p>
        <div className="order" role="group" aria-label="Pochettes par page">
          {POCKET_CHOICES.map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={n === collection.pockets}
              onClick={() => setPockets(n)}
            >
              {n}
            </button>
          ))}
        </div>
      </section>

      <Devices />

      <Backup copies={copies} />

      <p className="sources">
        Cartes et cotes : <a href="https://tcgdex.dev" target="_blank" rel="noreferrer">TCGdex</a>. Reflets des cartes :{" "}
        <a href="https://malie.io" target="_blank" rel="noreferrer">malie.io</a>.
      </p>

      {opened && (
        <CardDialog
          where={opened.where}
          card={opened}
          onClose={() => setOpened(null)}
        >
          <a className="plain" href={`#pokemon-${opened.num}`}>
            Voir toutes ses cartes
          </a>
        </CardDialog>
      )}
    </>
  );
}
