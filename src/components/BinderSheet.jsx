import { euros, shortEuros } from "../lib/format.js";
import { genStyle } from "../lib/genStyle.js";
import { pad } from "../lib/pokedex.js";
import { conditionName } from "../lib/conditions.js";
import { foreignName } from "../lib/languages.js";
import { versionBadge } from "../lib/versions.js";
import Artwork from "./Artwork.jsx";
import CardBadges from "./CardBadges.jsx";
import CardImage from "./CardImage.jsx";

/** Un côté (0 recto, 1 verso) d'une page du classeur : le nom du Pokémon, s'il y en a un, et ses pochettes. */
export default function BinderSheet({ sheet, side, pockets, priceOf, onOpen }) {
  const { pokemon, page, part, parts, sides, owned } = sheet;
  const name = pokemon?.name;
  const { first, cards } = sides[side];
  return (
    <section
      className="leaf-page"
      style={pokemon && genStyle(pokemon.gen)}
      aria-label={[`Page ${page}`, side ? "verso" : "recto", name].filter(Boolean).join(", ")}
    >
      {pokemon ? (
        <a className="leaf-head" href={`#pokemon-${pokemon.num}`}>
          <b>{name}</b>
          <span>
            {pad(pokemon.num)}
            {parts > 1 && (
              <>
                , <i>page </i>
                {part}/{parts}
              </>
            )}
          </span>
          <span className="leaf-add">{owned ? "Gérer" : "Ajouter"}</span>
        </a>
      ) : (
        <div className="leaf-head">
          <span>
            Page {page}, {side ? "verso" : "recto"}
          </span>
        </div>
      )}
      <div className="leaf-pockets">
        {Array.from({ length: pockets }, (_, i) => {
          const card = cards.get(first + i);
          if (!card) return <span key={i} className="pocket" />;
          const price = priceOf(card);
          return (
            <button
              key={i}
              className="pocket"
              type="button"
              aria-label={[card.name, versionBadge(card.version), foreignName(card), conditionName(card.state), card.set, price !== null && euros(price)].filter(Boolean).join(", ")}
              onClick={() => onOpen(card)}
            >
              <CardImage card={card} />
              <CardBadges card={card} />
              {price !== null && <span className="price-tag">{shortEuros(price)}</span>}
              {card.n > 1 && <span className="times">×{card.n}</span>}
            </button>
          );
        })}
        {pokemon && !owned && !side && (
          <div className="leaf-empty">
            <Artwork pokemon={pokemon} />
          </div>
        )}
      </div>
    </section>
  );
}
