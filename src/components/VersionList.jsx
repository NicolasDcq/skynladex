import { useState } from "react";
import { useVersions } from "../hooks/useVersions.js";
import { copiesOf, ownedVersions, relabel, setCopies, useCollection } from "../lib/collection.js";
import { DEFAULT_CONDITION, priceIn } from "../lib/conditions.js";
import { euros } from "../lib/format.js";
import { hasPrice, nativeLang } from "../lib/languages.js";
import { versionBadge } from "../lib/versions.js";
import CardImage from "./CardImage.jsx";
import { ConditionChip, ConditionSelect } from "./Condition.jsx";
import Copies from "./Copies.jsx";
import LanguageChip from "./LanguageChip.jsx";
import LanguageSelect from "./LanguageSelect.jsx";

/** Ajouter un exemplaire de la même carte dans une autre langue ou un autre état. */
function OtherCopy({ where, card, versions, onDone }) {
  const collection = useCollection();
  const [version, setVersion] = useState(versions[0].id);
  const [lang, setLang] = useState(card.lang ?? nativeLang(card));
  const [state, setState] = useState(DEFAULT_CONDITION);
  return (
    <div className="move">
      <b>Un autre exemplaire</b>
      {versions.length > 1 && (
        <select aria-label="Version" value={version} onChange={(e) => setVersion(e.target.value)}>
          {versions.map((v) => (
            <option key={v.id} value={v.id}>
              {v.label}
            </option>
          ))}
        </select>
      )}
      <LanguageSelect label="Langue" value={lang} onChange={setLang} />
      <ConditionSelect label="État" value={state} onChange={setState} />
      <button
        className="plain"
        type="button"
        onClick={() => {
          setCopies(where, card, copiesOf(collection, where, card, version, lang, state) + 1, version, lang, state);
          onDone();
        }}
      >
        Ajouter
      </button>
    </div>
  );
}

/** Un compteur par version de la carte (normale, reverse, holo…), par langue et par état possédés. */
export default function VersionList({ where, card }) {
  const collection = useCollection();
  const { known, others, prices } = useVersions(card);
  const [all, setAll] = useState(false);
  const [adding, setAdding] = useState(false);
  const [picked, setPicked] = useState({}); // { lang, state } choisis avant d'ajouter, par version
  const owned = ownedVersions(collection, where, card.id);
  const shown = [...known, ...others.filter((v) => all || owned.some((c) => c.version === v.id))];
  // Une version rangée que la fiche ne connaît pas (ou plus) reste visible et modifiable.
  for (const { version } of owned) if (!shown.some((v) => v.id === version)) shown.push({ id: version, label: versionBadge(version) });
  const rows = shown.flatMap((v) => {
    const mine = owned.filter((c) => c.version === v.id);
    if (mine.length) return mine.map((c) => ({ v, key: c.key, lang: c.lang, state: c.state }));
    // Une carte retirée par erreur retrouve son état si on la remet.
    const was = v.id === (card.version ?? "") ? card.state : undefined;
    return [{ v, lang: card.lang ?? nativeLang(card), state: was ?? DEFAULT_CONDITION, ...picked[v.id] }];
  });
  const change = (v, key, what) =>
    key ? relabel(where, key, what) : setPicked({ ...picked, [v.id]: { ...picked[v.id], ...what } });
  return (
    <div className="versions">
      <ul>
        {rows.map(({ v, key, lang, state }, i) => (
          <li key={`${v.id}-${i}`}>
            <span className="version-img" aria-hidden="true">
              <CardImage card={{ ...card, lang }} version={v.id} />
            </span>
            <span className="version-name">
              {v.label}
              <span className="version-line">
                {prices && <small>{prices[v.id] && hasPrice(lang) ? euros(priceIn(prices[v.id], state)) : "Pas de cote"}</small>}
                <ConditionChip label={`État, ${v.label}`} value={state} onChange={(next) => change(v, key, { state: next })} />
                <LanguageChip label={`Langue, ${v.label}`} value={lang} onChange={(next) => change(v, key, { lang: next })} />
              </span>
            </span>
            <Copies where={where} card={card} version={v.id} lang={lang} state={state} label={v.label} />
          </li>
        ))}
      </ul>
      <div className="version-links">
        {others.some((v) => !shown.includes(v)) && (
          <button className="link" type="button" onClick={() => setAll(true)}>
            {others.length > 1 ? "Tirages spéciaux" : "Autre version"}
          </button>
        )}
        {owned.length > 0 && !adding && (
          <button className="link" type="button" onClick={() => setAdding(true)}>
            Autre état ou autre langue
          </button>
        )}
      </div>
      {owned.length > 0 && adding && (
        <OtherCopy where={where} card={card} versions={shown} onDone={() => setAdding(false)} />
      )}
    </div>
  );
}
