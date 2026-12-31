import { useLayoutEffect, useRef } from "react";
import PokemonTile from "../components/PokemonTile.jsx";
import { binderName, useCollection } from "../lib/collection.js";
import { genStyle } from "../lib/genStyle.js";
import {
  firstLetter,
  generations,
  getBinder,
  groupBy,
  pad,
  pokemonsOfGen,
  sortByName,
} from "../lib/pokedex.js";

const ORDERS = [
  { label: "Par numéro", alpha: false },
  { label: "De A à Z", alpha: true },
];

export default function PokedexPage({ gen, onGenChange, alpha, onAlphaChange }) {
  const collection = useCollection();
  const tabsRef = useRef(null);
  const list = pokemonsOfGen(gen);
  const groups = alpha
    ? groupBy(sortByName(list), firstLetter)
    : groupBy(list, (p) => p.binder.id);

  // Garde la génération active visible dans la rangée défilante.
  useLayoutEffect(() => {
    const active = tabsRef.current.querySelector('[aria-pressed="true"]');
    tabsRef.current.scrollLeft = active.offsetLeft - 20;
  }, [gen]);

  const changeGen = (n) => {
    onGenChange(n);
    window.scrollTo(0, 0);
  };
  const changeOrder = (value) => {
    onAlphaChange(value);
    window.scrollTo(0, 0);
  };

  return (
    <>
      <div className="dex-head">
        <h1>Pokédex</h1>
        <div className="order" role="group" aria-label="Ordre d'affichage">
          {ORDERS.map((o) => (
            <button
              key={o.label}
              type="button"
              aria-pressed={o.alpha === alpha}
              onClick={() => changeOrder(o.alpha)}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>
      <div className="gens" ref={tabsRef} role="group" aria-label="Génération">
        {generations.map((g) => (
          <button
            key={g.n}
            type="button"
            style={genStyle(g)}
            aria-pressed={g.n === gen}
            onClick={() => changeGen(g.n)}
          >
            <b>{g.n}</b> {g.region}
          </button>
        ))}
      </div>
      {groups.map(({ key, items }) => {
        const binder = !alpha && getBinder(key);
        return (
          <section key={key} className="group">
            <h2>
              {binder ? (
                <a href={`#classeur-${key}`}>
                  {binderName(collection, key)}
                  <span>
                    {pad(binder.start)} à {pad(binder.end)}
                  </span>
                </a>
              ) : (
                key
              )}
            </h2>
            <div className="tiles">
              {items.map((p) => (
                <PokemonTile key={p.num} pokemon={p} showBinder={alpha} />
              ))}
            </div>
          </section>
        );
      })}
    </>
  );
}
