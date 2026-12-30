import { useState } from "react";
import { useVersions } from "../hooks/useVersions.js";
import { changeLang, copiesOf, ownedVersions, setCopies, useCollection } from "../lib/collection.js";
import { euros } from "../lib/format.js";
import { hasPrice, LANGUAGES, nativeLang } from "../lib/languages.js";
import { versionBadge } from "../lib/versions.js";
import CardImage from "./CardImage.jsx";
import Copies from "./Copies.jsx";
import LanguageChip from "./LanguageChip.jsx";

/** Ajouter la même carte dans une langue que je n'ai pas encore. */
function OtherLanguage({ where, card, versions, onDone }) {
  const collection = useCollection();
  const [version, setVersion] = useState(versions[0].id);
  const free = LANGUAGES.filter((l) => !copiesOf(collection, where, card, version, l.id));
  const [lang, setLang] = useState("");
  const chosen = free.find((l) => l.id === lang) ?? free[0];
  return (
    <div className="move">
      <b>Dans une autre langue</b>
      {versions.length > 1 && (
        <select aria-label="Version" value={version} onChange={(e) => setVersion(e.target.value)}>
          {versions.map((v) => (
            <option key={v.id} value={v.id}>
              {v.label}
            </option>
          ))}
        </select>
      )}
      <select aria-label="Langue" value={chosen.id} onChange={(e) => setLang(e.target.value)}>
        {free.map((l) => (
          <option key={l.id} value={l.id}>
            {l.label}
          </option>
        ))}
      </select>
      <button
        className="plain"
        type="button"
        onClick={() => {
          setCopies(where, card, 1, version, chosen.id);
          onDone();
        }}
      >
        Ajouter
      </button>
    </div>
  );
}

/** Un compteur par version de la carte (normale, reverse, holo…) et par langue possédée. */
export default function VersionList({ where, card }) {
  const collection = useCollection();
  const { known, others, prices } = useVersions(card);
  const [all, setAll] = useState(false);
  const [adding, setAdding] = useState(false);
  const [picked, setPicked] = useState({}); // langue choisie avant d'ajouter, par version
  const owned = ownedVersions(collection, where, card.id);
  const shown = [...known, ...others.filter((v) => all || owned.some((c) => c.version === v.id))];
  // Une version rangée que la fiche ne connaît pas (ou plus) reste visible et modifiable.
  for (const { version } of owned) if (!shown.some((v) => v.id === version)) shown.push({ id: version, label: versionBadge(version) });
  const rows = shown.flatMap((v) => {
    const mine = owned.filter((c) => c.version === v.id);
    return mine.length ? mine.map((c) => ({ v, key: c.key, lang: c.lang })) : [{ v, lang: picked[v.id] ?? card.lang ?? nativeLang(card) }];
  });
  return (
    <div className="versions">
      <ul>
        {rows.map(({ v, key, lang }, i) => (
          <li key={`${v.id}-${i}`}>
            <span className="version-img" aria-hidden="true">
              <CardImage card={{ ...card, lang }} version={v.id} />
            </span>
            <span className="version-name">
              {v.label}
              <span className="version-line">
                {prices && <small>{prices[v.id] && hasPrice(lang) ? euros(prices[v.id]) : "Pas de cote"}</small>}
                <LanguageChip
                  label={`Langue, ${v.label}`}
                  value={lang}
                  onChange={(next) => (key ? changeLang(where, key, next) : setPicked({ ...picked, [v.id]: next }))}
                />
              </span>
            </span>
            <Copies where={where} card={card} version={v.id} lang={lang} label={v.label} />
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
            Aussi dans une autre langue
          </button>
        )}
      </div>
      {owned.length > 0 && adding && (
        <OtherLanguage where={where} card={card} versions={shown} onDone={() => setAdding(false)} />
      )}
    </div>
  );
}
