import { cardNumber } from "../lib/cards.js";
import { useCollection, whereName } from "../lib/collection.js";
import CardImage from "./CardImage.jsx";
import { ConditionSelect } from "./Condition.jsx";
import DestinationSelect from "./DestinationSelect.jsx";
import LanguageSelect from "./LanguageSelect.jsx";
import VersionSelect from "./VersionSelect.jsx";

/** Les cartes reconnues (hooks/useFound.js), à vérifier. counts : avec le nombre d'exemplaires de chacune. */
export default function FoundList({ found, onEdit, counts = false }) {
  const collection = useCollection();
  const { items, setItems, update, inLang, has, box, setBox, allLang, setAllLang, allState, setAllState } = found;
  const doubles = items.filter((i) => i.owned && i.sure && !i.checked);
  return (
    <>
      {items.length > 1 && (
        <label className="destination">
          Langue des cartes
          <LanguageSelect
            label="Langue de toutes les cartes"
            placeholder="Une par une"
            value={allLang}
            onChange={(lang) => {
              setAllLang(lang);
              if (lang) setItems((list) => list.map((i) => ({ ...i, ...inLang(i, lang) })));
            }}
          />
        </label>
      )}
      {items.length > 1 && (
        <label className="destination">
          État des cartes
          <ConditionSelect
            label="État de toutes les cartes"
            placeholder="Une par une"
            value={allState}
            onChange={(state) => {
              setAllState(state);
              if (state) setItems((list) => list.map((i) => ({ ...i, state })));
            }}
          />
        </label>
      )}
      {doubles.length > 0 && (
        <button className="link" type="button" onClick={() => setItems((list) => list.map((i) => (doubles.includes(i) ? { ...i, checked: true } : i)))}>
          Ajouter aussi {doubles.length > 1 ? `les ${doubles.length} cartes` : "la carte"} que j'ai déjà
        </button>
      )}
      <ol className="found">
        {items.map((item, i) => (
          <li key={item.key}>
            <label>
              <input
                type="checkbox"
                checked={item.checked}
                disabled={item.version === null}
                onChange={(e) => update(item.key, { checked: e.target.checked })}
              />
              <span className="found-img">
                <CardImage card={{ ...item.card, lang: item.lang }} version={item.version} />
              </span>
              <span className="found-text">
                <b>
                  {i + 1}. {item.card.name}
                </b>
                <span>
                  {item.card.set}, {cardNumber(item.card)}
                </span>
                <span>{whereName(collection, box || item.card.dex[0])}</span>
                {!item.sure && <strong className="doubt">À vérifier</strong>}
                {item.foil && (
                  <strong className="doubt">
                    {item.version === null ? "Semble être une reverse : choisis son motif" : "Semble être une reverse"}
                  </strong>
                )}
                {item.owned && <strong>Déjà dans ta collection, dans cette version et cette langue</strong>}
              </span>
            </label>
            <div className="found-tools">
              <VersionSelect
                card={item.card}
                value={item.version}
                onChange={(version) => {
                  // Une version que je n'ai pas encore est à ajouter, même si j'ai l'autre.
                  const owned = has(item.card, version, item.lang);
                  update(item.key, { version, owned, checked: !owned, foil: "" });
                }}
              />
              <LanguageSelect
                label={`Langue de ${item.card.name}`}
                value={item.lang}
                onChange={(lang) => update(item.key, inLang(item, lang))}
              />
              <ConditionSelect
                label={`État de ${item.card.name}`}
                value={item.state}
                onChange={(state) => update(item.key, { state })}
              />
              {counts && (
                <div className="copies" role="group" aria-label={`Nombre d'exemplaires, ${item.card.name}`}>
                  <button
                    type="button"
                    aria-label={item.n > 1 ? "Un exemplaire de moins" : "Retirer de la liste"}
                    onClick={() => (item.n > 1 ? update(item.key, { n: item.n - 1 }) : setItems((list) => list.filter((i) => i.key !== item.key)))}
                  >
                    −
                  </button>
                  <output>{item.n}</output>
                  <button type="button" aria-label="Un exemplaire de plus" onClick={() => update(item.key, { n: item.n + 1 })}>
                    +
                  </button>
                </div>
              )}
              <button className="plain" type="button" onClick={() => onEdit(item)}>
                Corriger
              </button>
            </div>
          </li>
        ))}
      </ol>
      <DestinationSelect value={box} onChange={setBox} />
    </>
  );
}
