import { useState } from "react";
import BinderPages from "../components/BinderPages.jsx";
import CardBadges from "../components/CardBadges.jsx";
import CardImage from "../components/CardImage.jsx";
import CardDialog from "../components/CardDialog.jsx";
import Catalog from "../components/Catalog.jsx";
import Neighbors from "../components/Neighbors.jsx";
import PokemonHero from "../components/PokemonHero.jsx";
import { binderName, boxedCards, ownedCards, placeOf, useCollection, whereName } from "../lib/collection.js";
import { coverStyle } from "../lib/cover.js";
import { genStyle } from "../lib/genStyle.js";

export default function PokemonPage({ pokemon }) {
  const collection = useCollection();
  const [opened, setOpened] = useState(null);
  const { num, name, gen, binder } = pokemon;
  const cards = ownedCards(collection, num);
  const elsewhere = boxedCards(collection, num);

  return (
    <div className="poke" style={genStyle(gen)}>
      <aside>
        <a className="back" href={`#classeur-${binder.id}-${num}`}>
          ← {binderName(collection, binder.id)}
        </a>
        <PokemonHero pokemon={pokemon} compact />
        <Neighbors num={num} />
      </aside>

      <div className="poke-main">
      <section className="block">
        <h2>Mes cartes</h2>
        {cards.length ? (
          <BinderPages
            where={num}
            cards={cards}
            pockets={collection.pockets}
            place={placeOf(collection, pokemon)}
            onOpen={(card) => setOpened({ card, where: num })}
          />
        ) : (
          <p className="empty">
            <b>Cette page est encore vide.</b>
            Ajoute tes cartes depuis la liste ci-dessous, elles se rangeront ici.
          </p>
        )}
      </section>

      {elsewhere.length > 0 && (
        <section className="block">
          <h2>Dans tes autres classeurs</h2>
          <ul className="catalog">
            {elsewhere.map((c) => (
              <li key={`${c.where}-${c.key}`}>
                <button className="catalog-card" type="button" onClick={() => setOpened({ card: c, where: c.where })}>
                  <CardImage card={c} />
                  <CardBadges card={c} />
                  {c.n > 1 && <span className="times">×{c.n}</span>}
                </button>
                <a className="catalog-set" href={`#classeur-${c.where}`}>
                  {whereName(collection, c.where)}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="block">
        <h2>Toutes les cartes {name}</h2>
        <Catalog num={num} onOpen={(card) => setOpened({ card, where: num })} />
      </section>
      </div>

      {opened && <CardDialog where={opened.where} card={opened.card} onClose={() => setOpened(null)} />}
    </div>
  );
}
