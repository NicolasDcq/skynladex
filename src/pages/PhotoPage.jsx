import { useRef, useState } from "react";
import CardImage from "../components/CardImage.jsx";
import CardPicker from "../components/CardPicker.jsx";
import DestinationSelect from "../components/DestinationSelect.jsx";
import EngineStatus from "../components/EngineStatus.jsx";
import { ConditionSelect } from "../components/Condition.jsx";
import LanguageSelect from "../components/LanguageSelect.jsx";
import VersionSelect from "../components/VersionSelect.jsx";
import { useDestination } from "../hooks/useDestination.js";
import { useEngine } from "../hooks/useEngine.js";
import { useMedia } from "../hooks/useMedia.js";
import { cardNumber } from "../lib/cards.js";
import { addCards, locationsOf, useCollection, whereName } from "../lib/collection.js";
import { nativeLang } from "../lib/languages.js";
import { DEFAULT_CONDITION } from "../lib/conditions.js";
import { plural } from "../lib/format.js";
import { fileToCanvas } from "../vision/engine.js";
import { isSure, MIN_SCORE } from "../vision/recognize.js";

let nextKey = 0;

export default function PhotoPage() {
  const collection = useCollection();
  const { engine, failed, retry } = useEngine();
  const touch = useMedia("(pointer: coarse)"); // téléphone ou tablette
  const cameraRef = useRef(null);
  const fileRef = useRef(null);
  const canvasRef = useRef(null);
  const [photo, setPhoto] = useState(null); // { url, width, height }
  const [progress, setProgress] = useState(null); // 0 à 1 pendant l'analyse
  const [items, setItems] = useState([]);
  const [editing, setEditing] = useState(null);
  const [message, setMessage] = useState("");
  const [box, setBox] = useDestination();

  const has = (card, version = "", lang = nativeLang(card)) =>
    locationsOf(collection, card).some((c) => c.version === version && c.lang === lang);
  const [allLang, setAllLang] = useState(""); // langue choisie pour toute la photo
  const [allState, setAllState] = useState(""); // état choisi pour toute la photo

  // Une carte sûre et nouvelle est cochée ; un doute ou une carte déjà possédée se confirme.
  const toItem = async ({ quad, matches }) => {
    const { card } = matches[0];
    const sure = isSure(matches);
    const foil = await engine.reverse(canvasRef.current, quad, card);
    // Reverse à motif : la photo ne dit pas lequel, la version reste à choisir (null).
    const version = foil === "motif" ? null : foil;
    const lang = allLang || nativeLang(card);
    const owned = version !== null && has(card, version, lang);
    return { key: nextKey++, quad, matches, card, version, lang, state: allState || DEFAULT_CONDITION, foil, sure, owned, checked: sure && !owned && version !== null };
  };

  const analyse = async (e) => {
    const [file] = e.target.files;
    e.target.value = "";
    if (!file) return;
    setMessage("");
    setItems([]);
    setProgress(0);
    try {
      const canvas = await fileToCanvas(file);
      canvasRef.current = canvas;
      setPhoto({
        url: canvas.toDataURL("image/jpeg", 0.85),
        width: canvas.width,
        height: canvas.height,
      });
      const found = await engine.photo(canvas, setProgress);
      setItems(await Promise.all(found.map(toItem)));
      if (!found.length) {
        setMessage("Aucune carte reconnue. Touche une carte sur la photo, ou reprends-la de plus près, sans reflet.");
      }
    } catch {
      setPhoto(null);
      setMessage("Cette image n'a pas pu être lue. Essaie une photo JPEG ou PNG.");
    }
    setProgress(null);
  };

  const addMissing = async (e) => {
    if (progress !== null || e.target.closest("polygon")) return;
    const box = e.currentTarget.getBoundingClientRect();
    const point = {
      x: ((e.clientX - box.left) / box.width) * photo.width,
      y: ((e.clientY - box.top) / box.height) * photo.height,
    };
    const found = await engine.at(canvasRef.current, point, items.map((i) => i.quad));
    setMessage("");
    if (found.matches[0].score >= MIN_SCORE) {
      const item = await toItem(found);
      setItems((list) => [...list, item]);
    }
    else setEditing({ ...found, key: null }); // trop de reflet : à choisir soi-même
  };

  const update = (key, change) =>
    setItems((list) => list.map((i) => (i.key === key ? { ...i, ...change } : i)));

  /** Une langue que je n'ai pas encore est à ajouter, sauf si la carte reste à vérifier. */
  const inLang = (item, lang) => {
    const owned = item.version !== null && has(item.card, item.version, lang);
    if (owned === item.owned) return { lang };
    return { lang, owned, checked: !owned && item.sure && item.version !== null };
  };

  const checked = items.filter((i) => i.checked);
  const confirm = () => {
    if (!addCards(checked, box)) return;
    setMessage(`${plural(checked.length, "carte ajoutée", "cartes ajoutées")} ${box ? `dans ${whereName(collection, box)}` : "à ta collection"}.`);
    setItems([]);
    setPhoto(null);
  };

  return (
    <>
      <h1 className="page-title">Ajouter par photo</h1>
      <p className="summary">
        Photographie une carte, plusieurs cartes, ou une page de classeur. Rien n'est ajouté sans
        ton accord, et la photo reste sur ton appareil.
      </p>
      {!engine ? (
        <EngineStatus failed={failed} retry={retry} />
      ) : (
        <div className="actions photo-actions">
          {touch && (
            <button
              className={photo ? "plain" : "add"}
              type="button"
              disabled={progress !== null}
              onClick={() => cameraRef.current.click()}
            >
              {photo ? "Reprendre une photo" : "Prendre une photo"}
            </button>
          )}
          <button
            className={photo || touch ? "plain" : "add"}
            type="button"
            disabled={progress !== null}
            onClick={() => fileRef.current.click()}
          >
            {touch ? "Choisir dans la galerie" : photo ? "Choisir une autre photo" : "Choisir une photo"}
          </button>
          {/* capture ouvre directement l'appareil photo, au dos du téléphone. */}
          <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={analyse} />
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={analyse} />
        </div>
      )}
      {message && (
        <p className="note" role="status">
          {message}
        </p>
      )}

      {photo && (
        <div className="review">
          <div>
            <div className="photo" onClick={addMissing}>
              <img src={photo.url} alt="Photo à analyser" width={photo.width} height={photo.height} />
              <svg viewBox={`0 0 ${photo.width} ${photo.height}`} aria-hidden="true">
                {items.map((item, i) => (
                  <g key={item.key} className={item.checked ? "on" : undefined}>
                    <polygon points={item.quad.map((p) => `${p.x},${p.y}`).join(" ")} />
                    <text
                      x={(item.quad[0].x + item.quad[2].x) / 2}
                      y={(item.quad[0].y + item.quad[2].y) / 2}
                      fontSize={photo.width / 16}
                    >
                      {i + 1}
                    </text>
                  </g>
                ))}
              </svg>
            </div>
            {progress !== null ? (
              <progress value={progress} aria-label="Analyse de la photo" />
            ) : (
              <p className="note">Une carte oubliée ? Touche-la sur la photo.</p>
            )}
          </div>

          {items.length > 0 && (
            <div>
              <h2 className="review-title">{plural(items.length, "carte reconnue", "cartes reconnues")}</h2>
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
                      <button className="plain" type="button" onClick={() => setEditing(item)}>
                        Corriger
                      </button>
                    </div>
                  </li>
                ))}
              </ol>
              <DestinationSelect value={box} onChange={setBox} />
              <button className="add confirm-add" type="button" disabled={!checked.length} onClick={confirm}>
                Ajouter {plural(checked.length, "carte")}
              </button>
            </div>
          )}
        </div>
      )}

      {editing && (
        <CardPicker
          matches={editing.matches}
          cards={engine.cards}
          onClose={() => setEditing(null)}
          onPick={(card) => {
            const lang = allLang || nativeLang(card);
            const owned = has(card, "", lang);
            const choice = { card, version: "", lang, foil: "", owned, sure: true, checked: !owned };
            if (editing.key !== null) update(editing.key, choice); // son état reste
            else {
              const { quad, matches } = editing;
              setItems((list) => [...list, { key: nextKey++, quad, matches, state: allState || DEFAULT_CONDITION, ...choice }]);
            }
            setEditing(null);
          }}
        />
      )}
    </>
  );
}
